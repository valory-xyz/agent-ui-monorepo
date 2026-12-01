/** Whole minutes, 0 or more, up to the largest safe integer; anything else is null. */
export const parseMinutes = (text: string): number | null => {
  const trimmed = text.trim();
  if (!/^\d+$/.test(trimmed)) return null;
  const minutes = Number(trimmed);
  return Number.isSafeInteger(minutes) ? minutes : null;
};
