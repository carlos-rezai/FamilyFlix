// @vitest-environment node
//
// Issue #913: `familyflix/page-layout`, the lint rule that keeps every screen on
// the one **Page column** (design log 94 Q34). It reads the CSS in
// styled-components' templates and makes five checks, each reported under its
// own message id:
//
//   pageWidth    a `max-width` of 700px or more, or the page token read elsewhere
//   autoMargin   `margin: 0 auto`
//   heroPadding  a literal `130px` padding
//   dialogWidth  a literal `width` of 560 to 900px
//   gutter       a vertical scroller with no stable gutter
//
// `PageColumn` is the one place that may do the first two. The rule is run
// through ESLint's own `Linter`, over source as a `.styles.ts` file spells it.

import { Linter } from 'eslint';
import tseslint from 'typescript-eslint';
import { describe, expect, it } from 'vitest';

import { pageLayout } from './pageLayout';

const SCREEN = 'src/pages/HomePage/HomePage.styles.ts';
const PAGE_COLUMN = 'src/primitives/PageColumn/PageColumn.styles.ts';

/** The message ids the rule reports over a file's source, in order. */
function reported(source: string, filename = SCREEN): (string | undefined)[] {
  const messages = new Linter().verify(
    source,
    {
      files: ['**/*.ts'],
      languageOptions: { parser: tseslint.parser as Linter.Parser },
      plugins: { familyflix: { rules: { 'page-layout': pageLayout } } },
      rules: { 'familyflix/page-layout': 'error' },
    },
    filename
  );
  // A source that doesn't parse would report nothing under the rule.
  expect(messages.filter(({ fatal }) => fatal)).toEqual([]);
  return messages.map(({ messageId }) => messageId);
}

/** A styled `div` holding these declarations. */
const styled = (cssText: string): string =>
  ['export const Box = styled.div`', cssText, '`;'].join('\n');

describe('page-layout: the page width', () => {
  it.each([
    ['700px', 'max-width: 700px;'],
    ['960px', 'max-width: 960px;'],
    ['a wide one among others', 'color: red;\n  max-width: 1200px;\n  gap: 0;'],
  ])('fails on a max-width of %s', (_name, cssText) => {
    expect(reported(styled(cssText))).toEqual(['pageWidth']);
  });

  it.each([
    ['theme.layout', '${({ theme }) => theme.layout.pageMeasure}'],
    ['a taken-apart theme', '${({ theme: { layout } }) => layout.pageMeasure}'],
  ])('fails on the page token read elsewhere, off %s', (_name, value) => {
    expect(reported(styled(`max-width: ${value};`))).toEqual(['pageWidth']);
  });

  it.each([
    ['a max-width of 699px', 'max-width: 699px;'],
    ['a max-width of 100%', 'max-width: 100%;'],
    [
      'the frame’s own token',
      'max-width: ${({ theme }) => theme.layout.contentMeasure};',
    ],
    [
      'a media query, which sets no width',
      '@media (max-width: 900px) {\n  gap: 0;\n}',
    ],
    ['a width named in a comment', '/* max-width: 960px; */\n  gap: 0;'],
  ])('passes %s', (_name, cssText) => {
    expect(reported(styled(cssText))).toEqual([]);
  });

  it('passes the page token in PageColumn', () => {
    const column = styled(
      'max-width: ${({ theme }) => theme.layout.pageMeasure};'
    );

    expect(reported(column, PAGE_COLUMN)).toEqual([]);
  });
});

describe('page-layout: the centred column', () => {
  it('fails on margin: 0 auto', () => {
    expect(reported(styled('margin: 0 auto;'))).toEqual(['autoMargin']);
  });

  it.each([
    ['a margin with no auto', 'margin: 0 0 18px;'],
    ['a centred line with room under it', 'margin: 0 auto 18px;'],
    ['a box pushed to the end of its row', 'margin-left: auto;'],
  ])('passes %s', (_name, cssText) => {
    expect(reported(styled(cssText))).toEqual([]);
  });

  it('passes margin: 0 auto in PageColumn', () => {
    expect(reported(styled('margin: 0 auto;'), PAGE_COLUMN)).toEqual([]);
  });
});

describe('page-layout: the hero’s top', () => {
  it.each(['padding: 130px 24px 48px;', 'padding-top: 130px;'])(
    'fails on %s',
    (cssText) => {
      expect(reported(styled(cssText))).toEqual(['heroPadding']);
    }
  );

  it.each([
    ['another padding', 'padding: 30px 28px;'],
    ['130px that is no padding', 'bottom: 130px;'],
    ['the token', 'padding-top: ${({ theme }) => theme.layout.heroTop};'],
  ])('passes %s', (_name, cssText) => {
    expect(reported(styled(cssText))).toEqual([]);
  });
});

describe('page-layout: a dialog’s width', () => {
  it.each(['560px', '640px', '900px'])(
    'fails on a literal width of %s',
    (width) => {
      expect(reported(styled(`width: ${width};`))).toEqual(['dialogWidth']);
    }
  );

  it.each([
    ['a width of 559px', 'width: 559px;'],
    ['a width of 901px', 'width: 901px;'],
    ['a height of 620px', 'height: 620px;'],
    ['a paragraph’s max-width of 640px', 'max-width: 640px;'],
    ['the token', 'width: ${({ theme }) => theme.layout.modalMeasure};'],
  ])('passes %s', (_name, cssText) => {
    expect(reported(styled(cssText))).toEqual([]);
  });
});

describe('page-layout: the gutter', () => {
  it.each([
    'overflow-y: auto;',
    'overflow-y: scroll;',
    'overflow: auto;',
    'overflow-y: auto;\n  scrollbar-gutter: auto;',
  ])('fails on a vertical scroller with no stable gutter: %s', (cssText) => {
    expect(reported(styled(cssText))).toEqual(['gutter']);
  });

  it('fails on a scroller whose gutter is another block’s', () => {
    const cssText =
      'overflow-y: auto;\n  & > ul {\n    scrollbar-gutter: stable;\n  }';

    expect(reported(styled(cssText))).toEqual(['gutter']);
  });

  it.each([
    ['a stable gutter', 'overflow-y: auto;\n  scrollbar-gutter: stable;'],
    [
      'a stable gutter on both edges, said first',
      'scrollbar-gutter: stable both-edges;\n  overflow-y: auto;',
    ],
    ['a sideways scroller', 'overflow-x: auto;'],
    ['a box that hides what overflows', 'overflow: hidden;'],
  ])('passes %s', (_name, cssText) => {
    expect(reported(styled(cssText))).toEqual([]);
  });
});

describe('page-layout: the templates it reads', () => {
  it.each([
    ['styled(Base)', 'const Box = styled(Base)`margin: 0 auto;`;'],
    [
      'styled.div with its props typed',
      'const Box = styled.div<{ $on: boolean }>`margin: 0 auto;`;',
    ],
    [
      'styled.div.attrs()',
      'const Box = styled.div.attrs({ role: "list" })`margin: 0 auto;`;',
    ],
    ['css', 'const box = css`margin: 0 auto;`;'],
    ['createGlobalStyle', 'const Page = createGlobalStyle`margin: 0 auto;`;'],
  ])('reads %s', (_name, source) => {
    expect(reported(source)).toEqual(['autoMargin']);
  });

  it('reads a css template inside another’s expression, once', () => {
    const cssText =
      '${({ $on }) => $on && css`\n    margin: 0 auto;\n  `}\n  gap: 0;';

    expect(reported(styled(cssText))).toEqual(['autoMargin']);
  });

  it('reports each check a template fails', () => {
    const cssText = 'max-width: 960px;\n  margin: 0 auto;\n  overflow-y: auto;';

    expect(reported(styled(cssText)).sort()).toEqual([
      'autoMargin',
      'gutter',
      'pageWidth',
    ]);
  });

  it('leaves a template that is not CSS alone', () => {
    expect(reported('const words = `margin: 0 auto;`;')).toEqual([]);
  });
});
