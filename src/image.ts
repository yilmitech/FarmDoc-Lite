import type { PhotoData } from "./types";

interface Decoded {
  source: CanvasImageSource;
  width: number;
  height: number;
  close: () => void;
}

// Some phone browsers fail on createImageBitmap for gallery photos, so fall back to an <img> element.
async function decode(file: File): Promise<Decoded> {
  try {
    const bmp = await createImageBitmap(file);
    return { source: bmp, width: bmp.width, height: bmp.height, close: () => bmp.close() };
  } catch {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.src = url;
    try {
      await img.decode();
    } catch {
      URL.revokeObjectURL(url);
      throw new Error("this image format is not supported");
    }
    return {
      source: img,
      width: img.naturalWidth,
      height: img.naturalHeight,
      close: () => URL.revokeObjectURL(url),
    };
  }
}

// Shrinks photos so they upload fast on weak networks and stay within the
// on-device model's input limit. Always outputs JPEG.
export async function resizeToJpeg(file: File, maxSide = 768): Promise<PhotoData> {
  const img = await decode(file);
  const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
  const w = Math.max(1, Math.round(img.width * scale));
  const h = Math.max(1, Math.round(img.height * scale));

  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    img.close();
    throw new Error("could not process the image in this browser");
  }
  ctx.drawImage(img.source, 0, 0, w, h);
  img.close();

  const dataUrl = canvas.toDataURL("image/jpeg", 0.8);
  return { data: dataUrl.split(",")[1], mimeType: "image/jpeg", previewUrl: dataUrl };
}