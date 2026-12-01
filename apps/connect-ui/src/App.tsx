import { ErrorBoundary } from '@agent-ui-monorepo/ui-error-boundary';
import { GlobalStyles } from '@agent-ui-monorepo/ui-theme';
import { App as AntdApp, Flex, Spin } from 'antd';
import styled from 'styled-components';

import { CodingTool } from './components/CodingTool/CodingTool';
import { MinutesPerRun } from './components/MinutesPerRun/MinutesPerRun';
import { NewSession } from './components/NewSession/NewSession';
import { COLOR } from './constants/theme';
import { useSettings } from './hooks/useSettings';
import { GlobalStyles as ConnectGlobalStyles } from './ui/GlobalStyles';
import { SettingsGroup } from './ui/SettingsGroup';

const Panel = styled.div`
  flex: 1;
  background-color: white;
  border-left: 1px solid ${COLOR.BORDER};
  border-right: 1px solid ${COLOR.BORDER};
`;

const Profile = () => {
  const { data } = useSettings();

  if (!data) {
    return (
      <Flex justify="center" style={{ padding: 48 }}>
        <Spin />
      </Flex>
    );
  }

  return (
    <Flex vertical gap={32} style={{ padding: '48px 28px' }}>
      <NewSession harness={data.harness} />
      <SettingsGroup title="Settings">
        <CodingTool settings={data} />
        {/* a Connect build without the setting gets no field rather than an error */}
        {data.minutes_per_run !== undefined && <MinutesPerRun minutes={data.minutes_per_run} />}
      </SettingsGroup>
    </Flex>
  );
};

const App = () => {
  return (
    <ErrorBoundary>
      <AntdApp>
        <Flex vertical style={{ minHeight: '100vh', maxWidth: '760px', margin: '0 auto' }}>
          <Panel>
            <Profile />
          </Panel>
        </Flex>
        <GlobalStyles />
        <ConnectGlobalStyles />
      </AntdApp>
    </ErrorBoundary>
  );
};

export default App;
