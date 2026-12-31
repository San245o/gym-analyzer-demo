import { create } from 'zustand';
import shipped from '../../data/source/machine-names.json';
import shippedStations from '../../data/source/multi-gym.json';

/** The label of a machine in the detection prompt, for example leg_press_machine. */
export type Machine = string;

/** Differs so much by brand that the app asks which stations it has. */
export const MULTI_GYM: Machine = 'multi_gym';

export interface Station {
  id: string;
  name: string;
  /** Nearly every multi-gym has it. */
  usual: boolean;
}

interface Known {
  names: Record<Machine, string>;
  stations: Station[];
}

/**
 * Label and the name people know. The app starts with its own list and takes the one of the
 * server as soon as it can, so a new machine needs no new app.
 */
export const useMachineNames = create<Known>()(() => ({
  names: shipped,
  stations: shippedStations.map(({ id, name, usual }) => ({ id, name, usual: Boolean(usual) })),
}));
export const setMachineNames = (known: Partial<Known>) => useMachineNames.setState(known);

const all = () => useMachineNames.getState().names;
export const isMachine = (label: string) => Object.keys(all()).includes(label);
export const machineName = (label: string) => (isMachine(label) ? all()[label] : label);

export function searchMachines(text: string): Machine[] {
  const names = all();
  const words = text.toLowerCase().split(/\s+/).filter(Boolean);
  return Object.keys(names)
    .filter(m => words.every(word => names[m].toLowerCase().includes(word) || m.includes(word)))
    .sort((a, b) => names[a].localeCompare(names[b]));
}
