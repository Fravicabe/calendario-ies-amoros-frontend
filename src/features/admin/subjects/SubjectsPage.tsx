import { useTranslation } from 'react-i18next';
import { Link, useLocation } from 'react-router';
import { errorMessage } from '../../../api/error-message';
import { usePageTitle } from '../../../app/usePageTitle';
import '../../../components/components.css';
import { FoldableList, type FoldGroup } from '../../../components/FoldableList';
import { Notice } from '../../../components/Notice';
import { useCourses, useSubjects, useTeachers, type Subject } from '../api';
import { useAdminYear } from '../useAdminYear';
import { YearSelect } from '../YearSelect';

export interface SubjectsPageState {
  /** Nombre de la asignatura recién creada o cambiada. */
  saved?: string;
}

/** Asignaturas del año, con los cursos donde se imparten y su profesorado. */
export function SubjectsPage() {
  const { t, i18n } = useTranslation();
  usePageTitle(t('admin.subjects.title'));
  const location = useLocation();
  const saved = (location.state as SubjectsPageState | null)?.saved;
  const { year, years, setYear } = useAdminYear();
  const subjects = useSubjects(year);
  const courses = useCourses(year);
  const teachers = useTeachers();
  const list = new Intl.ListFormat(i18n.language, { type: 'conjunction' });
  const names = (ids: string[], all: { id: string; name: string }[] | undefined) => {
    const found = ids.map((id) => all?.find((item) => item.id === id)?.name).filter(Boolean);
    return found.length > 0 ? list.format(found as string[]) : t('admin.subjects.none');
  };

  // Cada asignatura aparece en todos los cursos donde se imparte.
  const groups: FoldGroup<Subject>[] = [
    ...(courses.data ?? []).map((course) => ({
      id: course.id,
      title: course.name,
      items: (subjects.data ?? []).filter((s) => s.courseIds.includes(course.id)),
    })),
    {
      id: 'none',
      title: t('admin.subjects.noCourse'),
      items: (subjects.data ?? []).filter(
        (s) => !s.courseIds.some((id) => courses.data?.some((c) => c.id === id)),
      ),
    },
  ].filter((group) => group.items.length > 0);

  return (
    <>
      <h1>{t('admin.subjects.title')}</h1>
      {saved && (
        <Notice tone="success" live="polite">
          {t('admin.subjects.saved', { name: saved })}
        </Notice>
      )}
      <div className="admin-actions">
        <Link className="btn btn--primary" to={`/admin/asignaturas/nueva?anio=${year}`}>
          {t('admin.subjects.add')}
        </Link>
      </div>
      <YearSelect value={year} years={years} onChange={setYear} />
      {subjects.isPending && <p role="status">{t('common.loading')}</p>}
      {subjects.isError && (
        <Notice tone="error" live="assertive">
          {errorMessage(t, subjects.error)}
        </Notice>
      )}
      {subjects.isSuccess && subjects.data.length === 0 && (
        <p>{t('admin.subjects.empty', { year })}</p>
      )}
      {subjects.isSuccess && subjects.data.length > 0 && (
        <FoldableList
          storageKey={`subjects-${year}`}
          searchLabel={t('admin.subjects.search')}
          listLabel={t('admin.subjects.listLabel', { year })}
          groups={groups}
          itemKey={(subject) => subject.id}
          searchText={(subject) =>
            [
              subject.name,
              names(subject.courseIds, courses.data),
              names(subject.teacherIds, teachers.data),
            ].join(' ')
          }
          renderItem={(subject) => (
            <li className="course-list__item">
              <h3 className="course-list__name">{subject.name}</h3>
              <p className="course-list__meta">
                {t('admin.subjects.courses', { names: names(subject.courseIds, courses.data) })}
              </p>
              <p className="course-list__meta">
                {t('admin.subjects.teachers', { names: names(subject.teacherIds, teachers.data) })}
              </p>
              <p className="course-list__meta">
                <Link to={`/admin/asignaturas/${subject.id}?anio=${year}`}>
                  {t('admin.courses.edit')} <span className="visually-hidden">{subject.name}</span>
                </Link>
              </p>
            </li>
          )}
        />
      )}
    </>
  );
}
