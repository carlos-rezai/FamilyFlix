import styled from 'styled-components';

/** The whole card: the list takes the height the rest leaves. */
export const Sheet = styled.div`
  display: flex;
  flex-direction: column;
  height: 100%;
`;

export const Head = styled.div`
  flex: 0 0 auto;
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 24px 28px 0;
`;

export const Titles = styled.div`
  flex: 1;
  min-width: 0;
`;

export const Heading = styled.h2`
  margin: 0;
  font-family: ${({ theme }) => theme.fonts.serif};
  font-weight: 600;
  font-size: 24px;
  color: ${({ theme }) => theme.colors.text};
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
`;

export const Count = styled.p`
  margin: 4px 0 0;
  font-family: ${({ theme }) => theme.fonts.sans};
  font-size: 14px;
  color: ${({ theme }) => theme.colors.textFaint};
`;

export const Toolbar = styled.div`
  flex: 0 0 auto;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
  padding: 16px 28px 12px;
`;

export const Search = styled.div`
  flex: 1 1 240px;
  min-width: 200px;
`;

export const Tabs = styled.div`
  margin-left: auto;
`;

export const Foot = styled.div`
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 14px 28px 20px;
  border-top: 1px solid ${({ theme }) => theme.colors.borderSoft};
`;

export const FootNote = styled.span`
  flex: 1;
  font-family: ${({ theme }) => theme.fonts.sans};
  font-size: 13px;
  color: ${({ theme }) => theme.colors.textFaint};
`;
