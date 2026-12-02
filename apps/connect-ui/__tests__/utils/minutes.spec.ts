import { parseMinutes } from '../../src/utils/minutes';

describe('parseMinutes', () => {
  it.each([
    ['0', 0],
    ['15', 15],
    [' 240 ', 240],
    ['100000', 100000],
    ['9007199254740991', Number.MAX_SAFE_INTEGER],
  ])('accepts %p', (text, expected) => {
    expect(parseMinutes(text)).toBe(expected);
  });

  it.each(['', '-1', '1.5', 'abc', '1e3', '9007199254740992', '99999999999999999999'])(
    'rejects %p',
    (text) => {
      expect(parseMinutes(text)).toBeNull();
    },
  );
});
