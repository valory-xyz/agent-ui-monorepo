import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';

import { MinutesPerRun } from '../../src/components/MinutesPerRun/MinutesPerRun';

const INVALID = 'Enter a whole number of minutes, 0 or more.';
const FAILED_SAVE = { ok: false, status: 500, json: () => Promise.resolve({}) };

const renderComponent = (minutes = 15) => {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const ui = (value: number) => (
    <QueryClientProvider client={queryClient}>
      <MinutesPerRun minutes={value} />
    </QueryClientProvider>
  );
  const view = render(ui(minutes));
  return { ...view, rerenderWith: (value: number) => view.rerender(ui(value)) };
};

const field = () => screen.getByRole('textbox', { name: 'Minutes per run' });
const fieldWrapper = () => field().closest('.ant-input-affix-wrapper');

const enter = (value: string) => {
  fireEvent.change(field(), { target: { value } });
  fireEvent.blur(field());
};

const patchCalls = () =>
  (global.fetch as jest.Mock).mock.calls.filter(([, init]) => init?.method === 'PATCH');

/** Let a save, had one been started, reach fetch. */
const flushPendingSave = () => new Promise((resolve) => setTimeout(resolve, 0));

describe('MinutesPerRun', () => {
  beforeEach(() => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: () => Promise.resolve({ minutes_per_run: 30 }),
    });
  });

  afterEach(() => {
    const g = global as unknown as Record<string, unknown>;
    delete g['fetch'];
  });

  it('shows the saved value and the copy', () => {
    renderComponent();

    expect(field()).toHaveValue('15');
    expect(
      screen.getByText(
        'How long Connect works before Auto-run can switch to your next agent. With 0, it can switch right away.',
      ),
    ).toBeInTheDocument();
  });

  it('saves a valid change at once with PATCH /settings', async () => {
    renderComponent();

    enter('30');

    await waitFor(() => expect(patchCalls()).toHaveLength(1));
    const [url, init] = patchCalls()[0];
    expect(url).toContain('/settings');
    expect(JSON.parse(init.body)).toEqual({ minutes_per_run: 30 });
  });

  it('saves on Enter', async () => {
    renderComponent();

    fireEvent.change(field(), { target: { value: '45' } });
    fireEvent.keyDown(field(), { key: 'Enter', code: 'Enter', keyCode: 13 });

    await waitFor(() => expect(patchCalls()).toHaveLength(1));
    expect(JSON.parse(patchCalls()[0][1].body)).toEqual({ minutes_per_run: 45 });

    // the blur that follows Enter saves nothing more
    fireEvent.blur(field());
    await flushPendingSave();
    expect(patchCalls()).toHaveLength(1);
  });

  it('saves 0', async () => {
    renderComponent();

    enter('0');

    await waitFor(() => expect(patchCalls()).toHaveLength(1));
    expect(JSON.parse(patchCalls()[0][1].body)).toEqual({ minutes_per_run: 0 });
  });

  it.each(['-1', '1.5', '', 'abc'])('refuses %p inline and keeps the last saved value', (value) => {
    renderComponent();

    enter(value);

    expect(screen.getByText(INVALID)).toBeInTheDocument();
    expect(fieldWrapper()).toHaveClass('ant-input-status-error');
    expect(field()).toHaveValue('15');
    expect(patchCalls()).toHaveLength(0);
  });

  it('clears the inline error once the user types again', () => {
    renderComponent();

    enter('abc');
    fireEvent.change(field(), { target: { value: '2' } });

    expect(screen.queryByText(INVALID)).not.toBeInTheDocument();
    expect(fieldWrapper()).not.toHaveClass('ant-input-status-error');
  });

  it('sends nothing when the edited value equals the saved one', async () => {
    renderComponent();

    enter('015');

    await flushPendingSave();
    expect(patchCalls()).toHaveLength(0);
    expect(field()).toHaveValue('15');
  });

  it('shows a value changed elsewhere in an idle field, saving nothing', async () => {
    const { rerenderWith } = renderComponent();

    fireEvent.focus(field());
    rerenderWith(30);
    fireEvent.blur(field());

    await flushPendingSave();
    expect(field()).toHaveValue('30');
    expect(patchCalls()).toHaveLength(0);
  });

  it('saves the old value typed back before the refetch lands, the prop still stale', async () => {
    renderComponent(15);

    enter('20');
    await waitFor(() => expect(patchCalls()).toHaveLength(1));
    await waitFor(() => expect(field()).not.toBeDisabled());
    enter('15');

    await waitFor(() => expect(patchCalls()).toHaveLength(2));
    expect(JSON.parse(patchCalls()[1][1].body)).toEqual({ minutes_per_run: 15 });
  });

  it('shows the error and reverts to the saved value when the save fails', async () => {
    (global.fetch as jest.Mock).mockResolvedValue(FAILED_SAVE);
    renderComponent();

    enter('30');

    await waitFor(() => expect(screen.getByText('Failed to update settings.')).toBeInTheDocument());
    expect(field()).toHaveValue('15');
  });

  it("clears a failed save's error once the user types again", async () => {
    (global.fetch as jest.Mock).mockResolvedValue(FAILED_SAVE);
    renderComponent();

    enter('30');
    await waitFor(() => expect(screen.getByText('Failed to update settings.')).toBeInTheDocument());
    fireEvent.change(field(), { target: { value: '2' } });

    expect(screen.queryByText('Failed to update settings.')).not.toBeInTheDocument();
  });

  it('rolls a failed save back to the latest saved value and does not resend it', async () => {
    let fail: (value: unknown) => void = () => undefined;
    (global.fetch as jest.Mock).mockReturnValue(new Promise((resolve) => (fail = resolve)));
    const { rerenderWith } = renderComponent();

    enter('20');
    await waitFor(() => expect(patchCalls()).toHaveLength(1));
    expect(field()).toBeDisabled();
    rerenderWith(30);
    fail(FAILED_SAVE);
    await waitFor(() => expect(screen.getByText('Failed to update settings.')).toBeInTheDocument());
    expect(field()).toBeEnabled();

    expect(field()).toHaveValue('30');
    fireEvent.focus(field());
    fireEvent.blur(field());
    await flushPendingSave();
    expect(patchCalls()).toHaveLength(1);
  });

  it('shows a value changed elsewhere on the next settings read', () => {
    const { rerenderWith } = renderComponent();

    rerenderWith(30);

    expect(field()).toHaveValue('30');
  });

  it('takes a value changed elsewhere again once an edit is saved', async () => {
    const { rerenderWith } = renderComponent();

    enter('30');
    await waitFor(() => expect(patchCalls()).toHaveLength(1));
    rerenderWith(40);

    expect(field()).toHaveValue('40');
  });

  it('does not overwrite what the user is typing', () => {
    const { rerenderWith } = renderComponent();

    fireEvent.focus(field());
    fireEvent.change(field(), { target: { value: '4' } });
    rerenderWith(30);

    expect(field()).toHaveValue('4');
  });
});
