import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';

import App from '../src/App';
import { ConnectSettings } from '../src/types';

const settings: ConnectSettings = {
  protected: {
    mode: 'restricted',
    whitelist: { gnosis: ['0x735faab1c4ec41128c367afb5c3bac73509f70bb'] },
  },
  harness: 'claude_code_desktop',
  harnesses: [
    { id: 'claude_code_desktop', available: true },
    { id: 'claude_code_cli', available: true },
    { id: 'codex_desktop', available: true },
    { id: 'codex_cli', available: true },
    {
      id: 'ocb_cli',
      available: false,
      unavailable_reason: 'model_unavailable',
    },
  ],
  minutes_per_run: 15,
};

const renderApp = () => {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <App />
    </QueryClientProvider>,
  );
};

describe('App', () => {
  beforeEach(() => {
    global.fetch = jest.fn();
  });

  afterEach(() => {
    const g = global as unknown as Record<string, unknown>;
    delete g['fetch'];
  });

  it('shows a spinner while settings are loading', () => {
    (global.fetch as jest.Mock).mockReturnValue(new Promise(() => undefined));

    const { container } = renderApp();

    expect(container.querySelector('.ant-spin')).toBeInTheDocument();
  });

  it('renders all sections once settings load', async () => {
    (global.fetch as jest.Mock).mockResolvedValue({
      ok: true,
      json: () => Promise.resolve(settings),
    });

    renderApp();

    await waitFor(() => expect(screen.getByText('New session')).toBeInTheDocument());
    expect(screen.getByText('Coding tool')).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Minutes per run' })).toHaveValue('15');
    // The Restricted/Unrestricted mode and Whitelisted addresses sections were
    // removed from the agent UI.
    expect(screen.queryByText('Transaction mode')).not.toBeInTheDocument();
    expect(screen.queryByText('Whitelisted addresses')).not.toBeInTheDocument();
  });

  it('shows a saved 0 rather than hiding the field', async () => {
    (global.fetch as jest.Mock).mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ ...settings, minutes_per_run: 0 }),
    });

    renderApp();

    await waitFor(() =>
      expect(screen.getByRole('textbox', { name: 'Minutes per run' })).toHaveValue('0'),
    );
  });

  it('hides Minutes per run for a Connect build that does not report it', async () => {
    const legacy: ConnectSettings = { ...settings };
    delete legacy.minutes_per_run;
    (global.fetch as jest.Mock).mockResolvedValue({
      ok: true,
      json: () => Promise.resolve(legacy),
    });

    renderApp();

    await waitFor(() => expect(screen.getByText('Coding tool')).toBeInTheDocument());
    expect(screen.queryByText('Minutes per run')).not.toBeInTheDocument();
  });
});
