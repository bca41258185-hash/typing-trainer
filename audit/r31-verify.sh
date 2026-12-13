#!/bin/bash
cd /workspace/typing-trainer
S=/tmp/r31-sum.txt; : > $S; fail=0
python3 - <<'PY' >> $S 2>&1 || fail=1
import re,hashlib,subprocess,sys
t=open("index.html",encoding="utf-8").read()
m=re.search(r'<script id="three-lib"[^>]*>.*?<\/script>',t,re.S)
same=hashlib.sha256(m.group(0).encode()).hexdigest()=="ee1dee8f006aab2614df687df0968337b2d3a699413536f79717a84f4829e973"
ok=True
for s in re.finditer(r'<script(?![^>]*three-lib)([^>]*)>(.*?)<\/script>',t,re.S):
    if "src=" in s.group(1) or "json" in s.group(1): continue
    open("/tmp/r31s.js","w").write(s.group(2))
    if subprocess.run(["node","--check","/tmp/r31s.js"]).returncode: ok=False
ext=re.findall(r'(?:src|href)=["\']https?://',t)
print("threelib_same",same,"syntax_ok",ok,"ext_refs",len(ext))
sys.exit(0 if same and ok else 1)
PY
for s in validate_arch_content.py audit/content/verify_content.py; do python3 $s >/tmp/r31-$(basename $s).log 2>&1; r=$?; echo "$s $r" >> $S; [ $r -ne 0 ] && fail=1; done
for s in r25-preedit r26-endless-difficulty r27-radar r28-features r28-final-score r28-phase1 r28-history r29-sentence-pacing r29-result-guard r29-scoring r30-ui-nav r31-visual; do
  node audit/$s-verify.cjs >/tmp/r31-$s.log 2>&1; r=$?
  if [ $r -ne 0 ]; then node audit/$s-verify.cjs >/tmp/r31-$s-retry.log 2>&1; r2=$?; echo "$s $r retry=$r2" >> $S; [ $r2 -ne 0 ] && fail=1; else echo "$s 0" >> $S; fi
done
node audit/r31-shots.cjs >/tmp/r31-shots.log 2>&1; echo "shots $?" >> $S
echo "FAIL=$fail" >> $S; echo ALLDONE >> $S
