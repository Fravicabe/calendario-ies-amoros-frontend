import { useEffect, useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation, useNavigate } from 'react-router';
import { ChevronDownIcon, LogoutIcon, SettingsIcon } from '../components/icons';
import { useLogout } from '../features/auth/session';

/**
 * Menú de la cuenta, arriba a la derecha: preferencias y cerrar sesión.
 * Es un botón que despliega una lista (patrón «disclosure»), no un menú ARIA:
 * se recorre con Tab como cualquier enlace y se cierra con Escape.
 */
export function UserMenu({ name }: { name: string }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const logout = useLogout();
  // Se guarda en qué página se abrió: al cambiar de página queda cerrado solo.
  const [openAt, setOpenAt] = useState<string | null>(null);
  const open = openAt === pathname;
  const close = () => {
    setOpenAt(null);
  };
  const panelId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    // Se cierra al pulsar fuera o al llevar el foco fuera con el teclado.
    const onOutside = (event: Event) => {
      if (event.target instanceof Node && !rootRef.current?.contains(event.target)) close();
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        close();
        buttonRef.current?.focus();
      }
    };
    document.addEventListener('pointerdown', onOutside);
    document.addEventListener('focusin', onOutside);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onOutside);
      document.removeEventListener('focusin', onOutside);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div className="user-menu" ref={rootRef}>
      <button
        ref={buttonRef}
        type="button"
        className="user-menu__button"
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={t('layout.accountMenu', { name })}
        onClick={() => {
          setOpenAt(open ? null : pathname);
        }}
      >
        {/* Las iniciales se pintan con CSS para que no cuenten como texto del botón. */}
        <span className="user-menu__avatar" data-initials={initials(name)} aria-hidden="true" />
        <span className="user-menu__name">{name}</span>
        <ChevronDownIcon size={16} />
      </button>
      <div id={panelId} className="user-menu__panel" hidden={!open}>
        <p className="user-menu__who">{t('layout.signedInAs', { name })}</p>
        <ul>
          <li>
            <Link to="/preferencias" className="user-menu__item">
              <SettingsIcon />
              {t('nav.settings')}
            </Link>
          </li>
          <li>
            <button
              type="button"
              className="user-menu__item"
              disabled={logout.isPending}
              onClick={() => {
                logout.mutate(undefined, {
                  onSettled: () => {
                    void navigate('/entrar', { replace: true });
                  },
                });
              }}
            >
              <LogoutIcon />
              {t('layout.logout')}
            </button>
          </li>
        </ul>
      </div>
    </div>
  );
}

/** Dos iniciales para el avatar: «Laura Prueba» → «LP». */
function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const first = words[0]?.[0] ?? '';
  const last = words.length > 1 ? (words[words.length - 1]?.[0] ?? '') : '';
  return (first + last).toLocaleUpperCase();
}
