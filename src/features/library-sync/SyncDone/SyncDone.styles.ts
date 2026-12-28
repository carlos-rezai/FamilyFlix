import styled from 'styled-components';

const DONE_TINT = 'rgba(138, 154, 107, 0.16)';
const DONE_LINE = 'rgba(138, 154, 107, 0.3)';

/** The done card: the tick beside what the run came to. */
export const Card = styled.div`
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

export const Words = styled.div`
  flex: 1;
  min-width: 0;
`;

export const Headline = styled.div`
  font-family: ${({ theme }) => theme.fonts.serif};
  font-size: 28px;
  font-weight: 600;
  color: ${({ theme }) => theme.colors.text};
`;

export const Line = styled.div`
  margin-top: 4px;
  font-family: ${({ theme }) => theme.fonts.sans};
  font-size: 14px;
  color: ${({ theme }) => theme.colors.textFaint};
`;

/** Where the **Quiet note** stands, under the done card. */
export const NoteSlot = styled.div`
  margin-top: 14px;
  padding: 0 4px;
`;

export const ActionsSlot = styled.div`
  margin-top: 24px;
`;
