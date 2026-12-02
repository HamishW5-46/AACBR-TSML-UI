import { DateTime } from 'luxon';

// Browser time remains in the viewer's zone; UTC describes its offset.
export const formatTimezone = (time: DateTime, utcOffset = false): string =>
  utcOffset
    ? `UTC${time.toFormat('ZZ')}`
    : time.toFormat('ZZZZ').toUpperCase().replace(/^GMT/, 'UTC');
