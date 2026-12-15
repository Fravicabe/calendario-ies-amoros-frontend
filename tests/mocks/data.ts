import type { MyCourse, User } from '../../src/api/client';

// Datos inventados para los tests. Nunca datos reales de alumnado ni profesorado.
// `satisfies` hace fallar la compilación si el contrato del backend cambia.
export const fakeStudent = {
  id: '665f00000000000000000001',
  email: 'alumna.prueba@alu.edu.gva.es',
  name: 'Alumna de Prueba',
  role: 'student',
  locale: 'es',
  headOfStudies: false,
  legacyManager: false,
} as const satisfies User;

export const fakeTeacher = {
  id: '665f00000000000000000002',
  email: 'profesor.prueba@edu.gva.es',
  name: 'Profesor de Prueba',
  role: 'teacher',
  locale: 'es',
  headOfStudies: false,
  legacyManager: false,
} as const satisfies User;

export const fakeAdmin = {
  id: '665f00000000000000000003',
  email: 'jefatura.prueba@edu.gva.es',
  name: 'Jefatura de Prueba',
  role: 'admin',
  locale: 'es',
  headOfStudies: false,
  legacyManager: false,
} as const satisfies User;

export const fakeCourse = {
  id: '665f0000000000000000c001',
  name: '1º DAW',
  academicYear: '2026-2027',
  roles: ['student'],
  delegatesCanPublish: false,
  delegateSubjects: [],
} as const satisfies MyCourse;

export const fakeCsrfToken = 'csrf-token-de-prueba';
