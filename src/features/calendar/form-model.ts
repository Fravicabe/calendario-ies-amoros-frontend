import type { Entry } from './api';

export const CREATABLE_TYPES = [
  'exam',
  'assignment',
  'event',
  'group_note',
  'personal_note',
] as const;
export type CreatableType = (typeof CREATABLE_TYPES)[number];

/** Las notas del grupo eligen quién las ve; el resto de entradas, siempre todo el curso. */
export type NoteAudience = 'course' | 'teachers';

export interface EntryDraft {
  type: CreatableType;
  courseId: string;
  subjectId: string;
  title: string;
  date: string;
  endDate: string;
  time: string;
  description: string;
  link: string;
  audience: NoteAudience;
}

/** Mismo criterio que el backend: solo https, sin usuario ni contraseña y sin espacios. */
export function isSafeLink(value: string): boolean {
  if (value.length > 500 || /\s/.test(value)) return false;
  try {
    const url = new URL(value);
    return (
      url.protocol === 'https:' && url.username === '' && url.password === '' && url.hostname !== ''
    );
  } catch {
    return false;
  }
}

export function emptyDraft(date: string, courseId: string, type: CreatableType): EntryDraft {
  return {
    type,
    courseId: type === 'personal_note' ? '' : courseId,
    subjectId: '',
    title: '',
    date,
    endDate: '',
    time: '',
    description: '',
    link: '',
    audience: 'course',
  };
}

export function draftFromEntry(entry: Entry): EntryDraft {
  return {
    type: entry.type,
    courseId: entry.courseId ?? '',
    subjectId: entry.subjectId ?? '',
    title: entry.title,
    date: entry.date,
    endDate: entry.endDate === entry.date ? '' : entry.endDate,
    time: entry.time ?? '',
    description: entry.description ?? '',
    link: entry.link ?? '',
    audience: entry.visibility === 'teachers' ? 'teachers' : 'course',
  };
}

export type DraftError =
  | 'title'
  | 'titleTooLong'
  | 'date'
  | 'endDate'
  | 'subject'
  | 'course'
  | 'descriptionTooLong'
  | 'link';

/** Mismas reglas que el backend, para avisar antes de enviar. */
export function validateDraft(
  draft: EntryDraft,
  mode: 'create' | 'edit',
): Partial<Record<keyof EntryDraft, DraftError>> {
  const errors: Partial<Record<keyof EntryDraft, DraftError>> = {};
  const title = draft.title.trim();
  if (!title) errors.title = 'title';
  else if (title.length > 120) errors.title = 'titleTooLong';
  if (!draft.date) errors.date = 'date';
  if (draft.endDate && draft.date && draft.endDate < draft.date) errors.endDate = 'endDate';
  if (draft.description.length > 2000) errors.description = 'descriptionTooLong';
  const link = draft.link.trim();
  if (link && !isSafeLink(link)) errors.link = 'link';
  if (mode === 'create') {
    if (draft.type !== 'personal_note' && !draft.courseId) errors.courseId = 'course';
    if ((draft.type === 'exam' || draft.type === 'assignment') && !draft.subjectId) {
      errors.subjectId = 'subject';
    }
  }
  return errors;
}
