import { api } from '@core/api/api';
import { toErrorKind } from '@core/api/errors';
import { isMachine } from '@core/machines';
import { useSession, type Photo } from '@core/store/session';

const AT_ONCE = 4;

/**
 * Sends the photos that have no result yet, four at a time. Each result shows up as soon
 * as it is there, and one failed photo does not stop the others.
 */
export async function detect(photos: Photo[]) {
  const { setResult, measure } = useSession.getState();
  const queue = photos.filter(photo => {
    const result = useSession.getState().results[photo.id];
    return !result || result.state === 'failed';
  });
  if (!queue.length) return;
  for (const photo of queue) setResult(photo.id, { state: 'waiting' });
  const start = Date.now();
  const worker = async () => {
    for (let photo = queue.shift(); photo; photo = queue.shift()) {
      try {
        const answer = await api.detect(photo);
        if (answer.status === 'sure' && isMachine(answer.machine))
          setResult(photo.id, { state: 'sure', machine: answer.machine });
        else
          setResult(photo.id, { state: 'unsure', guesses: answer.status === 'unsure' ? answer.guesses.filter(isMachine) : [] });
      } catch (error) {
        setResult(photo.id, { state: 'failed', error: toErrorKind(error) });
      }
    }
  };
  await Promise.all(Array.from({ length: Math.min(AT_ONCE, queue.length) }, worker));
  measure({ detection: Date.now() - start });
}
