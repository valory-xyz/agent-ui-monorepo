import { Alert, Input, Typography } from 'antd';
import { useEffect, useRef, useState } from 'react';
import styled from 'styled-components';

import { COLOR } from '../../constants/theme';
import { useUpdateSettings } from '../../hooks/useUpdateSettings';
import { SettingsRow } from '../../ui/SettingsCard';

const INVALID_MINUTES = 'Enter a whole number of minutes, 0 or more.';

/** Whole minutes, 0 or more, no maximum; anything else is null. */
export const parseMinutes = (text: string): number | null => {
  const trimmed = text.trim();
  if (!/^\d+$/.test(trimmed)) return null;
  const minutes = Number(trimmed);
  return Number.isSafeInteger(minutes) ? minutes : null;
};

// Filled, rounded gray field per Figma frame 8, sized to its value.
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
  const editing = useRef(false);

  // a value changed elsewhere (Pearl's chat) shows on the next settings read,
  // unless the user is typing over it
  useEffect(() => {
    if (!editing.current) setDraft(String(minutes));
  }, [minutes]);

  const commit = () => {
    editing.current = false;
    const parsed = parseMinutes(draft);
    if (parsed === null) {
      setInvalid(true);
      setDraft(String(minutes));
      return;
    }
    setInvalid(false);
    setDraft(String(parsed));
    if (parsed === minutes) return;
    mutate(
      { minutes_per_run: parsed },
      // the saved value stays what the server last returned
      { onError: () => setDraft(String(minutes)) },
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
          onFocus={() => {
            editing.current = true;
          }}
          onChange={(event) => {
            setInvalid(false);
            reset();
            setDraft(event.target.value);
          }}
          onBlur={commit}
          onPressEnter={commit}
        />
      }
    >
      {invalid && <Typography.Text type="danger">{INVALID_MINUTES}</Typography.Text>}
      {error && <Alert type="error" showIcon closable onClose={reset} message={error.message} />}
    </SettingsRow>
  );
};
