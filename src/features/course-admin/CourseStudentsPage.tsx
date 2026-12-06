import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router';
import { api, unwrap } from '../../api/client';
import { errorMessage } from '../../api/error-message';
import { usePageTitle } from '../../app/usePageTitle';
import { Button } from '../../components/Button';
import '../../components/components.css';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { InvitationLink } from '../../components/InvitationLink';
import { Notice } from '../../components/Notice';
import { UndoNotice } from '../../components/UndoNotice';
import '../admin/admin.css';
import { useCourseStudents, type CourseStudent } from './api';
import { useSession } from '../auth/session';
import { DelegatesForm } from './DelegatesForm';
import { DelegateSubjectsForm } from './DelegateSubjectsForm';
import { useManagedCourse, type CourseAdminPaths } from './useManagedCourse';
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
  const session = useSession();
  const teacherId =
    session.data?.status === 'authenticated' && session.data.user.role === 'teacher'
      ? session.data.user.id
      : undefined;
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
      {course.teaches && (
        <div className="admin-actions">
          <Link className="btn btn--primary" to={paths.admit}>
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
      {students.isSuccess && students.data.length === 0 && <p>{t('courseAdmin.empty')}</p>}
      {students.isSuccess && students.data.length > 0 && (
        <ul className="course-list" aria-label={t('courseAdmin.students')}>
          {students.data.map((student) => (
            <StudentItem
              key={student.id}
              student={student}
              canManage={course.teaches}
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

      {course.roles.includes('teacher') && teacherId && (
        <DelegateSubjectsForm
          courseId={course.id}
          teacherId={teacherId}
          allowed={course.delegateSubjects}
        />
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
  student,
  canManage,
  onWithdraw,
}: {
  student: CourseStudent;
  canManage: boolean;
  onWithdraw: () => void;
}) {
  const { t } = useTranslation();
  const resend = useMutation({
    mutationFn: () =>
      unwrap(
        api.POST('/invitations/{id}/resend', {
          params: { path: { id: student.id } },
          body: { deliver: 'email' },
        }),
      ),
  });
  return (
    <li className="course-list__item">
      <h3 className="course-list__name">{student.name}</h3>
      <p className="course-list__meta">{student.email}</p>
      <p className="course-list__meta">{t(`admin.teachers.status.${student.status}`)}</p>
      {canManage && (
        <div className="admin-actions">
          {student.status === 'invited' && !resend.isSuccess && (
            <Button
              variant="secondary"
              busy={resend.isPending}
              onClick={() => {
                resend.mutate();
              }}
            >
              {t('admin.teachers.resend')}{' '}
              <span className="visually-hidden">
                {t('admin.teachers.resendFor', { name: student.name })}
              </span>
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
