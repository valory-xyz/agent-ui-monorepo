import { Col, Flex, Row, Skeleton } from 'antd';
import { Frown, Unplug } from 'lucide-react';
import { ReactNode } from 'react';
import styled from 'styled-components';

import { AgentDetails } from '../components/AgentDetails';
import { ErrorState } from '../components/ErrorState';
import { Leaderboard } from '../components/Leaderboard';
import { MetricsUnavailable } from '../components/MetricsUnavailable';
import { MetricsWaiting } from '../components/MetricsWaiting';
import { AgentPerformance } from '../components/Performance';
import { ProfitOverTime } from '../components/ProfitOverTime/ProfitOverTime';
import { Strategy } from '../components/Strategy';
import { TradeHistory } from '../components/TradeHistory/TradeHistory';
import { Card } from '../components/ui/Card';
import { WithdrawLockedFunds } from '../components/WithdrawLockedFunds';
import { ARE_POLYSTRAT_METRICS_AVAILABLE } from '../constants/featureFlags';
import { useAgentDetails } from '../hooks/useAgentDetails';
import { AgentDetailsResponse } from '../types';
import { isPolystratAgent } from '../utils/agentMap';

const AgentContent = styled.div`
  display: flex;
  flex-direction: column;
  gap: 24px;
  max-width: 720px;
  width: 100%;
  margin: 48px auto 0;
`;

const AgentLoader = () => (
  <Flex vertical gap={24}>
    <AgentContent>
      <Card>
        <Row gutter={24} align="middle" justify="space-between" className="m-0">
          <Col lg={12} sm={12} xs={24} className="p-0">
            <Skeleton.Input active size="small" />
          </Col>
          <Col lg={12} sm={12} xs={24} className="p-0">
            <Skeleton.Input active size="small" />
          </Col>
        </Row>
      </Card>

      <Card>
        <Skeleton.Input active />
        <Row gutter={[24, 24]} align="middle" justify="space-between" className="m-0">
          {[0, 1, 2, 3, 4, 5].map((index) => (
            <Col key={index} lg={8} sm={12} xs={24} className="p-0">
              <Skeleton.Input active style={{ width: 196 }} />
            </Col>
          ))}
        </Row>
      </Card>
    </AgentContent>
  </Flex>
);

const LoadingFailed = () => (
  <ErrorState
    title="Error loading data"
    description="Something went wrong while loading data."
    icon={Unplug}
  />
);

const AgentError = () => (
  <Flex vertical gap={24}>
    <AgentContent>
      <LoadingFailed />
    </AgentContent>
  </Flex>
);

const AgentNotFound = () => (
  <Flex vertical gap={24}>
    <AgentContent>
      <ErrorState
        title="404 | Agent not found"
        description="This address probably doesn't belong to an Olas agent."
        icon={Frown}
      />
    </AgentContent>
  </Flex>
);

type AgentLayoutProps = {
  agentDetails?: AgentDetailsResponse;
  /** Section rendered between the agent details and the strategy card. */
  children: ReactNode;
  /** Hides the dates row while neither date is known. */
  hideMissingDates?: boolean;
  lockedAmount?: number | null;
};

const AgentLayout = ({
  agentDetails,
  children,
  hideMissingDates = false,
  lockedAmount,
}: AgentLayoutProps) => {
  const createdAt = agentDetails?.created_at;
  const lastActiveAt = agentDetails?.last_active_at;
  const showDates = !hideMissingDates || !!createdAt || !!lastActiveAt;

  return (
    <Flex vertical gap={24}>
      <AgentContent>
        {showDates && <AgentDetails createdAt={createdAt} lastActiveAt={lastActiveAt} />}
        {children}
        <Strategy />
        <WithdrawLockedFunds
          lockedAmount={lockedAmount}
          marketName={isPolystratAgent ? 'Polymarket' : 'Omen'}
        />
      </AgentContent>
    </Flex>
  );
};

const isPolystratMetricsUnavailable = isPolystratAgent && !ARE_POLYSTRAT_METRICS_AVAILABLE;

export const Agent = () => {
  const { data, state, isAgentDetailsLoading, isAgentDetailsError } = useAgentDetails();
  const { agentDetails, performance } = data;

  // In the metrics-unavailable state the page must not depend on
  // /agent/performance (its subgraph isn't indexed yet and may error), so gate
  // on the agent-details query alone and render the card regardless.
  if (isPolystratMetricsUnavailable) {
    if (isAgentDetailsLoading) return <AgentLoader />;
    if (isAgentDetailsError) return <AgentError />;
    if (!agentDetails) return <AgentNotFound />;

    return (
      <AgentLayout agentDetails={agentDetails}>
        <MetricsUnavailable agentSafeAddress={agentDetails.id} />
      </AgentLayout>
    );
  }

  if (state === 'loading') return <AgentLoader />;

  // One layout for the other states keeps the withdraw card mounted, and with it
  // a withdrawal in progress, when the state changes.
  const isFull = state === 'full';
  return (
    <AgentLayout
      agentDetails={agentDetails}
      hideMissingDates={!isFull}
      lockedAmount={isFull ? performance?.metrics.funds_locked_in_markets : undefined}
    >
      {state === 'error' && <LoadingFailed />}
      {state === 'waiting' && <MetricsWaiting />}
      {isFull && performance && (
        <>
          <AgentPerformance performance={performance} />
          <Leaderboard />
          <ProfitOverTime />
          <TradeHistory />
        </>
      )}
    </AgentLayout>
  );
};
