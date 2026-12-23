import styled from 'styled-components';

/**
 * One centred column at the **Page measure**, the Season page's: it holds
 * itself off the sides by the room the pinned Back button needs.
 */
export const Column = styled.div`
  position: relative;
  z-index: 10;
  max-width: min(
    ${({ theme }) => theme.layout.pageMeasure},
    calc(
      100% - 2 *
        (${({ theme }) => `${theme.layout.backSize} + ${theme.space.s4}`})
    )
  );
  margin: 0 auto;
  padding: ${({ theme }) =>
    `${theme.space.s4} ${theme.space.s6} ${theme.space.s8}`};
  overflow-wrap: anywhere;
`;

export const Meta = styled.div`
  margin: 0 0 22px;
  font-family: ${({ theme }) => theme.fonts.sans};
  font-size: 15px;
  color: ${({ theme }) => theme.colors.textFaint};
`;

/** The items in playing order. */
export const Items = styled.ol`
  display: grid;
  gap: ${({ theme }) => theme.space.s3};
  margin: 0;
  padding: 0;
  list-style: none;
  font-family: ${({ theme }) => theme.fonts.sans};
  font-size: 16px;
  color: ${({ theme }) => theme.colors.text};
`;

export const Empty = styled.div`
  padding: 56px 24px;
  text-align: center;
  border: 1px dashed ${({ theme }) => theme.colors.border};
  border-radius: ${({ theme }) => theme.radius.lg};
  background: ${({ theme }) => theme.colors.surface};
`;

export const EmptyTitle = styled.div`
  margin-bottom: 8px;
  font-family: ${({ theme }) => theme.fonts.serif};
  font-size: 24px;
  color: ${({ theme }) => theme.colors.textDim};
`;

export const EmptyBody = styled.div`
  max-width: 440px;
  margin: 0 auto;
  font-family: ${({ theme }) => theme.fonts.sans};
  font-size: 15px;
  color: ${({ theme }) => theme.colors.textFaint};
`;
