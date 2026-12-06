#!/usr/bin/env python3
"""Refresh the inline R24 content from the checked-in generator output."""

from pathlib import Path
import re

ROOT = Path(__file__).resolve().parents[1]
BEGIN = b'/* R24:CONTENT:BEGIN */'
END = b'/* R24:CONTENT:END */'

generated = (ROOT / 'audit/content/generated.js').read_bytes()
# The generator emits common characters first. Avoid embedding them twice when
# they already make up the entire dictionary, but allow future additions.
common = (ROOT / 'audit/content/common_chars.txt').read_text().strip()
dictionary = generated.split(b'\n};', 1)[0].decode()
keys = ''.join(re.findall(r'([^\x00-\x7f]):"', dictionary))
if keys != common:
    generated += f'const COMMON_HAN_SOURCE = "{common}";\n'.encode()
else:
    generated += b'const COMMON_HAN_SOURCE = Object.keys(ZHUYIN_GEN);\n'

index = ROOT / 'index.html'
source = index.read_bytes()
before, begin, remaining = source.partition(BEGIN)
_, end, after = remaining.partition(END)
if not begin or not end or BEGIN in after or END in after:
    raise SystemExit('Expected exactly one R24 content block in index.html')
index.write_bytes(before + BEGIN + b'\n' + generated + END + after)
