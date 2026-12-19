import { MAX_PROFILE_PHOTO_DATA_URL_LENGTH } from './reportLogic';

const MAX_TARGET_DATA_URL_LENGTH = 36000;

export async function compressAvatarToDataUrl(
  file: File,
  maxSize = 192,
  initialQuality = 0.78
): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please choose a JPG, PNG, or WebP image file.');
  }
  if (file.size > 15 * 1024 * 1024) {
    throw new Error('Image is too large. Please select an image under 15 MB.');
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not read the selected image.'));
      el.src = objectUrl;
    });

    const naturalW = img.naturalWidth || img.width;
    const naturalH = img.naturalHeight || img.height;
    if (!naturalW || !naturalH) {
      throw new Error('Selected image has invalid dimensions.');
    }

    const side = Math.min(naturalW, naturalH);
    const sx = Math.floor((naturalW - side) / 2);
    const sy = Math.floor((naturalH - side) / 2);

    const sizes = [maxSize, 160, 128];
    const qualities = [initialQuality, 0.68, 0.56];

    for (const targetSize of sizes) {
      const canvas = document.createElement('canvas');
      canvas.width = targetSize;
      canvas.height = targetSize;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        throw new Error('Unable to prepare image canvas in this browser.');
      }
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, targetSize, targetSize);
      ctx.drawImage(img, sx, sy, side, side, 0, 0, targetSize, targetSize);

      for (const quality of qualities) {
        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        if (dataUrl.length <= MAX_TARGET_DATA_URL_LENGTH) {
          return dataUrl;
        }
      }
    }

    const fallbackCanvas = document.createElement('canvas');
    fallbackCanvas.width = 128;
    fallbackCanvas.height = 128;
    const ctx = fallbackCanvas.getContext('2d');
    if (!ctx) {
      throw new Error('Unable to compress image.');
    }
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, 128, 128);
    ctx.drawImage(img, sx, sy, side, side, 0, 0, 128, 128);
    const fallbackUrl = fallbackCanvas.toDataURL('image/jpeg', 0.5);
    if (fallbackUrl.length > MAX_PROFILE_PHOTO_DATA_URL_LENGTH) {
      throw new Error('Compressed photo is still too large. Please pick a smaller image.');
    }
    return fallbackUrl;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
