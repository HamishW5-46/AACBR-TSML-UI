import { DateTime, Settings } from 'luxon';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { loadMeetingData } from '../../../src/helpers/load-meeting-data';
import { nextOccurrence } from '../../../src/helpers/next-occurrence';
import { formatGoogleUrl } from '../../../src/helpers/format-google-url';
import { formatIcs } from '../../../src/helpers/format-ics';
import { defaults } from '../../../src/hooks';
import type { JSONData } from '../../../src/types';

const originalZone = Settings.defaultZone;
const originalNow = Settings.now;
beforeEach(() => {
  Settings.defaultZone = 'Australia/Perth';
  Settings.now = () => Date.parse('2026-10-02T02:00:00Z');
});
afterEach(() => {
  Settings.defaultZone = originalZone;
  Settings.now = originalNow;
  vi.restoreAllMocks();
});
const load = (
  overrides: Partial<JSONData> = {},
  fallback = 'Australia/Sydney'
) =>
  loadMeetingData(
    [
      {
        slug: 'test',
        name: 'Meeting',
        formatted_address: 'Online',
        day: 0,
        time: '09:00',
        timezone: 'Australia/Sydney',
        conference_url: 'https://zoom.us/j/123',
        ...overrides,
      },
    ],
    {
      coordinates: false,
      distance: false,
      geolocation: false,
      inactive: false,
      location: false,
      region: false,
      sharing: false,
      time: false,
      type: false,
      weekday: false,
    },
    defaults,
    defaults.strings.en,
    fallback
  );

describe('Australian presentation and meeting-local schedules', () => {
  it('uses the next Sunday offset after Sydney DST starts', () => {
    const { meetings } = load();
    expect(meetings.test.start?.toISO()).toBe('2026-10-04T09:00:00.000+11:00');
    expect(meetings.test.start?.locale).toBe('en-AU');
  });
  it('uses the next Sunday offset after Sydney DST ends', () => {
    Settings.now = () => Date.parse('2026-04-03T02:00:00Z');
    expect(load().meetings.test.start?.toISO()).toBe(
      '2026-04-05T09:00:00.000+10:00'
    );
  });
  it.each([
    { formatted_address: 'Online' },
    {
      formatted_address: '1 Main St, Canberra, ACT, Australia',
      conference_url: undefined,
    },
    { formatted_address: '1 Main St, Canberra, ACT, Australia' },
  ])(
    'keeps online, physical and hybrid list times in the source zone: %o',
    context => {
      const meeting = load(context).meetings.test;
      expect(meeting.start?.zoneName).toBe('Australia/Sydney');
      expect(meeting.timezone).toBe('Australia/Sydney');
      expect(meeting.start?.hour).toBe(9);
    }
  );
  it('uses the fallback as source only and honours an explicit source zone', () => {
    expect(
      load({ timezone: undefined }, 'Australia/Brisbane').meetings.test.start
        ?.hour
    ).toBe(9);
    expect(load({}, 'UTC').meetings.test.start?.hour).toBe(9);
  });
  it('keeps source weekday indexes and sorting when the browser is on another day', () => {
    Settings.defaultZone = 'America/Los_Angeles';
    const { meetings, indexes } = load({ day: 1, time: '00:30' });
    expect(meetings.test.start?.weekday).toBe(1);
    expect(indexes.weekday[0].key).toBe('monday');
    expect(meetings.test.minutes_week).toBe(
      1440 + meetings.test.start!.hour * 60 + 30
    );
  });
  it('keeps an overnight Sunday occurrence ongoing on Monday', () => {
    Settings.now = () => Date.parse('2026-10-04T13:30:00Z');
    const meeting = load({ time: '23:00', end_time: '01:00' }).meetings.test;
    expect(meeting.start?.setZone('Australia/Sydney').toISODate()).toBe(
      '2026-10-04'
    );
    expect(meeting.end?.setZone('Australia/Sydney').toISODate()).toBe(
      '2026-10-05'
    );
    expect(meeting.end!.diff(meeting.start!, 'hours').hours).toBe(2);
  });
  it('formats date-only updates in Australian order without moving the date', () => {
    expect(load({ updated: '2026-10-04' }).meetings.test.updated).toBe(
      '04/10/2026'
    );
  });
  it('converts a timestamp from its source zone before formatting the date', () => {
    Settings.defaultZone = 'America/Los_Angeles';
    expect(load({ updated: '2026-10-04 00:30:00' }).meetings.test.updated).toBe(
      '03/10/2026'
    );
  });
  it('leaves appointment meetings without an invented time', () => {
    expect(
      load({ day: undefined, time: undefined }).meetings.test.start
    ).toBeUndefined();
  });
});

describe('calendar occurrences', () => {
  it('advances in the host zone across DST, even when displayed in Perth', () => {
    const start = DateTime.fromISO('2026-09-27T09:00', {
      zone: 'Australia/Sydney',
    }).setZone('Australia/Perth');
    const end = start.plus({ hours: 1 });
    const next = nextOccurrence(start, end, 'Australia/Sydney');
    expect(next.start.toISO()).toBe('2026-10-04T06:00:00.000+08:00');
    const meeting = { ...load().meetings.test, start, end };
    const url = new URL(formatGoogleUrl(meeting)!);
    expect(url.searchParams.get('dates')).toBe(
      '20261003T220000Z/20261003T230000Z'
    );
    window.URL.createObjectURL = vi.fn();
    formatIcs(meeting);
    const blob = vi.mocked(window.URL.createObjectURL).mock.calls[0][0] as Blob;
    const reader = new FileReader();
    const content = new Promise<string>(resolve => {
      reader.onload = () => resolve(String(reader.result));
    });
    reader.readAsText(blob);
    expect(meeting.start).toBe(start);
    expect(meeting.end).toBe(end);
    return content.then(text =>
      expect(text).toContain('DTSTART;TZID=Australia/Sydney:20261004T090000')
    );
  });
});
