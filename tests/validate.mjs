import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";

const ROOT = path.resolve(import.meta.dirname, "..");

const HTML_FILES = [
  "dashboard.html",
  "index.html",
  "level2.html",
  "level3.html",
  "level4.html",
  "level5.html"
];

const JS_FILES = ["shared.js", "script.js"];

let passed = 0;
let failed = 0;

function assert(condition, message) {
  if (condition) {
    passed++;
    console.log(`  PASS: ${message}`);
  } else {
    failed++;
    console.error(`  FAIL: ${message}`);
  }
}

console.log("=== 1. HTML Structure & Link Checks ===");
for (const file of HTML_FILES) {
  const fullPath = path.join(ROOT, file);
  assert(fs.existsSync(fullPath), `${file} exists`);
  const html = fs.readFileSync(fullPath, "utf8");
  assert(/<!doctype html>/i.test(html), `${file} has DOCTYPE`);
  assert(/<meta\s+charset=/i.test(html), `${file} has charset meta`);
  assert(/<meta\s+name=["']viewport["']/i.test(html), `${file} has viewport meta`);
  assert(/<title>.*<\/title>/i.test(html), `${file} has title`);
  assert(html.includes("dynamo-global-nav"), `${file} has shared navigation`);
  assert(html.includes("shared.js"), `${file} loads shared.js`);
  assert(html.includes("shared-ui.css"), `${file} loads shared-ui.css`);

  const assetMatches = [...html.matchAll(/(?:href|src)=["']([^"']+)["']/gi)];
  for (const m of assetMatches) {
    const ref = m[1];
    if (/^(https?:|data:|mailto:|#)/i.test(ref)) continue;
    const target = path.join(ROOT, ref);
    assert(fs.existsSync(target), `${file} reference "${ref}" exists`);
  }
}

console.log("\n=== 2. JavaScript Syntax Checks ===");
for (const file of JS_FILES) {
  const fullPath = path.join(ROOT, file);
  const code = fs.readFileSync(fullPath, "utf8");
  try {
    new vm.Script(code, { filename: file });
    assert(true, `${file} syntax valid`);
  } catch (err) {
    assert(false, `${file} syntax valid: ${err.message}`);
  }
}

for (const file of HTML_FILES) {
  const html = fs.readFileSync(path.join(ROOT, file), "utf8");
  const scripts = [...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/gi)];
  let idx = 0;
  for (const match of scripts) {
    const body = match[1].trim();
    if (!body) continue;
    idx++;
    try {
      new vm.Script(body, { filename: `${file}#inline-${idx}` });
      assert(true, `${file} inline script #${idx} syntax valid`);
    } catch (err) {
      assert(false, `${file} inline script #${idx} syntax valid: ${err.message}`);
    }
  }
}

console.log("\n=== 3. Level 1 DOM ID Integrity Check ===");
const indexHtml = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
const scriptJs = fs.readFileSync(path.join(ROOT, "script.js"), "utf8");
const idRefs = [...scriptJs.matchAll(/document\.getElementById\(\s*["']([^"']+)["']\s*\)/g)].map((m) => m[1]);
for (const id of new Set(idRefs)) {
  assert(indexHtml.includes(`id="${id}"`) || indexHtml.includes(`id='${id}'`), `index.html contains id="${id}"`);
}

console.log("\n=== 4. DynamoProgress Persistence Unit Tests ===");
const sharedCode = fs.readFileSync(path.join(ROOT, "shared.js"), "utf8");
const store = new Map();
const sandbox = {
  window: null,
  localStorage: {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k)
  }
};
sandbox.window = sandbox;
vm.runInNewContext(sharedCode, sandbox);

const { DynamoProgress } = sandbox;
assert(Boolean(DynamoProgress), "DynamoProgress exposed on window");

const initial = DynamoProgress.getProgress();
assert(initial.unlockedLevel === 1, "Initial unlockedLevel is 1");
assert(DynamoProgress.isLevelUnlocked(1) === true, "Level 1 is unlocked by default");
assert(DynamoProgress.isLevelUnlocked(2) === false, "Level 2 is locked by default");

DynamoProgress.saveLevelResult(1, 1300, 4, true);
assert(DynamoProgress.isLevelUnlocked(2) === true, "Completing Level 1 unlocks Level 2");
assert(DynamoProgress.getStats().completedLevels === 1, "Stats report 1 completed level");
assert(DynamoProgress.getStats().totalScore === 1300, "Stats report 1300 total score");

DynamoProgress.saveLevelResult(1, 900, 4, true);
assert(DynamoProgress.getProgress().levels[1].bestScore === 1300, "Best score retains higher score (1300)");

DynamoProgress.resetProgress();
assert(DynamoProgress.getStats().completedLevels === 0, "Reset clears completed levels");
assert(DynamoProgress.getStats().totalScore === 0, "Reset clears total score");
assert(DynamoProgress.isLevelUnlocked(2) === false, "Reset re-locks Level 2");

console.log(`\nSummary: ${passed} passed, ${failed} failed.`);
if (failed > 0) process.exit(1);
