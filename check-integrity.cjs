const fs = require('node:fs');
const crypto = require('node:crypto');
const { execFileSync } = require('node:child_process');
const path = '/workspace/typing-trainer-fable-demo/index.html';
const EXPECTED_SHA = 'a1c63dcaae5002a9032f7a465cc90c175009fa59d0fa9a4a6ce7957771236970';
const txt = fs.readFileSync(path, 'utf8');
const m = txt.match(/<script id="three-lib"[^>]*>([\s\S]*?)<\/script>/);
if (!m) { console.error('FAIL: #three-lib not found'); process.exit(1); }
const sha = crypto.createHash('sha256').update(m[1], 'utf8').digest('hex');
if (sha !== EXPECTED_SHA) {
  console.error('FAIL: #three-lib SHA-256 changed! got=' + sha);
  process.exit(1);
}
console.log('OK: #three-lib SHA-256 unchanged:', sha);
const scripts = [...txt.matchAll(/<script(?:\s+[^>]*)?>([\s\S]*?)<\/script>/g)];
let idx = 0;
for (const s of scripts) {
  if (s[0].includes('id="three-lib"')) continue;
  idx++;
  const tmp = '/tmp/fable-demo-script-' + idx + '.js';
  fs.writeFileSync(tmp, s[1], 'utf8');
  execFileSync('node', ['--check', tmp], { stdio: 'inherit' });
  console.log('OK: script #' + idx + ' syntax valid (' + s[1].length + ' chars)');
}
console.log('ALL INTEGRITY CHECKS PASSED');
