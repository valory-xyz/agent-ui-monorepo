import { Input, Typography } from 'antd';
import { useEffect, useRef, useState } from 'react';
import styled from 'styled-components';

import { COLOR } from '../../constants/theme';
import { useUpdateSettings } from '../../hooks/useUpdateSettings';
import { SettingsRow } from '../../ui/SettingsGroup';
import { parseMinutes } from '../../utils/minutes';

const INVALID_MINUTES = 'Enter a whole number of minutes, 0 or more.';

const StyledInput = styled(Input)`
  width: 96px;
  border-radius: 10px;
  background-color: ${COLOR.FIELD_BG};
  border-color: transparent;
  font-size: 14px;

  input {
    text-align: right;
    font-size: 14px;
  }
`;

type MinutesPerRunProps = {
  /** The saved value, from GET /settings. */
  minutes: number;
};

export const MinutesPerRun = ({ minutes }: MinutesPerRunProps) => {
  const { mutate, isPending, error, reset } = useUpdateSettings();
  const [draft, setDraft] = useState(String(minutes));
  const [invalid, setInvalid] = useState(false);
  const edited = useRef(false);
  const saved = useRef(minutes);

  // a value changed elsewhere (Pearl's chat) shows unless the user is typing over it
  useEffect(() => {
    saved.current = minutes; // set once the value is on screen, never mid-render
    if (!edited.current) setDraft(String(minutes));
  }, [minutes]);

  const commit = () => {
    if (!edited.current) return;
    edited.current = false;
    const parsed = parseMinutes(draft);
    if (parsed === null) {
      setInvalid(true);
      setDraft(String(saved.current));
      return;
    }
    setInvalid(false);
    setDraft(String(parsed));
    // `saved`, not `minutes`: the prop lags a save until the settings refetch lands
    if (parsed === saved.current) return;
    mutate(
      { minutes_per_run: parsed },
      {
        onSuccess: () => {
          saved.current = parsed;
        },
        onError: () => setDraft(String(saved.current)),
      },
    );
  };

  return (
    <SettingsRow
      title="Minutes per run"
      description="How long Connect works before Auto-run can switch to your next agent. With 0, it can switch right away."
      control={
        <StyledInput
          aria-label="Minutes per run"
          inputMode="numeric"
          suffix="min"
          value={draft}
          disabled={isPending}
          status={invalid ? 'error' : undefined}
          onChange={(event) => {
            edited.current = true;
            setInvalid(false);
            reset();
            setDraft(event.target.value);
          }}
          onBlur={commit}
          onPressEnter={commit}
        />
      }
      failure={{ error, onClose: reset }}
    >
      {invalid && <Typography.Text type="danger">{INVALID_MINUTES}</Typography.Text>}
    </SettingsRow>
  );
};
