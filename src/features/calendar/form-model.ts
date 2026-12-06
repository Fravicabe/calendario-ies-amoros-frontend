import type { Entry } from './api';

export const CREATABLE_TYPES = ['exam', 'assignment', 'event'] as const;
export type CreatableType = (typeof CREATABLE_TYPES)[number];

export interface EntryDraft {
  type: CreatableType;
  courseId: string;
  subjectId: string;
  title: string;
  date: string;
  endDate: string;
  time: string;
  description: string;
}

export function emptyDraft(date: string, courseId: string): EntryDraft {
  return {
    type: 'exam',
    courseId,
    subjectId: '',
    title: '',
    date,
    endDate: '',
    time: '',
    description: '',
  };
}

export function draftFromEntry(entry: Entry): EntryDraft {
  return {
    type: entry.type === 'assignment' || entry.type === 'event' ? entry.type : 'exam',
    courseId: entry.courseId ?? '',
    subjectId: entry.subjectId ?? '',
    title: entry.title,
    date: entry.date,
    endDate: entry.endDate === entry.date ? '' : entry.endDate,
    time: entry.time ?? '',
    description: entry.description ?? '',
  };
}

export type DraftError =
  'title' | 'titleTooLong' | 'date' | 'endDate' | 'subject' | 'course' | 'descriptionTooLong';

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
  if (mode === 'create') {
    if (!draft.courseId) errors.courseId = 'course';
    if ((draft.type === 'exam' || draft.type === 'assignment') && !draft.subjectId) {
      errors.subjectId = 'subject';
    }
  }
  return errors;
}
