import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router';
import { ArrowLeft, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { AdminAccess } from '@crystaltides/shared';
import { useAuth, type TrustedProfile } from '../context/AuthContext';
import AdminAccessGate from '../components/Admin/AdminAccessGate';
import AdminMobileNavbar from '../components/Admin/AdminMobileNavbar';
import { useGrantedAccess } from '../components/Admin/adminAccessContext';
import { ADMIN_TAB_GROUPS, getAllowedTabs, type AdminTab } from '../components/Admin/adminTabs';
import { getRoleInfo } from '../components/Admin/Users/userRoles';
import { useScrollDirection } from '../hooks/useScrollDirection';
import { useSEO } from '../hooks/useSEO';

import '../styles/admin/admin-layout.css';
import '../styles/admin/admin.css';
import '../styles/admin/admin_kanban.css';
import '../styles/admin/admin_calendar.css';
import '../styles/admin/admin_staff.css';
import '../styles/admin/admin_polls.css';
import '../styles/admin/admin_events.css';
import '../styles/admin/admin_news.css';
import '../styles/admin/admin_gamification.css';
import '../styles/admin/admin_donors.css';
import '../styles/admin/admin_donations.css';
import '../styles/admin/admin_audit.css';

const CLOSE_SIDEBAR_KEY = 'admin.sidebar.close';
const CLOSE_SIDEBAR_DEFAULT = 'Cerrar menú lateral';

const MOBILE_BREAKPOINT = 1024;

type AdminUser = ReturnType<typeof useAuth>['user'];

interface SidebarItemProps {
  tab: AdminTab;
  active: boolean;
  onClick: () => void;
}

function SidebarItem({ tab, active, onClick }: Readonly<SidebarItemProps>) {
  const { t } = useTranslation();
  const label = t(tab.labelKey);
  const Icon = tab.icon;
  return (
    <button
      aria-label={label}
      aria-current={active ? 'page' : undefined}
      type="button"
      className={`xp-sidebar-btn ${active ? 'active' : ''}`}
      onClick={onClick}
    >
      <span className="icon" aria-hidden="true">
        <Icon size={18} color={tab.iconColor} />
      </span>
      {label}
    </button>
  );
}

interface AdminSidebarProps {
  tabs: readonly AdminTab[];
  activeTab: string;
  onSelect: (tab: AdminTab) => void;
  sidebarOpen: boolean;
  setSidebarOpen: (open: boolean) => void;
  isMobile: boolean;
  onNavigateHome: () => void;
}

function AdminSidebar({
  tabs,
  activeTab,
  onSelect,
  sidebarOpen,
  setSidebarOpen,
  isMobile,
  onNavigateHome,
}: Readonly<AdminSidebarProps>) {
  const { t } = useTranslation();
  const groups = ADMIN_TAB_GROUPS.map(({ id, labelKey }) => ({
    id,
    labelKey,
    tabs: tabs.filter((tab) => tab.group === id),
  })).filter((group) => group.tabs.length > 0);

  return (
    <aside
      id="admin-sidebar"
      aria-label={t('admin.nav.sidebar', 'Navegación del panel')}
      aria-hidden={isMobile && !sidebarOpen ? true : undefined}
      className={`admin-layout-sidebar ${isMobile && sidebarOpen ? 'open' : ''}`}
    >
      <div className="drawer-handle" aria-hidden="true" />
      <div className="admin-sidebar-header">
        <div>
          <p className="admin-brand-title">Crystal Panel</p>
          <div className="admin-version-tag">v2.6.4 Stable</div>
        </div>
        {isMobile && (
          <button
            aria-label={t(CLOSE_SIDEBAR_KEY, CLOSE_SIDEBAR_DEFAULT)}
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="admin-sidebar-close"
          >
            <X size={20} aria-hidden="true" />
          </button>
        )}
      </div>

      <div className="xp-sidebar-nav">
        <button type="button" className="xp-sidebar-btn back-btn" onClick={onNavigateHome}>
          <span className="icon" aria-hidden="true">
            <ArrowLeft size={20} aria-hidden="true" />
          </span>
          {t('admin.back_home', 'Volver al Inicio')}
        </button>

        {groups.map((group) => (
          <div key={group.id} style={{ display: 'contents' }}>
            <div className="xp-sidebar-header">{t(group.labelKey)}</div>
            {group.tabs.map((tab) => (
              <SidebarItem
                key={tab.id}
                tab={tab}
                active={activeTab === tab.id}
                onClick={() => onSelect(tab)}
              />
            ))}
          </div>
        ))}
      </div>
    </aside>
  );
}

interface AdminHeaderProps {
  titleKey: string;
  role: AdminAccess['role'];
  isMobile: boolean;
  scrollDirection: 'up' | 'down' | null;
  user: AdminUser;
  profile?: TrustedProfile | null;
}

function AdminHeader({
  titleKey,
  role,
  isMobile,
  scrollDirection,
  user,
  profile,
}: Readonly<AdminHeaderProps>) {
  const { t, i18n } = useTranslation();
  const isHidden = isMobile && scrollDirection === 'down';

  const rawUsername = profile?.username ?? user?.user_metadata?.username;
  const rawFullName = user?.user_metadata?.full_name;
  const username =
    (typeof rawUsername === 'string' ? rawUsername : undefined) ??
    (typeof rawFullName === 'string' ? rawFullName : undefined) ??
    user?.email?.split('@')[0] ??
    'Admin';

  const { labelKey, img } = getRoleInfo(role);

  return (
    <header className={`admin-layout-header ${isHidden ? 'hide' : ''}`}>
      <div className="admin-header-left">
        <h1 className="admin-page-title">{t(titleKey)}</h1>
      </div>

      <div className="admin-header-right">
        <fieldset
          className="admin-lang-toggle m-0 min-w-0"
          aria-label={t('common.language_selector', 'Seleccionar idioma')}
        >
          <button
            aria-label={t('admin.lang.es', 'Cambiar idioma a español')}
            aria-pressed={i18n.language.startsWith('es')}
            type="button"
            onClick={() => i18n.changeLanguage('es')}
            className={`lang-btn ${i18n.language.startsWith('es') ? 'active' : ''}`}
          >
            ES
          </button>
          <button
            aria-label={t('admin.lang.en', 'Cambiar idioma a inglés')}
            aria-pressed={i18n.language.startsWith('en')}
            type="button"
            onClick={() => i18n.changeLanguage('en')}
            className={`lang-btn ${i18n.language.startsWith('en') ? 'active' : ''}`}
          >
            EN
          </button>
        </fieldset>

        <div className="admin-user-info-box">
          <div className="username-text">
            <div className="username-display">{username}</div>
          </div>
          <img src={img} alt={t(labelKey)} className="user-role-img" />
        </div>
      </div>
    </header>
  );
}

/** Only mounted with the access granted, so it may ask for private data. */
function AdminWorkspace() {
  const { t } = useTranslation();
  const { user, profile } = useAuth();
  const { role, permissions } = useGrantedAccess();
  const navigate = useNavigate();
  const tabs = getAllowedTabs(permissions);
  const [selectedId, setSelectedId] = useState(tabs[0]?.id ?? '');
  // A tab may stop being allowed while the panel is open.
  const activeTab = tabs.find(({ id }) => id === selectedId) ?? tabs[0];
  const [isMobile, setIsMobile] = useState(() => window.innerWidth < MOBILE_BREAKPOINT);
  const [sidebarOpen, setSidebarOpen] = useState(() => !isMobile);
  const scrollDirection = useScrollDirection();

  // Handle Resize
  useEffect(() => {
    const handleResize = () => {
      const mobile = window.innerWidth < MOBILE_BREAKPOINT;
      setIsMobile(mobile);
      setSidebarOpen(!mobile);
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Lock body scroll and close on Escape when sidebar is open on mobile
  useEffect(() => {
    document.body.style.overflow = isMobile && sidebarOpen ? 'hidden' : '';
    if (!isMobile || !sidebarOpen) {
      return () => {
        document.body.style.overflow = '';
      };
    }

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setSidebarOpen(false);
      }
    };
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.body.style.overflow = '';
      document.removeEventListener('keydown', handleEscape);
    };
  }, [isMobile, sidebarOpen]);

  const handleSelect = ({ id, content }: AdminTab) => {
    if ('path' in content) navigate(content.path);
    else setSelectedId(id);
    if (isMobile) setSidebarOpen(false);
  };

  if (!activeTab) return null;

  return (
    <div className="admin-layout-container">
      {/* Mobile Overlay */}
      {isMobile && sidebarOpen && (
        <button
          type="button"
          className="admin-mobile-overlay"
          onClick={() => setSidebarOpen(false)}
          aria-label={t(CLOSE_SIDEBAR_KEY, CLOSE_SIDEBAR_DEFAULT)}
        />
      )}

      <AdminSidebar
        tabs={tabs}
        activeTab={activeTab.id}
        onSelect={handleSelect}
        sidebarOpen={sidebarOpen}
        setSidebarOpen={setSidebarOpen}
        isMobile={isMobile}
        onNavigateHome={() => navigate('/')}
      />

      <div className="admin-layout-main">
        <AdminHeader
          titleKey={activeTab.headerKey}
          role={role}
          isMobile={isMobile}
          scrollDirection={scrollDirection}
          user={user}
          profile={profile}
        />

        <main className="admin-layout-content">
          {'component' in activeTab.content && <activeTab.content.component />}
        </main>
      </div>

      {isMobile && (
        <AdminMobileNavbar
          tabs={tabs.filter(({ inMobileBar }) => inMobileBar)}
          activeTab={activeTab.id}
          onSelect={handleSelect}
          sidebarOpen={sidebarOpen}
          setSidebarOpen={setSidebarOpen}
        />
      )}
    </div>
  );
}

export default function AdminPanel() {
  const { t } = useTranslation();
  useSEO({
    title: `${t('admin.title', 'Panel de Administración')} | CrystalTides SMP`,
    noindex: true,
  });
  return (
    <AdminAccessGate>
      <AdminWorkspace />
    </AdminAccessGate>
  );
}
