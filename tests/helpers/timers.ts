import { act } from '@testing-library/react';
import { vi } from 'vitest';

/**
 * Con relojes falsos, avanza el tiempo a pasos de `stepMs` hasta que se cumple `done`.
 * Sirve para temporizadores que crea un efecto de React: el efecto puede ejecutarse algo
 * después de pintar, así que un único salto de 10 s podría llegar antes que el temporizador.
 * Devuelve el tiempo avanzado. Falla si tras `maxSteps` pasos no se ha cumplido.
 */
export async function advanceUntil(
  done: () => boolean,
  { stepMs = 1000, maxSteps = 40 } = {},
): Promise<number> {
  for (let step = 0; step < maxSteps; step += 1) {
    if (done()) return step * stepMs;
    await act(async () => {
      await vi.advanceTimersByTimeAsync(stepMs);
    });
  }
  if (!done()) throw new Error(`No se cumplió la condición en ${String(stepMs * maxSteps)} ms`);
  return stepMs * maxSteps;
}
