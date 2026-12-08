import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { BookIcon } from '../../components/icons';
import { photoUrl, type LegacyItem } from './api';
import { StatusBadge } from './StatusBadge';

/** Tarjeta del catálogo: foto, nombre, asignatura, tipo y promoción donante. */
interface Props {
  item: LegacyItem;
  showStatus: boolean;
  /** 3 cuando la lista va bajo un subtítulo de la página. */
  level?: 2 | 3;
}

export function ItemCard({ item, showStatus, level = 2 }: Props) {
  const { t } = useTranslation();
  const Heading = level === 3 ? 'h3' : 'h2';
  const [firstPhoto] = item.photoIds;
  return (
    <li className="legacy-card">
      <div className="legacy-card__photo">
        {firstPhoto ? (
          <img
            src={photoUrl(firstPhoto)}
            alt={t('legacy.photoAlt', { n: 1, total: item.photoIds.length, name: item.name })}
            loading="lazy"
            decoding="async"
          />
        ) : (
          <BookIcon size={40} />
        )}
      </div>
      <div className="legacy-card__body">
        <Heading className="legacy-card__name">
          <Link to={`/legado/${item.id}`}>{item.name}</Link>
        </Heading>
        <p className="legacy-card__meta">{item.subjectName}</p>
        <p className="legacy-card__meta">
          {t(`legacy.kinds.${item.kind}`)}
          {' · '}
          {t(`legacy.conditions.${item.condition}`)}
        </p>
        <p className="legacy-card__meta">
          {item.promotion
            ? t('legacy.promotion', {
                course: item.promotion.courseName,
                year: item.promotion.academicYear,
              })
            : t('legacy.noPromotion')}
        </p>
        {showStatus && <StatusBadge status={item.status} />}
      </div>
    </li>
  );
}
