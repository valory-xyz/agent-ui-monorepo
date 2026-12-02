// Capped at the largest safe integer: a larger number can't be held, or sent back, exactly.
export const parseMinutes = (text: string): number | null => {
  const trimmed = text.trim();
  if (!/^\d+$/.test(trimmed)) return null;
  const minutes = Number(trimmed);
  return Number.isSafeInteger(minutes) ? minutes : null;
};
