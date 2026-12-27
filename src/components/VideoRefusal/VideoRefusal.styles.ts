import styled from 'styled-components';

/** The notice's box: `danger` on a faint wash of itself. */
export const Notice = styled.div`
  margin-top: 10px;
  padding: 12px 14px;
  background: rgba(201, 122, 106, 0.08);
  border: 1px solid ${({ theme }) => theme.colors.danger};
  border-radius: 10px;
  font-family: ${({ theme }) => theme.fonts.sans};
  font-size: 13px;
  line-height: 1.5;
  color: ${({ theme }) => theme.colors.textDim};
`;

/** Why the video was not taken. */
export const Reason = styled.div`
  font-weight: 600;
  color: ${({ theme }) => theme.colors.danger};
`;

/** What a new video needs. */
export const WayOut = styled.div`
  margin-top: 2px;
`;

/** The way to Settings, a button in the run of the sentence. */
export const SettingsLink = styled.button`
  padding: 0 2px;
  background: transparent;
  border: none;
  border-radius: 4px;
  font-family: ${({ theme }) => theme.fonts.sans};
  font-size: 13px;
  font-weight: 600;
  color: ${({ theme }) => theme.colors.accent};
  cursor: pointer;

  &:hover {
    text-decoration: underline;
  }

  &:focus-visible {
    outline: none;
    box-shadow: 0 0 0 3px ${({ theme }) => theme.colors.focusRing};
  }
`;
