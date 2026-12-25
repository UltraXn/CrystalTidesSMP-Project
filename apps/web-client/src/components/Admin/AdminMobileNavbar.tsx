import { Menu, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { m as motion } from 'framer-motion';
import type { AdminTab } from './adminTabs';

interface AdminMobileNavbarProps {
  tabs: readonly AdminTab[];
  activeTab: string;
  onSelect: (tab: AdminTab) => void;
  sidebarOpen: boolean;
  setSidebarOpen: (open: boolean) => void;
}

export default function AdminMobileNavbar({
  tabs,
  activeTab,
  onSelect,
  sidebarOpen,
  setSidebarOpen,
}: Readonly<AdminMobileNavbarProps>) {
  const { t } = useTranslation();

  return (
    <nav
      aria-label={t('admin.nav.mobile', 'Navegación móvil del panel de administración')}
      className="admin-mobile-navbar"
    >
      {tabs.map((tab) => (
        <button
          type="button"
          key={tab.id}
          aria-label={t(tab.labelKey)}
          aria-current={activeTab === tab.id ? 'page' : undefined}
          className={`mobile-nav-item ${activeTab === tab.id ? 'active' : ''}`}
          onClick={() => onSelect(tab)}
        >
          <span className="icon" aria-hidden="true">
            <tab.icon size={20} />
          </span>
          <span className="label">{t(tab.labelKey)}</span>
          {activeTab === tab.id && (
            <motion.div
              className="active-indicator"
              layoutId="activeTabMobile"
              transition={{ type: 'spring', stiffness: 300, damping: 30 }}
            />
          )}
        </button>
      ))}

      {/* Menu Toggle */}
      <button
        type="button"
        aria-label={
          sidebarOpen
            ? t('admin.sidebar_close', 'Cerrar menú lateral')
            : t('admin.sidebar_open', 'Abrir menú lateral')
        }
        aria-expanded={sidebarOpen}
        aria-controls="admin-sidebar"
        className={`mobile-nav-item ${sidebarOpen ? 'active' : ''}`}
        onClick={() => setSidebarOpen(!sidebarOpen)}
      >
        <span className="icon" aria-hidden="true">
          {sidebarOpen ? <X size={20} /> : <Menu size={20} />}
        </span>
        <span className="label">
          {sidebarOpen ? t('admin.close', 'Cerrar') : t('admin.menu', 'Menú')}
        </span>
      </button>
    </nav>
  );
}
