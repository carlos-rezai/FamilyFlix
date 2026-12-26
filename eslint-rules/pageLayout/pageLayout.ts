import type { Rule } from 'eslint';

/**
 * `familyflix/page-layout`: keeps every screen on the one **Page column**. It
 * reads the CSS in styled-components' templates, one declaration at a time, and
 * reports a page width, a centred column, a hero's top, a dialog's width or a
 * vertical scroller spelled by hand. `PageColumn` alone may set the first two.
 *
 * ESLint loads this file through Node's own type stripping, so it holds only
 * syntax that can be erased, and imports nothing at runtime.
 */

type TaggedTemplate = Parameters<
  NonNullable<Rule.NodeListener['TaggedTemplateExpression']>
>[0];

type MessageId =
  | 'pageWidth'
  | 'autoMargin'
  | 'heroPadding'
  | 'dialogWidth'
  | 'gutter';

/** One declaration, its value as the source spells it, expressions and all. */
interface Declaration {
  property: string;
  value: string;
  /** Where the property starts in the text it was read from. */
  start: number;
}

const PAGE_COLUMN = 'src/primitives/PageColumn/PageColumn.styles.ts';

/** What the tag of a template holding CSS starts with. */
const CSS_TAGS = ['styled', 'css', 'createGlobalStyle'];

/** The name a tag starts with: `styled` in `styled(Base).attrs({})`. */
function tagName(tag: TaggedTemplate['tag']): string | undefined {
  let node: TaggedTemplate['tag'] | { type: 'Super' } = tag;
  while (node.type === 'MemberExpression' || node.type === 'CallExpression') {
    node = node.type === 'MemberExpression' ? node.object : node.callee;
  }
  return node.type === 'Identifier' ? node.name : undefined;
}

/**
 * The declarations of each block of a template. `css` is `source` with its
 * expressions and comments masked, offset for offset, so that nothing inside
 * them reads as CSS.
 */
function readBlocks(css: string, source: string): Declaration[][] {
  const blocks: Declaration[][] = [[]];
  const open = [blocks[0]];
  let start = 0;

  for (let at = 0; at <= css.length; at += 1) {
    const char = css[at] ?? ';';
    if (!'{};'.includes(char)) continue;

    // What comes before a `{` is a selector or an at-rule, never a declaration.
    const match =
      char !== '{' && /^([\s$]*)([\w-]+)(\s*:\s*)\S/.exec(css.slice(start, at));
    if (match) {
      const [, before, property, colon] = match;
      const from = start + before.length;
      open[open.length - 1].push({
        property,
        value: source.slice(from + property.length + colon.length, at).trim(),
        start: from,
      });
    }

    if (char === '{') {
      const block: Declaration[] = [];
      blocks.push(block);
      open.push(block);
    } else if (char === '}' && open.length > 1) {
      open.pop();
    }
    start = at + 1;
  }
  return blocks;
}

/** Whether a value spells a length of `min` to `max` pixels. */
const spellsPx = (value: string, min: number, max = Infinity): boolean =>
  Array.from(value.matchAll(/([\d.]+)px/g), ([, px]) => Number(px)).some(
    (px) => px >= min && px <= max
  );

/** The check a declaration fails, given the block it stands in. */
function failedCheck(
  { property, value }: Declaration,
  block: Declaration[]
): MessageId | undefined {
  if (/\bpageMeasure\b/.test(value)) return 'pageWidth';
  if (property === 'max-width' && spellsPx(value, 700)) return 'pageWidth';
  if (property === 'margin' && /^0\s+auto$/.test(value)) return 'autoMargin';
  if (/^padding(-|$)/.test(property) && spellsPx(value, 130, 130)) {
    return 'heroPadding';
  }
  if (property === 'width' && spellsPx(value, 560, 900)) return 'dialogWidth';
  // `overflow` names the vertical axis last.
  if (/^overflow(-y)?$/.test(property) && /(^|\s)(auto|scroll)$/.test(value)) {
    const stable = block.some(
      (other) =>
        other.property === 'scrollbar-gutter' && /^stable\b/.test(other.value)
    );
    if (!stable) return 'gutter';
  }
  return undefined;
}

export const pageLayout: Rule.RuleModule = {
  meta: {
    type: 'problem',
    docs: { description: 'Keep every screen on the one Page column.' },
    schema: [],
    messages: {
      pageWidth:
        'A screen sets no page width of its own. Put it in a PageColumn.',
      autoMargin:
        'A screen centres no column of its own. Put it in a PageColumn.',
      heroPadding: 'Read the hero’s top from theme.layout.heroTop.',
      dialogWidth: 'Read a dialog’s width from theme.layout.modalMeasure.',
      gutter:
        'A vertical scroller needs `scrollbar-gutter: stable` beside its overflow.',
    } satisfies Record<MessageId, string>,
  },
  create(context) {
    const { filename, sourceCode } = context;
    const isPageColumn = filename.replace(/\\/g, '/').endsWith(PAGE_COLUMN);

    return {
      TaggedTemplateExpression({ tag, quasi }) {
        if (!CSS_TAGS.includes(tagName(tag) ?? '')) return;

        const source = sourceCode.getText(quasi).slice(1, -1);
        const offset = sourceCode.getRange(quasi)[0] + 1;
        const mask = (text: string, sign: string) => sign.repeat(text.length);

        // Each expression is masked from its `${` to its `}`, whatever it holds:
        // a nested template is read on its own.
        let css = source;
        for (const expression of quasi.expressions) {
          const [first, last] = sourceCode.getRange(expression);
          const from = source.lastIndexOf('${', first - offset);
          const to = source.indexOf('}', last - offset) + 1;
          css =
            css.slice(0, from) + mask(css.slice(from, to), '$') + css.slice(to);
        }
        css = css.replace(/\/\*[\s\S]*?\*\//g, (text) => mask(text, ' '));

        for (const block of readBlocks(css, source)) {
          for (const declaration of block) {
            const messageId = failedCheck(declaration, block);
            const allowed =
              isPageColumn &&
              (messageId === 'pageWidth' || messageId === 'autoMargin');
            if (!messageId || allowed) continue;

            const start = offset + declaration.start;
            context.report({
              messageId,
              loc: {
                start: sourceCode.getLocFromIndex(start),
                end: sourceCode.getLocFromIndex(
                  start + declaration.property.length
                ),
              },
            });
          }
        }
      },
    };
  },
};
