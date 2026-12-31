import { Txt } from '@shared/components';
import { useSession } from '@core/store/session';
import { useSettings } from '@core/store/settings';

const seconds = (ms?: number) => (ms === undefined ? '-' : `${(ms / 1000).toFixed(1)} s`);

/** Switched on in Settings. */
export function DebugLine() {
  const on = useSettings(s => s.debug);
  const { detection, workout, load3d, fps } = useSession(s => s.debug);
  if (!on) return null;
  return (
    <Txt variant="caption" color="textSecondary" center>
      {`Detection ${seconds(detection)}  |  Workout ${seconds(workout)}  |  3D load ${seconds(load3d)}  |  3D ${fps ?? '-'} fps`}
    </Txt>
  );
}
