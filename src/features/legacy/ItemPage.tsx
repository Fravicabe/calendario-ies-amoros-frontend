import { useState, type ChangeEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation, useParams } from 'react-router';
import { ApiError } from '../../api/client';
import { errorMessage } from '../../api/error-message';
import { usePageTitle } from '../../app/usePageTitle';
import { Button } from '../../components/Button';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { Notice } from '../../components/Notice';
import {
  MAX_PHOTOS,
  photoUrl,
  useDeletePhoto,
  useLegacyItem,
  useUploadPhoto,
  useWithdrawItem,
  type LegacyItem,
} from './api';
import { useSession } from '../auth/session';
import { LegacyNav } from './LegacyNav';
import { ManagePanel } from './ManagePanel';
import { RequestPanel } from './RequestPanel';
import type { ItemPageState } from './ProposePage';
import { ACCEPTED_TYPES, ImageError, resizeImage } from './resize-image';
import { StatusBadge } from './StatusBadge';
import './legacy.css';

/** Detalle de un objeto: fotos, datos y, según quién mire, las acciones que le tocan. */
export function ItemPage() {
  const { t } = useTranslation();
  const { id = '' } = useParams();
  const item = useLegacyItem(id);
  usePageTitle(item.data?.name ?? t('legacy.item.title'));

  if (item.isPending) return <p role="status">{t('common.loading')}</p>;
  if (item.isError) {
    const missing = item.error instanceof ApiError && item.error.status === 404;
    return (
      <div className="legacy">
        <h1>{missing ? t('legacy.item.notFound') : t('legacy.item.title')}</h1>
        {!missing && (
          <Notice tone="error" live="assertive">
            {errorMessage(t, item.error)}
          </Notice>
        )}
        <p>
          <Link to="/legado">{t('legacy.item.back')}</Link>
        </p>
      </div>
    );
  }
  return <ItemDetail item={item.data} />;
}

function ItemDetail({ item }: { item: LegacyItem }) {
  const { t, i18n } = useTranslation();
  const session = useSession();
  const isStudent =
    session.data?.status === 'authenticated' && session.data.user.role === 'student';
  const location = useLocation();
  const proposed = (location.state as ItemPageState | null)?.proposed;
  const date = new Intl.DateTimeFormat(i18n.language, { dateStyle: 'medium' });
  const money = new Intl.NumberFormat(i18n.language, { style: 'currency', currency: 'EUR' });
  const editablePhotos =
    (item.status === 'proposed' || item.status === 'available') &&
    (item.canManage || (item.mine && item.status === 'proposed'));

  return (
    <div className="legacy">
      <p>
        <Link to="/legado">{t('legacy.item.back')}</Link>
      </p>
      <h1>{item.name}</h1>
      <LegacyNav />
      {proposed && (
        <Notice
          tone="success"
          title={t(
            proposed.registered ? 'legacy.item.registeredTitle' : 'legacy.item.proposedTitle',
          )}
          live="polite"
        >
          <p>
            {t(proposed.registered ? 'legacy.item.registeredBody' : 'legacy.item.proposedBody')}
          </p>
          {proposed.failedPhotos > 0 && (
            <p>{t('legacy.item.failedPhotos', { count: proposed.failedPhotos })}</p>
          )}
        </Notice>
      )}
      <StatusBadge status={item.status} />
      <Photos item={item} editable={editablePhotos} />
      <dl className="legacy-data">
        <dt>{t('legacy.fields.subject')}</dt>
        <dd>{item.subjectName}</dd>
        <dt>{t('legacy.fields.kind')}</dt>
        <dd>
          {t(`legacy.kinds.${item.kind}`)}
          <span className="legacy-choice__hint">{t(`legacy.kindHints.${item.kind}`)}</span>
        </dd>
        <dt>{t('legacy.fields.condition')}</dt>
        <dd>{t(`legacy.conditions.${item.condition}`)}</dd>
        <dt>{t('legacy.fields.promotion')}</dt>
        <dd>
          {item.promotion
            ? t('legacy.promotion', {
                course: item.promotion.courseName,
                year: item.promotion.academicYear,
              })
            : t('legacy.noPromotion')}
        </dd>
        {item.relatedCourses.length > 0 && (
          <>
            <dt>{t('legacy.fields.relatedCourses')}</dt>
            <dd>{item.relatedCourses.map((course) => course.name).join(', ')}</dd>
          </>
        )}
        {item.location && (
          <>
            <dt>{t('legacy.fields.location')}</dt>
            <dd>{item.location}</dd>
          </>
        )}
        {item.description && (
          <>
            <dt>{t('legacy.fields.description')}</dt>
            <dd className="legacy-data__text">{item.description}</dd>
          </>
        )}
        {item.donor !== undefined && (
          <>
            <dt>{t('legacy.fields.donor')}</dt>
            <dd>{item.donor?.name ?? t('legacy.noDonor')}</dd>
          </>
        )}
        {typeof item.estimatedValueCents === 'number' && (
          <>
            <dt>{t('legacy.fields.value')}</dt>
            <dd>{money.format(item.estimatedValueCents / 100)}</dd>
          </>
        )}
        <dt>{t('legacy.fields.createdAt')}</dt>
        <dd>{date.format(new Date(item.createdAt))}</dd>
      </dl>
      {item.mine && item.status === 'proposed' && <Withdraw item={item} />}
      {isStudent && !item.mine && item.status === 'available' && <RequestPanel item={item} />}
      {item.canManage && <ManagePanel item={item} />}
      {item.history && item.history.length > 0 && (
        <section aria-labelledby="legacy-history">
          <h2 id="legacy-history">{t('legacy.item.history')}</h2>
          <ol className="legacy-history">
            {item.history.map((entry, index) => (
              <li key={`${entry.at}-${String(index)}`}>
                <strong>{t(`legacy.actions.${entry.action}`)}</strong>{' '}
                {t('legacy.item.historyBy', {
                  name: entry.by.name,
                  date: date.format(new Date(entry.at)),
                })}
                {entry.note && <span className="legacy-history__note">{entry.note}</span>}
              </li>
            ))}
          </ol>
        </section>
      )}
    </div>
  );
}

function Photos({ item, editable }: { item: LegacyItem; editable: boolean }) {
  const { t } = useTranslation();
  const upload = useUploadPhoto(item.id);
  const remove = useDeletePhoto(item.id);
  const [photoError, setPhotoError] = useState<string>();

  const onFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const [file] = Array.from(event.target.files ?? []);
    event.target.value = '';
    if (!file) return;
    setPhotoError(undefined);
    try {
      upload.mutate(await resizeImage(file));
    } catch (error) {
      const reason = error instanceof ImageError ? error.reason : 'decode';
      setPhotoError(t(`legacy.propose.errors.photo.${reason}`, { name: file.name }));
    }
  };

  return (
    <section aria-labelledby="legacy-photos" className="legacy-photos">
      <h2 id="legacy-photos" className="visually-hidden">
        {t('legacy.fields.photos')}
      </h2>
      {item.photoIds.length === 0 ? (
        <p className="legacy-photos__empty">{t('legacy.item.noPhotos')}</p>
      ) : (
        <ul className="legacy-previews">
          {item.photoIds.map((photoId, index) => (
            <li key={photoId}>
              <img
                src={photoUrl(photoId)}
                alt={t('legacy.photoAlt', {
                  n: index + 1,
                  total: item.photoIds.length,
                  name: item.name,
                })}
              />
              {editable && (
                <Button
                  variant="secondary"
                  busy={remove.isPending && remove.variables === photoId}
                  onClick={() => {
                    remove.mutate(photoId);
                  }}
                >
                  {t('legacy.propose.removePhoto', { n: index + 1 })}
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
      {editable && item.photoIds.length < MAX_PHOTOS && (
        <div className="field">
          <label htmlFor="legacy-add-photo" className="field__label">
            {t('legacy.item.addPhoto')}
          </label>
          <input
            id="legacy-add-photo"
            type="file"
            accept={ACCEPTED_TYPES.join(',')}
            disabled={upload.isPending}
            onChange={(event) => {
              void onFile(event);
            }}
          />
        </div>
      )}
      {upload.isPending && <p role="status">{t('legacy.propose.uploading')}</p>}
      {photoError && (
        <Notice tone="warning" live="polite">
          {photoError}
        </Notice>
      )}
      {(upload.isError || remove.isError) && (
        <Notice tone="error" live="assertive">
          {errorMessage(t, upload.error ?? remove.error)}
        </Notice>
      )}
    </section>
  );
}

function Withdraw({ item }: { item: LegacyItem }) {
  const { t } = useTranslation();
  const withdraw = useWithdrawItem(item.id);
  const [open, setOpen] = useState(false);
  return (
    <>
      <div className="legacy-actions">
        <Button
          variant="danger"
          onClick={() => {
            setOpen(true);
          }}
        >
          {t('legacy.item.withdraw')}
        </Button>
      </div>
      {withdraw.isError && (
        <Notice tone="error" live="assertive">
          {errorMessage(t, withdraw.error)}
        </Notice>
      )}
      <ConfirmDialog
        open={open}
        title={t('legacy.item.withdrawTitle')}
        confirmLabel={t('legacy.item.withdraw')}
        destructive
        busy={withdraw.isPending}
        onCancel={() => {
          setOpen(false);
        }}
        onConfirm={() => {
          withdraw.mutate(undefined, {
            onSettled: () => {
              setOpen(false);
            },
          });
        }}
      >
        <p>{t('legacy.item.withdrawBody')}</p>
      </ConfirmDialog>
    </>
  );
}
