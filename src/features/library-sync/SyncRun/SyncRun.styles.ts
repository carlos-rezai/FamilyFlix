import styled from 'styled-components';

const DONE_TINT = 'rgba(138, 154, 107, 0.16)';
const DONE_LINE = 'rgba(138, 154, 107, 0.3)';

/** The running card. */
export const RunningCard = styled.div`
  padding: ${({ theme }) => theme.layout.cardPadLarge};
  background: ${({ theme }) => theme.colors.surface};
  border: 1px solid ${({ theme }) => theme.colors.borderSoft};
  border-radius: ${({ theme }) => theme.radius.md};
`;

export const RunningHeadline = styled.div`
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

/** The row under the running card: that the screen can be left. */
export const LeaveRow = styled.div`
  display: flex;
  align-items: center;
  gap: 16px;
  margin-top: 20px;
  font-family: ${({ theme }) => theme.fonts.sans};
  font-size: 13px;
  color: ${({ theme }) => theme.colors.textFaint};
`;

/** The done card: the tick beside what the run came to. */
export const DoneCard = styled.div`
  display: flex;
  align-items: center;
  gap: 22px;
  padding: ${({ theme }) => theme.layout.cardPadResult};
  background: ${({ theme }) => theme.colors.surface};
  border: 1px solid ${({ theme }) => theme.colors.borderSoft};
  border-radius: ${({ theme }) => theme.radius.md};
`;

export const Tick = styled.div`
  flex: 0 0 auto;
  display: grid;
  place-items: center;
  width: 56px;
  height: 56px;
  background: ${DONE_TINT};
  border: 1px solid ${DONE_LINE};
  border-radius: 50%;
  color: ${({ theme }) => theme.colors.watched};
`;

export const DoneWords = styled.div`
  flex: 1;
  min-width: 0;
`;

export const DoneHeadline = styled.div`
  font-family: ${({ theme }) => theme.fonts.serif};
  font-size: 28px;
  font-weight: 600;
  color: ${({ theme }) => theme.colors.text};
`;

export const DoneLine = styled.div`
  margin-top: 4px;
  font-family: ${({ theme }) => theme.fonts.sans};
  font-size: 14px;
  color: ${({ theme }) => theme.colors.textFaint};
`;

/** The quiet line under the done card. */
export const Note = styled.div`
  margin-top: 14px;
  padding: 0 4px;
  font-family: ${({ theme }) => theme.fonts.sans};
  font-size: 13px;
  line-height: 1.5;
  color: ${({ theme }) => theme.colors.textFaint};
`;

export const Actions = styled.div`
  display: flex;
  gap: 12px;
  margin-top: 24px;
`;
