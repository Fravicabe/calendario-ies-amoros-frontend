import { describe, expect, it } from 'vitest';
import { parseEuros } from '../../src/features/legacy/api';
import { fitWithin, ImageError, resizeImage } from '../../src/features/legacy/resize-image';

describe('fotos de Legado', () => {
  it('reduce al lado mayor de 1280 px sin deformar y no amplía las pequeñas', () => {
    expect(fitWithin(4000, 3000)).toEqual({ width: 1280, height: 960 });
    expect(fitWithin(3000, 4000)).toEqual({ width: 960, height: 1280 });
    expect(fitWithin(800, 600)).toEqual({ width: 800, height: 600 });
  });

  it('rechaza lo que no es JPEG, PNG o WebP antes de leerlo', async () => {
    const svg = new File(['<svg/>'], 'dibujo.svg', { type: 'image/svg+xml' });
    await expect(resizeImage(svg)).rejects.toEqual(new ImageError('type'));
  });

  it('una imagen que no se puede leer', async () => {
    // jsdom no tiene createImageBitmap: equivale a una foto dañada.
    const broken = new File(['nada'], 'rota.jpg', { type: 'image/jpeg' });
    await expect(resizeImage(broken)).rejects.toMatchObject({ reason: 'decode' });
  });
});

describe('importes en euros', () => {
  it('acepta coma o punto y hasta dos decimales', () => {
    expect(parseEuros('12')).toBe(1200);
    expect(parseEuros('12,5')).toBe(1250);
    expect(parseEuros(' 0.99 ')).toBe(99);
    expect(parseEuros('99999,99')).toBe(9999999);
  });

  it('rechaza lo demás', () => {
    for (const text of ['', 'doce', '-3', '1,234', '100000', '1e3']) {
      expect(parseEuros(text)).toBeNull();
    }
  });
});
