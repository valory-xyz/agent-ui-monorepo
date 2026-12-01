import { Alert, Button } from 'antd';
import styled from 'styled-components';

import { HARNESS_LABELS } from '../../constants/harnesses';
import { useNewSession } from '../../hooks/useNewSession';
import { Harness } from '../../types';
import { SettingsGroup, SettingsRow } from '../../ui/SettingsGroup';

const GradientDot = styled.span`
  display: inline-block;
  width: 14px;
  height: 14px;
  border-radius: 50%;
  background: linear-gradient(135deg, #b57bff 0%, #4e5de4 100%);
  vertical-align: -2px;
`;

// A harness this build has no name for (a newer Connect) is not named.
const describe = (harness: Harness) => {
  const label = HARNESS_LABELS[harness];
  return label
    ? `Open ${label} with your Connect agent ready to work.`
    : 'Open your coding tool with your Connect agent ready to work.';
};

type GetStartedProps = {
  harness: Harness;
};

export const GetStarted = ({ harness }: GetStartedProps) => {
  const { mutate, isPending, error, reset } = useNewSession();

  return (
    <SettingsGroup title="Session">
      <SettingsRow
        title="New session"
        description={describe(harness)}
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
