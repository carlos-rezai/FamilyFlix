import styled from 'styled-components';

import { LoadMessage } from '@/components';
import { Skeleton } from '@/primitives';
import { controlStates } from '@/styles/interactionStates/interactionStates';

/** The count line under the heading. */
export const CountRow = styled.div`
  display: flex;
  align-items: center;
  gap: 12px;
  margin: 0 0 22px;
  flex-wrap: wrap;
`;

export const CountText = styled.span`
  font-family: ${({ theme }) => theme.fonts.sans};
  font-size: 15px;
  color: ${({ theme }) => theme.colors.textFaint};
`;

export const Spacer = styled.span`
  flex: 1;
`;

/** The **Watched ▾** pill: a **Control**, signalling with colour. */
export const WatchedPill = styled.button`
  display: inline-flex;
  align-items: center;
  gap: 8px;
  height: 38px;
  padding: 0 16px;
  background: transparent;
  border: 1px solid ${({ theme }) => theme.colors.border};
  border-radius: ${({ theme }) => theme.radius.pill};
  color: ${({ theme }) => theme.colors.textDim};
  font-family: ${({ theme }) => theme.fonts.sans};
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;

  ${controlStates('scale(.98)')}

  &:hover:not(:disabled) {
    border-color: ${({ theme }) => theme.colors.accentLine};
    color: ${({ theme }) => theme.colors.accent};
  }
`;

/** The pill's ▾. */
export const Caret = styled.span`
  color: ${({ theme }) => theme.colors.textFaint};
`;

export const EpisodeList = styled.div`
  display: flex;
  flex-direction: column;
  gap: 10px;
`;

export const OtherSeasons = styled.div`
  margin-top: ${({ theme }) => theme.space.s7};
`;

export const OtherSeasonsHeading = styled.div`
  font-family: ${({ theme }) => theme.fonts.sans};
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.9px;
  text-transform: uppercase;
  color: ${({ theme }) => theme.colors.textFaint};
  margin: 0 0 12px 2px;
`;

/** The _Other seasons_ cards, smaller than the **Series page**'s. */
export const OtherSeasonsGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(160px, 200px));
  gap: ${({ theme }) => theme.space.s5};
`;

/** A placeholder the height of one Episode row. */
export const SkeletonRow = styled(Skeleton)`
  height: 118px;
  margin-bottom: 10px;
  border-radius: ${({ theme }) => theme.radius.md};
`;

export const Message = styled(LoadMessage)`
  position: relative;
`;
