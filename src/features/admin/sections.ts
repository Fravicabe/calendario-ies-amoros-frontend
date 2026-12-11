import type { ComponentType } from 'react';
import {
  BackpackIcon,
  BookIcon,
  CalendarCheckIcon,
  GraduationIcon,
  ShieldCheckIcon,
  SlidersIcon,
  UsersIcon,
} from '../../components/icons';

interface AdminSection {
  to: string;
  key: 'courses' | 'students' | 'teachers' | 'subjects' | 'schoolCalendar' | 'limits' | 'admins';
  Icon: ComponentType<{ size?: number }>;
  /** Solo la administración: la jefatura de estudios no gestiona cuentas de administración. */
  adminOnly?: boolean;
}

/** Secciones del panel, en el orden en que se muestran en la portada y en el menú lateral. */
export const ADMIN_SECTIONS: readonly AdminSection[] = [
  { to: '/admin/cursos', key: 'courses', Icon: GraduationIcon },
  { to: '/admin/alumnado', key: 'students', Icon: BackpackIcon },
  { to: '/admin/profesorado', key: 'teachers', Icon: UsersIcon },
  { to: '/admin/asignaturas', key: 'subjects', Icon: BookIcon },
  { to: '/admin/calendario-escolar', key: 'schoolCalendar', Icon: CalendarCheckIcon },
  { to: '/admin/limites', key: 'limits', Icon: SlidersIcon },
  { to: '/admin/administracion', key: 'admins', Icon: ShieldCheckIcon, adminOnly: true },
];
