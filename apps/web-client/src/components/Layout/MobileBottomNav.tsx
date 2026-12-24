import { Link, useLocation } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Home, Store, Menu, Gamepad2, X, Shield, MessageSquare } from 'lucide-react';
import { useState, useRef, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useActivePath } from '../../hooks/useActivePath';
import { useSidebar } from '../../hooks/useSidebar';
import { gsap } from 'gsap';
import { isStaff } from '../../utils/roleUtils';

// We will render the existing Menu component (which is the overlay)
// but we need to trigger it.
// However, Menu.tsx currently has the trigger button built-in.
// Strategy: We will render Menu.tsx but hide its default trigger button with CSS or modify it.
// Better Strategy: Modify Menu.tsx to expose `toggleMenu` or accept `isOpen` prop.
// BUT, since I cannot easily change the props of Menu without breaking usage in Navbar (if kept),
// I will assume for now I will modify Navbar to remove Menu, and here I will implement the BottomNav
// and I will import Menu here?
// Actually, why not put the BottomNav logic INSIDE Menu.tsx?
// The user said "remove hamburger menu".
// So, I will REPLACE the contents of Menu.tsx with the BottomNav + Overlay logic.
// This way, wherever Menu is used (Navbar), it now renders the BottomNav (which handles its own visibility on mobile).
// WAIT. Navbar is at the top. BottomNav should be at the bottom.
// If I render BottomNav inside Navbar, it will be at the top of the DOM but fixed to bottom via CSS. This works.
// So: I will rewrite Menu.tsx to be the MobileBottomNav component + The Overlay.
// This is the cleanest path.

function getUserAvatarUrl(user: unknown): string | undefined {
  if (!user || typeof user !== 'object') return undefined;
  const meta = (user as { user_metadata?: Record<string, string> }).user_metadata;
  if (meta?.avatar_preference === 'social' && meta?.avatar_url) {
    return meta.avatar_url;
  }
  const nick = meta?.minecraft_nick ?? meta?.username ?? 'Steve';
  return `https://mc-heads.net/avatar/${nick}/128`;
}

export default function MobileBottomNav() {
  const { t } = useTranslation();
  const { user, profile } = useAuth();
  const location = useLocation();
  const activePath = useActivePath();
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  // Check for admin/staff role
  const userIsStaff = isStaff(profile);

  const avatarUrl = getUserAvatarUrl(user);

  const profileLink = user ? '/account' : '/login';

  const { toggleSidebar } = useSidebar();
  const isAccountPage = location.pathname.startsWith('/account');
  const menuBtnRef = useRef<HTMLButtonElement>(null);

  return (
    <>
      {/* Bottom Navigation Bar */}
      <nav
        aria-label={t('navbar.aria_mobile', 'Móvil')}
        className="pb-safe z-150 animate-slide-up min-[69rem]:hidden fixed bottom-0 left-0 w-full border-t border-white/10 bg-[#0a0a0a]/95 backdrop-blur-2xl"
      >
        <div className="flex h-20 items-center justify-around px-2 pb-2">
          <NavLink
            to="/"
            icon={<Home size={20} aria-hidden="true" />}
            label={t('common.home', 'Inicio')}
            active={activePath === '/'}
          />
          <NavLink
            to="/donors"
            icon={<Store size={20} aria-hidden="true" />}
            label={t('navbar.donors', 'Tienda')}
            active={activePath === '/donors'}
          />

          {/* Center Action Button (PFP or Status) */}
          <div className="relative -top-6 flex flex-col items-center justify-center">
            {user ? (
              <Link
                to={profileLink}
                aria-label={t('navbar.aria_profile', 'Ir al perfil de usuario')}
                className="group flex size-16 items-center justify-center overflow-hidden rounded-full border-4 border-[#0a0a0a] bg-[#0a0a0a] shadow-xl transition-[filter,transform] active:scale-[0.96]"
              >
                <img
                  src={avatarUrl}
                  alt={t('navbar.profile_alt', 'Perfil')}
                  className="size-full object-cover transition-[filter] group-hover:brightness-110"
                />
              </Link>
            ) : (
              <Link
                to="/status"
                aria-label={t('navbar.aria_server_status', 'Ver estado del servidor')}
                className="bg-(--accent) animate-pulse-slow flex size-14 items-center justify-center rounded-full border-4 border-[#0a0a0a] text-black shadow-[0_0_20px_var(--accent-color)] transition-transform active:scale-[0.96]"
              >
                <Gamepad2 size={24} aria-hidden="true" />
              </Link>
            )}

            {isAccountPage && user && (
              <button
                type="button"
                onClick={toggleSidebar}
                className="text-(--accent) absolute top-12 inline-flex min-h-11 min-w-11 items-center justify-center rounded-full border border-white/25 bg-black/85 px-3 py-2 text-[10px] font-black uppercase tracking-widest backdrop-blur-md active:scale-[0.96]"
              >
                {t('navbar.account_menu', 'Cuenta')}
              </button>
            )}
          </div>

          {userIsStaff ? (
            <NavLink
              to="/admin"
              icon={<Shield size={20} aria-hidden="true" />}
              label="Admin"
              active={location.pathname === '/admin'}
            />
          ) : (
            <NavLink
              to="/forum"
              icon={<MessageSquare size={20} aria-hidden="true" />}
              label={t('footer.forum', 'Foro')}
              active={location.pathname === '/forum'}
            />
          )}

          <button
            ref={menuBtnRef}
            type="button"
            onClick={() => setIsMenuOpen(true)}
            aria-label={t('navbar.aria_open_menu', 'Abrir menú de navegación')}
            aria-expanded={isMenuOpen}
            aria-controls="mobile-nav-overlay"
            className={`flex min-h-11 w-16 flex-col items-center justify-center gap-1 rounded-xl py-2 transition-[color,transform] active:scale-[0.96] ${isMenuOpen ? 'text-(--accent)' : 'text-gray-300 hover:text-white'}`}
          >
            <Menu size={20} aria-hidden="true" />
            <span className="mt-1 text-[10px] font-black uppercase tracking-widest">
              {t('navbar.menu_short', 'Menú')}
            </span>
          </button>
        </div>
      </nav>

      {/* Reusing the Menu Overlay Logic */}
      <MenuOverlay
        isOpen={isMenuOpen}
        onClose={() => {
          setIsMenuOpen(false);
          menuBtnRef.current?.focus();
        }}
      />
    </>
  );
}

function NavLink({
  to,
  icon,
  label,
  active,
}: Readonly<{ to: string; icon: React.ReactNode; label: string; active: boolean }>) {
  return (
    <Link
      to={to}
      aria-label={label}
      aria-current={active ? 'page' : undefined}
      className={`flex min-h-11 w-16 flex-col items-center justify-center gap-1 rounded-xl py-2 transition-[color,transform] active:scale-[0.96] ${active ? 'text-(--accent)' : 'text-gray-300 hover:text-white'}`}
    >
      {icon}
      <span className="mt-1 text-[10px] font-black uppercase tracking-widest">{label}</span>
    </Link>
  );
}

function MenuOverlay({ isOpen, onClose }: Readonly<{ isOpen: boolean; onClose: () => void }>) {
  const { t, i18n } = useTranslation();
  const { user } = useAuth();
  const overlayRef = useRef<HTMLDivElement>(null);
  const sidePanelRef = useRef<HTMLDivElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const itemsRef = useRef<(HTMLAnchorElement | HTMLDivElement)[]>([]);

  useEffect(() => {
    if (!isOpen) return;
    closeBtnRef.current?.focus();
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!isOpen) {
      gsap.to(sidePanelRef.current, { x: '100%', duration: 0.25, ease: 'power3.in' });
      gsap.to(overlayRef.current, {
        opacity: 0,
        duration: 0.25,
        display: 'none',
        delay: 0.05,
      });
      return;
    }

    gsap.to(overlayRef.current, { opacity: 1, duration: 0.2, display: 'block' });
    gsap.fromTo(
      sidePanelRef.current,
      { x: '100%' },
      { x: '0%', duration: 0.3, ease: 'power3.out' },
    );

    itemsRef.current = itemsRef.current.filter((el) => el.isConnected);
    if (itemsRef.current.length > 0) {
      gsap.fromTo(
        itemsRef.current,
        { x: 16 },
        { x: 0, stagger: 0.02, duration: 0.25, ease: 'power3.out' },
      );
    }
  }, [isOpen]);

  const addToRefs = (el: HTMLAnchorElement | HTMLDivElement | null) => {
    if (el && !itemsRef.current.includes(el)) {
      itemsRef.current.push(el);
    }
  };

  return (
    <div
      id="mobile-nav-overlay"
      role="dialog"
      aria-modal="true"
      aria-label={t('navbar.mobile_menu_dialog', 'Menú de navegación')}
      aria-hidden={!isOpen}
      inert={!isOpen}
      ref={overlayRef}
      className="bg-[#060606]/98 z-200 fixed inset-0 hidden overflow-hidden overscroll-contain opacity-0 backdrop-blur-2xl"
    >
      <div ref={sidePanelRef} className="flex size-full flex-col">
        {/* Header inside menu */}
        <div className="flex h-20 items-center justify-between border-b border-white/10 px-6 sm:px-8">
          <div className="flex items-center gap-3">
            <img src="/images/ui/logo.webp" alt="Logo" className="size-8 object-contain" />
            <span className="text-xl font-black uppercase tracking-tighter text-white">
              Crystal<span className="text-(--accent)">Tides</span>
            </span>
          </div>
          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            aria-label={t('navbar.aria_close_menu', 'Cerrar menú')}
            className="flex size-11 items-center justify-center rounded-xl border border-white/15 bg-white/10 text-white shadow-lg transition-[background-color,transform] hover:bg-white/20 active:scale-[0.96]"
          >
            <X size={20} aria-hidden="true" />
          </button>
        </div>

        <div className="flex h-[calc(100dvh-5rem)] flex-col overflow-y-auto overscroll-contain px-6 py-5 [scrollbar-gutter:stable] sm:px-8 sm:py-8">
          {/* Navigation Links */}
          <nav
            aria-label={t('navbar.aria_mobile_links', 'Enlaces móviles')}
            className="mb-6 flex flex-col gap-1.5"
          >
            {[
              { to: '/rules', label: t('navbar.rules') },
              { to: '/donors', label: t('navbar.donors'), highlight: true },
              { to: '/news', label: t('navbar.news') },
              { to: '/suggestions', label: t('navbar.suggestions') },
              { to: '/forum', label: t('navbar.forum') },
              { to: '/wiki', label: t('navbar.wiki', 'Guía') },
              { to: '/support', label: t('navbar.support', 'Soporte') },
              { to: '/map', label: t('navbar.map') },
            ].map((link) => (
              <Link
                key={link.to}
                to={link.to}
                className={`group flex min-h-11 items-center justify-between rounded-2xl px-4 py-2.5 transition-colors ${link.highlight ? 'border-(--accent)/45 bg-(--accent)/15 text-(--accent) border' : 'text-gray-100 hover:bg-white/5 hover:text-white'}`}
                onClick={onClose}
                ref={addToRefs}
              >
                <span
                  className={`text-lg font-black uppercase tracking-widest sm:text-xl ${link.highlight ? 'text-(--accent)' : 'text-white'}`}
                >
                  {link.label}
                </span>
              </Link>
            ))}
          </nav>

          {/* Bottom Section */}
          <div className="mt-auto space-y-4" ref={addToRefs}>
            <div className="flex items-center gap-3 rounded-2xl border border-white/15 bg-white/5 p-1.5">
              <button
                aria-label={t('common.change_language_es', 'Cambiar idioma a Español')}
                aria-pressed={i18n.resolvedLanguage === 'es'}
                type="button"
                onClick={() => i18n.changeLanguage('es')}
                className={`flex min-h-11 flex-1 items-center justify-center gap-2.5 rounded-xl py-2.5 text-xs font-black tracking-widest transition-[background-color,color,transform] active:scale-[0.96] ${i18n.resolvedLanguage === 'es' ? 'bg-white text-black shadow-xl ring-2 ring-white/20' : 'text-gray-200 hover:text-white'}`}
              >
                <img
                  src="/images/flags/es.svg"
                  alt=""
                  aria-hidden="true"
                  className="h-auto w-5 rounded-sm"
                />
                <span>ESPAÑOL</span>
              </button>
              <button
                aria-label={t('common.change_language_en', 'Change language to English')}
                aria-pressed={i18n.resolvedLanguage === 'en'}
                type="button"
                onClick={() => i18n.changeLanguage('en')}
                className={`flex min-h-11 flex-1 items-center justify-center gap-2.5 rounded-xl py-2.5 text-xs font-black tracking-widest transition-[background-color,color,transform] active:scale-[0.96] ${i18n.resolvedLanguage === 'en' ? 'bg-white text-black shadow-xl ring-2 ring-white/20' : 'text-gray-200 hover:text-white'}`}
              >
                <img
                  src="/images/flags/us.svg"
                  alt=""
                  aria-hidden="true"
                  className="h-auto w-5 rounded-sm"
                />
                <span>ENGLISH</span>
              </button>
            </div>

            {!user && (
              <div className="grid grid-cols-2 gap-3">
                <Link
                  to="/login"
                  className="flex min-h-11 items-center justify-center rounded-2xl border border-white/25 bg-white/5 py-3 text-center text-xs font-black uppercase tracking-widest text-white transition-[background-color,transform] active:scale-[0.96]"
                  onClick={onClose}
                >
                  {t('navbar.login')}
                </Link>
                <Link
                  to="/register"
                  className="flex min-h-11 items-center justify-center rounded-2xl bg-white py-3 text-center text-xs font-black uppercase tracking-widest text-black shadow-[0_10px_30px_rgba(255,255,255,0.1)] transition-[background-color,transform] active:scale-[0.96]"
                  onClick={onClose}
                >
                  {t('navbar.register')}
                </Link>
              </div>
            )}

            <div className="pb-4 pt-2 text-center">
              <p className="text-[11px] font-black uppercase italic tracking-[0.22em] text-gray-300">
                {t('navbar.tagline', 'CRYSTALTIDES SMP — EXPLORA EL ABISMO')}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
