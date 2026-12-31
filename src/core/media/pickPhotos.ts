import { launchCamera, launchImageLibrary, type ImagePickerResponse } from 'react-native-image-picker';
import type { Photo } from '@core/store/session';

/** 1024 px on the long side. The picker makes the smaller copy, so big files never leave the phone. */
const small = { mediaType: 'photo', maxWidth: 1024, maxHeight: 1024, quality: 0.8, includeExtra: false } as const;
let count = 0;

export type PickResult = { photos: Photo[]; problem?: string };

export async function pickPhotos(from: 'camera' | 'gallery', most: number): Promise<PickResult> {
  try {
    return read(await (from === 'camera' ? launchCamera(small) : launchImageLibrary({ ...small, selectionLimit: most })));
  } catch {
    return { photos: [], problem: 'The photo could not be opened. Try again.' };
  }
}

function read(response: ImagePickerResponse): PickResult {
  if (response.didCancel) return { photos: [] };
  if (response.errorCode === 'camera_unavailable') return { photos: [], problem: 'No camera was found on this phone.' };
  if (response.errorCode === 'permission') return { photos: [], problem: 'Allow access to photos in the phone settings.' };
  if (response.errorCode) return { photos: [], problem: 'The photo could not be opened. Try again.' };
  const photos = (response.assets ?? []).flatMap(asset =>
    asset.uri ? [{ id: `photo-${++count}`, uri: asset.uri, type: asset.type ?? 'image/jpeg' }] : [],
  );
  return { photos };
}
