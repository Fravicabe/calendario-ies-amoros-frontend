import type { Schemas } from '../../src/api/client';

type Stats = Schemas['Stats'];

// Datos inventados.
/** Estadísticas inventadas de un centro con dos cursos (P7.6). */
export function fakeStats(academicYear: string): Stats {
  const weeks = [
    ['2026-W49', '2026-11-30', '2026-12-06', true],
    ['2026-W50', '2026-12-07', '2026-12-13', true],
    ['2026-W51', '2026-12-14', '2026-12-20', true],
    ['2026-W52', '2026-12-21', '2026-12-27', false],
    ['2026-W53', '2026-12-28', '2027-01-03', false],
    ['2027-W01', '2027-01-04', '2027-01-10', true],
  ] as const;
  const cell = (exams: number, assignments = 0) => ({
    exams,
    assignments,
    overloaded: exams > 3,
  });
  return {
    academicYear,
    today: '2026-12-06',
    limits: { maxExamsPerWeek: 3, maxExamsPerDay: 2, maxItemsPerDay: 3 },
    upcoming: {
      next30Days: { exams: 9, assignments: 3, events: 2 },
      previous30Days: { exams: 6, assignments: 2, events: 1 },
    },
    workload: {
      weeks: weeks.map(([week, start, end, lective]) => ({ week, start, end, lective })),
      courses: [
        {
          courseId: '665f0000000000000000c001',
          name: '1º DAW',
          cells: [cell(1), cell(1, 1), cell(4), cell(0), cell(0), cell(2, 1)],
        },
        {
          courseId: '665f0000000000000000c002',
          name: '2º SMR',
          cells: [cell(0), cell(1), cell(2), cell(0), cell(0), cell(1)],
        },
      ],
    },
    publishedByWeek: [3, 5, 4, 8, 6, 9, 12, 7].map((count, i) => ({
      week: `2026-W${String(42 + i)}`,
      start:
        [
          '2026-10-12',
          '2026-10-19',
          '2026-10-26',
          '2026-11-02',
          '2026-11-09',
          '2026-11-16',
          '2026-11-23',
          '2026-11-30',
        ][i] ?? '',
      count,
    })),
    leadTime: {
      medianDays: 10.5,
      courses: [
        {
          courseId: '665f0000000000000000c001',
          name: '1º DAW',
          exams: 8,
          withSevenDaysNotice: 6,
          rescheduled: 2,
        },
        {
          courseId: '665f0000000000000000c002',
          name: '2º SMR',
          exams: 4,
          withSevenDaysNotice: 4,
          rescheduled: 0,
        },
      ],
    },
    bySubject: [
      { subjectId: '665f0000000000000000b001', name: 'Entorno servidor', exams: 5, assignments: 1 },
      { subjectId: '665f0000000000000000b002', name: 'Redes', exams: 3, assignments: 2 },
    ],
    subjectsByCourse: [
      {
        courseId: '665f0000000000000000c001',
        name: '1º DAW',
        subjects: [
          {
            subjectId: '665f0000000000000000b001',
            name: 'Entorno servidor',
            exams: 5,
            assignments: 1,
          },
          { subjectId: '665f0000000000000000b003', name: 'IPE', exams: 1, assignments: 0 },
        ],
      },
      {
        courseId: '665f0000000000000000c002',
        name: '2º SMR',
        subjects: [
          { subjectId: '665f0000000000000000b002', name: 'Redes', exams: 3, assignments: 2 },
          { subjectId: '665f0000000000000000b003', name: 'IPE', exams: 2, assignments: 0 },
        ],
      },
    ],
    accounts: { teachers: { active: 12, invited: 2 }, students: { active: 86, invited: 18 } },
    alerts: {
      overloadedWeeks: [
        {
          courseId: '665f0000000000000000c001',
          name: '1º DAW',
          week: '2026-W51',
          start: '2026-12-14',
          end: '2026-12-20',
          exams: 4,
        },
      ],
      nonLectiveEntries: [
        {
          courseId: '665f0000000000000000c002',
          name: '2º SMR',
          date: '2026-12-08',
          type: 'assignment',
        },
      ],
      coursesWithoutTutor: [{ courseId: '665f0000000000000000c002', name: '2º SMR' }],
      staleInvitations: 2,
    },
  };
}
