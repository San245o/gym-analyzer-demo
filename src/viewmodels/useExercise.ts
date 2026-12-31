import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { WorkoutExercise } from '@core/api/schemas';
import { useSession } from '@core/store/session';
import { useSettings } from '@core/store/settings';
import { parseEvent, playerUrl, type PlayerCommand } from './player';

const TOO_LONG = 30_000;

interface Look {
  background: string;
  accent: string;
}

/** The state of the 3D view. The text of the exercise never waits for it. */
export function useExercise(exercise: WorkoutExercise, look: Look, send: (command: PlayerCommand) => void) {
  const server = useSettings(s => s.server);
  const body = useSession(s => s.answers.body);
  const measure = useSession(s => s.measure);
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading');
  const [attempt, setAttempt] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [slow, setSlow] = useState(false);
  /** 0 is all muscles, 1 is the first one. */
  const [muscle, setMuscle] = useState(0);
  const [mistake, setMistake] = useState<string | null>(null);
  const start = useRef(Date.now());
  const { background, accent } = look;
  // The address stays the same while the view is open. A new theme is sent as a command.
  const [url] = useState(() => (server ? playerUrl(server, { mode: 'view', bg: background, accent }) : null));

  useEffect(() => {
    if (state !== 'loading') return;
    const timer = setTimeout(() => setState('failed'), TOO_LONG);
    return () => clearTimeout(timer);
  }, [state, attempt]);

  useEffect(() => {
    if (state === 'ready') send({ do: 'colors', background, accent });
  }, [state, background, accent, send]);

  const fail = useCallback(() => setState('failed'), []);

  const onMessage = (text: string) => {
    const event = parseEvent(text);
    if (event?.on === 'ready') send({ do: 'load', id: exercise.id, sex: body, shares: exercise.muscles.map(m => m.share) });
    if (event?.on === 'loaded') {
      setState('ready');
      measure({ load3d: Date.now() - start.current });
    }
    if (event?.on === 'failed') fail();
    if (event?.on === 'fps') measure({ fps: event.value });
    if (event?.on === 'muscle') chooseMuscle(event.index);
  };
  const chooseMuscle = (index: number) => {
    const next = index === muscle ? 0 : index;
    setMuscle(next);
    send({ do: 'muscle', index: next });
  };
  const showMistake = (id: string | null) => {
    setMistake(id);
    const found = exercise.mistakes.find(m => m.id === id);
    send({ do: 'compare', mistake: found ? { id: found.id, region: found.region } : null, wrong: Boolean(found) });
  };

  return {
    url: url ?? undefined,
    state: url ? state : ('failed' as const),
    attempt,
    playing,
    slow,
    muscle,
    mistake,
    muscles: useMemo(() => exercise.muscles.map((m, i) => ({ name: m.name, index: i + 1 })), [exercise]),
    onMessage,
    fail,
    chooseMuscle,
    showMistake,
    togglePlay: () => {
      send({ do: playing ? 'pause' : 'play' });
      setPlaying(!playing);
    },
    toggleSlow: () => {
      send({ do: 'speed', value: slow ? 1 : 0.35 });
      setSlow(!slow);
    },
    retry: () => {
      start.current = Date.now();
      setPlaying(true);
      setSlow(false);
      setMuscle(0);
      setMistake(null);
      setState('loading');
      setAttempt(attempt + 1);
    },
  };
}
