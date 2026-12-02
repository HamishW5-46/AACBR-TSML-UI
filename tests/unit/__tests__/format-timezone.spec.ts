import { DateTime } from 'luxon';
import { describe, expect, it } from 'vitest';
import { formatTimezone } from '../../../src/helpers/format-timezone';

describe('timezone labels', () => {
  it.each([
    ['Australia/Sydney', '2026-01-15T10:00', 'UTC+11:00'],
    ['Australia/Sydney', '2026-07-15T10:00', 'UTC+10:00'],
    ['Asia/Kathmandu', '2026-01-15T10:00', 'UTC+05:45'],
    ['America/St_Johns', '2026-01-15T10:00', 'UTC-03:30'],
    ['UTC', '2026-01-15T10:00', 'UTC+00:00'],
  ])('formats the browser offset for %s at %s', (zone, value, expected) => {
    expect(formatTimezone(DateTime.fromISO(value, { zone }), true)).toBe(
      expected
    );
  });
  it('capitalises the Australian daylight and standard abbreviations', () => {
    expect(
      formatTimezone(
        DateTime.fromISO('2026-01-15T10:00', {
          zone: 'Australia/Sydney',
        }).setLocale('en-AU')
      )
    ).toBe('AEDT');
    expect(
      formatTimezone(
        DateTime.fromISO('2026-07-15T10:00', {
          zone: 'Australia/Sydney',
        }).setLocale('en-AU')
      )
    ).toBe('AEST');
  });
});
