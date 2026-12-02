import { Harness } from '../types';

const HARNESS_LABELS: Record<Harness, string> = {
  claude_code_desktop: 'Claude Desktop',
  claude_code_cli: 'Claude Code CLI',
  codex_desktop: 'Codex Desktop',
  codex_cli: 'Codex CLI',
  ocb_cli: 'OCB CLI',
};

/** Whether this build knows `id`; a newer Connect may send others. */
export const isKnownHarness = (id: string): id is Harness =>
  Object.prototype.hasOwnProperty.call(HARNESS_LABELS, id);

/** The display name, or undefined for an id this build does not know. */
export const harnessLabel = (id: string): string | undefined =>
  isKnownHarness(id) ? HARNESS_LABELS[id] : undefined;
