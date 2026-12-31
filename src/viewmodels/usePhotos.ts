import { useState } from 'react';
import { pickPhotos } from '@core/media/pickPhotos';
import { MAX_PHOTOS, useSession } from '@core/store/session';

export function usePhotos() {
  const photos = useSession(s => s.photos);
  const addPhotos = useSession(s => s.addPhotos);
  const removePhotos = useSession(s => s.removePhotos);
  const [problem, setProblem] = useState<string>();
  const room = MAX_PHOTOS - photos.length;

  const add = async (from: 'camera' | 'gallery') => {
    if (room <= 0) return;
    const picked = await pickPhotos(from, room);
    setProblem(picked.problem);
    addPhotos(picked.photos);
  };
  return { photos, room, problem, add, remove: (id: string) => removePhotos([id]) };
}
