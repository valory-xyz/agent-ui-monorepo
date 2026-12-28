import { Flex, Typography } from 'antd';
import { ChartNoAxesCombined } from 'lucide-react';
import { ReactNode } from 'react';

import { COLOR } from '../../constants/theme';
import { Card } from './Card';

const { Title, Text } = Typography;

type PlaceholderCardProps = {
  title: string;
  description: string;
  /** Optional action rendered below the text. */
  children?: ReactNode;
};

/** Stands in for the metric sections while they have nothing to show. */
export const PlaceholderCard = ({ title, description, children }: PlaceholderCardProps) => (
  <Card $gap="24px">
    <Flex vertical align="center" gap={24} className="text-center">
      <ChartNoAxesCombined size={40} color={COLOR.WHITE_TRANSPARENT_50} />

      <Flex vertical gap={8} align="center">
        <Title level={5} className="m-0 font-normal" style={{ color: COLOR.WHITE_TRANSPARENT_50 }}>
          {title}
        </Title>
        <Text type="secondary" className="text-sm">
          {description}
        </Text>
      </Flex>

      {children}
    </Flex>
  </Card>
);
