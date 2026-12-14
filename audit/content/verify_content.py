#!/usr/bin/env python3
"""Independently verify all JS declarations, source data and pypinyin readings."""
from collections import defaultdict
from functools import cache
from pathlib import Path
import json
import re
import sys

from pypinyin import Style, load_single_dict, pinyin
from pypinyin.constants import PINYIN_DICT
from pypinyin_dict.pinyin_data import cc_cedict, khanyupinyin, ktghz2013

HERE = Path(__file__).resolve().parent
REPO = HERE.parent.parent
NAMES = {
    'arch': '建築', 'classics_world': '世界名著', 'classics_cn': '中國古典',
    'science': '自然科學', 'history': '歷史', 'geography': '地理', 'math': '數學',
    'life': '生活場景（餐廳、購物、交通、看病）',
    'business': '商務（會議、email、報價）', 'chat': '日常聊天',
    'travel': '旅遊', 'tech': '科技',
    'daily_spoken': '日常口語詞語', 'stocks': '熱門台股美股',
    'arena': '傳說對決', 'exhibition': '展場企劃',
}
HAN = re.compile(r'[\u3400-\u4dbf\u4e00-\u9fff]')
ZHUYIN = re.compile(r'[ㄅ-ㄩ]+[ˊˇˋ˙]?')
PUNCTUATION = frozenset('，。？！、；：「」《》')
ENDINGS = frozenset('。？！')
LIMITS = {'words': (2, 4, 90), 'sentences': (14, 40, 36), 'passages': (70, 150, 4)}
NEW_WORD_LIMITS = {
    'daily_spoken': (2, 4, 80), 'stocks': (2, 14, 70),
    'arena': (1, 6, 40), 'exhibition': (2, 8, 80),
}
EXPECTED_DECLS = ('ZHUYIN_GEN', 'HOMOPHONE_GEN', 'READ_OVERRIDES', 'TOPICS', 'SECTOR_BANK')


def unique_object(pairs):
    result = {}
    for key, value in pairs:
        if key in result:
            raise ValueError(f'Duplicate object key: {key}')
        result[key] = value
    return result


def parse_json(source):
    return json.loads(source, object_pairs_hook=unique_object)


def read_json(path):
    return parse_json(path.read_text(encoding='utf-8'))


def read_generated():
    source = (HERE / 'generated.js').read_text(encoding='utf-8')
    declarations = list(re.finditer(r'^const (\w+) = ([\s\S]*?);\n', source, re.M))
    if tuple(m[1] for m in declarations) != EXPECTED_DECLS or ''.join(
        m[0] for m in declarations
    ) != source:
        raise ValueError('Unexpected JavaScript declarations')
    values = []
    for declaration in declarations:
        payload = declaration[2]
        if declaration[1] == 'ZHUYIN_GEN':
            payload = re.sub(r'([\u3400-\u4dbf\u4e00-\u9fff]):', r'"\1":', payload)
        values.append(parse_json(payload))
    return values


@cache
def phrase(text):
    # Split punctuation ourselves to ensure pypinyin never treats it as a syllable.
    results = []
    for part in re.findall(r'[\u3400-\u4dbf\u4e00-\u9fff]+|.', text):
        if not HAN.fullmatch(part[0]):
            results.append('')
            continue
        rows = pinyin(part, style=Style.BOPOMOFO, heteronym=False)
        results.extend(normalize(row[0]) for row in rows)
    return results


def normalize(syllable):
    if syllable[:1] == '˙':
        return syllable[1:] + syllable[0]
    return syllable


def verify():
    errors = []

    def check(condition, message):
        if not condition:
            errors.append(message)
        return condition

    defaults, homophones, overrides, generated_topics, generated_sectors = read_generated()
    chars = (HERE / 'common_chars.txt').read_text(encoding='utf-8').removesuffix('\n')
    common = set(chars)
    check(len(common) == len(chars) and len(chars) >= 700, 'Invalid common character count or duplicates')
    check(all(HAN.fullmatch(c) for c in chars), 'common_chars.txt contains a non-Han character')
    manual = read_json(HERE / 'manual_readings.json')
    manual_chars = manual.pop('__char__')
    supplements = read_json(HERE / 'taiwan_heteronyms.json')
    all_texts = set()
    source_topics = {}
    topic_files = {p.stem for p in (HERE / 'topics').glob('*.json')}
    check(topic_files == set(NAMES), 'Topic files do not match the required IDs')

    for ident, name in NAMES.items():
        topic = read_json(HERE / 'topics' / f'{ident}.json')
        check(topic.pop('id') == ident, f'{ident}: wrong ID')
        check(topic.get('name') == name and set(topic) == {'name', *LIMITS}, f'{ident}: wrong schema or name')
        source_topics[ident] = topic
        seen = set()
        for field, (min_length, max_length, minimum) in LIMITS.items():
            if ident in NEW_WORD_LIMITS:
                min_length, max_length, minimum = {
                    'words': NEW_WORD_LIMITS[ident], 'sentences': (14, 40, 6),
                    'passages': (60, 150, 3),
                }[field]
            items = topic[field]
            if not check(isinstance(items, list), f'{ident}: {field} must be an array'):
                continue
            minimum = 101 if ident == 'arch' and field == 'words' else minimum
            if field != 'passages':
                minimum = max(minimum, 200 if field=='words' else 100)
                check(len({''.join(HAN.findall(t)) for t in items}) == len(items), f'{ident}: normalized duplicates')
            check(len(items) >= minimum, f'{ident}: {field} needs at least {minimum} entries')
            for text in items:
                if not check(isinstance(text, str), f'{ident}: non-string practice item'):
                    continue
                check(text not in seen, f'{ident}: duplicate {text}')
                seen.add(text)
                check(min_length <= len(text) <= max_length, f'{ident}: length {len(text)}: {text}')
                check(all(HAN.fullmatch(c) or (field != 'words' and c in PUNCTUATION) for c in text),
                      f'{ident}: disallowed character in {text}')
                if field != 'words':
                    check(text[-1:] in ENDINGS, f'{ident}: missing terminal punctuation: {text}')
                if field == 'passages':
                    count = sum(c in ENDINGS for c in text)
                    check(3 <= count <= 5, f'{ident}: passage contains {count} sentences: {text}')
        all_texts.update(seen)
    check(generated_topics == source_topics, 'Generated TOPICS differs from authored inputs')

    sectors = read_json(HERE / 'sectors.json')
    original = read_json(REPO / 'arch-content.json')
    check(list(original) == list(sectors) and sectors == generated_sectors, 'Sector bank mismatch')
    for ident, sector in sectors.items():
        check(set(sector) == {'words','sentences'}, f'{ident}: wrong schema')
        for field, minimum, pattern in [('words',200,r'[㐀-鿿]{2,4}'),('sentences',100,r'[㐀-鿿，]{19,39}。')]:
            items = sector[field]
            check(len(items)>=minimum and all(re.fullmatch(pattern,t) for t in items), f'{ident}: invalid {field}')
            combined = items + (original[ident] if field=='sentences' else [])
            check(len({re.sub(r'[\s，。？！、；：「」《》]', '', t) for t in combined})==len(combined), f'{ident}: duplicates')
            all_texts.update(items)
    world = source_topics['classics_world']
    originals = (HERE / 'classics_world_originals.txt').read_text(encoding='utf-8').splitlines()
    check(bool(originals) and 'are original descriptions' in originals[0] and 'No modern translation' in originals[0],
          'World classics sidecar lacks the original-authorship declaration')
    tagged = defaultdict(list)
    for line in originals[2:]:
        parts = line.split('\t')
        if check(len(parts) == 3, f'Malformed world classics marker row: {line}'):
            section, marker, text = parts
            check(section in ('sentence', 'passage') and len(marker) >= 2 and marker in text and
                  all(HAN.fullmatch(c) for c in marker), f'Invalid world classics marker: {line}')
            tagged[section].append(text)
    for section in ('sentence', 'passage'):
        check(tagged[section] == world[section + 's'], f'Missing or extra world classics {section} tags')

    for ident, topic in source_topics.items():
        check(all(14 <= len(t) <= 18 for t in topic['sentences']), f'{ident}: invalid fleet sentence length')
    text_chars = set(HAN.findall(''.join(all_texts)))
    legacy_html = (REPO / 'index.html').read_text(encoding='utf-8')
    check((HERE / 'generated.js').read_text(encoding='utf-8') in legacy_html,
          'Embedded dictionary, homophones or question banks differ from generated.js')
    check(f'const COMMON_HAN_SOURCE = "{chars}"' in legacy_html, 'Embedded common character order mismatch')
    legacy_block = legacy_html.split('const ZHUYIN_DICT', 1)[1].split('});', 1)[0]
    legacy = dict(re.findall(r'([㐀-鿿])\s*:\s*"([^"]+)"', legacy_block))
    mothership = (REPO / 'arch-content.json').read_text(encoding='utf-8')
    required = text_chars | set(legacy) | set(HAN.findall(mothership))
    check(required <= common, f'Missing required common chars: {"".join(sorted(required - common))}')
    check(set(defaults) == (common | text_chars), 'ZHUYIN_GEN character coverage differs from the inputs')
    check(set(manual_chars) <= common, 'Unused manual character reading')
    check(set(manual) <= all_texts, 'Unused manual context reading')
    check(set(supplements) <= common, 'Unused Taiwan heteronym character')
    check(set(overrides) <= all_texts, 'Unused generated context override')

    baseline_by_text = {text: phrase(text) for text in all_texts}
    baseline_by_char = {char: phrase(char)[0] for char in defaults}
    missing_legacy = {c: (r, defaults.get(c)) for c, r in legacy.items() if r != defaults.get(c)}
    check(not missing_legacy or missing_legacy == {'微': ('ㄨㄟ', 'ㄨㄟˊ')},
          f'Undocumented changes to the game dictionary: {missing_legacy}')

    # Extend the local heteronym candidate list with independent lexicon data.
    lexicon = {}
    for c in defaults:
        cp = ord(c)
        combined = [PINYIN_DICT.get(cp, ''), khanyupinyin.pinyin_dict.get(cp, ''),
                    cc_cedict.pinyin_dict.get(cp, ''), ktghz2013.pinyin_dict.get(cp, ''),
                    *supplements.get(c, [])]
        lexicon[cp] = ','.join(entry for entry in combined if entry)
    load_single_dict(lexicon)
    candidates = {
        c: {normalize(r) for r in pinyin(c, style=Style.BOPOMOFO, heteronym=True)[0]}
        for c in defaults
    }
    for char, actual in defaults.items():
        expected = manual_chars.get(char, baseline_by_char[char])
        check(actual == expected, f'{char}: expected default {expected}, got {actual}')
        check(bool(ZHUYIN.fullmatch(actual)), f'{char}: malformed default {actual}')
        check(actual in candidates[char], f'{char}: default {actual} absent from pypinyin heteronyms')
    check(defaults.get('一') == 'ㄧ' and defaults.get('不') == 'ㄅㄨˋ', 'Incorrect default tone for 一 or 不')

    ranked_homophones = defaultdict(str)
    for char in chars:
        ranked_homophones[defaults[char]] += char
    check(homophones == [g for g in ranked_homophones.values() if len(g) > 1],
          'HOMOPHONE_GEN does not match the exact-tone groups in common-character order')

    for text in sorted(all_texts):
        positional_defaults = [defaults.get(char, '') for char in text]
        expected = manual.get(text, baseline_by_text[text])
        actual = overrides.get(text, positional_defaults)
        check((text in overrides) == (expected != positional_defaults), f'{text}: missing or redundant override')
        if not check(isinstance(actual, list) and len(actual) == len(text), f'{text}: incorrect reading count'):
            continue
        check(actual == expected, f'{text}: phrase/manual disagreement. Expected {expected}, got {actual}')
        for index, (char, reading) in enumerate(zip(text, actual), 1):
            where = f'{text} [{index}, {char}]'
            if char in PUNCTUATION:
                check(reading == '', f'{where}: punctuation reading must be empty')
            else:
                check(char in defaults and bool(ZHUYIN.fullmatch(reading)), f'{where}: malformed reading {reading}')
                check(reading in candidates.get(char, ()), f'{where}: {reading} absent from pypinyin heteronyms')
                if char in ('一', '不'):
                    check(reading == defaults[char], f'{where}: sandhi is present')

    if errors:
        for error in errors:
            print(f'ERROR {error}', file=sys.stderr)
        print(f'FAIL — {len(errors)} errors', file=sys.stderr)
        return 1
    print(f'PASS — {len(source_topics)} topics, {len(all_texts):,} distinct practice items, '
          f'{len(defaults):,} characters, {len(overrides):,} overrides, zero disagreements')
    return 0


if __name__ == '__main__':
    try:
        sys.exit(verify())
    except (OSError, ValueError, TypeError, KeyError, IndexError) as error:
        print(f'ERROR {error}', file=sys.stderr)
        sys.exit(1)
