import { api } from '@core/api/api';
import { MULTI_GYM, useMachineNames } from '@core/machines';
import { useSession } from '@core/store/session';
import type { MachineRow } from './machineRows';

export const multiGym = (rows: MachineRow[]) =>
  rows.find(({ key, result }) => key === MULTI_GYM && 'machine' in result && result.machine === MULTI_GYM);

/** Which photos the ticks belong to. The same ones are not looked at twice, so the user's changes stay. */
export const stationsKey = (row: MachineRow) => row.photos.map(({ id }) => id).join(' ');

/**
 * Asks which stations the multi-gym has and ticks them. Several photos can show different sides of
 * it, so what one of them shows counts. Without an answer the usual stations are ticked.
 */
export async function checkStations(row: MachineRow) {
  const { setStations } = useSession.getState();
  const key = stationsKey(row);
  if (useSession.getState().stations?.key === key) return;
  setStations({ key, ticked: null });
  const found = (
    await Promise.all(
      row.photos.map(photo =>
        api.stations(photo).then(
          ({ stations }) => stations,
          () => [],
        ),
      ),
    )
  ).flat();
  // The user may have removed it in the meantime, or added a photo.
  if (useSession.getState().stations?.key !== key) return;
  const { stations } = useMachineNames.getState();
  const ticked = stations.filter(({ id, usual }) => (found.length ? found.includes(id) : usual)).map(({ id }) => id);
  setStations({ key, ticked });
}
