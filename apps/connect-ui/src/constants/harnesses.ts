import { Harness } from '../types';

// The server owns which harnesses exist and their order (GET /settings
// `harnesses`); this only names them. An id missing here is skipped.
export const HARNESS_LABELS: Record<Harness, string> = {
  claude_code_desktop: 'Claude Desktop',
  claude_code_cli: 'Claude Code CLI',
  codex_desktop: 'Codex Desktop',
  codex_cli: 'Codex CLI',
  ocb_cli: 'OCB CLI',
};
