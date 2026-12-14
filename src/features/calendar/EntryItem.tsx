import { useTranslation } from 'react-i18next';
import { SuccessIcon, WarningIcon } from '../../components/icons';
import type { Entry } from './api';
import type { CourseMark } from './course-mark';
import { useDateFormat } from './format';
import { ENTRY_ICONS } from './model';
import { useIsOverdue } from './overdue';

interface Props {
  entry: Entry;
  subjectName?: string | undefined;
  /** Color estable de la asignatura (0-11, lo da el backend). */
  subjectColor?: number | undefined;
  /** Solo cuando se ven varios cursos a la vez. */
  course?: CourseMark | undefined;
  onOpen: (entry: Entry) => void;
  /** Solo en el mes: permite arrastrar la entrada a otro día. */
  onDragStart?: ((entry: Entry) => void) | undefined;
  onDragEnd?: (() => void) | undefined;
}

/** Punto decorativo con el color de la asignatura: el nombre va siempre en texto. */
export function SubjectDot({ color }: { color: number | undefined }) {
  if (color === undefined) return null;
  return <span className={`subject-dot subject-dot--${String(color)}`} aria-hidden="true" />;
}

/**
 * Etiqueta corta del curso («1DAW») con el color del curso. Decorativa: el nombre completo del
 * curso va en texto oculto al principio del nombre accesible, y en el detalle.
 */
export function CourseTag({ course }: { course: CourseMark | undefined }) {
  if (!course) return null;
  return (
    <span
      className={`course-tag course-tag--${String(course.color)}`}
      title={course.name}
      aria-hidden="true"
    >
      {course.tag}
    </span>
  );
}

/**
 * Marca de entrega atrasada: icono de peligro con «Atrasada» al pasar el ratón. La palabra va
 * también en texto (oculto en el mes, visible en semana y lista): el tooltip solo no llega ni al
 * táctil ni al lector de pantalla.
 */
function OverdueMark({ visible }: { visible?: boolean }) {
  const { t } = useTranslation();
  const label = t('calendar.overdue.label');
  return (
    <>
      <span className={`overdue-mark${visible ? ' overdue-mark--text' : ''}`} title={label}>
        <WarningIcon size={14} />
        <span className={visible ? undefined : 'visually-hidden'}>{label}</span>
      </span>{' '}
    </>
  );
}

/**
 * Texto del tooltip de la entrada del mes: el título completo (en el mes suele acortarse), con la
 * asignatura y, si se ven varios cursos, el curso. Que se puede arrastrar ya lo dice el cursor.
 */
function fullTitle(entry: Entry, subjectName: string | undefined, course: CourseMark | undefined) {
  const text = subjectName ? `${entry.title} · ${subjectName}` : entry.title;
  return course ? `${course.name}: ${text}` : text;
}

/** Nombre del curso para el lector de pantalla, delante de todo lo demás. */
function CourseLabel({ course }: { course: CourseMark | undefined }) {
  if (!course) return null;
  return (
    <>
      <span className="visually-hidden">{`${course.name}:`}</span>{' '}
    </>
  );
}

/**
 * Entrada compacta para la vista de mes: punto de la asignatura, icono y título. El tipo se
 * distingue también por la forma (examen relleno, entrega suave, evento con contorno) y, con
 * la asignatura, va en el nombre accesible: el color nunca es la única pista.
 */
export function EntryChip({
  entry,
  subjectName,
  subjectColor,
  course,
  onOpen,
  onDragStart,
  onDragEnd,
}: Props) {
  const { t } = useTranslation();
  const overdue = useIsOverdue()(entry);
  const Icon = ENTRY_ICONS[entry.type];
  return (
    <button
      type="button"
      className={`entry-chip entry--${entry.type}${entry.done ? ' entry--done' : ''}${overdue ? ' entry--overdue' : ''}`}
      draggable={onDragStart ? true : undefined}
      title={fullTitle(entry, subjectName, course)}
      onDragStart={
        onDragStart
          ? (event) => {
              event.dataTransfer.setData('text/plain', entry.id);
              event.dataTransfer.effectAllowed = 'move';
              onDragStart(entry);
            }
          : undefined
      }
      onDragEnd={onDragEnd}
      onClick={() => {
        onOpen(entry);
      }}
    >
      <CourseLabel course={course} />
      <CourseTag course={course} />
      {/* Con varios cursos, los colores de asignatura se repetirían entre cursos: no se usan. */}
      {!course && <SubjectDot color={subjectColor} />}
      <Icon size={14} />
      <span className="visually-hidden">{t(`calendar.types.${entry.type}`)}</span>{' '}
      {overdue && <OverdueMark />}
      {entry.done && (
        <>
          <span className="visually-hidden">{t('calendar.done.label')}</span>{' '}
        </>
      )}
      <span className="entry-chip__title">{entry.title}</span>
      {subjectName && (
        <>
          {' '}
          <span className="visually-hidden">{`· ${subjectName}`}</span>
        </>
      )}
    </button>
  );
}

/** Entrada con todos sus datos, para las vistas de semana y de lista. */
export function EntryCard({ entry, subjectName, subjectColor, course, onOpen }: Props) {
  const { t } = useTranslation();
  const format = useDateFormat();
  const overdue = useIsOverdue()(entry);
  const Icon = ENTRY_ICONS[entry.type];
  const meta = [
    entry.time ? t('calendar.at', { time: entry.time }) : undefined,
    entry.endDate !== entry.date
      ? t('calendar.multiDay', { from: format.short(entry.date), to: format.short(entry.endDate) })
      : undefined,
  ].filter(Boolean);
  return (
    <button
      type="button"
      className={`entry-card entry--${entry.type}${entry.done ? ' entry--done' : ''}${overdue ? ' entry--overdue' : ''}`}
      onClick={() => {
        onOpen(entry);
      }}
    >
      <span className="entry-card__icon">
        <Icon size={18} />
      </span>
      <span className="entry-card__body">
        <CourseLabel course={course} />
        {/* Los espacios separan las partes en el nombre accesible; en la rejilla no se ven. */}
        <span className="entry-card__top">
          <span className="entry-card__type">{t(`calendar.types.${entry.type}`)}</span>
          <CourseTag course={course} />
        </span>{' '}
        {overdue && <OverdueMark visible />}
        {entry.done && (
          <>
            <span className="entry-card__done">
              <SuccessIcon size={14} />
              {t('calendar.done.label')}
            </span>{' '}
          </>
        )}
        <span className="entry-card__title">{entry.title}</span>{' '}
        {(subjectName !== undefined || meta.length > 0) && (
          <span className="entry-card__meta">
            {subjectName && (
              <span className="entry-card__subject">
                {!course && <SubjectDot color={subjectColor} />}
                {subjectName}
              </span>
            )}
            {subjectName && meta.length > 0 && ' · '}
            {meta.join(' · ')}
          </span>
        )}
      </span>
    </button>
  );
}
