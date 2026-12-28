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

describe('isPolystratMetricsUnavailable', () => {
  afterEach(() => jest.resetModules());

  it.each([
    ['Polystrat', true, false, true],
    ['Polystrat', true, true, false],
    ['Omenstrat', false, false, false],
  ])('for %s (%s) with the switch at %s is %s', (_, isPolystratAgent, isAvailable, expected) => {
    jest.doMock('../../src/utils/agentMap', () => ({ isPolystratAgent }));
    jest.doMock('../../src/constants/featureFlags', () => ({
      ARE_POLYSTRAT_METRICS_AVAILABLE: isAvailable,
    }));
    jest.isolateModules(() => {
      expect(jest.requireActual('../../src/utils/metrics').isPolystratMetricsUnavailable).toBe(
        expected,
      );
    });
  });
});
