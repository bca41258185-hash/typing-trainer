#!/usr/bin/env python3
"""Build the offline JavaScript content and pronunciation audit."""
import json
import re
from collections import defaultdict
from functools import cache
from pathlib import Path

from pypinyin import Style, lazy_pinyin, load_single_dict, pinyin
from pypinyin.constants import PINYIN_DICT
from pypinyin_dict.pinyin_data import cc_cedict, khanyupinyin, ktghz2013

HERE = Path(__file__).resolve().parent
REPO = HERE.parent.parent
TOPIC_IDS = (
    'arch', 'classics_world', 'classics_cn', 'science', 'history', 'geography',
    'math', 'life', 'business', 'chat', 'travel', 'tech',
    'daily_spoken', 'stocks', 'arena', 'exhibition',
)
FIELDS = ('words', 'sentences', 'passages')
HAN = re.compile(r'[㐀-鿿]')
BOPOMOFO = re.compile(r'[ㄅ-ㄩ]+[ˊˇˋ˙]?')
MAX_BYTES = 800_000


def read_json(path):
    return json.loads(path.read_text(encoding='utf-8'))


def js(value):
    return json.dumps(value, ensure_ascii=False, separators=(',', ':'))


def norm(reading):
    return reading[1:] + '˙' if reading.startswith('˙') else reading


@cache
def pronounce(text):
    return [norm(reading) for reading in lazy_pinyin(
        text, style=Style.BOPOMOFO, tone_sandhi=False,
        errors=lambda punctuation: [''] * len(punctuation),
    )]


def add_heteronyms(chars, taiwan):
    """Append candidates for auditing without changing the stock phrase analysis."""
    sources = (khanyupinyin.pinyin_dict, cc_cedict.pinyin_dict, ktghz2013.pinyin_dict)
    additions = {}
    for char in chars:
        cp = ord(char)
        candidates = PINYIN_DICT.get(cp, '').split(',')
        for source in sources:
            candidates.extend(source.get(cp, '').split(','))
        candidates.extend(taiwan.get(char, []))
        additions[cp] = ','.join(dict.fromkeys(filter(None, candidates)))
    load_single_dict(additions)
    return {
        char: {norm(reading) for reading in pinyin(char, style=Style.BOPOMOFO, heteronym=True)[0]}
        for char in chars
    }


def legacy_readings():
    html = (REPO / 'index.html').read_text(encoding='utf-8')
    block = re.search(r'const ZHUYIN_DICT\s*=\s*Object\.freeze\(\{(.*?)\}\);', html, re.S)
    if block is None:
        raise ValueError('Could not locate ZHUYIN_DICT in index.html')
    return dict(re.findall(r'([㐀-鿿])\s*:\s*"([^"]+)"', block[1]))


def build():
    topics = {}
    for topic_id in TOPIC_IDS:
        topic = read_json(HERE / 'topics' / f'{topic_id}.json')
        if topic.pop('id') != topic_id:
            raise ValueError(f'Wrong id in {topic_id}.json')
        topics[topic_id] = topic
    sectors = read_json(HERE / 'sectors.json')
    banks = {**topics, **{k: dict(v, name=k, passages=[]) for k,v in sectors.items()}}
    texts = list(dict.fromkeys(
        text for topic in banks.values() for field in FIELDS for text in topic[field]
    ))
    text_chars = set(HAN.findall(''.join(texts)))
    common_chars = (HERE / 'common_chars.txt').read_text(encoding='utf-8').strip()
    chars = list(dict.fromkeys([*common_chars, *sorted(text_chars)]))
    manual = read_json(HERE / 'manual_readings.json')
    char_fixes = manual.pop('__char__')
    defaults = {char: char_fixes.get(char, pronounce(char)[0]) for char in chars}
    invalid = {char: reading for char, reading in defaults.items() if not BOPOMOFO.fullmatch(reading)}
    if invalid:
        raise ValueError(f'Missing or malformed default readings: {invalid}')
    raw = {text: pronounce(text) for text in texts}
    final = {text: manual.get(text, raw[text]) for text in texts}
    overrides = {
        text: readings for text, readings in final.items()
        if readings != [defaults.get(char, '') for char in text]
    }
    groups = defaultdict(list)
    for char, reading in defaults.items():
        groups[reading].append(char)
    homophones = [''.join(group) for group in groups.values() if len(group) >= 2]
    lines = ['const ZHUYIN_GEN = {']
    lines.extend(','.join(f'{char}:{js(defaults[char])}' for char in chars[i:i + 8]) + ','
                 for i in range(0, len(chars), 8))
    lines += ['};', 'const HOMOPHONE_GEN = [']
    lines.extend(js(homophones[i:i + 8])[1:-1] + ','
                 for i in range(0, len(homophones), 8))
    lines += ['];', 'const READ_OVERRIDES = {']
    lines.extend(f'{js(text)}:{js(readings)},' for text, readings in overrides.items())
    lines += ['};', 'const TOPICS = {']
    for topic_id, topic in topics.items():
        lines += [f'{js(topic_id)}:{{"name":{js(topic["name"])},']
        for field in FIELDS:
            lines.append(f'{js(field)}:[')
            chunk = {'words': 12, 'sentences': 2, 'passages': 1}[field]
            lines.extend(js(topic[field][i:i + chunk])[1:-1] + ','
                         for i in range(0, len(topic[field]), chunk))
            lines.append('],')
        lines.append('},')
    lines.append('};')
    lines.append('const SECTOR_BANK = ' + js(sectors) + ';')
    # Remove trailing commas so the independent verifier can parse each declaration as JSON.
    output = re.sub(r',(?=\s*[}\]])', '', '\n'.join(lines) + '\n')
    size = len(output.encode('utf-8'))
    if size >= MAX_BYTES:
        raise ValueError(f'generated.js would exceed the {MAX_BYTES:,}-byte budget ({size:,} bytes)')

    heteronyms = add_heteronyms(chars, read_json(HERE / 'taiwan_heteronyms.json'))
    review = []
    for topic_id, topic in banks.items():
        for field in FIELDS:
            for text in topic[field]:
                for i, (char, reading) in enumerate(zip(text, final[text], strict=True)):
                    if len(heteronyms.get(char, ())) < 2:
                        continue
                    if char in '一不':
                        why = '本調，無變調'
                    elif reading != raw[text][i]:
                        if reading.endswith('˙'):
                            why = '詞語或語法助詞的輕聲'
                        elif raw[text][i] == pronounce(char)[0] and reading == defaults[char]:
                            why = '臺灣字音校訂'
                        else:
                            why = '依詞義、專名或古文語境校訂'
                    elif reading != defaults[char]:
                        why = '詞組辨音'
                    elif reading.endswith('˙'):
                        why = '詞語或語法助詞的輕聲'
                    else:
                        why = '依此處詞義採用預設音'
                    review.append(f'| {char} | {i + 1} | {topic_id} | {text} | {reading} | {why} |')
    old = legacy_readings()
    disagreements = [(c, r, defaults[c]) for c, r in old.items() if defaults[c] != r]
    report = [
        '# R33 Traditional Chinese content',
        '',
        '| Topic | Words | Sentences | Passages |',
        '| --- | ---: | ---: | ---: |',
        *(f'| {topic["name"]} | ' + ' | '.join(str(len(topic[f])) for f in FIELDS) + ' |'
          for topic in banks.values()),
        '| **Total** | ' + ' | '.join(f'**{sum(len(t[f]) for t in banks.values()):,}**' for f in FIELDS) + ' |',
        '',
        f'- Distinct Han characters in practice text: {len(text_chars):,}',
        f'- Characters in ZHUYIN_GEN: {len(defaults):,}',
        f'- Exact-tone homophone groups: {len(homophones):,}',
        f'- Context overrides: {len(overrides):,}',
        f'- generated.js: {size / 1000:.2f} KB ({size:,} bytes)',
        f'- Reviewed polyphone occurrences: {len(review):,}',
        '',
        '## Existing game dictionary',
        '',
        f'Compared all {len(old)} live ZHUYIN_DICT keys. '
        + ('See the outstanding differences below.' if disagreements else 'All live readings agree.'),
        '',
        '| Character | Existing | Generated | Resolution |',
        '| --- | --- | --- | --- |',
        *(f'| {c} | {before} | {after} | ' +
          ('Adopted the Taiwan Ministry of Education headword tone. '
           '[微 in the Concised Mandarin Chinese Dictionary]'
           '(https://dict.concised.moe.edu.tw/dictView.jsp?ID=43426).'
           if c == '微' else 'See the manual character readings.') + ' |'
          for c, before, after in disagreements),
        '',
        'The initial input listed 微 as ㄨㄟ. The generated dictionary uses ㄨㄟˊ, '
        'which is also the reading in the live file if it has been updated independently. '
        '[微 in the Concised Mandarin Chinese Dictionary]'
        '(https://dict.concised.moe.edu.tw/dictView.jsp?ID=43426).',
        '',
        '## Pronunciation and source notes',
        '',
        'The phrase baseline uses pypinyin BOPOMOFO with sandhi disabled. '
        'The audit includes dictionary candidates from three installed pypinyin-dict sources and '
        'the Taiwan and neutral-tone candidates in taiwan_heteronyms.json. '
        'The latter supplement stock pypinyin where it omits a documented reading. '
        'Homophones follow the common-character file order, with common characters first.',
        '',
        '- [Taiwan Ministry of Education Concised Mandarin Chinese Dictionary](https://dict.concised.moe.edu.tw/)',
        '- [Taiwan Ministry of Education Revised Mandarin Chinese Dictionary](https://dict.revised.moe.edu.tw/)',
        '- [論語](https://zh.wikisource.org/zh-hant/論語/全覽), [孟子](https://zh.wikisource.org/zh-hant/孟子), '
        '[道德經](https://zh.wikisource.org/zh-hant/道德經_(王弼本)), '
        '[唐詩三百首](https://zh.wikisource.org/zh-hant/唐詩三百首), '
        '[水調歌頭](https://zh.wikisource.org/zh-hant/水調歌頭_(明月幾時有)), '
        '[三字經](https://zh.wikisource.org/zh-hant/三字經_(王應麟)), [千字文](https://zh.wikisource.org/zh-hant/千字文)',
        '',
        '## Polyphone review',
        '',
        'Positions are one-based and count punctuation. Each occurrence has its own row.',
        '',
        '| 字 | 位置 | 主題 | 練習文字 | 注音 | 選音理由 |',
        '| --- | ---: | --- | --- | --- | --- |',
        *review,
        '',
    ]
    (HERE / 'generated.js').write_text(output, encoding='utf-8')
    (HERE / 'report.md').write_text('\n'.join(report), encoding='utf-8')
    print('\n'.join(report[2:report.index('## Existing game dictionary')]).rstrip())


if __name__ == '__main__':
    build()
