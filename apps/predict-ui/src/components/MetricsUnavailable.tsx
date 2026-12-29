import { Button, Flex } from 'antd';
import { ArrowUpRight } from 'lucide-react';
import styled from 'styled-components';

import { PolymarketIcon } from '../assets/Polymarket';
import { COLOR } from '../constants/theme';
import { getPolymarketProfileUrl } from '../utils/urls';
import { PlaceholderCard } from './ui/PlaceholderCard';

const ViewActivityButton = styled(Button)`
  padding: 8px 16px;
  border-radius: 8px;
  height: auto;
  background: ${COLOR.WHITE_TRANSPARENT_05};
  color: ${COLOR.WHITE_TRANSPARENT_75};

  &:hover {
    color: ${COLOR.WHITE_TRANSPARENT_75} !important;
    background: ${COLOR.WHITE_TRANSPARENT_10} !important;
  }
`;

type MetricsUnavailableProps = {
  /** Agent Safe address used to build the Polymarket profile link. */
  agentSafeAddress?: string | null;
};

export const MetricsUnavailable = ({ agentSafeAddress }: MetricsUnavailableProps) => {
  const profileUrl = getPolymarketProfileUrl(agentSafeAddress);

  return (
    <PlaceholderCard
      title="Activity data unavailable in this app version"
      description="You can review agent activity on Polymarket."
    >
      {profileUrl && (
        <ViewActivityButton href={profileUrl} target="_blank" rel="noopener noreferrer">
          <Flex align="center" gap={6}>
            <PolymarketIcon />
            View agent activity
            <ArrowUpRight size={16} />
          </Flex>
        </ViewActivityButton>
      )}
    </PlaceholderCard>
  );
};
