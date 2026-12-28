import { isKnown } from '../../src/utils/metrics';

describe('isKnown', () => {
  it.each([
    [0, true],
    [-1.5, true],
    [null, false],
    [undefined, false],
  ])('returns for %s: %s', (value, expected) => {
    expect(isKnown(value)).toBe(expected);
  });
});
