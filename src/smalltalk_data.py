"""Sprechen Teil 2 (Smalltalk): the 104 exam topics, each as a talk of four long turns with a Russian translation.

smalltalk/openers.txt   n|opening line of the colleague (German)|Russian
smalltalk/01.txt …      '#n title', then four pairs 'German line' / '= Russian'.
smalltalk/partner.txt   n|objection of the virtual partner. It must make sense whatever the learner said,
                        so it never refers to words from the sample answer.
smalltalk/<lang>/*.txt  the other interface languages: '#n', then five lines (opening line, turns 1 to 4;
                        turn 1 without the opening line, which is put in front of it here).
Turns: A opens and gives an opinion (the opening line is put in front of it), B answers with an own opinion,
A objects, B concludes. A is read by a female voice, B by a male one.

The translations are not part of data.js: build() writes assets/tr/<lang>.json, one file per interface language
(German is the original), {topic id: [opening line, turn 1, turn 2, turn 3, turn 4]}.
"""
import glob
import json
import os
import re

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'smalltalk')
OUT = os.path.join(ROOT, '..', '..', 'assets', 'tr')
SPEAKERS = ('A', 'B', 'A', 'B')
OTHER_LANGS = ('en', 'fr', 'tr', 'ar', 'it', 'uk')


def _lines(path):
    with open(path, encoding='utf-8') as f:
        return [l.strip() for l in f.read().split('\n') if l.strip()]


def _topics():
    out = {}
    for path in sorted(glob.glob(os.path.join(ROOT, '[0-9][0-9].txt'))):
        cur = None
        for line in _lines(path):
            head = re.match(r'^#(\d+)\s+(.+)$', line)
            if head:
                n = int(head.group(1))
                assert n not in out, 'Smalltalk topic %d is written twice (%s)' % (n, path)
                cur = out[n] = {'title': head.group(2), 'lines': []}
            else:
                assert cur is not None, 'text before the first topic in ' + path
                cur['lines'].append(line)
    return out


def _translation(lang, numbers):
    """{n: [opening line, four turns]} of one language written in smalltalk/<lang>/."""
    out = {}
    for path in sorted(glob.glob(os.path.join(ROOT, lang, '*.txt'))):
        cur = None
        for line in _lines(path):
            head = re.match(r'^#(\d+)$', line)
            if head:
                n = int(head.group(1))
                assert n not in out, '%s: topic %d is translated twice (%s)' % (lang, n, path)
                cur = out[n] = []
            else:
                assert cur is not None, 'text before the first topic in ' + path
                cur.append(line)
    assert sorted(out) == numbers, '%s: topics without a translation: %s' % (lang, sorted(set(numbers) ^ set(out)))
    short = [n for n, lines in out.items() if len(lines) != 5]
    assert not short, '%s: topics need the opening line and four turns: %s' % (lang, short)
    return {n: [o, o + ' ' + first] + rest for n, (o, first, *rest) in out.items()}


def _write(lang, texts):
    os.makedirs(OUT, exist_ok=True)
    with open(os.path.join(OUT, lang + '.json'), 'w', encoding='utf-8') as f:
        json.dump({'SP2-T%d' % n: texts[n] for n in sorted(texts)}, f, ensure_ascii=False, separators=(',', ':'))


def build():
    openers = {}
    for line in _lines(os.path.join(ROOT, 'openers.txt')):
        n, de, ru = line.split('|')
        openers[int(n)] = (de, ru)
    topics = _topics()
    assert sorted(topics) == sorted(openers), 'topics without a talk or without an opening line: %s' % (set(topics) ^ set(openers))
    counters = {int(n): text for n, text in (line.split('|') for line in _lines(os.path.join(ROOT, 'partner.txt')))}
    assert sorted(counters) == sorted(openers), 'topics without an objection of the partner: %s' % (set(counters) ^ set(openers))
    out, russian = [], {}
    for n in sorted(openers):
        t, (opening, opening_ru) = topics[n], openers[n]
        lines = t['lines']
        assert len(lines) == 8, 'Smalltalk topic %d needs four turns with translations' % n
        # 'SP2-T…': results saved for the earlier ten topics (SP2-1…10) must not show up on these
        tid, model, ru_texts = 'SP2-T%d' % n, [], [opening_ru]
        for i, who in enumerate(SPEAKERS):
            de, ru = lines[2 * i], lines[2 * i + 1]
            assert ru.startswith('= ') and not de.startswith('='), 'Smalltalk topic %d, turn %d' % (n, i + 1)
            ru = ru[2:]
            if i == 0:
                de, ru = opening + ' ' + de, opening_ru + ' ' + ru
            ru_texts.append(ru)
            model.append({'who': who, 't': de, 'g': 'f' if who == 'A' else 'm', 'tr': [tid, i + 1]})
        russian[n] = ru_texts
        out.append({'n': n, 'id': tid, 'title': t['title'], 'situation': opening, 'model': model, 'counter': counters[n]})
    _write('ru', russian)
    for lang in OTHER_LANGS:
        _write(lang, _translation(lang, sorted(openers)))
    return out
