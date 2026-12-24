import type { User } from '@supabase/supabase-js';
import NotificationCenter from '../../components/UI/NotificationCenter';
import { Link, useNavigate, useLocation } from 'react-router';
import { useAuth } from '../../context/AuthContext';
import { isStaff } from '../../utils/roleUtils';
import {
  Trophy,
  Edit,
  Shield,
  LogOut,
  Settings,
  Server,
  User as UserIcon,
  Link as LinkIcon,
} from 'lucide-react';
import { useRef, useState, useEffect } from 'react';
import { m as motion, AnimatePresence } from 'framer-motion';

import { useTranslation } from 'react-i18next';
import { useActivePath } from '../../hooks/useActivePath';
import '../../styles/layout/navbar.css';

export default function Navbar() {
  const { t, i18n } = useTranslation();
  const { user, profile, logout } = useAuth();
  const navigate = useNavigate();
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  // Scroll detection
  useEffect(() => {
    const handleScroll = () => {
      if (window.scrollY > 50) {
        setScrolled(true);
      } else {
        setScrolled(false);
      }
    };

    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Close dropdown when clicking outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setDropdownOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const dropdownRef = useRef<HTMLDivElement>(null);

  const changeLanguage = (lng: string) => {
    i18n.changeLanguage(lng);
  };

  const closeUserDropdown = () => setDropdownOpen(false);

  const handleLogout = async () => {
    try {
      await logout();
    } catch (error) {
      console.error('Logout error:', error);
    } finally {
      setDropdownOpen(false);
      navigate('/');
    }
  };

  const location = useLocation();
  const activePath = useActivePath();
  const isStaffUser = isStaff(profile);

  // Hide navbar on policy pages if requested
  if (location.pathname.startsWith('/policies')) return null;

  return (
    <header
      className={`z-100 fixed inset-x-0 top-0 box-border transition-[padding] duration-500 ${scrolled ? 'py-2' : 'py-4'}`}
    >
      <div
        className={`mx-auto transition-[padding] duration-500 ${scrolled ? 'max-w-screen-2xl px-4' : 'min-[69rem]:max-[80rem]:px-4 max-w-screen-2xl px-4 md:px-8'}`}
      >
        <div
          className={`min-[69rem]:max-[90rem]:px-5 relative flex h-14 items-center justify-between rounded-full border border-white/10 px-4 transition-[background-color,box-shadow,border-color] duration-500 md:h-16 md:px-8 ${scrolled ? 'bg-black/75 shadow-2xl backdrop-blur-xl' : 'backdrop-blur-xs bg-black/25'}`}
        >
          {/* 1. Logo Section (Left) */}
          <div className="flex shrink-0 items-center">
            <Link
              to="/"
              aria-label={t('navbar.aria_home', 'CrystalTides SMP Inicio')}
              className="group flex min-h-10 items-center gap-2 md:gap-3"
            >
              <div className="logo-animate-idle relative">
                <img
                  src="/images/ui/logo.webp"
                  alt="CrystalTides Logo"
                  className="relative z-10 size-8 object-contain transition-transform duration-200 group-hover:rotate-6 group-hover:scale-110 group-active:scale-95 md:size-9"
                />
                {/* Glow */}
                <div
                  aria-hidden="true"
                  className="bg-(--accent)/30 absolute inset-0 z-0 animate-pulse rounded-full blur-xl"
                />
              </div>
              <span className="min-[69rem]:max-[80rem]:flex-col min-[69rem]:max-[80rem]:items-start min-[69rem]:max-[80rem]:leading-none min-[69rem]:max-[76rem]:text-xs min-[76rem]:max-[80rem]:text-sm min-[80rem]:max-[90rem]:text-base max-[25rem]:text-xs relative flex items-center text-sm font-black uppercase tracking-tight sm:text-lg md:text-xl">
                <span
                  className={`brand-text-shimmer inline-block ${user ? 'max-[23rem]:hidden' : ''}`}
                >
                  CrystalTides
                </span>
                <span className="min-[69rem]:max-[80rem]:ml-0 min-[69rem]:max-[80rem]:text-[10px] ml-1.5 text-xs text-gray-300 max-md:hidden">
                  SMP
                </span>
              </span>
            </Link>
          </div>

          {/* 2. Navigation (Flexible Center) */}
          <nav
            aria-label={t('navbar.aria_primary', 'Principal')}
            className="min-[69rem]:flex hidden min-w-0 flex-1 items-center justify-center px-1 py-1.5"
          >
            <div className="min-[90rem]:gap-1 flex items-center gap-0.5">
              {[
                {
                  to: '/launcher',
                  label: t('navbar.launcher', 'LAUNCHER'),
                  prefetch: () => import('../../pages/LauncherPage'),
                },
                {
                  to: '/rules',
                  label: t('navbar.rules', 'REGLAS'),
                  prefetch: () => import('../../pages/Rules'),
                },
                {
                  to: '/donors',
                  label: t('navbar.donors', 'DONADORES'),
                  prefetch: () => import('../../pages/Donors'),
                },
                {
                  to: '/news',
                  label: t('navbar.news', 'NOTICIAS'),
                  prefetch: () => import('../../pages/Blog'),
                },
                {
                  to: '/suggestions',
                  label: t('navbar.suggestions', 'SUGERENCIAS'),
                  prefetch: () => import('../../pages/Suggestions'),
                },
                {
                  to: '/forum',
                  label: t('navbar.forum', 'FORO'),
                  prefetch: () => import('../../pages/Forum'),
                },
                {
                  to: '/wiki',
                  label: t('navbar.wiki', 'GUÍA'),
                  prefetch: () => import('../../pages/Wiki'),
                },
                {
                  to: '/support',
                  label: t('navbar.support', 'SOPORTE'),
                  prefetch: () => import('../../pages/Support'),
                },
                {
                  to: '/map',
                  label: t('navbar.map', 'MAPA'),
                  prefetch: () => import('../../pages/Map'),
                },
              ].map((link) => {
                const isActive = activePath === link.to;
                return (
                  <Link
                    key={link.to}
                    to={link.to}
                    onMouseEnter={link.prefetch}
                    aria-current={isActive ? 'page' : undefined}
                    className={`min-[76rem]:px-1.5 min-[76rem]:text-[11px] min-[90rem]:px-2 inline-flex min-h-10 items-center whitespace-nowrap px-1 py-2 text-[10px] font-bold uppercase tracking-[0.04em] transition-colors ${isActive ? 'text-(--accent)' : 'text-gray-300 hover:text-white'}`}
                  >
                    {link.label}
                  </Link>
                );
              })}
            </div>
          </nav>

          {/* 3. Right Actions (Right) */}
          <div className="min-[90rem]:gap-4 flex shrink-0 items-center gap-2">
            {/* Selector de Idioma */}
            <div className="min-[90rem]:p-1 box-border hidden items-center rounded-xl border border-white/15 bg-black/50 p-0.5 shadow-inner sm:flex">
              <button
                type="button"
                onClick={() => changeLanguage('es')}
                aria-label={t('common.change_language_es', 'Cambiar idioma a Español')}
                aria-pressed={i18n.resolvedLanguage === 'es'}
                className={`flex min-h-10 min-w-10 items-center justify-center gap-1 rounded-lg px-2 py-1.5 text-[11px] font-black transition-[background-color,color,transform] active:scale-[0.96] ${i18n.resolvedLanguage === 'es' ? 'bg-(--accent) shadow-(--accent)/20 text-black shadow-lg' : 'text-gray-300 hover:text-white'}`}
              >
                <img
                  src="/images/flags/es.svg"
                  alt=""
                  aria-hidden="true"
                  className="min-[90rem]:w-4.5 min-[90rem]:h-3 h-2.5 w-4 shrink-0 rounded-[1px] object-cover"
                />
              </button>
              <button
                type="button"
                onClick={() => changeLanguage('en')}
                aria-label={t('common.change_language_en', 'Change language to English')}
                aria-pressed={i18n.resolvedLanguage === 'en'}
                className={`flex min-h-10 min-w-10 items-center justify-center gap-1 rounded-lg px-2 py-1.5 text-[11px] font-black transition-[background-color,color,transform] active:scale-[0.96] ${i18n.resolvedLanguage === 'en' ? 'bg-(--accent) shadow-(--accent)/20 text-black shadow-lg' : 'text-gray-300 hover:text-white'}`}
              >
                <img
                  src="/images/flags/us.svg"
                  alt=""
                  aria-hidden="true"
                  className="min-[90rem]:w-4.5 min-[90rem]:h-3 h-2.5 w-4 shrink-0 rounded-[1px] object-cover"
                />
              </button>
            </div>

            {/* User Profile / Login */}
            <div className="flex items-center gap-4">
              {user ? (
                <div className="flex items-center gap-3 md:gap-4">
                  {isStaffUser && (
                    <Link
                      to="/admin"
                      title={t('account.admin_panel', 'Panel Admin')}
                      aria-label={t('account.admin_panel', 'Panel Admin')}
                      className="group relative flex size-9 items-center justify-center rounded-xl border border-teal-500/30 bg-teal-500/10 text-teal-400 shadow-lg shadow-teal-500/10 transition-colors hover:border-teal-400 hover:bg-teal-500/20 hover:text-white active:scale-95"
                    >
                      <Shield size={18} />
                      <span className="sr-only">{t('account.admin_panel', 'Panel Admin')}</span>
                    </Link>
                  )}
                  <NotificationCenter userId={user.id} />
                  <UserDropdownMenu
                    user={user}
                    isAdmin={isStaffUser}
                    dropdownOpen={dropdownOpen}
                    setDropdownOpen={setDropdownOpen}
                    dropdownRef={dropdownRef}
                    closeUserDropdown={closeUserDropdown}
                    handleLogout={handleLogout}
                  />
                </div>
              ) : (
                <div className="hidden items-center gap-2 sm:flex">
                  <Link
                    to="/login"
                    className="min-[69rem]:max-[90rem]:px-2.5 min-[90rem]:px-6 inline-flex min-h-10 items-center px-4 py-2 text-xs font-black uppercase tracking-widest text-gray-200 transition-colors hover:text-white"
                  >
                    {t('navbar.login')}
                  </Link>
                  <Link
                    to="/register"
                    className="hover:bg-(--accent) min-[69rem]:max-[90rem]:px-4 min-[90rem]:px-6 inline-flex min-h-10 items-center rounded-xl bg-white px-5 py-2 text-xs font-black uppercase tracking-widest text-black shadow-xl transition-[background-color,color,transform] duration-200 hover:scale-[1.03] active:scale-[0.96]"
                  >
                    {t('navbar.register')}
                  </Link>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}

interface UserDropdownMenuProps {
  user: User;
  isAdmin: boolean;
  dropdownOpen: boolean;
  setDropdownOpen: React.Dispatch<React.SetStateAction<boolean>>;
  dropdownRef: React.RefObject<HTMLDivElement | null>;
  closeUserDropdown: () => void;
  handleLogout: () => Promise<void>;
}

function UserDropdownMenu({
  user,
  isAdmin,
  dropdownOpen,
  setDropdownOpen,
  dropdownRef,
  closeUserDropdown,
  handleLogout,
}: Readonly<UserDropdownMenuProps>) {
  const { t } = useTranslation();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const meta = user.user_metadata || {};
  const mcNick = meta.minecraft_nick || meta.username || 'steve';
  const avatarUrl =
    meta.avatar_preference === 'social' && meta.avatar_url
      ? meta.avatar_url
      : `https://mc-heads.net/avatar/${mcNick}/64`;

  useEffect(() => {
    if (!dropdownOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        closeUserDropdown();
        triggerRef.current?.focus();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [dropdownOpen, closeUserDropdown]);

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        ref={triggerRef}
        type="button"
        aria-label={t('navbar.user_menu_aria', 'Menú de perfil de usuario')}
        aria-expanded={dropdownOpen}
        aria-haspopup="menu"
        className="bg-(--accent) shadow-(--accent)/20 group flex min-h-10 cursor-pointer items-center gap-3 rounded-xl px-4 py-2 shadow-lg transition-[filter,transform] hover:brightness-110 active:scale-[0.96] max-sm:px-2"
        onClick={() => setDropdownOpen((prev) => !prev)}
      >
        <div className="size-6 overflow-hidden rounded-lg border border-black/15">
          <img src={avatarUrl} alt="Avatar" className="size-full object-cover" />
        </div>
        <span className="max-w-30 min-[69rem]:max-[90rem]:hidden truncate text-[11px] font-black uppercase tracking-widest text-black max-md:hidden">
          {user.user_metadata?.minecraft_nick || user.user_metadata?.username || 'User'}
        </span>
      </button>

      <AnimatePresence>
        {dropdownOpen && (
          <motion.div
            key="user-dropdown-menu"
            role="menu"
            className="min-w-65 rounded-4xl z-100 absolute right-0 top-full mt-4 max-h-[calc(100dvh-6rem)] origin-top-right overflow-y-auto overscroll-contain border border-white/15 bg-[#0a0a0a] p-3 shadow-2xl shadow-black/80 backdrop-blur-2xl [scrollbar-gutter:stable]"
            initial={{ opacity: 0, scale: 0.9, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9, y: 10 }}
            transition={{ type: 'spring', duration: 0.3, bounce: 0 }}
          >
            <div className="mb-2 border-b border-white/10 p-4">
              <p className="mb-1 text-[11px] font-black uppercase leading-none tracking-widest text-gray-300">
                {t('navbar.logged_in_as', 'Conectado como')}
              </p>
              <p className="truncate text-sm font-black text-white">{user.email}</p>
            </div>

            <div className="space-y-1">
              {[
                {
                  to: `/u/${user.user_metadata?.minecraft_nick || user.user_metadata?.username}`,
                  icon: <UserIcon size={18} aria-hidden="true" />,
                  label: t('account.nav.profile', 'Ver Perfil'),
                },
                {
                  to: '/account?tab=overview',
                  icon: <Server size={18} aria-hidden="true" />,
                  label: t('account.nav.overview', 'Resumen de Cuenta'),
                },
                {
                  to: '/account?tab=posts',
                  icon: <Edit size={18} aria-hidden="true" />,
                  label: t('account.nav.posts', 'Mis Publicaciones'),
                },
                {
                  to: '/account?tab=achievements',
                  icon: <Trophy size={18} aria-hidden="true" />,
                  label: t('account.nav.achievements', 'Logros'),
                },
                {
                  to: '/account?tab=connections',
                  icon: <LinkIcon size={18} aria-hidden="true" />,
                  label: t('account.nav.connections', 'Cuentas Vinculadas'),
                },
                {
                  to: '/account?tab=settings',
                  icon: <Settings size={18} aria-hidden="true" />,
                  label: t('account.settings.title', 'Configuración'),
                },
              ].map((item) => (
                <Link
                  key={item.to}
                  to={item.to}
                  role="menuitem"
                  className="group/item flex min-h-11 items-center gap-3 rounded-[1.25rem] px-4 py-2.5 text-sm font-bold text-gray-300 transition-colors hover:bg-white/10 hover:text-white"
                  onClick={closeUserDropdown}
                >
                  <span className="group-hover/item:text-(--accent) text-gray-400 transition-colors">
                    {item.icon}
                  </span>
                  {item.label}
                </Link>
              ))}

              {isAdmin && (
                <>
                  <div className="mx-4 my-2 h-px bg-white/10"></div>
                  <Link
                    to="/admin"
                    role="menuitem"
                    className="text-(--accent) hover:bg-(--accent)/15 flex min-h-11 items-center gap-3 rounded-[1.25rem] px-4 py-2.5 text-sm font-black transition-colors"
                    onClick={closeUserDropdown}
                  >
                    <Shield size={18} aria-hidden="true" />{' '}
                    {t('account.admin_panel', 'Panel de Admin')}
                  </Link>
                </>
              )}

              <div className="mx-4 my-2 h-px bg-white/10"></div>
              <button
                type="button"
                role="menuitem"
                className="flex min-h-11 w-full items-center gap-3 rounded-[1.25rem] px-4 py-2.5 text-left text-sm font-black text-red-400 transition-colors hover:bg-red-500/15"
                onClick={handleLogout}
              >
                <LogOut size={18} aria-hidden="true" /> {t('account.nav.logout', 'Cerrar Sesión')}
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
