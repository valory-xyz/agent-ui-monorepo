import { Flex, Select, Typography } from 'antd';
import styled from 'styled-components';

import { harnessLabel, isKnownHarness } from '../../constants/harnesses';
import { COLOR } from '../../constants/theme';
import { useUpdateSettings } from '../../hooks/useUpdateSettings';
import {
  ConnectSettings,
  Harness,
  HarnessOption,
  HarnessUnavailableReason,
} from '../../types';
import { SettingsRow } from '../../ui/SettingsGroup';
import { hasKey } from '../../utils/hasKey';

const UNAVAILABLE_TEXT: Record<HarnessUnavailableReason, string> = {
  windows_unsupported: 'Not available on Windows yet',
  model_unavailable: 'Not available on this chain yet',
  bubblewrap_missing: 'Install bubblewrap to use on Linux',
};

// For a reason this build has no text for (a newer Connect), or none at all:
// a disabled option is never left unexplained
const UNAVAILABLE_FALLBACK = 'Not available here yet';

// What a Connect build without `harnesses` offers: the four tools it knows,
// all available, in the order this dropdown listed them before.
const LEGACY_HARNESSES: { id: Harness; available: true }[] = [
  { id: 'claude_code_desktop', available: true },
  { id: 'claude_code_cli', available: true },
  { id: 'codex_desktop', available: true },
  { id: 'codex_cli', available: true },
];

const unavailableText = (reason: string) =>
  hasKey(UNAVAILABLE_TEXT, reason)
    ? UNAVAILABLE_TEXT[reason]
    : UNAVAILABLE_FALLBACK;

const reasonFor = (option: HarnessOption) =>
  option.available ? undefined : unavailableText(option.unavailable_reason);

const toOption = (option: HarnessOption) => {
  const label = harnessLabel(option.id);
  const reason = reasonFor(option);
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
const StyledSelect = styled(Select<string>)`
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
    .filter(({ id }) => isKnownHarness(id))
    .map(toOption);
  const selected = settings.harnesses?.find(
    ({ id }) => id === settings.harness,
  );

  return (
    <SettingsRow
      title="Coding tool"
      description="Where Connect sessions open."
      note={selected && reasonFor(selected)}
      control={
        <StyledSelect
          variant="filled"
          value={settings.harness}
          options={options}
          labelRender={({ label, value }) =>
            harnessLabel(String(value)) ?? label
          }
          loading={isPending}
          onChange={(value) =>
            isKnownHarness(value) && mutate({ harness: value })
          }
          popupMatchSelectWidth={false}
          popupClassName="connect-harness-popup"
        />
      }
      failure={{ error, onClose: reset }}
    />
  );
};
