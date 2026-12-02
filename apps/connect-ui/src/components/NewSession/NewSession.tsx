import { Button } from 'antd';
import styled from 'styled-components';

import { harnessLabel } from '../../constants/harnesses';
import { COLOR } from '../../constants/theme';
import { useNewSession } from '../../hooks/useNewSession';
import { SettingsGroup, SettingsRow } from '../../ui/SettingsGroup';

const GradientDot = styled.span`
  display: inline-block;
  width: 14px;
  height: 14px;
  border-radius: 50%;
  background: linear-gradient(135deg, ${COLOR.SESSION_DOT_START} 0%, ${COLOR.SESSION_DOT_END} 100%);
  vertical-align: -2px;
`;

const sessionDescription = (harness: string) => {
  const label = harnessLabel(harness);
  return label
    ? `Open ${label} with your Connect agent ready to work.`
    : 'Open your coding tool with your Connect agent ready to work.';
};

type NewSessionProps = {
  harness: string;
};

export const NewSession = ({ harness }: NewSessionProps) => {
  const { mutate, isPending, error, reset } = useNewSession();

  return (
    <SettingsGroup title="Session">
      <SettingsRow
        title="New session"
        description={sessionDescription(harness)}
        control={
          <Button
            icon={<GradientDot />}
            loading={isPending}
            onClick={() => mutate()}
            style={{ fontSize: 14 }}
          >
            New Connect Session
          </Button>
        }
        error={error}
        onErrorClose={reset}
      />
    </SettingsGroup>
  );
};
