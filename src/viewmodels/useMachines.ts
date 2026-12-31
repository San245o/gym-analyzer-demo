import { useEffect, useMemo, useState } from 'react';
import { searchMachines, useMachineNames, type Machine } from '@core/machines';
import { useSession } from '@core/store/session';
import { useSettings } from '@core/store/settings';
import { detect } from './detect';
import { allSettled, machineRows, settledMachines, type MachineRow } from './machineRows';

export function useMachines() {
  const { photos, results, extra, setResult, setExtra, removePhotos } = useSession();
  const demo = useSettings(s => s.demo);
  // Draws the list again when the server knows more machines.
  useMachineNames();
  const rows = useMemo(() => machineRows(photos, results, extra), [photos, results, extra]);
  /** The row that is being changed, 'new' for a machine added by hand, or null. */
  const [editing, setEditing] = useState<MachineRow | 'new' | null>(null);
  const [search, setSearch] = useState('');

  useEffect(() => {
    detect(useSession.getState().photos.filter(photo => !useSession.getState().results[photo.id]));
  }, []);

  const choose = (row: MachineRow, machine: Machine) => {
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
    done: allSettled(rows),
    hint: waiting
      ? `Looking at ${waiting} ${waiting === 1 ? 'photo' : 'photos'}...`
      : open
      ? `${open} ${open === 1 ? 'photo needs' : 'photos need'} your answer first.`
      : null,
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
      removePhotos(row.photos.map(photo => photo.id));
      setExtra(extra.filter(machine => machine !== row.key));
    },
    retry: (row: MachineRow) => detect(row.photos),
  };
}
