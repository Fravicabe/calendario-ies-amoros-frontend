import { useTranslation } from 'react-i18next';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { api, unwrap } from '../../../api/client';
import { errorMessage } from '../../../api/error-message';
import { usePageTitle } from '../../../app/usePageTitle';
import { FoldableList, type FoldGroup } from '../../../components/FoldableList';
import { Notice } from '../../../components/Notice';
import { UndoNotice } from '../../../components/UndoNotice';
import '../../../components/components.css';
import { adminKeys, useCourses, useTeachers, type Course } from '../api';
import { useAdminYear } from '../useAdminYear';
import { YearSelect } from '../YearSelect';

export interface CoursesPageState {
  /** Nombre del curso recién creado, para confirmarlo al volver del asistente. */
  created?: string;
  /** Nombre del curso recién cambiado. */
  saved?: string;
  /** Curso recién archivado: se puede deshacer durante 10 segundos. */
  archived?: { id: string; name: string };
}

/** Cursos de un año académico, con su tutor, y acceso al asistente para añadir uno. */
export function CoursesPage() {
  const { t } = useTranslation();
  usePageTitle(t('admin.courses.title'));
  const location = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const state = (location.state ?? {}) as CoursesPageState;
  const [restored, setRestored] = useState<string | null>(null);
  const { year, years, setYear } = useAdminYear();

  const courses = useCourses(year);
  const teachers = useTeachers();
  const tutorName = (id: string | null) =>
    (id && teachers.data?.find((teacher) => teacher.id === id)?.name) ?? t('admin.courses.noTutor');

  // Un bloque por ciclo (DAW, SMR...): los cursos de un ciclo van juntos.
  const groups: FoldGroup<Course>[] = [...new Set((courses.data ?? []).map((c) => c.cycle))]
    .sort((x, y) => x.localeCompare(y))
    .map((cycle) => ({
      id: cycle,
      title: cycle,
      items: (courses.data ?? []).filter((c) => c.cycle === cycle),
    }));

  return (
    <>
      <h1>{t('admin.courses.title')}</h1>
      {state.created && (
        <Notice tone="success" live="polite">
          {t('admin.courses.created', { name: state.created })}
        </Notice>
      )}
      {state.saved && (
        <Notice tone="success" live="polite">
          {t('admin.courses.saved', { name: state.saved })}
        </Notice>
      )}
      {state.archived && (
        <ArchivedNotice
          course={state.archived}
          onDone={(name) => {
            setRestored(name);
            // Se quita el estado para que el aviso no vuelva al recargar.
            void navigate(`${location.pathname}${location.search}`, { replace: true, state: null });
            void queryClient.invalidateQueries({ queryKey: adminKeys.allCourses });
          }}
          onExpire={() => {
            void navigate(`${location.pathname}${location.search}`, { replace: true, state: null });
          }}
        />
      )}
      {restored && (
        <Notice tone="success" live="polite">
          {t('admin.courses.restored', { name: restored })}
        </Notice>
      )}
      <div className="admin-actions">
        <Link className="btn btn--primary" to={`/admin/cursos/nuevo?anio=${year}`}>
          {t('admin.courses.add')}
        </Link>
      </div>
      <YearSelect value={year} years={years} onChange={setYear} />

      {courses.isPending && <p role="status">{t('common.loading')}</p>}
      {courses.isError && (
        <Notice tone="error" live="assertive">
          {errorMessage(t, courses.error)}
        </Notice>
      )}
      {courses.isSuccess && courses.data.length === 0 && (
        <p>{t('admin.courses.empty', { year })}</p>
      )}
      {courses.isSuccess && courses.data.length > 0 && (
        <FoldableList
          storageKey={`courses-${year}`}
          searchLabel={t('admin.courses.search')}
          listLabel={t('admin.courses.listLabel', { year })}
          groups={groups}
          itemKey={(course) => course.id}
          searchText={(course) => `${course.name} ${tutorName(course.tutorId)}`}
          renderItem={(course) => (
            <li className="course-list__item">
              <h3 className="course-list__name">{course.name}</h3>
              <p className="course-list__meta">
                {t('admin.courses.meta', {
                  cycle: course.cycle,
                  level: t(`admin.courses.levels.${course.level}`),
                })}
              </p>
              <p className="course-list__meta">
                {t('admin.courses.tutor', { name: tutorName(course.tutorId) })}
              </p>
              <p className="course-list__meta">
                <Link to={`/admin/cursos/${course.id}`}>
                  {t('admin.courses.edit')} <span className="visually-hidden">{course.name}</span>
                </Link>
                {' · '}
                <Link to={`/admin/cursos/${course.id}/alumnado`}>
                  {t('admin.courses.students')}{' '}
                  <span className="visually-hidden">
                    {t('admin.courses.studentsOf', { name: course.name })}
                  </span>
                </Link>
              </p>
            </li>
          )}
        />
      )}
    </>
  );
}

/** "Curso archivado" con "Deshacer" durante 10 segundos: lo vuelve a activar. */
function ArchivedNotice({
  course,
  onDone,
  onExpire,
}: {
  course: { id: string; name: string };
  onDone: (name: string) => void;
  onExpire: () => void;
}) {
  const { t } = useTranslation();
  const restore = useMutation({
    mutationFn: () =>
      unwrap(
        api.PATCH('/courses/{id}', {
          params: { path: { id: course.id } },
          body: { archived: false },
        }),
      ),
    onSuccess: (updated) => {
      onDone(updated.name);
    },
  });
  return (
    <>
      <UndoNotice
        message={t('admin.courses.archived', { name: course.name })}
        onUndo={() => {
          restore.mutate();
        }}
        onExpire={onExpire}
      />
      {restore.isError && (
        <Notice tone="error" live="assertive">
          {errorMessage(t, restore.error)}
        </Notice>
      )}
    </>
  );
}
