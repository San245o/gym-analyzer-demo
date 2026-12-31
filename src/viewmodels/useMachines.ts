import { useEffect, useMemo, useState } from 'react';
import { searchMachines, useMachineNames, type Machine } from '@core/machines';
import { useSession } from '@core/store/session';
import { useSettings } from '@core/store/settings';
import { detect } from './detect';
import { checkStations, multiGym, stationsKey } from './stations';
import { allSettled, machineRows, settledMachines, type MachineRow } from './machineRows';

export function useMachines() {
  const { photos, results, extra, setResult, setExtra, removePhotos, stations, setStations } = useSession();
  const demo = useSettings(s => s.demo);
  // Draws the list again when the server knows more machines.
  const known = useMachineNames();
  const rows = useMemo(() => machineRows(photos, results, extra), [photos, results, extra]);
  /** The row that is being changed, 'new' for a machine added by hand, or null. */
  const [editing, setEditing] = useState<MachineRow | 'new' | null>(null);
  const [search, setSearch] = useState('');

  useEffect(() => {
    detect(useSession.getState().photos.filter(photo => !useSession.getState().results[photo.id]));
  }, []);

  const multi = multiGym(rows);
  const multiKey = multi ? stationsKey(multi) : null;
  useEffect(() => {
    if (multi) checkStations(multi);
    else if (useSession.getState().stations) setStations(null);
    // Only when a multi-gym appears, goes away or gets another photo.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [multiKey]);
  const ticked = multi ? stations?.ticked ?? null : null;

  /** Takes a machine out of the photos that show it next to another one. */
  const forget = (machine: string) => {
    for (const [id, result] of Object.entries(results))
      if ('machine' in result && result.also?.includes(machine))
        setResult(id, { ...result, also: result.also.filter(one => one !== machine) });
  };
  const choose = (row: MachineRow, machine: Machine) => {
    forget(row.key);
    if (row.seenIn && !extra.includes(row.key)) return setExtra([...extra, machine]);
    for (const photo of row.photos) setResult(photo.id, { state: 'chosen', machine });
    if (!row.photos.length) setExtra(extra.map(m => (m === row.key ? machine : m)));
    else if (extra.includes(row.key)) setExtra(extra.filter(m => m !== row.key));
  };
  const close = () => {
    setEditing(null);
    setSearch('');
  };
  const waiting = rows.filter(row => row.result.state === 'waiting').length;
  const open = rows.filter(row => row.result.state === 'unsure' || row.result.state === 'failed').length;

  return {
    demo,
    rows,
    done: allSettled(rows) && (!multi || Boolean(ticked?.length)),
    hint: waiting
      ? `Looking at ${waiting} ${waiting === 1 ? 'photo' : 'photos'}...`
      : open
      ? `${open} ${open === 1 ? 'photo needs' : 'photos need'} your answer first.`
      : multi && !ticked
      ? 'Looking for the stations of your multi-gym...'
      : multi && !ticked?.length
      ? 'Pick at least one station of your multi-gym.'
      : null,
    /** Only for the multi-gym: what it can have, and what is ticked. Null while Gemini is looking. */
    stationsOf: (row: MachineRow) =>
      row !== multi ? undefined : ticked && known.stations.map(({ id, name }) => ({ id, name, on: ticked.includes(id) })),
    toggleStation: (id: string) => {
      if (!stations || !ticked) return;
      setStations({ ...stations, ticked: ticked.includes(id) ? ticked.filter(t => t !== id) : [...ticked, id] });
    },
    editing,
    search,
    setSearch,
    found: searchMachines(search),
    current: editing && editing !== 'new' ? settledMachines([editing])[0] : undefined,
    edit: setEditing,
    close,
    pick: (machine: Machine) => {
      if (editing === 'new') setExtra([...extra, machine]);
      else if (editing) choose(editing, machine);
      close();
    },
    choose,
    remove: (row: MachineRow) => {
      forget(row.key);
      removePhotos(row.photos.map(photo => photo.id));
      setExtra(extra.filter(machine => machine !== row.key));
    },
    retry: (row: MachineRow) => detect(row.photos),
  };
}
