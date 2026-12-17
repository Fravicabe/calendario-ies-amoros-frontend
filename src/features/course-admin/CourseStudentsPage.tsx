import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect, useId, useRef, useState, type SubmitEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router';
import { api, unwrap } from '../../api/client';
import { errorMessage } from '../../api/error-message';
import { usePageTitle } from '../../app/usePageTitle';
import { Button } from '../../components/Button';
import '../../components/components.css';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import {
  BackpackIcon,
  CloseIcon,
  MailIcon,
  SuccessIcon,
  UserPlusIcon,
} from '../../components/icons';
import { InvitationLink } from '../../components/InvitationLink';
import { Notice } from '../../components/Notice';
import { TextField } from '../../components/TextField';
import { UndoNotice } from '../../components/UndoNotice';
import '../admin/admin.css';
import { useCourseStudents, type CourseStudent } from './api';
import { DelegatesForm } from './DelegatesForm';
import { DelegatesPublishForm } from './DelegatesPublishForm';
import { useManagedCourse, type CourseAdminPaths } from './useManagedCourse';
import './course-admin.css';
import type { ManagedCourse } from './useManagedCourses';

/** Alumnado de un curso: admitir, reenviar invitaciones, retirar y nombrar delegados. */
export function CourseStudentsPage() {
  const { t } = useTranslation();
  const { courseId = '' } = useParams();
  const { course, isPending, paths } = useManagedCourse(courseId);
  usePageTitle(course ? t('courseAdmin.title', { name: course.name }) : t('nav.myCourse'));

  if (isPending) return <p role="status">{t('common.loading')}</p>;
  if (!course) {
    return (
      <>
        <h1>{t('courseAdmin.notFound')}</h1>
        <p>
          <Link to={paths.courses}>
            {t(
              paths.courses.startsWith('/admin')
                ? 'courseAdmin.backToAllCourses'
                : 'courseAdmin.backToCourses',
            )}
          </Link>
        </p>
      </>
    );
  }
  return <CourseStudents course={course} paths={paths} />;
}

function CourseStudents({ course, paths }: { course: ManagedCourse; paths: CourseAdminPaths }) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const students = useCourseStudents(course.id);
  const [toWithdraw, setToWithdraw] = useState<CourseStudent | null>(null);
  const [withdrawn, setWithdrawn] = useState<CourseStudent | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['course-admin', course.id] });

  const withdraw = useMutation({
    mutationFn: (student: CourseStudent) =>
      unwrap(
        api.DELETE('/courses/{id}/students/{studentId}', {
          params: { path: { id: course.id, studentId: student.id } },
        }),
      ),
    onSuccess: async (_data, student) => {
      setToWithdraw(null);
      setNotice(null);
      setWithdrawn(student);
      await refresh();
    },
    onError: () => {
      setToWithdraw(null);
    },
  });

  // Deshacer: se vuelve a admitir con las mismas asignaturas.
  const readmit = useMutation({
    mutationFn: (student: CourseStudent) =>
      unwrap(
        api.POST('/courses/{id}/students', {
          params: { path: { id: course.id } },
          body: {
            emails: [student.email],
            // Solo se usa si hubiera que invitarle de nuevo; ya tenía cuenta en el centro.
            locale: 'es',
            ...(student.subjectIds.length > 0 ? { subjectIds: student.subjectIds } : {}),
          },
        }),
      ),
    onSuccess: async (_data, student) => {
      setWithdrawn(null);
      setNotice(t('courseAdmin.readmitted', { name: student.name }));
      await refresh();
    },
  });

  const error = withdraw.error ?? readmit.error;

  return (
    <>
      <p className="admin__back">
        <Link to={paths.courses}>
          {t(
            paths.courses.startsWith('/admin')
              ? 'courseAdmin.backToAllCourses'
              : 'courseAdmin.backToCourses',
          )}
        </Link>
      </p>
      <h1>{t('courseAdmin.title', { name: course.name })}</h1>
      {withdrawn && (
        <UndoNotice
          message={t('courseAdmin.withdrawn', { name: withdrawn.name })}
          onUndo={() => {
            readmit.mutate(withdrawn);
          }}
          onExpire={() => {
            setWithdrawn(null);
          }}
        />
      )}
      {notice && (
        <Notice tone="success" live="polite">
          {notice}
        </Notice>
      )}
      {error && (
        <Notice tone="error" live="assertive">
          {errorMessage(t, error)}
        </Notice>
      )}
      {students.isSuccess && students.data.length > 0 && (
        <StudentSummary students={students.data} />
      )}
      {course.managesStudents && !(students.isSuccess && students.data.length === 0) && (
        <div className="invite-cta">
          <span className="invite-cta__icon" aria-hidden="true">
            <UserPlusIcon size={28} />
          </span>
          <div className="invite-cta__text">
            <p className="invite-cta__title">{t('courseAdmin.inviteTitle')}</p>
            <p>{t('courseAdmin.inviteText')}</p>
          </div>
          <Link className="btn btn--primary invite-cta__button" to={paths.admit}>
            <UserPlusIcon size={20} />
            {t('courseAdmin.admit')}
          </Link>
        </div>
      )}

      <h2>{t('courseAdmin.students')}</h2>
      {students.isPending && <p role="status">{t('common.loading')}</p>}
      {students.isError && (
        <Notice tone="error" live="assertive">
          {errorMessage(t, students.error)}
        </Notice>
      )}
      {students.isSuccess && students.data.length === 0 && (
        <div className="students-empty">
          <span className="students-empty__icon" aria-hidden="true">
            <BackpackIcon size={40} />
          </span>
          <p className="students-empty__title">{t('courseAdmin.emptyTitle')}</p>
          <p>{t('courseAdmin.empty')}</p>
          {course.managesStudents && (
            <Link className="btn btn--primary" to={paths.admit}>
              <UserPlusIcon size={20} />
              {t('courseAdmin.admit')}
            </Link>
          )}
        </div>
      )}
      {students.isSuccess && students.data.length > 0 && (
        <ul className="student-cards" aria-label={t('courseAdmin.students')}>
          {students.data.map((student) => (
            <StudentItem
              key={student.id}
              courseId={course.id}
              student={student}
              canManage={course.managesStudents}
              onWithdraw={() => {
                withdraw.reset();
                setToWithdraw(student);
              }}
            />
          ))}
        </ul>
      )}

      {course.tutors && students.isSuccess && (
        <DelegatesForm courseId={course.id} students={students.data} />
      )}

      {course.tutors && (
        <DelegatesPublishForm courseId={course.id} allowed={course.delegatesCanPublish} />
      )}

      <ConfirmDialog
        open={toWithdraw !== null}
        destructive
        title={t('courseAdmin.confirmTitle', { name: toWithdraw?.name ?? '' })}
        confirmLabel={t('courseAdmin.confirm')}
        busy={withdraw.isPending}
        onCancel={() => {
          setToWithdraw(null);
        }}
        onConfirm={() => {
          if (toWithdraw) withdraw.mutate(toWithdraw);
        }}
      >
        <p>{t('courseAdmin.confirmText', { course: course.name })}</p>
      </ConfirmDialog>
    </>
  );
}

function StudentItem({
  courseId,
  student,
  canManage,
  onWithdraw,
}: {
  courseId: string;
  student: CourseStudent;
  canManage: boolean;
  onWithdraw: () => void;
}) {
  const { t } = useTranslation();
  const resend = useMutation({
    mutationFn: (deliver: 'email' | 'link') =>
      unwrap(
        api.POST('/invitations/{id}/resend', {
          params: { path: { id: student.id } },
          body: { deliver },
        }),
      ),
  });
  const [renaming, setRenaming] = useState(false);
  // Al cerrar el formulario, el foco vuelve a «Cambiar nombre». El botón no existe mientras
  // el formulario está abierto: se enfoca en un efecto, cuando React ya lo ha vuelto a pintar
  // (con requestAnimationFrame dependía de que el pintado llegara antes que el fotograma).
  const renameButtonId = useId();
  const returnFocus = useRef(false);
  useEffect(() => {
    if (renaming || !returnFocus.current) return;
    returnFocus.current = false;
    document.getElementById(renameButtonId)?.focus();
  }, [renaming, renameButtonId]);
  return (
    <li className={`student-card student-card--${student.status}`}>
      <div className="student-card__head">
        <span
          className="student-card__avatar"
          data-initials={initials(student.name)}
          aria-hidden="true"
        />
        <div className="student-card__who">
          <h3 className="student-card__name">{student.name}</h3>
          <p className="student-card__email">{student.email}</p>
        </div>
      </div>
      <p className={`student-badge student-badge--${student.status}`}>
        <StatusIcon status={student.status} />
        {t(`courseAdmin.badge.${student.status}`)}
      </p>
      {student.status === 'invited' && (
        <p className="student-card__hint">{t('courseAdmin.invitedHint')}</p>
      )}
      {renaming && (
        <RenameForm
          courseId={courseId}
          student={student}
          onDone={() => {
            returnFocus.current = true;
            setRenaming(false);
          }}
        />
      )}
      {canManage && (
        <div className="student-card__actions">
          {student.status === 'invited' && !resend.isSuccess && (
            <Button
              variant="secondary"
              busy={resend.isPending}
              onClick={() => {
                resend.mutate('email');
              }}
            >
              {t('admin.teachers.resend')}{' '}
              <span className="visually-hidden">
                {t('admin.teachers.resendFor', { name: student.name })}
              </span>
            </Button>
          )}
          {student.status === 'invited' && !resend.data?.link && (
            <Button
              variant="secondary"
              busy={resend.isPending}
              onClick={() => {
                resend.mutate('link');
              }}
            >
              {t('invitation.getLink')}{' '}
              <span className="visually-hidden">
                {t('admin.teachers.resendFor', { name: student.name })}
              </span>
            </Button>
          )}
          {!renaming && (
            <Button
              id={renameButtonId}
              variant="secondary"
              onClick={() => {
                setRenaming(true);
              }}
            >
              {t('courseAdmin.rename')} <span className="visually-hidden">{student.name}</span>
            </Button>
          )}
          <Button variant="secondary" onClick={onWithdraw}>
            {t('courseAdmin.withdraw')} <span className="visually-hidden">{student.name}</span>
          </Button>
        </div>
      )}
      {resend.isSuccess && <InvitationLink name={student.name} invitation={resend.data} />}
      {resend.isError && (
        <Notice tone="error" live="assertive">
          {errorMessage(t, resend.error)}
        </Notice>
      )}
    </li>
  );
}

/**
 * El nombre provisional sale del correo del centro (una abreviatura): el profesorado pone el
 * nombre real. Es el de la cuenta, así que cambia en todos sus cursos.
 */
function RenameForm({
  courseId,
  student,
  onDone,
}: {
  courseId: string;
  student: CourseStudent;
  onDone: () => void;
}) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const headingId = useId();
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    form.current?.querySelector('input')?.focus();
  }, []);
  const [name, setName] = useState(student.name);
  const [error, setError] = useState<string>();
  const rename = useMutation({
    mutationFn: (value: string) =>
      unwrap(
        api.PATCH('/courses/{id}/students/{studentId}', {
          params: { path: { id: courseId, studentId: student.id } },
          body: { name: value },
        }),
      ),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['course-admin', courseId] });
      onDone();
    },
  });
  const onSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const value = name.trim();
    if (!value) {
      setError(t('courseAdmin.renameEmpty'));
      return;
    }
    setError(undefined);
    rename.mutate(value);
  };
  return (
    <form
      ref={form}
      noValidate
      aria-labelledby={headingId}
      className="course-rename"
      onSubmit={onSubmit}
    >
      <p id={headingId} className="visually-hidden">
        {t('courseAdmin.renameTitle', { name: student.name })}
      </p>
      <TextField
        label={t('courseAdmin.renameLabel')}
        hint={t('courseAdmin.renameHint')}
        required
        maxLength={100}
        autoComplete="off"
        value={name}
        error={error}
        onChange={(event) => {
          setName(event.target.value);
        }}
      />
      {rename.isError && (
        <Notice tone="error" live="assertive">
          {errorMessage(t, rename.error)}
        </Notice>
      )}
      <div className="admin-actions">
        <Button type="submit" busy={rename.isPending}>
          {t('courseAdmin.renameSave')}
        </Button>
        <Button variant="secondary" onClick={onDone}>
          {t('courseAdmin.renameCancel')}
        </Button>
      </div>
    </form>
  );
}

/** Resumen en cifras: cuántos hay, cuántos ya entran y cuántos tienen la invitación pendiente. */
function StudentSummary({ students }: { students: readonly CourseStudent[] }) {
  const { t } = useTranslation();
  const active = students.filter((s) => s.status === 'active').length;
  const invited = students.filter((s) => s.status === 'invited').length;
  return (
    <ul className="student-summary" aria-label={t('courseAdmin.summary.label')}>
      <li className="student-summary__item">
        <BackpackIcon size={22} />
        {t('courseAdmin.summary.total', { count: students.length })}
      </li>
      <li className="student-summary__item student-summary__item--active">
        <SuccessIcon size={22} />
        {t('courseAdmin.summary.active', { count: active })}
      </li>
      {invited > 0 && (
        <li className="student-summary__item student-summary__item--invited">
          <MailIcon size={22} />
          {t('courseAdmin.summary.invited', { count: invited })}
        </li>
      )}
    </ul>
  );
}

function StatusIcon({ status }: { status: CourseStudent['status'] }) {
  if (status === 'active') return <SuccessIcon size={16} />;
  if (status === 'invited') return <MailIcon size={16} />;
  return <CloseIcon size={16} />;
}

/** Iniciales para el avatar (van por CSS: el nombre ya se lee al lado). */
function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const first = words[0]?.[0] ?? '';
  const last = words.length > 1 ? (words[words.length - 1]?.[0] ?? '') : '';
  return (first + last).toLocaleUpperCase();
}
