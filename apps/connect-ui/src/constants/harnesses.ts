import { Harness } from '../types';

// Display names for the harnesses this build knows; the server owns which exist.
const HARNESS_LABELS: Record<Harness, string> = {
  claude_code_desktop: 'Claude Desktop',
  claude_code_cli: 'Claude Code CLI',
  codex_desktop: 'Codex Desktop',
  codex_cli: 'Codex CLI',
  ocb_cli: 'OCB CLI',
};

/** The display name, or undefined for an id this build does not know (a newer Connect). */
export const harnessLabel = (id: string): string | undefined =>
  Object.prototype.hasOwnProperty.call(HARNESS_LABELS, id)
    ? HARNESS_LABELS[id as Harness]
    : undefined;
