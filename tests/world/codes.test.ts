import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseSync } from 'vite';
import { Region, type RegionEvent } from '../../server/world/region';
import { initial } from '../../server/world/store';
import { speakers } from '../../src/i18n';
import sharedEnglish from '../../src/i18n/en';
import englishOpenWorld from '../../src/i18n/en/openWorld';
import sharedVietnamese from '../../src/i18n/vi';
import vietnameseOpenWorld from '../../src/i18n/vi/openWorld';
import { answered } from '../../src/net/account';
import { kept, reader, wordFrame } from '../../src/ui/words';
import { freshHero } from '../../src/world/build';
import { features, unlock } from '../../src/world/journey';
import type { Frame } from '../../src/world/protocol';
import { boatOf } from '../../src/world/runs';
import { say, spot, spoken, textOf, thing } from '../../src/world/say';
import { marks, places } from '../../src/world/shore';

type Lines = Record<string, string | { one?: string; other: string }>;
const english = { ...sharedEnglish, ...englishOpenWorld };
const vietnamese = { ...sharedVietnamese, ...vietnameseOpenWorld };
const books = { vi: vietnamese as Record<string, Lines>, en: english as Record<string, Lines> };
/** What the rules and the server may name. */
const spokenOf = ['dealings', 'dungeons', 'gate', 'glossary', 'hunts', 'lessons', 'lords', 'receipts', 'refusals', 'relics', 'rift', 'story', 'things', 'tidings'];
const sources = ['server/world', 'src/world', 'src/net'].flatMap((dir) =>
  readdirSync(dir).filter((name) => name.endsWith('.ts')).map((name) => dir + '/' + name),
);
/** The operator reads the hand-over, and the others are tables and plans of the pages. */
const unspoken = /\/(handover|agenda|deeds|story)\.ts$/;
type Node = { type: string; start: number; [part: string]: unknown };
type Import = { type: string; source?: { value: string }; specifiers?: { importKind?: string }[]; importKind?: string; exportKind?: string };
/** Every node of a source with the one around it. */
function* walk(node: unknown, around?: Node): Generator<[Node, Node | undefined]> {
  if (Array.isArray(node)) for (const n of node) yield* walk(n, around);
  else if (node && typeof node === 'object') {
    const n = node as Node;
    if (n.type) yield [n, around];
    for (const [part, inside] of Object.entries(n)) if (part !== 'type') yield* walk(inside, n.type ? n : around);
  }
}
const read = (file: string) => {
  const text = readFileSync(file, 'utf8');
  return { text, tree: parseSync(file, text).program };
};
const blanks = (phrase: Lines[string]) =>
  [...new Set(Object.values(typeof phrase === 'string' ? [phrase] : phrase).flatMap((s) => [...s!.matchAll(/\{(\w+)\}/g)].map((m) => m[1])))].sort();

describe('every code', () => {
  it('that the rules or the server write has its words in both languages, with the same blanks', () => {
    const code = new RegExp(`^(${spokenOf.join('|')})\\.([\\w-]+)$`),
      found = new Set<string>();
    for (const file of sources)
      for (const [n] of walk(read(file).tree)) if (n.type === 'Literal' && typeof n.value === 'string' && code.test(n.value)) found.add(n.value);
    expect(found.size).toBeGreaterThan(700);
    const missing = [...found].filter((c) => {
      const [, area, line] = code.exec(c)!;
      return !books.vi[area][line] || !books.en[area][line];
    });
    expect(missing).toEqual([]);
  });
  it('that the dictionaries hold is there in both, whoever writes it', () => {
    for (const area of spokenOf) {
      expect(Object.keys(books.en[area]).sort(), area).toEqual(Object.keys(books.vi[area]).sort());
      for (const [line, phrase] of Object.entries(books.vi[area])) {
        expect(textIn(phrase), area + '.' + line).toBeTruthy();
        expect(textIn(books.en[area][line]), area + '.' + line).toBeTruthy();
        expect(blanks(books.en[area][line]), area + '.' + line).toEqual(blanks(phrase));
      }
    }
  });
  it('goes out instead of a sentence, whatever is refused or told', () => {
    const letter = /[ăâđêôơưàáảãạằắẳẵặầấẩẫậèéẻẽẹềếểễệìíỉĩịòóỏõọồốổỗộờớởỡợùúủũụừứửữựỳýỷỹỵ]/i,
      speaks = /^(requireRule|RuleError|note|tell|notify|notice|refuse|refusal|wrong|halt|send|reply|emit)$/,
      field = /^(message|error|note|held|title|hint|notice)$/;
    const loose: string[] = [];
    for (const file of sources.filter((f) => !unspoken.test(f))) {
      const { text, tree } = read(file);
      for (const [n, around] of walk(tree)) {
        const said = n.type === 'Literal' && typeof n.value === 'string' ? n.value : n.type === 'TemplateElement' ? text.slice(n.start, n.end as number) : '';
        if (!letter.test(said) || !around) continue;
        const callee = (around.callee ?? {}) as { name?: string; property?: { name?: string } },
          key = (around.key ?? {}) as { name?: string };
        if (speaks.test(callee.name ?? callee.property?.name ?? '') || (around.type === 'Property' && field.test(key.name ?? '')))
          loose.push(file + ':' + text.slice(0, n.start).split('\n').length + ' ' + said);
      }
    }
    expect(loose).toEqual([]);
  });
});
it('asks for something in a lesson in no more letters than a phone held sideways shows', () => {
  const long: string[] = [];
  for (const file of ['server/world/scenes.ts', 'server/world/depth.ts'])
    for (const [n] of walk(read(file).tree)) {
      const [, line] = (n.type === 'Literal' && typeof n.value === 'string' && /^lessons\.(\w+)$/.exec(n.value)) || [];
      for (const key of line ? [line, line + '_fist', line + '_seal'] : [])
        for (const book of [books.en, books.vi]) {
          const text = textIn(book.lessons[key])?.replace('{family}', textIn(book.things.pierce)!);
          // Three lines of 224 pixels at 844 × 390, see `.rank__goal` in src/styles/field.css.
          if (text && text.length > 84) long.push(key + ': ' + text);
        }
    }
  expect(long).toEqual([]);
});
const textIn = (phrase: Lines[string] | undefined) => (typeof phrase === 'string' ? phrase : phrase?.other);

it('calls every place what the map calls it', () => {
  for (const area of ['shore', 'lake'] as const)
    for (const [id, { label }] of Object.entries(marks(area))) expect(textOf(spot(area, id)), area + '-' + id).toBe(label);
});

/** The hand of a page: what it sends and what it gets back. */
function shore() {
  const events: RegionEvent[] = [];
  const region = new Region({ area: 'shore', limit: 3, saved: null }, (m) => events.push(m));
  const place = { ...initial(), ...places.dummy };
  region.handle({ op: 'join', seats: [{ id: 'a', hero: freshHero('An'), receipt: '', place, epoch: '1', connected: true }] });
  let seq = 0;
  return (arg: string) => {
    const request = { op: 'action' as const, epoch: '1', arg, seq: ++seq, id: 'act-' + seq, version: 0 };
    region.handle({ op: 'action', id: 'a', request });
    return events.pop() as Extract<RegionEvent, { op: 'notice' }>;
  };
}
describe('a page and a server of two versions', () => {
  it('understand each other: the sentence goes with the code', () => {
    const act = shore();
    for (const arg of ['lantern', 'train', 'teleport:a', 'realm']) {
      const { op, message, said } = act(arg);
      expect(op, arg).toBe('notice');
      // A page from before the codes shows this and nothing else.
      expect(message, arg).toBe(textOf(said!));
      expect(message, arg).toMatch(/\p{L}/u);
      // What a page of today shows in the language that it is read in.
      expect(reader(speakers.vi, undefined)(kept(message, said)), arg).toBe(message);
      expect(reader(speakers.en, undefined)(kept(message, said)), arg).not.toBe(message);
      // The same page with a server from before the codes.
      expect(reader(speakers.en, undefined)(kept(message, undefined)), arg).toBe(message);
    }
  });
  it('do so at the entry too', () => {
    const { message, said } = spoken(say('gate.regionFull'));
    expect(answered(speakers.vi, message, said)).toBe(message);
    expect(answered(speakers.en, message, said)).toBe(english.gate.regionFull);
    expect(answered(speakers.en, message)).toBe(message);
    expect(answered(speakers.en, message, [{ code: 'gate.later' as 'gate.regionFull' }])).toBe(message);
    expect(answered(speakers.en, undefined)).toBe('');
  });
  it('and in the words of a frame, which the page and the canvas read', () => {
    const scene = {
      ...{ title: 'Đỡ và trả', hint: 'Đỡ chuẩn', pair: ['slash', 'crush'], marks: [{ x: 0, z: 0, label: 'Chỗ đứng', done: false }], acts: [['study:try', 'Tự thử']] },
      said: { title: [thing('body')], hint: [say('refusals.standAtDock')], marks: [thing('ward')], acts: [thing('breath')] },
    };
    const [boat, anchor] = [say('dungeons.boat'), say('dungeons.anchor')],
      room = { kind: 'palace', hint: 'Chuông sáng · Đứng sát neo và chém', marks: [boat, anchor].map((said) => ({ x: 0, z: 0, label: textOf(said), done: false })) };
    const frame = (over: object, run: object = room) => ({ petHint: 'Chim đèn', fallen: 'Cào', practice: { scene: { ...scene, ...over } }, run }) as unknown as Frame;
    const hero = freshHero('An');
    unlock(hero, [...features], 0);
    const coded = { ...room, marks: room.marks.map((m, i) => ({ ...m, said: [boat, anchor][i] })), said: { hint: [say('craft.bellBright')], foes: {} } };
    const now = Object.assign(frame({}, coded), { found: say('tidings.foxCamp', { place: spot('shore', 'camp0') }), fell: say('tidings.fellHusk') });
    wordFrame(now, reader(speakers.en, hero));
    expect(now.petHint).toMatch(/^Bamboo Fox · /);
    expect(now.fallen).toBe(english.tidings.fellHusk);
    expect(now.practice!.scene).toMatchObject({ title: english.things.body, hint: english.refusals.standAtDock, marks: [{ label: english.things.ward }], acts: [['study:try', english.things.breath]] });
    expect(now.run).toMatchObject({ hint: english.craft.bellBright, marks: [{ label: 'Boat' }, { label: 'Anchor' }] });
    // The page draws it as the boat in every language, and with every server.
    expect(boatOf(now.run!.marks)?.label).toBe('Boat');
    const before = frame({ said: undefined });
    wordFrame(before, reader(speakers.en, hero));
    expect(before.run).toMatchObject(room);
    expect(boatOf(before.run!.marks)?.label).toBe('Thuyền');
    expect(before).toMatchObject({ petHint: 'Chim đèn', fallen: 'Cào', practice: { scene: { title: 'Đỡ và trả', marks: [{ label: 'Chỗ đứng' }], acts: [['study:try', 'Tự thử']] } } });
  });
});
it('the first page does not carry the sentences of the open world', () => {
  const reached = new Map<string, string>([['src/main.tsx', '']]);
  for (const [file] of reached)
    for (const { type, source, specifiers, importKind, exportKind } of read(file).tree.body as unknown as Import[]) {
      const at = /^(Import|ExportNamed|ExportAll)Declaration$/.test(type) && source?.value.startsWith('.') && join(file, '..', source.value);
      // Types are gone before anything is loaded, and what is fetched later is not read here.
      if (!at || [importKind, exportKind].includes('type') || (specifiers?.length && specifiers.every((s) => s.importKind === 'type'))) continue;
      const found = ['', '.ts', '.tsx', '/index.ts', '/index.tsx'].map((end) => (at + end).replaceAll('\\', '/')).find((name) => /\.tsx?$/.test(name) && existsSync(name));
      if (found && !reached.has(found)) reached.set(found, file);
    }
  const way: string[] = [];
  for (let at = reached.has('src/world/say.ts') ? 'src/world/say.ts' : ''; at; at = reached.get(at)!) way.push(at);
  expect(way).toEqual([]);
  expect(reached.size).toBeGreaterThan(100);
});
