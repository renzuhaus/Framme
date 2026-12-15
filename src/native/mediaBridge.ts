import { Capacitor, registerPlugin } from '@capacitor/core';
import { Camera, CameraResultType, CameraSource } from '@capacitor/camera';
import { Haptics, ImpactStyle } from '@capacitor/haptics';

export interface FrammeMediaPlugin {
  saveImageToGallery(options: {
    base64Data: string;
    fileName: string;
    mimeType: string;
    albumName: string;
  }): Promise<{ uri: string; path: string }>;

  startMp4Session(options: {
    width: number;
    height: number;
    fps: number;
    fileName: string;
    albumName: string;
  }): Promise<{ sessionId: string }>;

  appendMp4Frame(options: {
    sessionId: string;
    jpegBase64: string;
    frameIndex: number;
  }): Promise<void>;

  finishMp4Session(options: {
    sessionId: string;
  }): Promise<{ uri: string; path: string }>;

  cancelMp4Session(options: { sessionId: string }): Promise<void>;
}

export const FrammeMedia = registerPlugin<FrammeMediaPlugin>('FrammeMedia');

export function isNativeAndroid(): boolean {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
}

export async function triggerLightHaptic(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    await Haptics.impact({ style: ImpactStyle.Light });
  } catch {
    // ignore
  }
}

export function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

/**
 * Downscales massive 48MP mobile camera images to a crisp max 2400px edge so editing
 * and multi-slide carousels remain buttery smooth without losing Instagram 2K sharpness.
 */
export async function normalizePhotoDataUrl(dataUrl: string, maxEdge = 2400): Promise<string> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const longest = Math.max(img.naturalWidth, img.naturalHeight);
      if (longest <= maxEdge) {
        resolve(dataUrl);
        return;
      }
      const scale = maxEdge / longest;
      const c = document.createElement('canvas');
      c.width = Math.round(img.naturalWidth * scale);
      c.height = Math.round(img.naturalHeight * scale);
      const ctx = c.getContext('2d');
      if (!ctx) {
        resolve(dataUrl);
        return;
      }
      ctx.drawImage(img, 0, 0, c.width, c.height);
      resolve(c.toDataURL('image/jpeg', 0.94));
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}

export async function captureCameraPhoto(): Promise<string | null> {
  if (Capacitor.isNativePlatform()) {
    try {
      const photo = await Camera.getPhoto({
        quality: 94,
        allowEditing: false,
        resultType: CameraResultType.DataUrl,
        source: CameraSource.Camera,
      });
      if (photo.dataUrl) {
        return normalizePhotoDataUrl(photo.dataUrl);
      }
      return null;
    } catch {
      return null;
    }
  }

  // Browser / WebView fallback using HTML capture input
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.capture = 'environment';
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) return resolve(null);
      const raw = await fileToDataUrl(file);
      resolve(await normalizePhotoDataUrl(raw));
    };
    input.click();
  });
}

export async function pickGalleryPhotos(multiple = true): Promise<string[]> {
  if (Capacitor.isNativePlatform() && multiple) {
    try {
      const res = await Camera.pickImages({
        quality: 94,
        limit: 10,
      });
      const out: string[] = [];
      for (const photo of res.photos) {
        if (photo.webPath) {
          const resp = await fetch(photo.webPath);
          const blob = await resp.blob();
          const dataUrl = await fileToDataUrl(new File([blob], 'photo.jpg', { type: blob.type || 'image/jpeg' }));
          out.push(await normalizePhotoDataUrl(dataUrl));
        }
      }
      if (out.length > 0) return out;
    } catch {
      // Fallback to native file input below
    }
  }

  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.multiple = multiple;
    input.onchange = async () => {
      const files = Array.from(input.files ?? []);
      if (files.length === 0) return resolve([]);
      const urls: string[] = [];
      for (const f of files.slice(0, 10)) {
        const raw = await fileToDataUrl(f);
        urls.push(await normalizePhotoDataUrl(raw));
      }
      resolve(urls);
    };
    input.click();
  });
}

export function triggerBrowserDownload(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export async function blobToBase64(blob: Blob): Promise<string> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
  const comma = dataUrl.indexOf(',');
  return comma >= 0 ? dataUrl.slice(comma + 1) : dataUrl;
}

export async function saveBlobToDevice(
  blob: Blob,
  fileName: string,
  mimeType: string,
  albumName = 'Framme'
): Promise<string> {
  if (isNativeAndroid()) {
    const base64Data = await blobToBase64(blob);
    const res = await FrammeMedia.saveImageToGallery({
      base64Data,
      fileName,
      mimeType,
      albumName,
    });
    return res.path || fileName;
  }
  triggerBrowserDownload(blob, fileName);
  return fileName;
}
