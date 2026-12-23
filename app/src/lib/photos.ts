/**
 * Meal photos: take or choose one, shrink it to at most 1280 px on the long side as JPEG, and upload it to the
 * private meal-photos bucket under the person's own folder (<uid>/<meal id>/<slot>.jpg).
 * Shrinking keeps uploads quick on mobile data and keeps the AI request small.
 */
import {Capacitor} from '@capacitor/core';
import {Camera} from '@capacitor/camera';
import {supabase} from './supabase';

const MAX_SIDE = 1280;
const QUALITY = 0.82;

export type Photo = {blob: Blob; url: string};

export async function capturePhoto(source: 'camera' | 'gallery'): Promise<Photo | null> {
  let webPath: string | undefined;
  try {
    if (source === 'camera') {
      webPath = (await Camera.takePhoto({quality: 90, targetWidth: 2000, targetHeight: 2000, correctOrientation: true,
        webUseInput: !Capacitor.isNativePlatform()})).webPath;
    } else {
      webPath = (await Camera.chooseFromGallery({limit: 1, webUseInput: !Capacitor.isNativePlatform()} as never)).results[0]?.webPath;
    }
  } catch (e) {
    if (/cancel/i.test(String(e))) return null; // the person backed out
    throw e;
  }
  if (!webPath) return null;
  const blob = await shrink(await (await fetch(webPath)).blob());
  return {blob, url: URL.createObjectURL(blob)};
}

export async function shrink(input: Blob): Promise<Blob> {
  const bitmap = await createImageBitmap(input);
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const w = Math.round(bitmap.width * scale), h = Math.round(bitmap.height * scale);
  const canvas = new OffscreenCanvas(w, h);
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, w, h);
  bitmap.close();
  return canvas.convertToBlob({type: 'image/jpeg', quality: QUALITY});
}

export async function uploadPhoto(uid: string, mealId: string, slot: 'top' | 'side', blob: Blob): Promise<string> {
  const path = `${uid}/${mealId}/${slot}.jpg`;
  const {error} = await supabase.storage.from('meal-photos').upload(path, blob, {contentType: 'image/jpeg', upsert: true});
  if (error) throw new Error(`The photo could not be uploaded: ${error.message}`);
  return path;
}

/** A short-lived link to show a stored photo (the bucket is private). */
export async function photoUrl(path: string): Promise<string | null> {
  const {data} = await supabase.storage.from('meal-photos').createSignedUrl(path, 3600);
  return data?.signedUrl ?? null;
}
