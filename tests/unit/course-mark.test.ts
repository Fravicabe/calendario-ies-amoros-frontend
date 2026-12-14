import { describe, expect, it } from 'vitest';
import { courseMarks, courseTag } from '../../src/features/calendar/course-mark';

describe('etiqueta corta del curso', () => {
  it('compacta los nombres habituales', () => {
    expect(courseTag('1º DAW')).toBe('1DAW');
    expect(courseTag('2º SMR')).toBe('2SMR');
    expect(courseTag('2º SMR B')).toBe('2SMRB');
    expect(courseTag('1ª ASIR')).toBe('1ASIR');
  });

  it('abrevia los nombres largos con el número y las iniciales', () => {
    expect(courseTag('1º Desarrollo de Aplicaciones Web')).toBe('1DAW');
    expect(courseTag('2º CFGM Sistemas Microinformáticos y Redes')).toBe('2CFGMS');
  });

  it('nunca pasa de 6 caracteres aunque el nombre no tenga mayúsculas', () => {
    expect(courseTag('bachillerato de ciencias').length).toBeLessThanOrEqual(6);
    expect(courseTag('bachillerato de ciencias').length).toBeGreaterThan(0);
  });
});

describe('marcas de los cursos', () => {
  it('da a cada curso un color distinto, empezando por los que no se parecen al examen', () => {
    const marks = courseMarks(
      ['1º DAW', '1º SMR', '2º DAW', '2º SMR'].map((name, i) => ({ id: String(i), name })),
    );
    expect(marks.map((m) => m.tag)).toEqual(['1DAW', '1SMR', '2DAW', '2SMR']);
    expect(new Set(marks.map((m) => m.color)).size).toBe(4);
    // El rojo (7) y el naranja (1) se dejan para el final de la paleta.
    expect(marks.map((m) => m.color)).not.toContain(7);
    expect(marks.map((m) => m.color)).not.toContain(1);
  });

  it('distingue dos cursos que acabarían con la misma etiqueta', () => {
    const marks = courseMarks([
      { id: 'a', name: '1º DAW' },
      { id: 'b', name: '1º Desarrollo de Aplicaciones Web' },
    ]);
    expect(marks.map((m) => m.tag)).toEqual(['1DAW·1', '1DAW·2']);
  });
});
