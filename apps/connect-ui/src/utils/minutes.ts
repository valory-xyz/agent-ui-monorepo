/** Whole minutes, 0 or more: only `parseMinutes` makes one. */
export type WholeMinutes = number & { readonly __brand: 'WholeMinutes' };

// Rejects values above Number.MAX_SAFE_INTEGER: they can't be held, or sent back, exactly.
export const parseMinutes = (text: string): WholeMinutes | null => {
  const trimmed = text.trim();
  if (!/^\d+$/.test(trimmed)) return null;
  const minutes = Number(trimmed);
  return Number.isSafeInteger(minutes) ? (minutes as WholeMinutes) : null;
};
