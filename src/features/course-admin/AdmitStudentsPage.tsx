import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useId, useState, type SubmitEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router';
import { api, unwrap, type Schemas } from '../../api/client';
import { errorMessage } from '../../api/error-message';
import { usePageTitle } from '../../app/usePageTitle';
import { Button } from '../../components/Button';
import '../../components/components.css';
import { InvitationLink } from '../../components/InvitationLink';
import { Notice } from '../../components/Notice';
import { isLanguage, LANGUAGES, type Language } from '../../i18n';
import '../admin/admin.css';
import { useCourseSubjects } from './api';
import { MAX_EMAILS, parseEmails } from './parse-emails';
import { useManagedCourse } from './useManagedCourse';
import './course-admin.css';

type Admission = Schemas['AdmissionResponse'];

/**
 * Admitir alumnos pegando sus correos @alu.edu.gva.es (P4). El informe dice qué pasó con
 * cada correo: invitado, matriculado, ya estaba o rechazado y por qué.
 */
export function AdmitStudentsPage() {
  const { t } = useTranslation();
  usePageTitle(t('courseAdmin.admitPage.title'));
  const { courseId = '' } = useParams();
  const managed = useManagedCourse(courseId);
  const course = managed.course?.managesStudents ? managed.course : undefined;

  if (managed.isPending) return <p role="status">{t('common.loading')}</p>;
  if (!course) {
    return (
      <>
        <h1>{t('courseAdmin.notFound')}</h1>
        <p>
          <Link to={managed.paths.courses}>
            {t(
              managed.paths.courses.startsWith('/admin')
                ? 'courseAdmin.backToAllCourses'
                : 'courseAdmin.backToCourses',
            )}
          </Link>
        </p>
      </>
    );
  }
  return <AdmitForm courseId={course.id} courseName={course.name} back={managed.paths.students} />;
}

function AdmitForm({
  courseId,
  courseName,
  back,
}: {
  courseId: string;
  courseName: string;
  back: string;
}) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const textId = useId();
  const localeId = useId();
  const subjects = useCourseSubjects(courseId);
  const [text, setText] = useState('');
  const [allSubjects, setAllSubjects] = useState(true);
  const [subjectIds, setSubjectIds] = useState<string[]>([]);
  const [locale, setLocale] = useState<Language>('es');
  const [error, setError] = useState<string>();
  const emails = parseEmails(text);

  const admit = useMutation({
    mutationFn: () =>
      unwrap(
        api.POST('/courses/{id}/students', {
          params: { path: { id: courseId } },
          body: { emails, locale, ...(allSubjects ? {} : { subjectIds }) },
        }),
      ),
    onSuccess: async () => {
      setText('');
      await queryClient.invalidateQueries({ queryKey: ['course-admin', courseId] });
    },
  });

  const onSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    let problem: string | undefined;
    if (emails.length === 0) problem = t('courseAdmin.admitPage.errors.empty');
    else if (emails.length > MAX_EMAILS) {
      problem = t('courseAdmin.admitPage.errors.tooMany', {
        max: MAX_EMAILS,
        count: emails.length,
      });
    } else if (!allSubjects && subjectIds.length === 0) {
      problem = t('courseAdmin.admitPage.errors.noSubject');
    }
    setError(problem);
    if (!problem) admit.mutate();
  };

  return (
    <>
      <p className="admin__back">
        <Link to={back}>{t('courseAdmin.backToCourse', { name: courseName })}</Link>
      </p>
      <h1>{t('courseAdmin.admitPage.title')}</h1>
      <p>{t('courseAdmin.admitPage.intro', { name: courseName })}</p>

      {admit.isSuccess && <AdmissionReport report={admit.data} />}
      {admit.isError && (
        <Notice tone="error" live="assertive">
          {errorMessage(t, admit.error)}
        </Notice>
      )}
      {error && (
        <Notice tone="error" live="assertive">
          {error}
        </Notice>
      )}

      <form noValidate onSubmit={onSubmit}>
        <div className="field">
          <label htmlFor={textId} className="field__label">
            {t('courseAdmin.admitPage.emails')}
          </label>
          <p id={`${textId}-hint`} className="field__hint">
            {t('courseAdmin.admitPage.emailsHint')}
          </p>
          <textarea
            id={textId}
            className="field__input admit__emails"
            rows={8}
            spellCheck={false}
            autoComplete="off"
            aria-describedby={`${textId}-hint ${textId}-count`}
            value={text}
            onChange={(event) => {
              setText(event.target.value);
            }}
          />
          <p id={`${textId}-count`} className="field__hint">
            {t('courseAdmin.admitPage.count', { count: emails.length })}
          </p>
        </div>

        <fieldset className="choice-group">
          <legend>{t('courseAdmin.admitPage.subjects')}</legend>
          <label className="choice">
            <input
              type="radio"
              name="subjects"
              checked={allSubjects}
              onChange={() => {
                setAllSubjects(true);
              }}
            />
            {t('courseAdmin.admitPage.allSubjects')}
          </label>
          <label className="choice">
            <input
              type="radio"
              name="subjects"
              checked={!allSubjects}
              onChange={() => {
                setAllSubjects(false);
              }}
            />
            {t('courseAdmin.admitPage.someSubjects')}
          </label>
          {!allSubjects && (
            <div className="admit__subjects">
              {subjects.isPending && <p role="status">{t('common.loading')}</p>}
              {subjects.isSuccess && subjects.data.length === 0 && (
                <p>{t('courseAdmin.admitPage.noSubjects')}</p>
              )}
              {subjects.data?.map((subject) => (
                <label key={subject.id} className="choice">
                  <input
                    type="checkbox"
                    checked={subjectIds.includes(subject.id)}
                    onChange={() => {
                      setSubjectIds((previous) =>
                        previous.includes(subject.id)
                          ? previous.filter((id) => id !== subject.id)
                          : [...previous, subject.id],
                      );
                    }}
                  />
                  {subject.name}
                </label>
              ))}
            </div>
          )}
        </fieldset>

        <div className="field">
          <label htmlFor={localeId} className="field__label">
            {t('admin.newTeacher.fields.locale')}
          </label>
          <select
            id={localeId}
            className="field__input"
            value={locale}
            onChange={(event) => {
              const { value } = event.target;
              if (isLanguage(value)) setLocale(value);
            }}
          >
            {LANGUAGES.map((language) => (
              <option key={language} value={language} lang={language}>
                {t(`language.${language}`)}
              </option>
            ))}
          </select>
        </div>

        <div className="admin-actions">
          <Button type="submit" size="large" busy={admit.isPending}>
            {t('courseAdmin.admitPage.submit', { count: emails.length })}
          </Button>
        </div>
      </form>
    </>
  );
}

const STATUS_ORDER = ['rejected', 'invited', 'enrolled', 'already_enrolled'] as const;

function AdmissionReport({ report }: { report: Admission }) {
  const { t } = useTranslation();
  const { summary } = report;
  const tone = summary.rejected > 0 ? 'warning' : 'success';
  const sorted = [...report.results].sort(
    (a, b) => STATUS_ORDER.indexOf(a.status) - STATUS_ORDER.indexOf(b.status),
  );
  return (
    <section className="admission-report" aria-labelledby="admission-report-title">
      <Notice tone={tone} live="polite" title={t('courseAdmin.report.title')}>
        <ul>
          {(['invited', 'enrolled', 'alreadyEnrolled', 'rejected'] as const)
            .filter((key) => summary[key] > 0)
            .map((key) => (
              <li key={key}>{t(`courseAdmin.report.summary.${key}`, { count: summary[key] })}</li>
            ))}
        </ul>
      </Notice>
      <h2 id="admission-report-title">{t('courseAdmin.report.detail')}</h2>
      <ul className="admission-report__list">
        {sorted.map((result) => (
          <li
            key={result.email}
            className={`admission-report__item admission-report__item--${result.status}`}
          >
            <span className="admission-report__email">{result.email}</span>
            <span>
              {result.status === 'invited' && result.invitation?.sent === false
                ? t('courseAdmin.report.status.invitedNoMail')
                : t(`courseAdmin.report.status.${result.status}`)}
              {result.reason && `: ${t(`courseAdmin.report.reasons.${result.reason}`)}`}
            </span>
            {result.invitation?.link && (
              <InvitationLink name={result.email} invitation={result.invitation} />
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
