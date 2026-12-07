import { manipulateAsync, SaveFormat } from 'expo-image-manipulator';

import { fitWithin, THUMB_MAX_SIDE, THUMB_QUALITY, UPLOAD_QUALITY } from '@/features/media/resize';

/**
 * The bytes of a photo to upload, made smaller first (long side 1600 px, JPEG): Storage downloads cost bandwidth on
 * every view. If the photo cannot be read this way, it is sent as it is (the bucket still caps its size).
 */
export async function photoBytes(uri: string): Promise<Blob> {
  try {
    const probe = await manipulateAsync(uri, [], {});
    const size = fitWithin(probe.width, probe.height);
    const out = await manipulateAsync(uri, size ? [{ resize: size }] : [], { compress: UPLOAD_QUALITY, format: SaveFormat.JPEG });
    return await (await fetch(out.uri)).blob();
  } catch {
    return await (await fetch(uri)).blob();
  }
}

/** The bytes of a photo's light thumbnail (long side 480 px, JPEG 0.6, about 30 KB), for the feed and the grids. */
export async function thumbBytes(uri: string): Promise<Blob> {
  try {
    const probe = await manipulateAsync(uri, [], {});
    const size = fitWithin(probe.width, probe.height, THUMB_MAX_SIDE);
    const out = await manipulateAsync(uri, size ? [{ resize: size }] : [], { compress: THUMB_QUALITY, format: SaveFormat.JPEG });
    return await (await fetch(out.uri)).blob();
  } catch {
    return await photoBytes(uri);
  }
}
