import styled, { type DefaultTheme } from 'styled-components';

import type { StepState } from '../syncView/syncView';

/** The running card. */
export const Card = styled.div`
  padding: ${({ theme }) => theme.layout.cardPadLarge};
  background: ${({ theme }) => theme.colors.surface};
  border: 1px solid ${({ theme }) => theme.colors.borderSoft};
  border-radius: ${({ theme }) => theme.radius.md};
`;

/** The step line: the two stages, joined by a hairline. */
export const Steps = styled.ol`
  display: flex;
  align-items: center;
  gap: 12px;
  margin: 0 0 24px;
  padding: 0;
  list-style: none;
`;

export const Step = styled.li`
  display: flex;
  align-items: center;
  gap: 10px;
`;

/** A stage's fill: green once done, the accent while active, else a surface. */
const dotFill = (theme: DefaultTheme, state: StepState): string => {
  if (state === 'done') return theme.colors.watched;
  return state === 'active' ? theme.colors.accent : theme.colors.surface3;
};

const labelColor = (theme: DefaultTheme, state: StepState): string => {
  if (state === 'active') return theme.colors.text;
  return state === 'done' ? theme.colors.textDim : theme.colors.textFaint;
};

export const StepDot = styled.span<{ $state: StepState }>`
  flex: 0 0 auto;
  display: grid;
  place-items: center;
  width: 24px;
  height: 24px;
  border-radius: 50%;
  font-family: ${({ theme }) => theme.fonts.sans};
  font-size: 12px;
  font-weight: 700;
  background: ${({ theme, $state }) => dotFill(theme, $state)};
  color: ${({ theme, $state }) =>
    $state === 'done' || $state === 'active'
      ? theme.colors.bg
      : theme.colors.textFaint};
`;

export const StepLabel = styled.span<{ $state: StepState }>`
  font-family: ${({ theme }) => theme.fonts.sans};
  font-size: 14px;
  font-weight: 600;
  color: ${({ theme, $state }) => labelColor(theme, $state)};
  text-decoration: ${({ $state }) =>
    $state === 'skipped' ? 'line-through' : 'none'};
`;

export const StepJoin = styled.span`
  flex: 0 0 28px;
  height: 1px;
  margin-left: 2px;
  background: ${({ theme }) => theme.colors.border};
`;

export const Headline = styled.div`
  margin-bottom: 4px;
  font-family: ${({ theme }) => theme.fonts.serif};
  font-size: 24px;
  font-weight: 600;
  color: ${({ theme }) => theme.colors.text};
`;

/** The count's line, its height kept so nothing jumps as the count lands. */
export const StatLine = styled.div`
  min-height: 23px;
  margin-bottom: 16px;
  font-family: ${({ theme }) => theme.fonts.sans};
  font-size: 15px;
  color: ${({ theme }) => theme.colors.textDim};
`;

/** The folder being read and the time elapsed, under the bar. */
export const ItemRow = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  min-height: 20px;
  margin-top: 12px;
`;

export const CurrentItem = styled.div`
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-family: ${({ theme }) => theme.fonts.mono};
  font-size: 12.5px;
  color: ${({ theme }) => theme.colors.textFaint};
`;

export const Elapsed = styled.div`
  flex: 0 0 auto;
  font-family: ${({ theme }) => theme.fonts.sans};
  font-size: 13px;
  color: ${({ theme }) => theme.colors.textFaint};
`;

/** The quiet line in the running card, that details will be skipped. */
export const Note = styled.div`
  margin-top: 16px;
  font-family: ${({ theme }) => theme.fonts.sans};
  font-size: 13px;
  color: ${({ theme }) => theme.colors.textFaint};
`;

/** The row under the running card: _Cancel_, and that it can be left. */
export const LeaveRow = styled.div`
  display: flex;
  align-items: center;
  gap: 16px;
  margin-top: 20px;
  font-family: ${({ theme }) => theme.fonts.sans};
  font-size: 13px;
  color: ${({ theme }) => theme.colors.textFaint};
`;
