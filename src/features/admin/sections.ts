/** Secciones del panel, en el orden en que se muestran en la portada y en el menú lateral. */
export const ADMIN_SECTIONS = [
  { to: '/admin/cursos', key: 'courses' },
  { to: '/admin/profesorado', key: 'teachers' },
  { to: '/admin/asignaturas', key: 'subjects' },
  { to: '/admin/calendario-escolar', key: 'schoolCalendar' },
  { to: '/admin/limites', key: 'limits' },
  { to: '/admin/administracion', key: 'admins' },
] as const;
