import type { MyCourse, User } from '../../api/client';

/**
 * Ve la gestión de Legado: administración, jefatura, responsables de Legado y la tutoría de
 * algún curso. Solo decide qué se enseña; el backend comprueba cada objeto.
 */
export function seesLegacyManagement(
  user: Pick<User, 'role' | 'headOfStudies' | 'legacyManager'>,
  courses: readonly Pick<MyCourse, 'roles'>[],
): boolean {
  return (
    user.role === 'admin' ||
    user.headOfStudies ||
    user.legacyManager ||
    courses.some((course) => course.roles.includes('tutor'))
  );
}
