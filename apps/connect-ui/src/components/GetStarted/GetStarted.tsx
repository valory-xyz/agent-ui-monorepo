import { Alert, Button } from 'antd';
import styled from 'styled-components';

import { harnessLabel } from '../../constants/harnesses';
import { useNewSession } from '../../hooks/useNewSession';
import { SettingsGroup, SettingsRow } from '../../ui/SettingsGroup';

const GradientDot = styled.span`
  display: inline-block;
  width: 14px;
  height: 14px;
  border-radius: 50%;
  background: linear-gradient(135deg, #b57bff 0%, #4e5de4 100%);
  vertical-align: -2px;
`;

const sessionDescription = (harness: string) => {
  const label = harnessLabel(harness);
  return label
    ? `Open ${label} with your Connect agent ready to work.`
    : 'Open your coding tool with your Connect agent ready to work.';
};

type GetStartedProps = {
  /** A newer Connect may report an id this build cannot name. */
  harness: string;
};

export const GetStarted = ({ harness }: GetStartedProps) => {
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
      >
        {error && <Alert type="error" showIcon closable onClose={reset} message={error.message} />}
      </SettingsRow>
    </SettingsGroup>
  );
};
