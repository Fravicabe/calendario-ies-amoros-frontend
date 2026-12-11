import { describe, expect, it } from 'vitest';
import {
  academicYearOfIso,
  addDays,
  addMonths,
  isIsoDate,
  monthWeeks,
  nearbyYearsBounds,
  startOfWeek,
} from '../../src/features/calendar/dates';
import { validateDraft, emptyDraft } from '../../src/features/calendar/form-model';
import { dayInfo, entriesByDay, shiftAnchor, viewRange } from '../../src/features/calendar/model';

describe('fechas del calendario', () => {
  it('suma días y meses sin moverse por el cambio de hora', () => {
    expect(addDays('2026-10-24', 1)).toBe('2026-10-25');
    expect(addDays('2026-10-25', 1)).toBe('2026-10-26');
    expect(addDays('2027-03-28', -1)).toBe('2027-03-27');
    expect(addMonths('2026-01-31', 1)).toBe('2026-02-01');
    expect(addMonths('2026-12-09', 1)).toBe('2027-01-01');
  });

  it('la semana empieza en lunes y el mes ocupa semanas completas', () => {
    expect(startOfWeek('2026-12-09')).toBe('2026-12-07');
    expect(startOfWeek('2026-12-13')).toBe('2026-12-07');
    const weeks = monthWeeks('2026-12-09');
    expect(weeks).toHaveLength(5);
    expect(weeks[0]?.[0]).toBe('2026-11-30');
    expect(weeks.at(-1)?.[6]).toBe('2027-01-03');
  });

  it('valida las fechas de la dirección', () => {
    expect(isIsoDate('2026-12-09')).toBe(true);
    expect(isIsoDate('2026-02-30')).toBe(false);
    expect(isIsoDate('9-12-2026')).toBe(false);
    expect(isIsoDate(null)).toBe(false);
  });

  it('el curso académico va de septiembre a agosto', () => {
    expect(academicYearOfIso('2026-09-01')).toBe('2026-2027');
    expect(academicYearOfIso('2027-08-31')).toBe('2026-2027');
  });

  it('cada vista pide su rango y las flechas avanzan lo que se ve', () => {
    expect(viewRange('mes', '2026-12-09')).toEqual({ from: '2026-11-30', to: '2027-01-03' });
    expect(viewRange('semana', '2026-12-09')).toEqual({ from: '2026-12-07', to: '2026-12-13' });
    expect(viewRange('lista', '2026-12-09')).toEqual({ from: '2026-12-01', to: '2026-12-31' });
    expect(shiftAnchor('semana', '2026-12-09', 1)).toBe('2026-12-14');
    expect(shiftAnchor('mes', '2026-12-09', -1)).toBe('2026-11-01');
  });

  it('las entradas de varios días salen en todos sus días', () => {
    const entry = { id: 'a', date: '2026-12-10', endDate: '2026-12-11' };
    const map = entriesByDay([entry] as never, ['2026-12-09', '2026-12-10', '2026-12-11']);
    expect(map.get('2026-12-09')).toEqual([]);
    expect(map.get('2026-12-10')).toEqual([entry]);
    expect(map.get('2026-12-11')).toEqual([entry]);
  });

  it('sabe qué días no hay clase', () => {
    const info = dayInfo(
      {
        academicYear: '2026-2027',
        startDate: '2026-09-08',
        endDate: '2027-06-18',
        canUndo: false,
        nonLectiveDays: [
          {
            id: 'x',
            from: '2026-12-23',
            to: '2027-01-06',
            name: { es: 'Vacaciones de Navidad', ca: 'Vacances de Nadal' },
            scope: 'regional',
            source: 'official',
          },
        ],
      },
      'ca-valencia',
    );
    expect(info('2026-12-09')).toEqual({ lective: true });
    expect(info('2026-12-12')).toEqual({ lective: false });
    expect(info('2026-12-28')).toEqual({ lective: false, name: 'Vacances de Nadal' });
    expect(info('2026-09-07')).toEqual({ lective: false });
    // Sin calendario escolar, solo los fines de semana.
    expect(dayInfo(null, 'es')('2026-12-28')).toEqual({ lective: true });
  });
});

describe('fechas sensatas de una entrada (igual que el backend)', () => {
  const today = '2026-12-09';
  const note = (date: string, endDate = '') => ({
    ...emptyDraft(date, '', 'personal_note'),
    title: 'Nota',
    endDate,
  });

  it('las notas personales, del curso pasado al que viene', () => {
    expect(nearbyYearsBounds('2026-12-09')).toEqual({ first: '2025-09-01', last: '2028-08-31' });
    expect(nearbyYearsBounds('2026-08-31')).toEqual({ first: '2024-09-01', last: '2027-08-31' });
    expect(validateDraft(note('2025-09-01'), 'create', today)).toEqual({});
    expect(validateDraft(note('2025-08-31'), 'create', today)).toEqual({ date: 'dateOutOfRange' });
    expect(validateDraft(note('2028-08-01', '2028-09-01'), 'create', today)).toEqual({
      endDate: 'dateOutOfRange',
    });
    // Al editar una nota antigua no se bloquea: el backend solo mira las fechas que cambian.
    expect(validateDraft(note('2020-01-01'), 'edit', today)).toEqual({});
  });

  it('cualquier entrada dura como mucho 92 días', () => {
    expect(validateDraft(note('2026-11-20', '2027-02-19'), 'create', today)).toEqual({});
    expect(validateDraft(note('2026-11-20', '2027-02-20'), 'create', today)).toEqual({
      endDate: 'endDateTooLong',
    });
    expect(validateDraft(note('2026-11-20', '4026-11-20'), 'edit', today)).toEqual({
      endDate: 'endDateTooLong',
    });
  });
});
