import { m as motion } from 'framer-motion';
import { Heart, Plus } from 'lucide-react';
import RoleBadge from './RoleBadge';
import { useTranslation } from 'react-i18next';
import '../../styles/widgets/profile_header.css';

interface Profile {
  id: string;
  username: string;
  avatar_url?: string;
  profile_banner_url?: string;
  role: string;
  reputation?: number;
  avatar_preference?: 'minecraft' | 'social';
  status_message?: string;
  full_name?: string;
  social_avatar_url?: string;
  minecraft_nick?: string;
}

interface User {
  id: string;
  user_metadata?: {
    full_name?: string;
    username?: string;
    status_message?: string;
  };
}

interface ProfileHeaderProps {
  profile: Profile;
  currentUser: User | null;
  onGiveKarma: () => void;
  givingKarma: boolean;
}

function createHeaderAvatarFallback(label: string): string {
  const safeInitial = (label.trim()[0] || 'C').toUpperCase().replace(/[^A-Z0-9]/g, '') || 'C';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 180"><rect width="180" height="180" rx="90" fill="#16202a"/><text x="50%" y="54%" dominant-baseline="middle" text-anchor="middle" fill="#89d9d1" font-family="system-ui,sans-serif" font-size="72" font-weight="800">${safeInitial}</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export default function ProfileHeader({
  profile,
  currentUser,
  onGiveKarma,
  givingKarma,
}: Readonly<ProfileHeaderProps>) {
  const { t } = useTranslation();

  // Determine display name
  // 1. If viewing own profile, verify local metadata to ensure freshness
  // 2. If viewing others, rely on profile data
  // 3. Logic: If preference is Social and full_name exists, use it. Else Username.
  const displayName = (() => {
    const pref = profile.avatar_preference ?? 'minecraft';
    const useMinecraft = pref === 'minecraft';
    const mcNick = profile.minecraft_nick ?? profile.username;

    if (useMinecraft) return mcNick;
    return profile.full_name ?? profile.username;
  })();

  const avatarSrc =
    profile.avatar_preference === 'social'
      ? (profile.social_avatar_url ??
        profile.avatar_url ??
        createHeaderAvatarFallback(displayName))
      : `https://mc-heads.net/avatar/${profile.username}/180`;

  return (
    <div className="profile-header-premium">
      {profile.profile_banner_url ? (
        <img src={profile.profile_banner_url} alt="Banner" className="profile-banner" />
      ) : (
        <div className="profile-banner-placeholder" />
      )}

      <div className="profile-header-content">
        <div className="profile-avatar-wrapper">
          <img
            src={avatarSrc}
            alt={profile.username}
            onError={(e) => {
              const img = e.currentTarget;
              if (img.dataset.fallbackApplied) return;
              img.dataset.fallbackApplied = '1';
              img.src = createHeaderAvatarFallback(displayName);
            }}
            className="profile-avatar-premium"
          />
        </div>
        <div className="profile-info-floating">
          <motion.div initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }}>
            <RoleBadge role={profile.role} username={profile.username} />
            <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
              <h1>{displayName}</h1>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.5rem',
                  background: 'rgba(255,255,255,0.06)',
                  padding: '0.35rem 0.75rem',
                  borderRadius: '12px',
                  border: '1px solid rgba(255,255,255,0.16)',
                  backdropFilter: 'blur(10px)',
                }}
              >
                <Heart style={{ color: '#ff6b6b' }} size={16} aria-hidden="true" />
                <span style={{ fontWeight: 800, fontVariantNumeric: 'tabular-nums' }}>
                  {profile.reputation ?? 0}
                </span>
                {currentUser && currentUser.id !== profile.id && (
                  <button
                    aria-label={t('profile.give_karma', 'Dar Karma')}
                    type="button"
                    onClick={onGiveKarma}
                    disabled={givingKarma}
                    className="focus-visible:outline-(--accent) rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 active:scale-[0.96]"
                    style={{
                      background: 'rgba(255, 107, 107, 0.14)',
                      border: '1px solid rgba(255, 107, 107, 0.35)',
                      color: '#ff8585',
                      cursor: givingKarma ? 'not-allowed' : 'pointer',
                      minWidth: '44px',
                      minHeight: '44px',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      opacity: givingKarma ? 0.55 : 1,
                    }}
                    title={t('profile.give_karma', 'Dar Karma')}
                  >
                    <Plus size={16} aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>

            {(() => {
              // Status Message Logic
              const statusMsg =
                currentUser?.id === profile.id
                  ? (currentUser.user_metadata?.status_message ?? profile.status_message)
                  : profile.status_message;

              if (!statusMsg) return null;

              return (
                <motion.div
                  initial={{ opacity: 0, y: 5, scale: 0.95 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={{ type: 'spring', stiffness: 300, damping: 20 }}
                  className="relative mt-3 inline-flex"
                >
                  <div className="rounded-2xl border border-white/10 bg-[#111] px-4 py-2.5 shadow-[0_4px_20px_rgba(0,0,0,0.5)] backdrop-blur-md">
                    <p className="flex items-center gap-2 text-sm font-medium text-gray-300">
                      <span className="size-2 animate-pulse rounded-full bg-green-500 shadow-[0_0_10px_#22c55e]" />
                      "{statusMsg}"
                    </p>
                  </div>
                </motion.div>
              );
            })()}
          </motion.div>
        </div>
      </div>
    </div>
  );
}
