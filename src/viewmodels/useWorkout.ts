import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api, type Order } from '@core/api/api';
import { toErrorKind } from '@core/api/errors';
import { MULTI_GYM } from '@core/machines';
import { useSession } from '@core/store/session';
import { useSettings } from '@core/store/settings';
import { machineRows, settledMachines } from './machineRows';

export function useWorkout() {
  const { photos, results, extra, stations, answers, measure } = useSession();
  const demo = useSettings(s => s.demo);
  const server = useSettings(s => s.server);
  const { body, note, ...rest } = answers;
  const order = useMemo<Order>(
    () => {
      const list = settledMachines(machineRows(photos, results, extra)).sort();
      const ticked = list.includes(MULTI_GYM) && stations?.ticked;
      const text = note.trim();
      return {
        machines: list,
        answers: { ...rest, ...(text && { note: text }) },
        ...(ticked && { stations: [...ticked].sort() }),
      };
    },
    // `rest` is a new object each time, `answers` is not.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [photos, results, extra, stations, answers],
  );
  const { machines, stations: has, answers: given } = order;
  const workout = useQuery({
    queryKey: ['workout', demo, machines, has, given],
    queryFn: async ({ signal }) => {
      const start = Date.now();
      const result = await api.workout(order, signal);
      measure({ workout: Date.now() - start });
      return result;
    },
  });
  const guess = useQuery({
    queryKey: ['first-guess', machines, has, given],
    queryFn: ({ signal }) => api.firstGuess(order, signal),
  });
  const data = workout.data;
  const first = data?.status === 'ok' ? data.exercises[0].id : guess.data?.id;

  return {
    demo,
    minutes: answers.minutes,
    workout: data,
    loading: workout.isFetching,
    error: workout.isFetching || !workout.isError ? null : toErrorKind(workout.error),
    retry: () => {
      workout.refetch();
    },
    /** The 3D files to load early. The guess comes first, then the real first exercise. */
    preload: server && first ? { server, id: first, body } : null,
  };
}
