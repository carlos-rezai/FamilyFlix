import styled from 'styled-components';

/**
 * A typed path's furniture: its label, the row it shares with its buttons, the
 * one line under it and their common height. The **Linked folders**' _Add a
 * folder_ and the import setup's _Spreadsheet_ both draw with it, on
 * `movie-form/filesCard.styles.ts`' precedent.
 */

/** The field's height, in pixels, the buttons' beside it. */
export const PATH_FIELD_HEIGHT = 50;

export const PathLabel = styled.label`
  display: block;
  margin: 0 0 8px;
  font-family: ${({ theme }) => theme.fonts.sans};
  font-size: 13px;
  font-weight: 600;
  color: ${({ theme }) => theme.colors.textDim};
`;

export const PathRow = styled.div`
  display: flex;
  align-items: center;
  gap: 10px;
`;

/** What the field takes, or why the last path was refused. */
export const PathNote = styled.div<{ $refused: boolean }>`
  min-height: 18px;
  margin-top: 8px;
  font-family: ${({ theme }) => theme.fonts.sans};
  font-size: 13px;
  color: ${({ theme, $refused }) =>
    $refused ? theme.colors.danger : theme.colors.textFaint};
`;
