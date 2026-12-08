import { useEffect, useId, useRef, useState, type ChangeEvent, type SubmitEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router';
import { errorMessage } from '../../api/error-message';
import { usePageTitle } from '../../app/usePageTitle';
import { Button } from '../../components/Button';
import { Notice } from '../../components/Notice';
import { TextField } from '../../components/TextField';
import { useSession } from '../auth/session';
import { useMySubjects } from '../calendar/api';
import { seesLegacyManagement } from './access';
import {
  LEGACY_CONDITIONS,
  LEGACY_KINDS,
  MAX_PHOTOS,
  parseEuros,
  uploadPhoto,
  useProposeItem,
  useRegisterCourses,
  useRegisterItem,
  useRegisterStudents,
  type LegacyCondition,
  type LegacyKind,
} from './api';
import { LegacyNav } from './LegacyNav';
import { ACCEPTED_TYPES, ImageError, resizeImage } from './resize-image';
import './legacy.css';

export interface ItemPageState {
  /** Se acaba de proponer: el detalle lo confirma y avisa de las fotos que no subieron. */
  proposed?: { failedPhotos: number; registered?: boolean };
}

interface Photo {
  blob: Blob;
  url: string;
}

type Errors = Partial<
  Record<'name' | 'course' | 'subject' | 'donor' | 'location' | 'value' | 'noPeople', string>
>;

/** Valor del desplegable de donante cuando no hay donante (no se sabe o lo da el centro). */
const NO_DONOR = 'none';

const STUDENT_ROLES = new Set(['student', 'delegate', 'subdelegate']);

/**
 * L1: el alumnado propone un objeto de una asignatura de su curso. Quien gestiona usa el
 * mismo formulario para registrar un objeto que ya tiene en la mano: elige el donante (un
 * alumno del curso o nadie) y la ubicación, y queda disponible al momento. Las fotos se
 * reducen en el navegador antes de subirlas (y así ya salen sin GPS ni datos del móvil).
 */
export function ProposePage() {
  const { t } = useTranslation();
  const session = useSession();
  const auth = session.data?.status === 'authenticated' ? session.data : null;
  const registering =
    auth !== null && auth.user.role !== 'student' && seesLegacyManagement(auth.user, auth.courses);
  const texts = registering ? 'legacy.register' : 'legacy.propose';
  usePageTitle(t(`${texts}.title`));
  const navigate = useNavigate();
  const ids = {
    course: useId(),
    subject: useId(),
    donor: useId(),
    description: useId(),
    condition: useId(),
    photos: useId(),
    photosHint: useId(),
  };
  const registerCourses = useRegisterCourses(registering);
  const courses = registering
    ? (registerCourses.data ?? [])
    : (auth?.courses ?? []).filter((course) => course.roles.some((r) => STUDENT_ROLES.has(r)));
  const [chosenCourse, setCourseId] = useState('');
  const courseId = chosenCourse || (courses.length === 1 ? (courses[0]?.id ?? '') : '');
  const mySubjects = useMySubjects(registering ? '' : courseId, null);
  const subjects = registering
    ? registerCourses.data?.find((course) => course.id === courseId)?.subjects
    : mySubjects.data;
  const students = useRegisterStudents(registering ? courseId : '');
  const [subjectId, setSubjectId] = useState('');
  const [donor, setDonor] = useState('');
  const [location, setLocation] = useState('');
  const [value, setValue] = useState('');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [kind, setKind] = useState<LegacyKind>('loan');
  const [condition, setCondition] = useState<LegacyCondition>('good');
  const [noPeople, setNoPeople] = useState(false);
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [photoError, setPhotoError] = useState<string>();
  const [preparing, setPreparing] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [uploading, setUploading] = useState(false);
  const propose = useProposeItem();
  const register = useRegisterItem();
  const saving = registering ? register : propose;

  // Las vistas previas ocupan memoria hasta que se liberan.
  const urls = useRef<string[]>([]);
  useEffect(() => {
    urls.current = photos.map((photo) => photo.url);
  }, [photos]);
  useEffect(
    () => () => {
      urls.current.forEach((url) => {
        URL.revokeObjectURL(url);
      });
    },
    [],
  );

  const onPhotos = async (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []);
    event.target.value = '';
    setPhotoError(undefined);
    const room = MAX_PHOTOS - photos.length;
    if (files.length > room) setPhotoError(t('legacy.propose.errors.tooManyPhotos'));
    setPreparing(true);
    const added: Photo[] = [];
    for (const file of files.slice(0, room)) {
      try {
        const blob = await resizeImage(file);
        added.push({ blob, url: URL.createObjectURL(blob) });
      } catch (error) {
        const reason = error instanceof ImageError ? error.reason : 'decode';
        setPhotoError(t(`legacy.propose.errors.photo.${reason}`, { name: file.name }));
      }
    }
    setPhotos((previous) => [...previous, ...added]);
    setPreparing(false);
  };

  const removePhoto = (index: number) => {
    setPhotos((previous) => {
      const photo = previous[index];
      if (photo) URL.revokeObjectURL(photo.url);
      return previous.filter((_, i) => i !== index);
    });
  };

  const onSubmit = async (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const next: Errors = {};
    if (!name.trim()) next.name = t('legacy.propose.errors.name');
    if (!courseId) next.course = t('legacy.propose.errors.course');
    if (!subjectId) next.subject = t('legacy.propose.errors.subject');
    const cents = value.trim() ? parseEuros(value) : undefined;
    if (registering) {
      if (!donor) next.donor = t('legacy.register.errors.donor');
      if (!location.trim()) next.location = t('legacy.manage.errors.location');
      if (cents === null) next.value = t('legacy.manage.errors.value');
    }
    if (!noPeople) next.noPeople = t('legacy.propose.errors.noPeople');
    setErrors(next);
    if (Object.keys(next).length > 0) return;
    const fields = {
      name: name.trim(),
      description: description.trim(),
      kind,
      condition,
      courseId,
      subjectId,
      noPeopleDeclared: true as const,
    };
    let item;
    try {
      item = registering
        ? await register.mutateAsync({
            ...fields,
            donorId: donor === NO_DONOR ? null : donor,
            location: location.trim(),
            ...(typeof cents === 'number' ? { estimatedValueCents: cents } : {}),
          })
        : await propose.mutateAsync(fields);
    } catch {
      return; // El error se muestra con saving.error.
    }
    setUploading(true);
    let failedPhotos = 0;
    for (const photo of photos) {
      try {
        await uploadPhoto(item.id, photo.blob);
      } catch {
        failedPhotos += 1;
      }
    }
    setUploading(false);
    const state: ItemPageState = { proposed: { failedPhotos, registered: registering } };
    await navigate(`/legado/${item.id}`, { state });
  };

  return (
    <div className="legacy">
      <h1>{t(`${texts}.title`)}</h1>
      <LegacyNav />
      <p className="legacy__intro">{t(`${texts}.intro`)}</p>
      {saving.isError && (
        <Notice tone="error" live="assertive">
          {errorMessage(t, saving.error)}
        </Notice>
      )}
      {registering && registerCourses.isPending ? (
        <p role="status">{t('common.loading')}</p>
      ) : courses.length === 0 ? (
        <Notice tone="info">{t(`${texts}.noCourses`)}</Notice>
      ) : (
        <form
          noValidate
          className="legacy-form"
          onSubmit={(event) => {
            void onSubmit(event);
          }}
        >
          <TextField
            label={t('legacy.fields.name')}
            hint={t('legacy.propose.hints.name')}
            required
            maxLength={100}
            autoComplete="off"
            value={name}
            error={errors.name}
            onChange={(event) => {
              setName(event.target.value);
            }}
          />
          <div className={errors.course ? 'field field--invalid' : 'field'}>
            <label htmlFor={ids.course} className="field__label">
              {t(registering ? 'legacy.register.course' : 'legacy.fields.course')}
              <span aria-hidden="true" className="field__required">
                {' *'}
              </span>
            </label>
            <select
              id={ids.course}
              className="field__input"
              required
              value={courseId}
              aria-invalid={errors.course ? true : undefined}
              aria-describedby={errors.course ? `${ids.course}-error` : undefined}
              onChange={(event) => {
                setCourseId(event.target.value);
                setSubjectId('');
                setDonor('');
              }}
            >
              <option value="">{t('legacy.propose.choose')}</option>
              {courses.map((course) => (
                <option key={course.id} value={course.id}>
                  {course.name}
                </option>
              ))}
            </select>
            {errors.course && (
              <p id={`${ids.course}-error`} className="field__error">
                {errors.course}
              </p>
            )}
          </div>
          <div className={errors.subject ? 'field field--invalid' : 'field'}>
            <label htmlFor={ids.subject} className="field__label">
              {t('legacy.fields.subject')}
              <span aria-hidden="true" className="field__required">
                {' *'}
              </span>
            </label>
            <select
              id={ids.subject}
              className="field__input"
              required
              disabled={!courseId}
              value={subjectId}
              aria-invalid={errors.subject ? true : undefined}
              aria-describedby={errors.subject ? `${ids.subject}-error` : undefined}
              onChange={(event) => {
                setSubjectId(event.target.value);
              }}
            >
              <option value="">{t('legacy.propose.choose')}</option>
              {subjects?.map((subject) => (
                <option key={subject.id} value={subject.id}>
                  {subject.name}
                </option>
              ))}
            </select>
            {errors.subject && (
              <p id={`${ids.subject}-error`} className="field__error">
                {errors.subject}
              </p>
            )}
          </div>
          {registering && (
            <>
              <div className={errors.donor ? 'field field--invalid' : 'field'}>
                <label htmlFor={ids.donor} className="field__label">
                  {t('legacy.fields.donor')}
                  <span aria-hidden="true" className="field__required">
                    {' *'}
                  </span>
                </label>
                <p id={`${ids.donor}-hint`} className="field__hint">
                  {t('legacy.register.donorHint')}
                </p>
                <select
                  id={ids.donor}
                  className="field__input"
                  required
                  disabled={!courseId}
                  value={donor}
                  aria-invalid={errors.donor ? true : undefined}
                  aria-describedby={
                    errors.donor ? `${ids.donor}-hint ${ids.donor}-error` : `${ids.donor}-hint`
                  }
                  onChange={(event) => {
                    setDonor(event.target.value);
                  }}
                >
                  <option value="">{t('legacy.propose.choose')}</option>
                  <option value={NO_DONOR}>{t('legacy.register.noDonor')}</option>
                  {students.data?.map((student) => (
                    <option key={student.id} value={student.id}>
                      {student.name}
                    </option>
                  ))}
                </select>
                {errors.donor && (
                  <p id={`${ids.donor}-error`} className="field__error">
                    {errors.donor}
                  </p>
                )}
              </div>
              <TextField
                label={t('legacy.fields.location')}
                hint={t('legacy.manage.locationHint')}
                required
                maxLength={100}
                value={location}
                error={errors.location}
                onChange={(event) => {
                  setLocation(event.target.value);
                }}
              />
              <TextField
                label={t('legacy.fields.valueEuros')}
                hint={t('legacy.manage.valueHint')}
                inputMode="decimal"
                maxLength={9}
                value={value}
                error={errors.value}
                onChange={(event) => {
                  setValue(event.target.value);
                }}
              />
            </>
          )}
          <div className="field">
            <label htmlFor={ids.description} className="field__label">
              {t('legacy.fields.description')}
            </label>
            <textarea
              id={ids.description}
              className="field__input"
              rows={4}
              maxLength={1000}
              value={description}
              onChange={(event) => {
                setDescription(event.target.value);
              }}
            />
          </div>
          <fieldset className="legacy-choices">
            <legend>{t('legacy.fields.kind')}</legend>
            {LEGACY_KINDS.map((value) => (
              <label key={value} className="legacy-choice">
                <input
                  type="radio"
                  name="kind"
                  value={value}
                  checked={kind === value}
                  onChange={() => {
                    setKind(value);
                  }}
                />
                <span>
                  {t(`legacy.kinds.${value}`)}
                  <span className="legacy-choice__hint">{t(`legacy.kindHints.${value}`)}</span>
                </span>
              </label>
            ))}
          </fieldset>
          <div className="field">
            <label htmlFor={ids.condition} className="field__label">
              {t('legacy.fields.condition')}
            </label>
            <select
              id={ids.condition}
              className="field__input"
              value={condition}
              onChange={(event) => {
                const value = LEGACY_CONDITIONS.find((c) => c === event.target.value);
                if (value) setCondition(value);
              }}
            >
              {LEGACY_CONDITIONS.map((value) => (
                <option key={value} value={value}>
                  {t(`legacy.conditions.${value}`)}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor={ids.photos} className="field__label">
              {t('legacy.fields.photos')}
            </label>
            <p id={ids.photosHint} className="field__hint">
              {t('legacy.propose.hints.photos', { max: MAX_PHOTOS })}
            </p>
            <input
              id={ids.photos}
              type="file"
              accept={ACCEPTED_TYPES.join(',')}
              multiple
              disabled={photos.length >= MAX_PHOTOS || preparing}
              aria-describedby={ids.photosHint}
              onChange={(event) => {
                void onPhotos(event);
              }}
            />
          </div>
          {preparing && <p role="status">{t('legacy.propose.preparing')}</p>}
          {photoError && (
            <Notice tone="warning" live="polite">
              {photoError}
            </Notice>
          )}
          {photos.length > 0 && (
            <ul className="legacy-previews" aria-label={t('legacy.propose.previews')}>
              {photos.map((photo, index) => (
                <li key={photo.url}>
                  <img
                    src={photo.url}
                    alt={t('legacy.photoAlt', {
                      n: index + 1,
                      total: photos.length,
                      name: name.trim() || t('legacy.propose.newItem'),
                    })}
                  />
                  <Button
                    variant="secondary"
                    onClick={() => {
                      removePhoto(index);
                    }}
                  >
                    {t('legacy.propose.removePhoto', { n: index + 1 })}
                  </Button>
                </li>
              ))}
            </ul>
          )}
          <div className={errors.noPeople ? 'field field--invalid' : 'field'}>
            <label className="legacy-choice">
              <input
                type="checkbox"
                checked={noPeople}
                aria-invalid={errors.noPeople ? true : undefined}
                aria-describedby={errors.noPeople ? `${ids.photos}-people` : undefined}
                onChange={(event) => {
                  setNoPeople(event.target.checked);
                }}
              />
              <span>{t('legacy.propose.noPeople')}</span>
            </label>
            {errors.noPeople && (
              <p id={`${ids.photos}-people`} className="field__error">
                {errors.noPeople}
              </p>
            )}
          </div>
          {!registering && <p className="field__hint">{t('legacy.propose.handover')}</p>}
          <div className="legacy-actions">
            <Button
              type="submit"
              size="large"
              busy={saving.isPending || uploading}
              disabled={preparing}
            >
              {t(`${texts}.submit`)}
            </Button>
            <Link to="/legado">{t('legacy.propose.cancel')}</Link>
          </div>
          {uploading && <p role="status">{t('legacy.propose.uploading')}</p>}
        </form>
      )}
    </div>
  );
}
