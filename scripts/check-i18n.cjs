// Checks that every English text the dashboards translate has a Hindi entry in
// src/app/core/i18n/hi.ts (EN | हिं toggle, .claude/skills/language-converter).
// Usage: node scripts/check-i18n.cjs          fails when Hindi is missing
//        node scripts/check-i18n.cjs --missing prints the missing keys as JSON
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..', 'src', 'app');
const dirs = [path.join(root, 'pages', 'dashboard'), path.join(root, 'core', 'i18n')];
const walk = (d) =>
  fs.readdirSync(d).flatMap((f) => {
    const p = path.join(d, f);
    return fs.statSync(p).isDirectory() ? walk(p) : /\.(ts|html)$/.test(f) && !/\.spec\.ts$/.test(f) ? [p] : [];
  });

// A quoted string: '…' or "…" with escapes.
const STR = String.raw`'(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*"`;
const unquote = (s) => s.slice(1, -1).replace(/\\\\/g, '\\').replace(/\\(['"])/g, '$1');
const keys = new Set();
for (const file of dirs.flatMap(walk)) {
  if (/[\\/]hi\.ts$/.test(file)) continue;
  // Inline templates live in template literals, where \\' stands for \'.
  const src = fs.readFileSync(file, 'utf8').replace(/\\\\'/g, "\\'");
  // t('…'), tk('…'), and both texts of tn(n, '…', '…') or t(cond ? '…' : '…').
  for (const m of src.matchAll(new RegExp(String.raw`\b(?:t|tk)\(\s*(${STR})`, 'g'))) keys.add(unquote(m[1]));
  for (const m of src.matchAll(new RegExp(String.raw`\btn\([^,]+,\s*(${STR}),\s*(${STR})`, 'g'))) {
    keys.add(unquote(m[1]));
    keys.add(unquote(m[2]));
  }
  for (const m of src.matchAll(new RegExp(String.raw`\bt\([^()'"]*\?\s*(${STR})\s*:\s*(${STR})`, 'g'))) {
    keys.add(unquote(m[1]));
    keys.add(unquote(m[2]));
  }
}

const hiSrc = fs.readFileSync(path.join(root, 'core', 'i18n', 'hi.ts'), 'utf8');
const hiKeys = new Set([...hiSrc.matchAll(new RegExp(String.raw`^\s*(${STR}):`, 'gm'))].map((m) => unquote(m[1])));
const missing = [...keys].filter((k) => !hiKeys.has(k) && /[A-Za-z]/.test(k)).sort();
const unused = [...hiKeys].filter((k) => !keys.has(k)).sort();

if (process.argv.includes('--missing')) {
  console.log(JSON.stringify(missing, null, 1));
} else {
  if (unused.length) console.log(`Hindi entries no longer used (${unused.length}):\n  ${unused.join('\n  ')}`);
  if (missing.length) {
    console.error(`Missing Hindi for ${missing.length} dashboard text(s):\n  ${missing.join('\n  ')}`);
    process.exit(1);
  }
  console.log(`Hindi translations complete: ${keys.size} dashboard texts.`);
}
