const fs = require('node:fs');
const crypto = require('node:crypto');
const { execFileSync } = require('node:child_process');
const os = require('node:os');
const { join } = require('node:path');
const path = process.argv[2] || join(__dirname, 'index.html');
const EXPECTED_SHA = 'a1c63dcaae5002a9032f7a465cc90c175009fa59d0fa9a4a6ce7957771236970';
// Git on Windows checks the file out with CRLF; the locked hash is of the LF bytes in the repository.
const txt = fs.readFileSync(path, 'utf8').replace(/\r\n/g, '\n');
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
  const tmp = join(os.tmpdir(), 'typing-trainer-script-' + process.pid + '-' + idx + '.js');
  fs.writeFileSync(tmp, s[1], 'utf8');
  try { execFileSync(process.execPath, ['--check', tmp], { stdio: 'inherit' }); }
  finally { fs.rmSync(tmp, { force: true }); }
  console.log('OK: script #' + idx + ' syntax valid (' + s[1].length + ' chars)');
}
if (txt.includes('\u52c7\u5fd7')) { console.error('FAIL: personal name found in index.html'); process.exit(1); }
console.log('OK: no personal name');
console.log('ALL INTEGRITY CHECKS PASSED');
