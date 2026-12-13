#!/bin/bash
cd /workspace/typing-trainer-sky
export BASE="${BASE:-http://127.0.0.1:8769/index.html}"  # serve this worktree: python3 -m http.server 8769 --bind 127.0.0.1 -d /workspace/typing-trainer-sky
S=/tmp/r32-sum.txt; : > $S; fail=0
python3 - <<'PY' >> $S 2>&1 || fail=1
import re,hashlib,subprocess,sys
t=open("index.html",encoding="utf-8").read()
m=re.search(r'<script id="three-lib"[^>]*>.*?<\/script>',t,re.S)
same=hashlib.sha256(m.group(0).encode()).hexdigest()=="ee1dee8f006aab2614df687df0968337b2d3a699413536f79717a84f4829e973"
ok=True
for s in re.finditer(r'<script(?![^>]*three-lib)([^>]*)>(.*?)<\/script>',t,re.S):
    if "src=" in s.group(1) or "json" in s.group(1): continue
    open("/tmp/r32s.js","w").write(s.group(2))
    if subprocess.run(["node","--check","/tmp/r32s.js"]).returncode: ok=False
ext=re.findall(r'(?:src|href)=["\']https?://',t)
print("threelib_same",same,"syntax_ok",ok,"ext_refs",len(ext))
sys.exit(0 if same and ok else 1)
PY
python3 /workspace/typing-trainer/validate_arch_content.py /workspace/typing-trainer-sky/arch-content.json >/tmp/r32-validate.log 2>&1; r=$?; echo "validate_arch_content.py $r" >> $S; [ $r -ne 0 ] && fail=1
for s in audit/content/verify_content.py; do python3 $s >/tmp/r32-$(basename $s).log 2>&1; r=$?; echo "$s $r" >> $S; [ $r -ne 0 ] && fail=1; done
for s in r25-preedit r26-endless-difficulty r27-radar r28-features r28-final-score r28-phase1 r28-history r29-sentence-pacing r29-result-guard r29-scoring r30-ui-nav r31-visual r32-sky; do
  node audit/$s-verify.cjs >/tmp/r32-$s.log 2>&1; r=$?
  if [ $r -ne 0 ]; then node audit/$s-verify.cjs >/tmp/r32-$s-retry.log 2>&1; r2=$?; echo "$s $r retry=$r2" >> $S; [ $r2 -ne 0 ] && fail=1; else echo "$s 0" >> $S; fi
done
node audit/r32-shots.cjs >/tmp/r32-shots.log 2>&1; echo "shots $?" >> $S; git checkout -- review/r25* review/r26* review/r27* review/r28* review/r29* review/r30* review/r31* 2>/dev/null
echo "FAIL=$fail" >> $S; echo ALLDONE >> $S
