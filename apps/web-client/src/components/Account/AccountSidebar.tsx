import React, { useEffect, useRef, useState } from 'react';
import { useNavigate, Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import {
  Medal,
  X,
  LogOut,
  Trophy,
  LayoutDashboard,
  Camera,
  PenTool,
  MessageSquare,
  Shield,
  Link as LinkIcon,
  Settings,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { uploadImage } from '../../services/uploadService';
import { compressImage } from '../../utils/imageOptimizer';
import Loader from '../UI/Loader';
import { User } from '@supabase/supabase-js';
import { isAdmin as checkAdmin } from '../../utils/roleUtils';
import { useGachaBalance } from '../../hooks/useAccountData';

interface NavButtonProps {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
}

const NavButton = ({ active, onClick, icon, label }: Readonly<NavButtonProps>) => (
  <button
    type="button"
    onClick={onClick}
    aria-current={active ? 'page' : undefined}
    className={`focus-visible:outline-(--accent) group flex min-h-11 w-full items-center gap-4 rounded-2xl px-6 py-3.5 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 active:scale-[0.98] ${active ? 'bg-(--accent)/10 text-(--accent) shadow-(--accent)/5 shadow-lg' : 'text-gray-300 hover:bg-white/5 hover:text-white'}`}
  >
    <span
      className={`text-lg transition-transform group-hover:scale-110 ${active ? 'text-(--accent)' : 'text-gray-400'}`}
      aria-hidden="true"
    >
      {icon}
    </span>
    <span className="text-xs font-black uppercase tracking-widest">{label}</span>
  </button>
);

function createInitialsAvatarDataUrl(label: string): string {
  const initials =
    label
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? '')
      .join('') || 'CT';
  const safeInitials = initials.replace(/[^A-Z0-9]/g, '') || 'CT';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128"><rect width="128" height="128" rx="64" fill="#16202a"/><text x="50%" y="54%" dominant-baseline="middle" text-anchor="middle" fill="#89d9d1" font-family="system-ui,sans-serif" font-size="48" font-weight="800">${safeInitials}</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

function resolveAccountAvatarUrl(
  user: User | null | undefined,
  isLinked: boolean,
  username?: string,
): string {
  const metadata = user?.user_metadata;
  if (metadata?.avatar_preference === 'social' && metadata?.avatar_url) {
    return metadata.avatar_url;
  }
  if (isLinked) {
    return `https://mc-heads.net/avatar/${username ?? 'steve'}/128`;
  }
  const fullName = metadata?.full_name || metadata?.username || 'User';
  return createInitialsAvatarDataUrl(fullName);
}

interface AccountSidebarProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  user: User;
  statsData?: { username?: string };
  mcUsername: string;
  isLinked: boolean;
  isOpen?: boolean;
  onClose?: () => void;
}

const AccountSidebar: React.FC<Readonly<AccountSidebarProps>> = ({
  activeTab,
  setActiveTab,
  user,
  statsData,
  mcUsername,
  isLinked,
  isOpen,
  onClose,
}) => {
  const { t } = useTranslation();
  const { logout, updateUser, profile } = useAuth();
  const navigate = useNavigate();

  const [uploading, setUploading] = useState(false);
  const [isEditingName, setIsEditingName] = useState(false);
  const [newName, setNewName] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const nameInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isEditingName) {
      nameInputRef.current?.focus();
    }
  }, [isEditingName]);

  const isAdmin = checkAdmin(profile);
  const { data: authoritativeBalance } = useGachaBalance(user?.id);

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  const handleAvatarClick = () => {
    if (fileInputRef.current) fileInputRef.current.click();
  };

  const handleAvatarUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    try {
      setUploading(true);
      if (!event.target.files || event.target.files.length === 0) return;

      const file = event.target.files[0];
      const compressedBlob = await compressImage(file);

      // Server-validated upload (backend namespaces the file under user.id)
      const publicUrl = await uploadImage(compressedBlob, 'avatars');
      await updateUser({ avatar_url: publicUrl });
    } catch (error) {
      console.error('Avatar upload error:', error);
    } finally {
      setUploading(false);
    }
  };

  const handleNameUpdate = async () => {
    if (!newName.trim()) return setIsEditingName(false);
    try {
      await updateUser({
        full_name: newName.trim(),
        username: newName.trim(),
      });
      setIsEditingName(false);
    } catch {
      alert(t('account.name.error_update'));
    }
  };

  const handleNav = (tab: string) => {
    setActiveTab(tab);
    if (onClose) onClose();
  };

  return (
    <aside
      className={`w-75 z-200 lg:rounded-4xl fixed inset-y-0 left-0 overscroll-contain border border-white/15 bg-[#0a0a0a]/95 backdrop-blur-2xl transition-transform duration-500 lg:sticky lg:top-24 lg:z-50 lg:h-[calc(100dvh-120px)] lg:translate-x-0 ${isOpen ? 'translate-x-0 shadow-2xl shadow-black' : '-translate-x-full'}`}
    >
      <button
        aria-label={t('common.close', 'Cerrar menú')}
        type="button"
        className="focus-visible:outline-(--accent) absolute right-4 top-4 flex size-11 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-gray-300 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 active:scale-[0.96] lg:hidden"
        onClick={onClose}
      >
        <X size={18} aria-hidden="true" />
      </button>

      <div className="flex h-full flex-col p-8">
        {/* User Header */}
        <div className="mb-8 flex flex-col items-center text-center">
          <button
            type="button"
            className="group/avatar focus-visible:ring-(--accent) relative mb-5 cursor-pointer rounded-full border-0 bg-transparent p-0 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0a0a0a]"
            onClick={handleAvatarClick}
            aria-label={t('account.upload_avatar', 'Subir avatar')}
          >
            <div className="bg-linear-to-tr from-(--accent)/40 ring-(--accent)/30 group-hover/avatar:ring-(--accent)/70 relative size-24 overflow-hidden rounded-full via-white/10 to-white/5 p-1 shadow-2xl ring-2 transition-colors duration-300">
              {uploading ? (
                <div className="absolute inset-0 flex items-center justify-center bg-black/70 backdrop-blur-md">
                  <Loader minimal />
                </div>
              ) : (
                <img
                  src={resolveAccountAvatarUrl(user, isLinked, statsData?.username ?? mcUsername)}
                  alt="Avatar"
                  onError={(e) => {
                    const img = e.currentTarget;
                    if (img.dataset.fallbackApplied) return;
                    img.dataset.fallbackApplied = '1';
                    img.src = createInitialsAvatarDataUrl(
                      user?.user_metadata?.full_name || mcUsername || 'User',
                    );
                  }}
                  className="size-full rounded-full object-cover transition-transform duration-500 group-hover/avatar:scale-105"
                />
              )}
              <div className="absolute inset-0 flex items-center justify-center rounded-full bg-black/50 opacity-0 transition-opacity duration-300 group-hover/avatar:opacity-100">
                <Camera className="text-xl text-white" />
              </div>
            </div>
            <div className="group-hover/avatar:border-(--accent)/40 animate-spin-slow pointer-events-none absolute -inset-2 rounded-full border border-dashed border-white/10 transition-colors"></div>
          </button>

          <input
            aria-label={t('account.upload_avatar', 'Subir avatar')}
            type="file"
            ref={fileInputRef}
            onChange={handleAvatarUpload}
            className="hidden"
            accept="image/*"
          />

          <div className="space-y-1">
            {isEditingName ? (
              <div className="flex items-center gap-2">
                <input
                  ref={nameInputRef}
                  aria-label={t('account.edit_name', 'Editar nombre')}
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className="focus-visible:outline-(--accent) min-h-11 w-32 rounded-lg border border-white/25 bg-white/5 px-3 py-2 text-sm font-bold text-white transition-colors focus-visible:outline-2 focus-visible:outline-offset-2"
                />
                <button
                  aria-label={t('common.save', 'Guardar')}
                  type="button"
                  onClick={handleNameUpdate}
                  className="bg-(--accent) shadow-(--accent)/20 focus-visible:outline-(--accent) min-h-11 rounded-lg px-3 py-2 text-[10px] font-black uppercase text-black shadow-lg transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 active:scale-[0.96]"
                >
                  {t('common.save', 'Guardar')}
                </button>
              </div>
            ) : (
              <h3 className="group/name flex items-center justify-center gap-1.5 text-lg font-black uppercase tracking-tighter text-white">
                <span>{user?.user_metadata?.full_name || mcUsername}</span>
                <button
                  type="button"
                  aria-label={t('account.edit_name', 'Editar nombre')}
                  onClick={() => {
                    setNewName(user?.user_metadata?.full_name || '');
                    setIsEditingName(true);
                  }}
                  className="focus-visible:outline-(--accent) inline-flex min-h-10 min-w-10 items-center justify-center rounded-lg text-gray-400 transition-colors hover:bg-white/5 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2"
                >
                  <PenTool size={14} aria-hidden="true" />
                </button>
              </h3>
            )}
            <p className="max-w-45 truncate text-[10px] font-bold uppercase tracking-widest text-gray-300">
              {user?.email}
            </p>

            {user?.user_metadata?.status_message && (
              <div className="mt-3 flex max-w-full items-center justify-center gap-2 rounded-xl border border-white/5 bg-white/5 px-3.5 py-1.5 backdrop-blur-md">
                <div className="size-1.5 shrink-0 animate-pulse rounded-full bg-green-400 shadow-[0_0_8px_rgba(74,222,128,0.6)]" />
                <p className="max-w-45 truncate text-[10px] font-bold italic text-gray-300">
                  "{user.user_metadata.status_message}"
                </p>
              </div>
            )}

            {/* 🪙 Compact KilluCoins (KC) Balance Pill */}
            <div className="mt-3 flex w-full items-center justify-between gap-3 rounded-xl border border-amber-500/20 bg-amber-500/10 px-4 py-2 backdrop-blur-md">
              <span className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider text-amber-400">
                <img
                  src="/images/killucoin.png"
                  alt="KC"
                  className="size-4 object-contain [image-rendering:pixelated]"
                  onError={(e) => {
                    (e.target as HTMLImageElement).style.display = 'none';
                  }}
                />
                <span>KilluCoins</span>
              </span>
              <span className="font-mono text-xs font-black tabular-nums text-amber-300">
                {(authoritativeBalance ?? 0).toLocaleString()} KC
              </span>
            </div>
          </div>

          {isAdmin && (
            <Link
              to="/admin"
              className="mt-5 flex min-h-11 items-center gap-2 rounded-xl border border-red-400/30 bg-red-500/15 px-5 py-2.5 text-[10px] font-black uppercase tracking-widest text-red-300 shadow-lg shadow-red-500/5 transition-colors hover:bg-red-500/25 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-400 active:scale-[0.96]"
            >
              <Shield size={14} aria-hidden="true" /> {t('account.admin_panel')}
            </Link>
          )}
        </div>

        {/* Nav Links */}
        <nav className="flex-1 space-y-1.5 overflow-y-auto overscroll-contain pb-24 pr-1 scrollbar-gutter-stable lg:pb-0">
          <NavButton
            active={activeTab === 'overview'}
            onClick={() => handleNav('overview')}
            icon={<LayoutDashboard size={18} />}
            label={t('account.nav.overview')}
          />
          <NavButton
            active={activeTab === 'posts'}
            onClick={() => handleNav('posts')}
            icon={<MessageSquare size={18} />}
            label={t('account.nav.posts')}
          />
          <NavButton
            active={activeTab === 'medals'}
            onClick={() => handleNav('medals')}
            icon={<Medal size={18} />}
            label={t('account.nav.medals', 'Medallas')}
          />
          <NavButton
            active={activeTab === 'achievements'}
            onClick={() => handleNav('achievements')}
            icon={<Trophy size={18} />}
            label={t('account.nav.achievements')}
          />
          <NavButton
            active={activeTab === 'connections'}
            onClick={() => handleNav('connections')}
            icon={<LinkIcon size={18} />}
            label={t('account.nav.connections')}
          />
          <NavButton
            active={activeTab === 'settings'}
            onClick={() => handleNav('settings')}
            icon={<Settings size={18} />}
            label={t('account.nav.settings', 'Configuración')}
          />
        </nav>

        <div className="mt-4 border-t border-white/10 pt-5">
          <button
            type="button"
            onClick={handleLogout}
            className="flex min-h-11 w-full items-center gap-4 rounded-2xl px-6 py-3.5 text-[10px] font-black uppercase tracking-widest text-red-300 transition-colors hover:bg-red-500/15 hover:text-red-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-400 active:scale-[0.96]"
          >
            <LogOut size={16} aria-hidden="true" /> {t('account.nav.logout')}
          </button>
        </div>
      </div>
    </aside>
  );
};

export default AccountSidebar;
