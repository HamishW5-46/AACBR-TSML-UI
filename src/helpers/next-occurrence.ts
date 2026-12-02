import { DateTime } from 'luxon';

// Calendar weeks must advance in the venue/host zone, never the display zone.
// Keep wall-clock fields explicitly: a previous DST gap may have shifted them.
export function nextOccurrence(
  start: DateTime,
  end: DateTime,
  zone: string | undefined,
  now = DateTime.now()
): { start: DateTime; end: DateTime } {
  const displayZone = start.zone;
  let sourceStart = start.setZone(zone ?? start.zone);
  let sourceEnd = end.setZone(zone ?? end.zone);
  const startClock = { hour: sourceStart.hour, minute: sourceStart.minute };
  const endClock = { hour: sourceEnd.hour, minute: sourceEnd.minute };
  while (sourceStart < now) {
    sourceStart = sourceStart.plus({ weeks: 1 }).set(startClock);
    sourceEnd = sourceEnd.plus({ weeks: 1 }).set(endClock);
  }
  return {
    start: sourceStart.setZone(displayZone),
    end: sourceEnd.setZone(displayZone),
  };
}
