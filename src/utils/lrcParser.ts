import type { LrcLine } from '../types/music';

const TIMESTAMP_REGEX = /\[(\d{1,3}):(\d{1,2})(?:[.:](\d{1,3}))?\]/g;
const META_TAG_REGEX = /^\[(ti|ar|al|by|offset|re|ve):/i;

/**
 * Parse standard LRC lyrics into sorted timestamped lines.
 * Supports multi-timestamp lines (e.g. `[00:12.00][01:05.30]Chorus`) and
 * normalizes 2-digit or 3-digit millisecond suffixes.
 */
export function parseLrc(rawLrc?: string | null): LrcLine[] {
  if (!rawLrc || !rawLrc.trim()) return [];

  const result: LrcLine[] = [];
  const rawLines = rawLrc.split(/\r?\n/);

  for (const rawLine of rawLines) {
    const trimmed = rawLine.trim();
    if (!trimmed) continue;
    if (META_TAG_REGEX.test(trimmed)) continue;

    const times: number[] = [];
    TIMESTAMP_REGEX.lastIndex = 0;
    let match: RegExpExecArray | null;
    while ((match = TIMESTAMP_REGEX.exec(trimmed)) !== null) {
      const minutes = parseInt(match[1], 10);
      const seconds = parseInt(match[2], 10);
      const msRaw = match[3] ?? '0';
      const millis =
        msRaw.length === 1
          ? parseInt(msRaw, 10) * 100
          : msRaw.length === 2
            ? parseInt(msRaw, 10) * 10
            : parseInt(msRaw.slice(0, 3), 10);

      const totalSeconds = minutes * 60 + seconds + millis / 1000;
      if (Number.isFinite(totalSeconds)) {
        times.push(totalSeconds);
      }
    }

    if (times.length === 0) continue;

    const text = trimmed.replace(TIMESTAMP_REGEX, '').trim();
    if (!text) continue;

    for (const time of times) {
      result.push({ time, text });
    }
  }

  result.sort((a, b) => a.time - b.time);
  return result;
}

/**
 * Binary-search the active lyric line index for a given playback time in seconds.
 */
export function findActiveLrcIndex(lines: LrcLine[], currentTime: number): number {
  if (lines.length === 0) return -1;
  if (currentTime < lines[0].time) return -1;

  let low = 0;
  let high = lines.length - 1;
  let active = 0;

  while (low <= high) {
    const mid = (low + high) >> 1;
    if (lines[mid].time <= currentTime + 0.08) {
      active = mid;
      low = mid + 1;
    } else {
      high = mid - 1;
    }
  }

  return active;
}

export function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '00:00';
  const total = Math.floor(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}
