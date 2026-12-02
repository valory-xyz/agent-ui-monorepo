import type { WholeMinutes } from './utils/minutes';

/**
 * Shapes mirror pearl-connect's API (PR #7/#8 stack):
 * - GET /settings returns the canonical nested shape.
 * - PATCH /settings is a JSON merge-patch; the keystore password gates the
 *   `protected` object (mode/whitelist), while `harness` needs no password.
 * - POST /session opens an agent session on demand; a deep link that
 *   won't open is a 200 with {launched: false, error} for the UI to show.
 */

export type TransactionMode = 'restricted' | 'unrestricted';

/**
 * Which harness the server opens the workspace session in. The server keeps
 * the canonical list and rejects anything else, so this union must match
 * pearl-connect's `HARNESSES` (connect/settings.py).
 */
export type Harness =
  | 'claude_code_cli'
  | 'claude_code_desktop'
  | 'codex_cli'
  | 'codex_desktop'
  | 'ocb_cli';

/** Why the server will not open a harness on this instance. */
export type HarnessUnavailableReason = 'windows_unsupported' | 'model_unavailable';

/**
 * One entry of GET /settings `harnesses`, the server's display order. A
 * reason comes with, and only with, an unavailable harness.
 */
export type HarnessOption =
  | { id: string; available: true }
  | {
      id: string;
      available: false;
      /** A newer Connect may send one this build has no text for. */
      unavailable_reason: string;
    };

/** chain -> addresses the service safe may call in restricted mode */
export type Whitelist = Record<string, string[]>;

/** The integrity-checked guardrail state. */
export type ProtectedSettings = {
  mode: TransactionMode;
  whitelist: Whitelist;
};

export type ConnectSettings = {
  protected: ProtectedSettings;
  /** A newer Connect may send an id this build does not know; see `isKnownHarness`. */
  harness: string;
  /** Absent from Connect builds that predate harness availability. */
  harnesses?: HarnessOption[];
  /** Absent from Connect builds that predate it. */
  minutes_per_run?: number;
};

/**
 * Merge-patch body: omitted fields keep their current values. The whitelist
 * is deliberately absent — the server rejects any whitelist patch with
 * 422 WHITELIST_FROZEN (read-only via the API for now).
 */
export type SettingsPatch = {
  /** Required iff `protected` is present. */
  password?: string;
  protected?: {
    mode?: TransactionMode;
  };
  harness?: Harness;
  minutes_per_run?: WholeMinutes;
};

export type SessionResponse = {
  launched: boolean;
  harness: string;
  error?: string;
};
