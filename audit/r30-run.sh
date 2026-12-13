#!/bin/bash
# R30 runner: codex UI redesign, then independent full verification; local commit only if everything passes. Never pushes.
cd /workspace/typing-trainer
export PATH="$(npm prefix -g)/bin:$PATH"
codex exec --dangerously-bypass-approvals-and-sandbox -m gpt-6.3-astra -c model_reasoning_effort="medium" -C /workspace/typing-trainer - < audit/r30-prompt-ui.md > audit/codex-r30-ui.log 2>&1
S=/tmp/r30-sum.txt; : > $S; fail=0
python3 - <<'PY' >> $S 2>&1 || fail=1
import re,hashlib,subprocess,sys
t=open("index.html",encoding="utf-8").read()
m=re.search(r'<script id="three-lib"[^>]*>.*?<\/script>',t,re.S)
same=hashlib.sha256(m.group(0).encode()).hexdigest()=="ee1dee8f006aab2614df687df0968337b2d3a699413536f79717a84f4829e973"
ok=True
for s in re.finditer(r'<script(?![^>]*three-lib)([^>]*)>(.*?)<\/script>',t,re.S):
    if "src=" in s.group(1) or "json" in s.group(1): continue
    open("/tmp/r30s.js","w").write(s.group(2))
    if subprocess.run(["node","--check","/tmp/r30s.js"]).returncode: ok=False
print("threelib_same",same,"syntax_ok",ok)
sys.exit(0 if same and ok else 1)
PY
for s in validate_arch_content.py audit/content/verify_content.py; do python3 $s >/tmp/r30-$(basename $s).log 2>&1; r=$?; echo "$s $r" >> $S; [ $r -ne 0 ] && fail=1; done
for s in r25-preedit r26-endless-difficulty r27-radar r28-features r28-final-score r28-phase1 r28-history r29-sentence-pacing r29-result-guard r29-scoring r30-ui-nav; do
  node audit/$s-verify.cjs >/tmp/r30-$s.log 2>&1; r=$?
  if [ $r -ne 0 ]; then node audit/$s-verify.cjs >/tmp/r30-$s-retry.log 2>&1; r2=$?; echo "$s $r retry=$r2" >> $S; [ $r2 -ne 0 ] && fail=1; else echo "$s 0" >> $S; fi
done
if [ $fail -eq 0 ]; then
  git add index.html audit/*.cjs audit/r30-* audit/codex-r30-ui.md review/r29-*.png
  git -c user.name=bca41258185-hash -c user.email=bca41258185-hash@users.noreply.github.com commit -q -m "R30: GPT-6.3 Astra UI/navigation redesign with bridge home, feature discovery cards, consistent breadcrumbs and guarded result exits" && echo "COMMIT $(git rev-parse --short HEAD)" >> $S
else echo "NOCOMMIT verification failed" >> $S; fi
echo ALLDONE >> $S
