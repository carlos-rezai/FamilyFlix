import styled, { css } from 'styled-components';

/** That a folder comes first, and the way to add one. */
export const FolderFirst = styled.div`
  display: flex;
  align-items: center;
  gap: 16px;
  margin-bottom: 22px;
  padding: 20px;
  background: ${({ theme }) => theme.colors.surface};
  border: 1px solid ${({ theme }) => theme.colors.accentLine};
  border-radius: ${({ theme }) => theme.radius.md};
`;

export const FolderFirstWords = styled.div`
  flex: 1;
  min-width: 0;
`;

export const FolderFirstTitle = styled.div`
  font-family: ${({ theme }) => theme.fonts.sans};
  font-size: 16px;
  font-weight: 600;
  color: ${({ theme }) => theme.colors.text};
`;

export const FolderFirstLine = styled.div`
  margin-top: 3px;
  font-family: ${({ theme }) => theme.fonts.sans};
  font-size: 13px;
  color: ${({ theme }) => theme.colors.textFaint};
`;

/**
 * _Start import_'s own row, dimmed while there is no folder to read. The
 * button keeps its outlined face then: `Button`'s own disabled one, dimmed a
 * second time, could not be read.
 */
export const StartRow = styled.div<{ $inert: boolean }>`
  margin-top: 22px;
  opacity: ${({ $inert }) => ($inert ? 0.55 : 1)};

  ${({ $inert, theme }) =>
    $inert
      ? css`
          button:disabled {
            background: transparent;
            color: ${theme.colors.text};
            opacity: 1;
          }
        `
      : ''}
`;
