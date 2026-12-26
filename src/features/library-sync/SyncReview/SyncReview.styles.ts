import styled from 'styled-components';

import {
  FilterRow as ReviewFilterRow,
  ListHeading as ReviewListHeading,
  SkipAllButton,
  Tiles as ReviewTiles,
} from '@/features/import-export/ImportReview/ImportReview.styles';
import { Actions as RunActions, Note } from '../SyncRun/SyncRun.styles';

/** The two tiles, closer to the quiet line under them. */
export const Tiles = styled(ReviewTiles)`
  margin-bottom: 14px;

  && > * {
    min-width: 0;
    padding: ${({ theme }) => theme.layout.cardPad};
  }
`;

/** The quiet line between the tiles and the list. */
export const ReviewNote = styled(Note)`
  margin: 0 4px 22px;
  padding: 0;
`;

export const ListHeading = styled(ReviewListHeading)`
  margin: 10px 0 12px;
`;

export const FilterRow = styled(ReviewFilterRow)`
  margin-bottom: 18px;
`;

/** Why a bulk press was refused, over the list it was about. */
export const Refusal = styled.p`
  margin: 0 0 12px;
  font-family: ${({ theme }) => theme.fonts.sans};
  font-size: 13px;
  color: ${({ theme }) => theme.colors.danger};
`;

/** The ways on, a little further from the list. */
export const Actions = styled(RunActions)`
  margin-top: 28px;
`;

/** The two sections, set apart. */
export const Sections = styled.div`
  display: flex;
  flex-direction: column;
  gap: 26px;
`;

/** A section's title, its count and, pushed right, its _Skip all_. */
export const SectionHead = styled.div`
  display: flex;
  align-items: baseline;
  gap: 10px;
  margin-bottom: 4px;
`;

export const SectionTitle = styled.h3`
  margin: 0;
  font-family: ${({ theme }) => theme.fonts.serif};
  font-size: 20px;
  font-weight: 600;
  color: ${({ theme }) => theme.colors.text};
`;

export const SectionCount = styled.span`
  flex: 1;
  font-family: ${({ theme }) => theme.fonts.sans};
  font-size: 13px;
  color: ${({ theme }) => theme.colors.textFaint};
`;

export const SectionSkipAll = styled(SkipAllButton)`
  height: 32px;
  padding: 0 10px;
`;

export const SectionHint = styled.div`
  margin-bottom: 12px;
  font-family: ${({ theme }) => theme.fonts.sans};
  font-size: 13px;
  color: ${({ theme }) => theme.colors.textFaint};
`;
