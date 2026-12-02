import { Alert } from 'antd';
import { ReactNode } from 'react';
import styled from 'styled-components';

import { COLOR } from '../constants/theme';

const Group = styled.section`
  display: flex;
  flex-direction: column;
  gap: 8px;
`;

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

const RowTitle = styled.h3`
  margin: 0;
  font-weight: 500;
  font-size: 16px;
  line-height: 24px;
  color: ${COLOR.BLACK};
`;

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
  /** Full-width content under the row. */
  children?: ReactNode;
  /** A failed action, shown as a dismissable alert under the row. */
  error?: Error | null;
  onErrorClose?: () => void;
};

export const SettingsRow = ({
  title,
  description,
  control,
  children,
  error,
  onErrorClose,
}: SettingsRowProps) => (
  <Row>
    <RowMain>
      <RowText>
        <RowTitle>{title}</RowTitle>
        <RowDescription>{description}</RowDescription>
      </RowText>
      {control}
    </RowMain>
    {children}
    {error && (
      <Alert type="error" showIcon closable onClose={onErrorClose} message={error.message} />
    )}
  </Row>
);
