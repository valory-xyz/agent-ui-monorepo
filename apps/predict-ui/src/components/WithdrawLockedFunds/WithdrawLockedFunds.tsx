import { InfoCircleOutlined, LoadingOutlined } from '@ant-design/icons';
import { Alert as AntdAlert, Button, Flex, Spin, Tooltip, Typography } from 'antd';
import { Info, TriangleAlert, X } from 'lucide-react';
import { useCallback, useState } from 'react';
import styled from 'styled-components';

import { COLOR } from '../../constants/theme';
import { useWithdrawLockedFunds } from '../../hooks/useWithdrawLockedFunds';
import { Card } from '../ui/Card';

const { Title, Text } = Typography;

const POSITIONS_TOOLTIP =
  'Estimated value of all open positions at current market prices. Final value may differ at withdrawal.';

/** `null` or `undefined` while the agent has no value for it. */
type LockedAmount = number | null | undefined;

const isKnown = (amount: LockedAmount): amount is number => typeof amount === 'number';

const getDescription = (marketName: string, amount: LockedAmount) =>
  isKnown(amount)
    ? `Closes all open positions on ${marketName} and returns the funds to your agent wallet. Required to fully withdraw your funds from the agent.`
    : `Sell all existing positions on ${marketName} and transfer back to your agent wallet. This action is recommended before initiating the withdrawal process on Pearl.`;

// An unknown amount can't gate the initiate button, so it stays enabled.
const isInitiateDisabled = (amount: LockedAmount) => isKnown(amount) && amount <= 0;

const INITIATE_LABEL = 'Sell positions and withdraw';

const InitiateButton = styled(Button)`
  align-self: flex-start;
  height: auto;
  padding: 8px 16px;
  border-radius: 10px;
  font-size: 14px;
  background: ${COLOR.DANGER_BUTTON};
  border-color: transparent;
  color: ${COLOR.TEXT_PRIMARY};

  &:not(:disabled):hover,
  &:not(:disabled):focus {
    background: ${COLOR.DANGER_BUTTON} !important;
    border-color: transparent !important;
    color: ${COLOR.TEXT_PRIMARY} !important;
    opacity: 0.85;
  }
`;

const DangerZonePill = styled(Text)`
  align-self: flex-start;
  padding: 2px 8px;
  border-radius: 6px;
  font-size: 12px;
  font-weight: 500;
  color: ${COLOR.DANGER_PILL_TEXT};
  background: ${COLOR.DANGER_PILL_BACKGROUND};
`;

const SuccessAlert = styled(AntdAlert)`
  background: ${COLOR.GREEN_BACKGROUND};
  border-color: ${COLOR.GREEN_BACKGROUND};
  align-items: flex-start;
  padding: 16px;
  .ant-alert-message,
  .ant-alert-description {
    color: ${COLOR.GREEN};
  }
`;

const ErrorAlert = styled(AntdAlert)`
  background: ${COLOR.RED_BACKGROUND};
  border-color: ${COLOR.RED_BACKGROUND};
  align-items: center;
  padding: 12px 16px;
  .ant-alert-message {
    color: ${COLOR.RED};
    margin-bottom: 0;
  }
`;

const WarningAlert = styled(AntdAlert)`
  background: ${COLOR.YELLOW_BACKGROUND};
  border-color: ${COLOR.YELLOW_BACKGROUND};
  align-items: flex-start;
  padding: 16px;
  .ant-alert-message,
  .ant-alert-description {
    color: ${COLOR.YELLOW};
  }
`;

const Header = ({ marketName, amount }: { marketName: string; amount: LockedAmount }) => (
  <Flex vertical gap={6}>
    <DangerZonePill>Danger zone</DangerZonePill>
    <Title level={4} className="m-0 font-normal">
      Withdraw funds locked in markets
    </Title>
    <Text type="secondary">{getDescription(marketName, amount)}</Text>
  </Flex>
);

const OpenPositionsValue = ({ amount }: { amount: number }) => (
  <Flex vertical gap={6}>
    <Flex align="center" gap={6}>
      <Text type="secondary">Open positions value</Text>
      <Tooltip title={POSITIONS_TOOLTIP}>
        <InfoCircleOutlined style={{ color: COLOR.SECONDARY }} />
      </Tooltip>
    </Flex>
    <Title level={4} className="m-0 font-normal">
      ~${amount.toFixed(2)}
    </Title>
  </Flex>
);

type InitiateProps = {
  amount: LockedAmount;
  isLoading: boolean;
  onInitiate: () => void;
};

const InitiateBody = ({ amount, isLoading, onInitiate }: InitiateProps) => (
  <>
    {isKnown(amount) && <OpenPositionsValue amount={amount} />}
    <InitiateButton onClick={onInitiate} loading={isLoading} disabled={isInitiateDisabled(amount)}>
      {INITIATE_LABEL}
    </InitiateButton>
  </>
);

const SELLING_MESSAGE: Record<'armed' | 'selling', string> = {
  armed: 'Withdrawal requested. Waiting for the agent to complete its current actions...',
  selling: 'Withdrawal initiated. Selling open positions...',
};

type SellingProps = {
  amount: LockedAmount;
  mode: 'armed' | 'selling';
};

const SellingBody = ({ amount, mode }: SellingProps) => (
  <>
    {isKnown(amount) && <OpenPositionsValue amount={amount} />}
    <Flex gap={8} align="center">
      <Spin indicator={<LoadingOutlined spin style={{ color: COLOR.TEXT_PRIMARY }} />} />
      <Text type="secondary">{SELLING_MESSAGE[mode]}</Text>
    </Flex>
  </>
);

type DoneBodyProps = {
  title: string;
  description: string;
  onDismiss: () => void;
};

const DoneBody = ({ title, description, onDismiss }: DoneBodyProps) => (
  <SuccessAlert
    icon={<Info size={16} color={COLOR.GREEN} />}
    showIcon
    closable
    closeIcon={<X size={16} color={COLOR.GREEN} />}
    onClose={onDismiss}
    message={<span style={{ fontWeight: 500 }}>{title}</span>}
    description={<span style={{ display: 'inline-block', maxWidth: 470 }}>{description}</span>}
  />
);

type PartialBodyProps = {
  amount: LockedAmount;
  isLoading: boolean;
  onRetry: () => void;
  onDismiss: () => void;
};

const PartialBody = ({ amount, isLoading, onRetry, onDismiss }: PartialBodyProps) => (
  <>
    <WarningAlert
      icon={<TriangleAlert size={16} color={COLOR.YELLOW} />}
      showIcon
      closable
      closeIcon={<X size={16} color={COLOR.YELLOW} />}
      onClose={onDismiss}
      message={<span style={{ fontWeight: 500 }}>Partial withdrawal completed</span>}
      description={
        <span style={{ display: 'inline-block', maxWidth: 470 }}>
          Some positions couldn&apos;t be sold. Please try again to withdraw the remaining funds.
        </span>
      }
    />
    {isKnown(amount) && <OpenPositionsValue amount={amount} />}
    <InitiateButton onClick={onRetry} loading={isLoading} disabled={isInitiateDisabled(amount)}>
      {INITIATE_LABEL}
    </InitiateButton>
  </>
);

type ErrorBodyProps = {
  amount: LockedAmount;
  isLoading: boolean;
  onRetry: () => void;
  onDismiss: () => void;
};

const ErrorBody = ({ amount, isLoading, onRetry, onDismiss }: ErrorBodyProps) => (
  <>
    <ErrorAlert
      icon={<TriangleAlert size={16} color={COLOR.RED} />}
      showIcon
      closable
      closeIcon={<X size={16} color={COLOR.SECONDARY} />}
      onClose={onDismiss}
      message={<span style={{ fontWeight: 500 }}>Withdrawal failed</span>}
    />
    {isKnown(amount) && <OpenPositionsValue amount={amount} />}
    <InitiateButton onClick={onRetry} loading={isLoading} disabled={isInitiateDisabled(amount)}>
      {INITIATE_LABEL}
    </InitiateButton>
  </>
);

type WithdrawLockedFundsProps = {
  /**
   * Estimated USD value of currently locked positions. While it is unknown, the
   * open-positions value is hidden, the copy is adjusted, and the initiate
   * button is not gated on it.
   */
  lockedAmount?: number | null;
  /** Display name of the prediction market the agent trades on (e.g. "Polymarket"). */
  marketName: string;
};

export const WithdrawLockedFunds = ({ lockedAmount, marketName }: WithdrawLockedFundsProps) => {
  const { isLoading, isError, data, initiateWithdraw } = useWithdrawLockedFunds();
  const [dismissedResult, setDismissedResult] = useState<string | null>(null);

  const mode = data?.mode;
  const hasSold = !!data?.fills.length;
  // Errors are left out: a retry that ends the same way only renews their timestamps.
  const result = `${mode}:${data?.fills.length}`;

  const handleInitiate = useCallback(async () => {
    setDismissedResult(null);
    try {
      await initiateWithdraw();
    } catch {
      // surfaced via isError; intentionally swallowed to keep the UI in error state
    }
  }, [initiateWithdraw]);

  const handleDismiss = useCallback(() => {
    setDismissedResult(result);
  }, [result]);

  const renderBody = () => {
    // A partial sweep ends in mode=errored but with at least one filled position.
    // The UX is reframed as "completed with caveats" rather than a hard failure.
    const isPartial = mode === 'errored' && hasSold;

    if (dismissedResult !== result) {
      if (mode === 'complete') {
        return hasSold ? (
          <DoneBody
            title="Withdrawal complete!"
            description={`${marketName} positions have been sold, and funds are now in your Agent Wallet in Pearl. The agent has stopped trading and will continue when restarted.`}
            onDismiss={handleDismiss}
          />
        ) : (
          <DoneBody
            title="No open positions found"
            description="Nothing was sold. If your agent traded recently, restart it and try again later. The agent has stopped trading and will continue when restarted."
            onDismiss={handleDismiss}
          />
        );
      }
      if (isPartial) {
        return (
          <PartialBody
            amount={lockedAmount}
            isLoading={isLoading}
            onRetry={handleInitiate}
            onDismiss={handleDismiss}
          />
        );
      }
      if (mode === 'errored' || isError) {
        return (
          <ErrorBody
            amount={lockedAmount}
            isLoading={isLoading}
            onRetry={handleInitiate}
            onDismiss={handleDismiss}
          />
        );
      }
    }
    if (mode === 'armed' || mode === 'selling') {
      return <SellingBody amount={lockedAmount} mode={mode} />;
    }
    return <InitiateBody amount={lockedAmount} isLoading={isLoading} onInitiate={handleInitiate} />;
  };

  return (
    <Card $gap="24px">
      <Header marketName={marketName} amount={lockedAmount} />
      {renderBody()}
    </Card>
  );
};
