import type { Machine } from '@core/machines';
import type { Photo, Result } from '@core/store/session';

export interface MachineRow {
  key: string;
  photos: Photo[];
  /** The photo of another machine that shows this one too. */
  seenIn?: Photo;
  result: Result;
}

/** One row for each machine: photos of the same machine are put together. Open ones stay on their own. */
export function machineRows(photos: Photo[], results: Record<string, Result>, extra: Machine[]): MachineRow[] {
  const rows: MachineRow[] = [];
  const settle = (machine: Machine, result: Result, photo?: Photo) => {
    const row = rows.find(r => r.key === machine);
    if (!row) rows.push({ key: machine, photos: photo ? [photo] : [], result });
    else {
      if (photo) row.photos.push(photo);
      if (result.state === 'chosen') row.result = result;
    }
  };
  for (const photo of photos) {
    const result = results[photo.id] ?? { state: 'waiting' };
    if ('machine' in result) settle(result.machine, result, photo);
    else rows.push({ key: photo.id, photos: [photo], result });
  }
  // Only now, so that a photo of its own comes first.
  for (const photo of photos) {
    const result = results[photo.id];
    if (!result || !('machine' in result)) continue;
    for (const machine of result.also ?? [])
      if (!rows.some(row => row.key === machine))
        rows.push({ key: machine, photos: [], seenIn: photo, result: { state: 'sure', machine } });
  }
  for (const machine of extra) settle(machine, { state: 'chosen', machine });
  return rows;
}

export const settledMachines = (rows: MachineRow[]) => rows.flatMap(row => ('machine' in row.result ? [row.result.machine] : []));
export const allSettled = (rows: MachineRow[]) => rows.length > 0 && rows.every(row => 'machine' in row.result);
