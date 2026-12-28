/**
 * Finds the text that a source file says to the player by itself instead of taking it from the dictionaries. It goes by
 * where a string stands: what is laid out on the page or read out counts as soon as there is a word in it. Anywhere else
 * a string has to look like a sentence or a name, so that keys, classes and code are left alone.
 */
import { parseSync } from 'vite';

export interface Spoken {
  /** Where it begins in the file. */
  at: number;
  text: string;
}
interface Node {
  type: string;
  start: number;
  [key: string]: unknown;
}

/** Attributes that are read out or shown. */
const TOLD = /^(aria-(label|description|valuetext|roledescription|placeholder)|title|placeholder|alt|label|hint)$/;
/** Attributes that nobody reads. Others, such as `cancel`, may carry text to where it is shown. */
const SILENT = /^(className|id|key|type|role|style|lang|href|src|d|transform|points|viewBox|fill|stroke|autoComplete|inputMode|data-.*|aria-.*|on[A-Z].*)$/;
/** Elements that hold the name of a key. */
const KEYS = /^(Key|KeyHint|ActionHint|PadKey|kbd|style)$/;
const KEY_CODE = /^(Escape|Enter|Tab|Space|Backspace|Delete|Insert|Home|End|Page(Up|Down)|Arrow[A-Z]\w+|(Key|Digit|Numpad|Shift|Control|Alt|Meta)\w*|Backquote|Esc)$/;
/** Calls whose strings are for the machine or for whoever mends it. */
const MACHINE = /^(Error|TypeError|RangeError|assert|requireRule|fetch|matchMedia|getContext|includes|startsWith|endsWith|indexOf|split|replace|replaceAll|match|test|has|get|set|getItem|setItem|removeItem|querySelector|querySelectorAll|closest|matches|getElementById|getAttribute|setAttribute|createElement|addEventListener|removeEventListener|getExtension|RegExp|URL|Event|KeyboardEvent|CustomEvent)$/;
const NEVER = new Set(['ImportDeclaration', 'ExportAllDeclaration', 'ImportExpression', 'TSLiteralType', 'TSImportType', 'TSEnumDeclaration', 'TSModuleDeclaration']);

const VIETNAMESE = /(?![×÷])[À-ɏḀ-ỿ]/;
/** A word that is more than the name of a key. */
const hasWord = (text: string) => /\p{L}{2,}/u.test(text.replace(/\b(Esc|Enter|Tab|Space|F\d+)\b/g, ''));
/** `Slow finish`, but not `slowFinish`, `slow-finish` or `SLOW`, nor a shader with a remark in it. */
const looksSpoken = (text: string) => (VIETNAMESE.test(text) || (/^\W*[A-Z][a-z']+([\s.,:!?)]|$)/.test(text) && !KEY_CODE.test(text.trim()))) && !/[;{]\s*\n/.test(text);

/** `three more marks` or `${n} waves left`, but not a list of classes with a `--` in it, a font, a query or a selector. */
const looksMurmured = (text: string) => /\S\s+\S/.test(text) && /\p{L}{3}/u.test(text) && !/--|__|["{}<>=;#$|\\_/]|\dpx|\w\(|:\S|^\s*(\([\w-]+:|\.\w)/.test(text);

const isNode = (value: unknown): value is Node => typeof value === 'object' && value !== null && typeof (value as Node).type === 'string';
const nameOf = (node: unknown): string => {
  if (!isNode(node)) return '';
  if (node.type === 'MemberExpression') return nameOf(node.property);
  return typeof node.name === 'string' ? node.name : nameOf(node.name);
};

export function spokenIn(file: string, source: string): Spoken[] {
  const { program, errors } = parseSync(file, source, { lang: file.endsWith('x') ? 'tsx' : 'ts' });
  if (errors.length > 0) throw new Error(`${file}: ${errors[0].message}`);
  // Two words in lower case are the name of a mesh there, and no text.
  const mayBeSaid = file.startsWith('src/render/') ? looksSpoken : (text: string) => looksSpoken(text) || looksMurmured(text);
  const found: Spoken[] = [];
  const say = (node: Node, text: string) => found.push({ at: node.start, text: text.trim().replace(/\s+/g, ' ') });

  /** `shown`: whatever this comes to is what the player gets. */
  function visit(node: Node, shown: boolean): void {
    const { type } = node;
    if (NEVER.has(type)) return;
    if (type === 'JSXText' || (type === 'Literal' && typeof node.value === 'string')) {
      const text = node.value as string;
      if (type === 'JSXText' || shown ? hasWord(text) : mayBeSaid(text)) say(node, text);
      return;
    }
    if (type === 'TemplateLiteral') {
      const text = (node.quasis as { value: { cooked: string } }[]).map(({ value }) => value.cooked).join('…');
      if (shown ? hasWord(text) : mayBeSaid(text)) say(node, text);
      return each(node.expressions, shown);
    }
    if (type === 'TaggedTemplateExpression') return;
    if (type === 'JSXElement') {
      const opening = node.openingElement as Node;
      each(opening.attributes, false);
      if (!KEYS.test(nameOf(opening.name))) each(node.children, true);
      return;
    }
    if (type === 'JSXAttribute') {
      const name = nameOf(node.name);
      if (TOLD.test(name)) each([node.value], true);
      else if (!SILENT.test(name)) each([node.value], false);
      return;
    }
    if (type === 'CallExpression' || type === 'NewExpression') {
      const callee = node.callee as Node;
      const machine = MACHINE.test(nameOf(callee)) || (callee.type === 'MemberExpression' && nameOf(callee.object) === 'console');
      each([callee], false);
      return each(node.arguments, false, machine);
    }
    if (type === 'BinaryExpression') return node.operator === '+' ? each([node.left, node.right], shown) : each([node.left, node.right], false, true);
    if (type === 'ConditionalExpression') return each([node.test], false), each([node.consequent, node.alternate], shown);
    if (type === 'LogicalExpression') return each([node.left], shown && node.operator !== '&&'), each([node.right], shown);
    if (type === 'SwitchCase') return each(node.consequent, false);
    if (type === 'MemberExpression') return each([node.object, node.property], false, true);
    if (type === 'Property' || type === 'PropertyDefinition') return each([node.value], false);
    const through = type === 'JSXExpressionContainer' || type === 'JSXFragment' || type === 'ParenthesizedExpression' || type.startsWith('TS');
    for (const [key, value] of Object.entries(node)) if (key !== 'type') each(Array.isArray(value) ? value : [value], shown && through);
  }
  /** `machine`: a string right here is not for the player, but there may be some further down. */
  function each(nodes: unknown, shown: boolean, machine = false): void {
    for (const node of nodes as unknown[]) if (isNode(node) && !(machine && (node.type === 'Literal' || node.type === 'TemplateLiteral'))) visit(node, shown);
  }
  visit(program as unknown as Node, false);
  return found;
}
