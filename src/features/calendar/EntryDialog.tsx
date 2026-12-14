import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { errorMessage } from '../../api/error-message';
import { Button } from '../../components/Button';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { Dialog } from '../../components/Dialog';
import { Notice } from '../../components/Notice';
import {
  isEntryType,
  useDeleteEntry,
  useEntryHistory,
  useSetDone,
  useUpdateEntry,
  type Entry,
  type EntryChange,
} from './api';
import { useDateFormat } from './format';
import { isSafeLink } from './form-model';
import { ENTRY_ICONS } from './model';
import { useIsOverdue } from './overdue';

interface Props {
  entry: Entry;
  subjectName?: string | undefined;
  courseName?: string | undefined;
  /** Profesorado del curso: puede ver quién cambió qué. */
  canSeeHistory: boolean;
  onClose: () => void;
  onEdit: (entry: Entry) => void;
  onDeleted: (title: string) => void;
  /** Tras ocultar o volver a mostrar una nota del grupo. */
  onHiddenChanged: (message: string) => void;
  /** Tras marcar o desmarcar una entrega como hecha. */
  onDoneChanged: (message: string) => void;
  /** Si hay otro curso donde publicar lo mismo: abre el formulario con una copia. */
  onDuplicate?: ((entry: Entry) => void) | undefined;
}

/** Detalle de una entrada, con editar, borrar e historial para quien puede. */
export function EntryDialog({
  entry,
  subjectName,
  courseName,
  canSeeHistory,
  onClose,
  onEdit,
  onDeleted,
  onHiddenChanged,
  onDoneChanged,
  onDuplicate,
}: Props) {
  const { t } = useTranslation();
  const format = useDateFormat();
  const [showHistory, setShowHistory] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const remove = useDeleteEntry();
  const hide = useUpdateEntry();
  const done = useSetDone();
  const overdue = useIsOverdue()(entry);
  const Icon = ENTRY_ICONS[entry.type];

  const when =
    entry.endDate === entry.date
      ? format.full(entry.date)
      : t('calendar.multiDay', { from: format.full(entry.date), to: format.full(entry.endDate) });

  return (
    <>
      {/* La confirmación se abre encima: el detalle sigue abierto debajo. */}
      <Dialog
        open
        onClose={onClose}
        title={entry.title}
        actions={
          <>
            {entry.canEdit && (
              <>
                <Button
                  variant="secondary"
                  onClick={() => {
                    onEdit(entry);
                  }}
                >
                  {t('calendar.detail.edit')}
                </Button>
                {onDuplicate && (
                  <Button
                    variant="secondary"
                    onClick={() => {
                      onDuplicate(entry);
                    }}
                  >
                    {t('calendar.detail.duplicate')}
                  </Button>
                )}
                <Button
                  variant="danger"
                  onClick={() => {
                    setConfirmDelete(true);
                  }}
                >
                  {t('calendar.detail.delete')}
                </Button>
              </>
            )}
            {entry.type === 'assignment' && (
              <Button
                variant="secondary"
                busy={done.isPending}
                onClick={() => {
                  const next = !entry.done;
                  done.mutate(
                    { id: entry.id, done: next },
                    {
                      onSuccess: () => {
                        onDoneChanged(
                          t(next ? 'calendar.done.markedDone' : 'calendar.done.markedUndone', {
                            title: entry.title,
                          }),
                        );
                      },
                    },
                  );
                }}
              >
                {entry.done ? t('calendar.done.unmark') : t('calendar.done.mark')}
              </Button>
            )}
            {entry.canHide && (
              <Button
                variant="secondary"
                busy={hide.isPending}
                onClick={() => {
                  const hidden = !entry.hidden;
                  hide.mutate(
                    { id: entry.id, body: { hidden } },
                    {
                      onSuccess: () => {
                        onHiddenChanged(
                          t(hidden ? 'calendar.detail.hiddenDone' : 'calendar.detail.shownDone', {
                            title: entry.title,
                          }),
                        );
                      },
                    },
                  );
                }}
              >
                {entry.hidden ? t('calendar.detail.show') : t('calendar.detail.hide')}
              </Button>
            )}
            <Button onClick={onClose}>{t('calendar.detail.close')}</Button>
          </>
        }
      >
        <p className={`entry-badge entry--${entry.type}`}>
          <Icon size={16} />
          {t(`calendar.types.${entry.type}`)}
        </p>
        {overdue && (
          <Notice tone="error" title={t('calendar.overdue.label')}>
            <p>{t('calendar.overdue.detail')}</p>
          </Notice>
        )}
        <dl className="entry-detail">
          <div>
            <dt>{t('calendar.detail.date')}</dt>
            <dd>{when}</dd>
          </div>
          {entry.time && (
            <div>
              <dt>{t('calendar.detail.time')}</dt>
              <dd>{entry.time}</dd>
            </div>
          )}
          {subjectName && (
            <div>
              <dt>{t('calendar.detail.subject')}</dt>
              <dd>{subjectName}</dd>
            </div>
          )}
          {courseName && (
            <div>
              <dt>{t('calendar.detail.course')}</dt>
              <dd>{courseName}</dd>
            </div>
          )}
          {entry.link && isSafeLink(entry.link) && (
            <div>
              <dt>{t('calendar.detail.link')}</dt>
              <dd>
                <a href={entry.link} target="_blank" rel="noopener noreferrer">
                  {new URL(entry.link).hostname}{' '}
                  <span className="visually-hidden">{t('calendar.detail.newTab')}</span>
                </a>
              </dd>
            </div>
          )}
          {entry.description && (
            <div>
              <dt>{t('calendar.detail.description')}</dt>
              <dd className="entry-detail__description">{entry.description}</dd>
            </div>
          )}
        </dl>
        {entry.visibility === 'teachers' && <p>{t('calendar.detail.teachersOnly')}</p>}
        {entry.visibility === 'private' && <p>{t('calendar.detail.private')}</p>}
        {entry.hidden && <p>{t('calendar.detail.hidden')}</p>}
        {hide.isError && (
          <Notice tone="error" live="assertive">
            {errorMessage(t, hide.error)}
          </Notice>
        )}
        {canSeeHistory && (
          <>
            <button
              type="button"
              className="link-button"
              aria-expanded={showHistory}
              onClick={() => {
                setShowHistory((value) => !value);
              }}
            >
              {showHistory ? t('calendar.detail.hideHistory') : t('calendar.detail.showHistory')}
            </button>
            {showHistory && <EntryHistory id={entry.id} />}
          </>
        )}
      </Dialog>
      <ConfirmDialog
        open={confirmDelete}
        title={t('calendar.detail.deleteTitle', { title: entry.title })}
        confirmLabel={t('calendar.detail.deleteConfirm')}
        destructive
        busy={remove.isPending}
        onCancel={() => {
          remove.reset();
          setConfirmDelete(false);
        }}
        onConfirm={() => {
          remove.mutate(entry.id, {
            onSuccess: () => {
              onDeleted(entry.title);
            },
          });
        }}
      >
        <p>
          {entry.type === 'personal_note'
            ? t('calendar.detail.deleteBodyPersonal')
            : t('calendar.detail.deleteBody')}
        </p>
        {remove.isError && (
          <Notice tone="error" live="assertive">
            {errorMessage(t, remove.error)}
          </Notice>
        )}
      </ConfirmDialog>
    </>
  );
}

function EntryHistory({ id }: { id: string }) {
  const { t, i18n } = useTranslation();
  const history = useEntryHistory(id, true);
  const when = new Intl.DateTimeFormat(i18n.language, { dateStyle: 'medium', timeStyle: 'short' });

  if (history.isPending) return <p role="status">{t('common.loading')}</p>;
  if (history.isError) return <Notice tone="error">{errorMessage(t, history.error)}</Notice>;
  if (history.data.items.length === 0) return <p>{t('calendar.detail.historyEmpty')}</p>;

  const value = (v: string | null) => v ?? t('calendar.history.empty');
  const typeName = (v: string | null) => (isEntryType(v) ? t(`calendar.types.${v}`) : value(v));
  const line = (change: EntryChange) =>
    t(`calendar.history.${change.action}`, { name: change.actor.name });
  return (
    <section className="entry-history" aria-label={t('calendar.detail.historyTitle')}>
      <ol>
        {history.data.items.map((change) => (
          <li key={change.id}>
            <p>
              <strong>{line(change)}</strong>
              {' · '}
              <time dateTime={change.at}>{when.format(new Date(change.at))}</time>
            </p>
            {change.changes.length > 0 && (
              <ul>
                {change.changes.map((c) => (
                  <li key={c.field}>
                    {t('calendar.history.change', {
                      field: t(`calendar.history.fields.${c.field}`),
                      from: c.field === 'type' ? typeName(c.from) : value(c.from),
                      to: c.field === 'type' ? typeName(c.to) : value(c.to),
                    })}
                  </li>
                ))}
              </ul>
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}
