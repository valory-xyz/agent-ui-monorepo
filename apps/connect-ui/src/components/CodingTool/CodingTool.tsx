import { Alert, Flex, Select, Typography } from 'antd';
import styled from 'styled-components';

import { HARNESS_LABELS } from '../../constants/harnesses';
import { COLOR } from '../../constants/theme';
import { useUpdateSettings } from '../../hooks/useUpdateSettings';
import { ConnectSettings, Harness, HarnessOption, HarnessUnavailableReason } from '../../types';
import { SettingsRow } from '../../ui/SettingsGroup';

const UNAVAILABLE_TEXT: Record<HarnessUnavailableReason, string> = {
  windows_unsupported: 'Not available on Windows yet',
  model_unavailable: 'Not available on this chain yet',
};

// For a reason this build has no text for (a newer Connect), or none at all:
// a disabled option is never left unexplained
const UNAVAILABLE_FALLBACK = 'Not available here yet';

// What a Connect build without `harnesses` offers: the four tools it knows,
// all available, in the order this dropdown listed them before.
const LEGACY_HARNESSES: HarnessOption[] = [
  { id: 'claude_code_desktop', available: true },
  { id: 'claude_code_cli', available: true },
  { id: 'codex_desktop', available: true },
  { id: 'codex_cli', available: true },
];

const toOption = (option: HarnessOption) => {
  const label = HARNESS_LABELS[option.id];
  const reason = option.available
    ? undefined
    : (UNAVAILABLE_TEXT[option.unavailable_reason] ?? UNAVAILABLE_FALLBACK);
  return {
    value: option.id,
    disabled: !option.available,
    label: reason ? (
      <Flex vertical>
        <span>{label}</span>
        <Typography.Text type="secondary" style={{ fontSize: 12 }}>
          {reason}
        </Typography.Text>
      </Flex>
    ) : (
      label
    ),
  };
};

// Filled, rounded gray control per Figma — no border, subtle gray fill that
// darkens on hover, 36px tall (Select `controlHeight` token in theme.ts).
const StyledSelect = styled(Select<Harness>)`
  width: max-content;

  .ant-select-selector {
    border-radius: 10px !important;
    background-color: ${COLOR.SELECT_BG} !important;
    border-color: transparent !important;
    box-shadow: none !important;
  }

  .ant-select-selection-item {
    font-size: 14px;
  }

  &:hover .ant-select-selector {
    background-color: ${COLOR.SELECT_BG_HOVER} !important;
  }

  .ant-select-arrow {
    color: ${COLOR.SELECT_ARROW};
  }
`;

type CodingToolProps = {
  settings: ConnectSettings;
};

export const CodingTool = ({ settings }: CodingToolProps) => {
  // The harness is a plain preference — PATCH /settings needs no password
  // for it (only the `protected` object is password-gated).
  const { mutate, isPending, error, reset } = useUpdateSettings();
  const options = (settings.harnesses ?? LEGACY_HARNESSES)
    .filter(({ id }) => Object.prototype.hasOwnProperty.call(HARNESS_LABELS, id))
    .map(toOption);

  return (
    <SettingsRow
      title="Coding tool"
      description="Where Connect sessions open."
      control={
        <StyledSelect
          variant="filled"
          value={settings.harness}
          options={options}
          loading={isPending}
          onChange={(value) => mutate({ harness: value })}
          popupMatchSelectWidth={false}
          popupClassName="connect-harness-popup"
        />
      }
    >
      {error && <Alert type="error" showIcon closable onClose={reset} message={error.message} />}
    </SettingsRow>
  );
};
