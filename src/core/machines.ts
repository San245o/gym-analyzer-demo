import { create } from 'zustand';
import shipped from '../../data/source/machine-names.json';

/** The label of a machine in the detection prompt, for example leg_press_machine. */
export type Machine = string;

/**
 * Label and the name people know. The app starts with its own list and takes the one of the
 * server as soon as it can, so a new machine needs no new app.
 */
export const useMachineNames = create<{ names: Record<Machine, string> }>()(() => ({ names: shipped }));
export const setMachineNames = (names: Record<Machine, string>) => useMachineNames.setState({ names });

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
