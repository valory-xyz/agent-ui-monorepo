import { ReactNode } from 'react';
import styled from 'styled-components';

import { COLOR } from '../constants/theme';

// Figma frame 8: a small heading above a bordered card of rows.
const Group = styled.section`
  display: flex;
  flex-direction: column;
  gap: 8px;
`;

// Group heading — 14px / 500 / 20px, tertiary text, inset 4px.
const Heading = styled.h2`
  margin: 0;
  padding-left: 4px;
  font-weight: 500;
  font-size: 14px;
  line-height: 20px;
  color: ${COLOR.TEXT_TERTIARY};
`;

const Card = styled.div`
  background-color: ${COLOR.WHITE};
  border: 1px solid ${COLOR.CARD_BORDER};
  border-radius: 12px;

  & > *:not(:last-child) {
    border-bottom: 1px solid ${COLOR.CARD_BORDER};
  }
`;

type SettingsGroupProps = {
  title: string;
  children: ReactNode;
};

export const SettingsGroup = ({ title, children }: SettingsGroupProps) => (
  <Group>
    <Heading>{title}</Heading>
    <Card>{children}</Card>
  </Group>
);

const Row = styled.div`
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 16px 20px;
`;

const RowMain = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 24px;
`;

const RowText = styled.div`
  display: flex;
  flex-direction: column;
  gap: 2px;
  max-width: 450px;
`;

// Row title — 16px / 500 / 24px, black.
const RowTitle = styled.h3`
  margin: 0;
  font-weight: 500;
  font-size: 16px;
  line-height: 24px;
  color: ${COLOR.BLACK};
`;

// Row hint — 14px / 400 / 20px, tertiary text.
const RowDescription = styled.p`
  margin: 0;
  font-weight: 400;
  font-size: 14px;
  line-height: 20px;
  color: ${COLOR.TEXT_TERTIARY};
`;

type SettingsRowProps = {
  title: string;
  description: string;
  /** The row's control, right-aligned. */
  control: ReactNode;
  /** Full-width content under the row, e.g. an error. */
  children?: ReactNode;
};

export const SettingsRow = ({ title, description, control, children }: SettingsRowProps) => (
  <Row>
    <RowMain>
      <RowText>
        <RowTitle>{title}</RowTitle>
        <RowDescription>{description}</RowDescription>
      </RowText>
      {control}
    </RowMain>
    {children}
  </Row>
);
