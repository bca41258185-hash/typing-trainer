#!/bin/bash
cd "$(dirname "$0")/.." || exit 1
export PYTHONDONTWRITEBYTECODE=1
# PLAYWRIGHT_MODULE is optional. Resolve once for lib.cjs and legacy standalone audits.
PLAYWRIGHT_MODULE=$(node - <<'JS'
const candidates = process.env.PLAYWRIGHT_MODULE ? [process.env.PLAYWRIGHT_MODULE] : [
  'playwright', 'playwright-core', '/usr/local/lib/pnpm/5/node_modules/playwright-core',
  '/home/box/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright'
];
for (const name of candidates) {
  try { console.log(require.resolve(name)); process.exit(0); } catch {}
}
console.error('Cannot resolve Playwright. Set PLAYWRIGHT_MODULE to playwright or playwright-core.');
process.exit(1);
JS
) || exit 1
export PLAYWRIGHT_MODULE
export BASE="${BASE:-http://127.0.0.1:8771/index.html}"  # serve this worktree: python3 -m http.server 8771 --bind 127.0.0.1 -d /workspace/typing-trainer-r33
S=/tmp/r33-sum.txt; : > $S; fail=0
python3 - <<'PY' >> $S 2>&1 || fail=1
import re,hashlib,subprocess,sys
t=open("index.html",encoding="utf-8").read()
m=re.search(r'<script id="three-lib"[^>]*>.*?<\/script>',t,re.S)
same=hashlib.sha256(m.group(0).encode()).hexdigest()=="ee1dee8f006aab2614df687df0968337b2d3a699413536f79717a84f4829e973"
ok=True
for s in re.finditer(r'<script(?![^>]*three-lib)([^>]*)>(.*?)<\/script>',t,re.S):
    if "src=" in s.group(1) or "json" in s.group(1): continue
    open("/tmp/r33-syntax.js","w").write(s.group(2))
    if subprocess.run(["node","--check","/tmp/r33-syntax.js"]).returncode: ok=False
ext=re.findall(r'(?:src|href)=["\']https?://',t)
print("threelib_same",same,"syntax_ok",ok,"ext_refs",len(ext))
sys.exit(0 if same and ok and not ext else 1)
PY
python3 /workspace/typing-trainer/validate_arch_content.py /workspace/typing-trainer-r33/arch-content.json >/tmp/r33-validate.log 2>&1; r=$?; echo "validate_arch_content.py $r" >> $S; [ $r -ne 0 ] && fail=1
for s in audit/content/verify_content.py; do python3 $s >/tmp/r33-$(basename $s).log 2>&1; r=$?; echo "$s $r" >> $S; [ $r -ne 0 ] && fail=1; done
for s in r25-preedit r26-endless-difficulty r27-radar r28-features r28-final-score r28-phase1 r28-history r29-sentence-pacing r29-result-guard r29-scoring r30-ui-nav r31-visual r32-sky r33-engine r33-squadron-feedback r33-sentence-bank r33-trend-filter r33-campaign r33-ship-attack r33-round3; do
  node audit/$s-verify.cjs >/tmp/r33-$s.log 2>&1; r=$?
  if [ $r -ne 0 ]; then node audit/$s-verify.cjs >/tmp/r33-$s-retry.log 2>&1; r2=$?; echo "$s $r retry=$r2" >> $S; [ $r2 -ne 0 ] && fail=1; else echo "$s 0" >> $S; fi
done
node audit/r33-shots.cjs >/tmp/r33-shots.log 2>&1
r=$?
echo "shots $r" >> "$S"
[ "$r" -ne 0 ] && fail=1
git checkout -- 'review/r2[5-9]*' 'review/r3[0-2]*' || fail=1
echo "FAIL=$fail" >> "$S"
echo ALLDONE >> "$S"
cat "$S"
exit "$fail"
