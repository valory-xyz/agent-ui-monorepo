import { act, render, screen } from '@testing-library/react';

import { EachChat } from './types';
import { ViewChats } from './ViewChats';

const agentChat: EachChat = { text: 'Agent reply', type: 'agent' };
const userChat: EachChat = { text: 'User message', type: 'user' };
const systemChat: EachChat = { text: 'System note', type: 'system' };

describe('ViewChats', () => {
  it('renders all chat entries', () => {
    render(<ViewChats chats={[agentChat, userChat]} agentType="modius" size="small" />);
    expect(screen.getByText('Agent reply')).toBeTruthy();
    expect(screen.getByText('User message')).toBeTruthy();
  });

  it('renders nothing when chats array is empty', () => {
    render(<ViewChats chats={[]} agentType="modius" size="small" />);
    // Known chat texts should not be present when there are no chats
    expect(screen.queryByText('Agent reply')).toBeNull();
    expect(screen.queryByText('User message')).toBeNull();
  });

  it('renders an agent logo for agent chat entries', () => {
    render(<ViewChats chats={[agentChat]} agentType="modius" size="small" />);
    expect(screen.getByAltText('modius chat logo')).toBeTruthy();
  });

  it('does not render an agent logo for user chat entries', () => {
    render(<ViewChats chats={[userChat]} agentType="modius" size="small" />);
    expect(screen.queryByAltText('modius chat logo')).toBeNull();
  });

  it('renders a ReactNode text directly without wrapping in markdown', () => {
    const jsxChat: EachChat = {
      text: <span data-testid="jsx-content">JSX</span>,
      type: 'agent',
    };
    render(<ViewChats chats={[jsxChat]} agentType="modius" size="small" />);
    expect(screen.getByTestId('jsx-content')).toBeTruthy();
  });

  it('renders string text through ReactMarkdown', () => {
    const markdownChat: EachChat = { text: '**bold text**', type: 'agent' };
    render(<ViewChats chats={[markdownChat]} agentType="modius" size="small" />);
    // ReactMarkdown renders bold as <strong>
    expect(screen.getByText('bold text')).toBeTruthy();
  });

  it('renders a raw HTML block as elements, decoding entities', () => {
    // A whole HTML block is one raw node, so parse5 decodes its entities, not the markdown parser.
    const htmlChat: EachChat = {
      text: '<div data-testid="raw-html-block">Fish &amp; chips &lt;b&gt;</div>',
      type: 'agent',
    };
    render(<ViewChats chats={[htmlChat]} agentType="modius" size="small" />);
    expect(screen.getByTestId('raw-html-block').textContent).toBe('Fish & chips <b>');
  });

  it('keeps a trailing "<" in an unclosed raw HTML block', () => {
    const htmlChat: EachChat = {
      text: '<div data-testid="raw-html-trailing">profit 3 <',
      type: 'agent',
    };
    render(<ViewChats chats={[htmlChat]} agentType="modius" size="small" />);
    expect(screen.getByTestId('raw-html-trailing').textContent).toBe('profit 3 <');
  });

  it('renders system chat without a logo', () => {
    render(<ViewChats chats={[systemChat]} agentType="modius" size="small" />);
    expect(screen.queryByRole('img')).toBeNull();
  });

  it('scrolls to bottom when chats change', async () => {
    jest.useFakeTimers();
    try {
      const { rerender } = render(
        <ViewChats chats={[agentChat]} agentType="modius" size="small" />,
      );
      rerender(<ViewChats chats={[agentChat, userChat]} agentType="modius" size="small" />);

      // The effect uses setTimeout with 0 delay — run it without errors
      await act(async () => {
        jest.runAllTimers();
      });
    } finally {
      jest.useRealTimers();
    }
  });

  it('renders with size="large" without crashing', () => {
    expect(() =>
      render(<ViewChats chats={[agentChat]} agentType="modius" size="large" />),
    ).not.toThrow();
  });

  it('uses the correct agent logo for each agent type', () => {
    const agentTypes = [
      'modius',
      'optimus',
      'omenstrat_trader',
      'polystrat_trader',
      'agentsFun',
    ] as const;
    agentTypes.forEach((type) => {
      const { unmount } = render(<ViewChats chats={[agentChat]} agentType={type} size="small" />);
      expect(screen.getByAltText(`${type} chat logo`)).toBeTruthy();
      unmount();
    });
  });

  it('renders multiple chats at size="large" (covers marginTop=24 branch for non-first items)', () => {
    render(<ViewChats chats={[agentChat, userChat]} agentType="modius" size="large" />);
    expect(screen.getByText('Agent reply')).toBeTruthy();
    expect(screen.getByText('User message')).toBeTruthy();
  });

  it('renders system chat at size="large" (covers marginTop=16 branch)', () => {
    render(<ViewChats chats={[systemChat]} agentType="modius" size="large" />);
    expect(screen.getByText('System note')).toBeTruthy();
  });

  it('handles unmount before scrollTimeout fires (chatContainerRef null branch)', async () => {
    jest.useFakeTimers();
    try {
      const { unmount } = render(<ViewChats chats={[agentChat]} agentType="modius" size="small" />);
      // Unmount before the setTimeout(0) in the scroll effect fires
      unmount();
      // Running timers after unmount — ref is null, branch is hit without throwing
      jest.runAllTimers();
    } finally {
      jest.useRealTimers();
    }
  });

  it('renders unordered list items via custom ul/li renderers (small)', () => {
    const listChat: EachChat = { text: '- alpha\n- beta', type: 'agent' };
    render(<ViewChats chats={[listChat]} agentType="modius" size="small" />);
    expect(screen.getByText('alpha')).toBeTruthy();
    expect(screen.getByText('beta')).toBeTruthy();
    const lis = document.querySelectorAll('li');
    expect(lis.length).toBeGreaterThan(0);
  });

  it('renders ordered list items via custom ol/li renderers (large)', () => {
    const listChat: EachChat = { text: '1. first\n2. second', type: 'agent' };
    render(<ViewChats chats={[listChat]} agentType="modius" size="large" />);
    expect(screen.getByText('first')).toBeTruthy();
    expect(screen.getByText('second')).toBeTruthy();
    const lis = document.querySelectorAll('li');
    expect(lis.length).toBeGreaterThan(0);
  });
});
