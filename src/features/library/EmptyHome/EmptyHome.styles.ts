import styled from 'styled-components';

/**
 * Centred in everything the header leaves. The prototype draws it in place of
 * the scrolling body, so it takes back the padding `MainLayout`'s body puts
 * above and below the shelves.
 */
export const Root = styled.div`
  box-sizing: border-box;
  display: grid;
  place-items: center;
  min-height: ${({ theme }) =>
    `calc(100% + ${theme.space.s6} + ${theme.space.s8})`};
  margin: ${({ theme }) => `-${theme.space.s6} 0 -${theme.space.s8}`};
  padding: ${({ theme }) => `${theme.space.s8} ${theme.space.s6}`};
`;

export const Block = styled.div`
  max-width: 440px;
  text-align: center;
`;

export const Tile = styled.div`
  display: grid;
  place-items: center;
  width: 72px;
  height: 72px;
  margin: 0 auto 22px;
  border: 1px solid ${({ theme }) => theme.colors.accentLine};
  border-radius: 18px;
  background: ${({ theme }) => theme.colors.accentSoft};
  color: ${({ theme }) => theme.colors.accent};

  path {
    stroke-width: 1.5;
  }
`;

export const Title = styled.h1`
  margin: 0 0 8px;
  font-family: ${({ theme }) => theme.fonts.serif};
  font-size: 30px;
  font-weight: 600;
  color: ${({ theme }) => theme.colors.text};
`;

export const Line = styled.p`
  margin: 0 0 26px;
  font-family: ${({ theme }) => theme.fonts.sans};
  font-size: 16px;
  line-height: 1.5;
  color: ${({ theme }) => theme.colors.textDim};
  text-wrap: pretty;
`;
