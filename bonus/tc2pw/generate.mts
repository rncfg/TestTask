/**
 * tc2pw — text test case → runnable Playwright test.
 *
 *   node bonus/tc2pw/generate.mts bonus/tc2pw/cases/case-01-remove-from-cart.md [--repair 1] [--model claude-opus-5-5] [--force]
 *
 * Pipeline: read the case → build a prompt with the project's real Page Objects, test data and rules →
 * ask Claude Code in headless mode (`claude -p`, no tools, no hooks/plugins/MCP) for one spec file →
 * write it to tests/ui/generated/ → typecheck + run it with Playwright → on failure send the error log back
 * for `--repair` more attempts. Every attempt (code, log, cost) is saved to bonus/tc2pw/runs/<case>/ as evidence.
 *
 * Requires Node >= 22.18 (runs .mts directly) and a logged-in Claude Code CLI (`claude`).
 */
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { basename, join, relative, resolve } from 'node:path';

const ROOT = resolve(import.meta.dirname, '../..');
const OUT_DIR = join(ROOT, 'tests/ui/generated');
const RUNS_DIR = join(ROOT, 'bonus/tc2pw/runs');

interface RunResult {
  code: number | null;
  stdout: string;
  stderr: string;
}

interface Attempt {
  attempt: number;
  passed: boolean;
  stage: 'typecheck' | 'playwright' | 'extract' | 'product-bug';
  costUsd: number;
  modelMs: number;
}

function run(cmd: string, args: string[], options: { cwd: string; input?: string; timeoutMs?: number }): Promise<RunResult> {
  return new Promise((resolvePromise, reject) => {
    const child = spawn(cmd, args, { cwd: options.cwd, stdio: ['pipe', 'pipe', 'pipe'] });
    let stdout = '';
    let stderr = '';
    const timer = setTimeout(() => child.kill('SIGTERM'), options.timeoutMs ?? 600_000);
    child.stdout.on('data', (chunk: Buffer) => (stdout += chunk.toString()));
    child.stderr.on('data', (chunk: Buffer) => (stderr += chunk.toString()));
    child.on('error', reject);
    child.on('close', (code) => {
      clearTimeout(timer);
      resolvePromise({ code, stdout, stderr });
    });
    child.stdin.end(options.input ?? '');
  });
}

function parseArgs(argv: string[]): { casePath: string; repair: number; model: string; force: boolean } {
  const positional: string[] = [];
  let repair = 1;
  let model = 'claude-opus-5-5';
  let force = false;
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--repair') repair = Number(argv[++i]);
    else if (arg === '--model') model = String(argv[++i]);
    else if (arg === '--force') force = true;
    else if (arg) positional.push(arg);
  }
  const casePath = positional[0];
  if (!casePath || !Number.isInteger(repair) || repair < 0) {
    console.error('usage: node bonus/tc2pw/generate.mts <case.md> [--repair N] [--model id] [--force]');
    process.exit(2);
  }
  return { casePath: resolve(casePath), repair, model, force };
}

/** The real source of the Page Objects and data, so the model reuses them instead of inventing selectors. */
async function projectContext(): Promise<string> {
  const files = [
    'src/ui/fixtures.ts',
    ...(await readdir(join(ROOT, 'src/ui/pages'))).map((f) => `src/ui/pages/${f}`),
    'src/ui/data/catalog.ts',
    'src/ui/data/users.ts',
    'src/ui/utils/money.ts',
    'tests/ui/cart.spec.ts',
  ];
  const parts = await Promise.all(
    files.map(async (file) => `// ===== ${file} =====\n${await readFile(join(ROOT, file), 'utf8')}`),
  );
  return parts.join('\n');
}

const DOM_NOTES = `data-test attributes of www.saucedemo.com (configured as testIdAttribute, use page.getByTestId):
- login: username, password, login-button, error
- header/menu: shopping-cart-link, shopping-cart-badge, open-menu, inventory-sidebar-link, logout-sidebar-link, reset-sidebar-link
- catalog (/inventory.html): title ("Products"), product-sort-container, active-option, inventory-item, inventory-item-name,
  inventory-item-desc, inventory-item-price, add-to-cart-<slug>, remove-<slug> (slug = lower-case name with dashes)
- product page: inventory-item-name, inventory-item-price, add-to-cart, remove, back-to-products
- cart (/cart.html): title ("Your Cart"), inventory-item, inventory-item-name, inventory-item-price, item-quantity, continue-shopping, checkout
- checkout step one: title ("Checkout: Your Information"), firstName, lastName, postalCode, continue, cancel, error
- checkout overview: title ("Checkout: Overview"), inventory-item-name, inventory-item-price, subtotal-label, tax-label, total-label, cancel, finish
- checkout complete: title ("Checkout: Complete!"), complete-header, back-to-products
Note: the site is an SPA — after a click, wait for something unique to the new page (e.g. its title text) before reading lists.`;

const RULES = `Rules:
1. Output exactly ONE \`\`\`ts code block containing a complete spec file, nothing else.
2. The file will be saved as tests/ui/generated/<name>.spec.ts. Import { test, expect } from '../../../src/ui/fixtures'
   and data/helpers from '../../../src/ui/data/...' or '../../../src/ui/utils/...'.
3. Reuse the page-object fixtures shown below. If an element has no page-object member, use page.getByTestId(...) from the DOM notes.
4. The test runs logged in as standard_user (saved storage state) with baseURL = https://www.saucedemo.com and an EMPTY cart.
   Start with inventoryPage.goto(). Only for login cases add test.use({ storageState: { cookies: [], origins: [] } }).
5. Web-first assertions only (await expect(locator).toHaveText/toBeVisible/...). No waitForTimeout, no force, no CSS/XPath.
6. Every expected result in the test case must become an assertion. Take prices from the catalog data when it has them.
7. One test, titled with the test case id and title, with { tag: '@generated' }.`;

function buildPrompt(caseText: string, context: string, previous?: { code: string; errors: string }): string {
  const sections = [
    'You convert a manual test case into a Playwright + TypeScript test for an existing test project.',
    RULES,
    DOM_NOTES,
    `Project source (page objects, fixtures, data, one example spec):\n${context}`,
    `Test case:\n${caseText}`,
  ];
  if (previous) {
    sections.push(
      [
        'Your previous version failed. First decide WHY:',
        '- the TEST is wrong (locator, timing, page-object misuse, wrong import) → fix the test;',
        '- the PRODUCT behaves differently from the expected result written in the test case → do NOT change or weaken',
        `  any assertion; return the same test with this exact first line: "${BUG_MARKER} <one sentence>".`,
        'Return the full file in one ```ts block.',
        `\nPrevious file:\n\`\`\`ts\n${previous.code}\n\`\`\`\n\nFailure output:\n${previous.errors}`,
      ].join('\n'),
    );
  }
  return sections.join('\n\n');
}

/** A self-repair loop must not "fix" a test by bending it around a product bug. */
const BUG_MARKER = '// POSSIBLE PRODUCT BUG:';

async function askClaude(prompt: string, model: string): Promise<{ text: string; costUsd: number; ms: number }> {
  // Empty temp cwd + no setting sources: no project CLAUDE.md, no hooks, plugins or MCP servers; --tools "" = text only.
  const cwd = await mkdtemp(join(tmpdir(), 'tc2pw-'));
  const started = Date.now();
  const result = await run(
    'claude',
    ['-p', '--setting-sources', '', '--strict-mcp-config', '--disable-slash-commands', '--tools', '',
      '--no-session-persistence', '--output-format', 'json', '--model', model],
    { cwd, input: prompt },
  );
  if (result.code !== 0) throw new Error(`claude exited with ${result.code}: ${result.stderr || result.stdout}`);
  const body = JSON.parse(result.stdout) as { is_error?: boolean; result?: string; total_cost_usd?: number };
  if (body.is_error || typeof body.result !== 'string') throw new Error(`claude returned an error: ${result.stdout.slice(0, 500)}`);
  return { text: body.result, costUsd: body.total_cost_usd ?? 0, ms: Date.now() - started };
}

function extractCode(text: string): string {
  const match = text.match(/```(?:ts|typescript)?\s*\n([\s\S]*?)```/);
  if (!match?.[1]) throw new Error('No ```ts code block in the model answer');
  return `${match[1].trim()}\n`;
}

async function validate(specPath: string): Promise<{ ok: boolean; stage: Attempt['stage']; log: string }> {
  const rel = relative(ROOT, specPath);
  const tsc = await run('npx', ['tsc', '--noEmit'], { cwd: ROOT });
  const tscErrors = tsc.stdout.split('\n').filter((line) => line.includes(rel)).join('\n');
  if (tsc.code !== 0 && tscErrors) return { ok: false, stage: 'typecheck', log: tscErrors };

  const pw = await run('npx', ['playwright', 'test', rel, '--project=ui', '--reporter=line', '--retries=0'], {
    cwd: ROOT,
    timeoutMs: 300_000,
  });
  // Strip colours and the local checkout path: logs are committed as evidence and sent back to the model.
  const log = `${pw.stdout}\n${pw.stderr}`.replace(/\x1b\[[0-9;]*m/g, '').replaceAll(ROOT, '<repo>').trim();
  return { ok: pw.code === 0, stage: 'playwright', log: log.slice(-6000) };
}

async function main(): Promise<void> {
  const { casePath, repair, model, force } = parseArgs(process.argv.slice(2));
  const name = basename(casePath).replace(/\.md$/, '');
  const runDir = join(RUNS_DIR, name);
  const specPath = join(OUT_DIR, `${name}.spec.ts`);
  // A committed spec may carry manual fixes and runs/ is evidence: never overwrite them silently.
  if (!force && (existsSync(specPath) || existsSync(runDir))) {
    console.error(`${relative(ROOT, specPath)} or ${relative(ROOT, runDir)} already exists; pass --force to overwrite both.`);
    process.exit(2);
  }
  const caseText = await readFile(casePath, 'utf8');
  const context = await projectContext();
  // With --force the previous run's evidence is replaced, not mixed with the new one.
  await rm(runDir, { recursive: true, force: true });
  await mkdir(runDir, { recursive: true });
  await mkdir(OUT_DIR, { recursive: true });
  await writeFile(join(runDir, 'input.md'), caseText);

  const attempts: Attempt[] = [];
  let previous: { code: string; errors: string } | undefined;
  let error: string | undefined;

  try {
    for (let n = 1; n <= repair + 1; n++) {
      console.log(`[${name}] attempt ${n}: asking ${model}…`);
      const answer = await askClaude(buildPrompt(caseText, context, previous), model);
      await writeFile(join(runDir, `attempt-${n}.answer.md`), answer.text);

      let code: string;
      try {
        code = extractCode(answer.text);
      } catch (extractError) {
        attempts.push({ attempt: n, passed: false, stage: 'extract', costUsd: answer.costUsd, modelMs: answer.ms });
        previous = { code: '', errors: String(extractError) };
        continue;
      }
      await writeFile(specPath, code);
      await writeFile(join(runDir, `attempt-${n}.spec.ts.txt`), code);

      console.log(`[${name}] attempt ${n}: validating ${relative(ROOT, specPath)}…`);
      const result = await validate(specPath);
      await writeFile(join(runDir, `attempt-${n}.log`), result.log);
      // Only a test that compiled and ran against the product can point at a product bug.
      const productBug = !result.ok && result.stage === 'playwright' && code.startsWith(BUG_MARKER);
      const stage = productBug ? 'product-bug' : result.stage;
      attempts.push({ attempt: n, passed: result.ok, stage, costUsd: answer.costUsd, modelMs: answer.ms });
      console.log(`[${name}] attempt ${n}: ${result.ok ? 'PASSED' : `FAILED at ${stage}`}`);
      if (result.ok || productBug) break;
      previous = { code, errors: result.log };
    }
  } catch (runError) {
    // The model call itself failed (exit code, timeout, bad JSON): still clean up and write the summary below.
    error = String(runError);
    console.error(`[${name}] aborted: ${error}`);
  }

  const last = attempts.at(-1);
  const passed = !error && (last?.passed ?? false);
  const outcome = passed ? 'passed' : error ? 'error' : last?.stage === 'product-bug' ? 'product-bug-candidate' : 'failed';
  if (!passed) {
    // Only green tests join the suite; a red one stays in runs/ for a human to look at.
    await rm(specPath, { force: true });
    console.log(`[${name}] ${outcome}: removed from tests/ui/generated, see ${relative(ROOT, runDir)}`);
  }
  const summary = { case: name, model, generatedAt: new Date().toISOString(), outcome, passed, error, attempts };
  await writeFile(join(runDir, 'summary.json'), `${JSON.stringify(summary, null, 2)}\n`);
  console.log(JSON.stringify(summary, null, 2));
  process.exitCode = passed ? 0 : 1;
}

await main();
