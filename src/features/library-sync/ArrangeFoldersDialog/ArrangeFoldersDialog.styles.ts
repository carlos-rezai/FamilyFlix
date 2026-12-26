import styled from 'styled-components';

/** The panel the layout is taught in, its glyph beside the words. */
export const Panel = styled.div`
  display: flex;
  gap: 14px;
  padding: 14px 16px;
  background: ${({ theme }) => theme.colors.bg2};
  border: 1px solid ${({ theme }) => theme.colors.borderSoft};
  border-radius: 10px;
`;

export const Glyph = styled.span`
  flex: 0 0 auto;
  margin-top: 1px;
  color: ${({ theme }) => theme.colors.textFaint};
`;

export const Words = styled.div`
  flex: 1;
  min-width: 0;
`;

/** The film and the series side by side, wrapping. */
export const Examples = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 32px;
`;

/** One example, a file or folder to a line, its nesting in its own spaces. */
export const Example = styled.span`
  display: block;
  font-family: ${({ theme }) => theme.fonts.mono};
  font-size: 12px;
  line-height: 1.8;
  color: ${({ theme }) => theme.colors.textFaint};
  white-space: pre;
`;

export const Rule = styled.p`
  margin: 8px 0 0;
  font-family: ${({ theme }) => theme.fonts.sans};
  font-size: 13px;
  line-height: 1.5;
  color: ${({ theme }) => theme.colors.textFaint};
  text-wrap: pretty;
`;

/** A folder's or a file's name inside a rule. */
export const Mono = styled.span`
  font-family: ${({ theme }) => theme.fonts.mono};
`;
