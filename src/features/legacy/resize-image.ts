/** Lado mayor de las fotos que se suben: de sobra para ver un libro y ligeras en el móvil. */
export const MAX_SIDE = 1280;
/** El backend no acepta más de 1 MB por foto. */
export const MAX_UPLOAD_BYTES = 1024 * 1024;
export const ACCEPTED_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;

export class ImageError extends Error {
  readonly reason: 'type' | 'decode' | 'size';

  constructor(reason: 'type' | 'decode' | 'size') {
    super(reason);
    this.name = 'ImageError';
    this.reason = reason;
  }
}

/** Medidas finales manteniendo la proporción y sin pasar de `max` por ningún lado. */
export function fitWithin(width: number, height: number, max = MAX_SIDE) {
  const scale = Math.min(1, max / Math.max(width, height));
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
}

function toBlob(canvas: HTMLCanvasElement, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob(resolve, 'image/jpeg', quality);
  });
}

/**
 * Reduce la foto a 1280 px y la vuelve a codificar en JPEG. Dibujarla en un canvas descarta
 * los metadatos (GPS, modelo del móvil) antes de que salgan del navegador; el servidor los
 * borra otra vez por si acaso. Sin dependencias: createImageBitmap + canvas.
 */
export async function resizeImage(file: File): Promise<Blob> {
  if (!(ACCEPTED_TYPES as readonly string[]).includes(file.type)) throw new ImageError('type');
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new ImageError('decode');
  }
  const { width, height } = fitWithin(bitmap.width, bitmap.height);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) throw new ImageError('decode');
  // Fondo blanco: un PNG con transparencia no queda negro al pasar a JPEG.
  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, width, height);
  context.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();
  for (const quality of [0.85, 0.7, 0.5]) {
    const blob = await toBlob(canvas, quality);
    if (blob && blob.size <= MAX_UPLOAD_BYTES) return blob;
  }
  throw new ImageError('size');
}
