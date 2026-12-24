import React from 'react';
import { m as motion } from 'framer-motion';
import MinecraftAvatar from '../../UI/MinecraftAvatar';
import type { StaffMember } from './staffData';
import { getBadge, getStatusColor } from './staffData';
import { StaffSocials } from './StaffSocials';
import type { StaffStatus } from '../../../services/staffPresence';

interface StaffCardProps {
  member: StaffMember;
  /** `null` when nothing measures it. */
  status: StaffStatus | null;
  hoveredDiscord: string | null;
  setHoveredDiscord: (id: string | null) => void;
  lang: string;
  isMcOnlineForMember: boolean;
}

export const StaffCard: React.FC<Readonly<StaffCardProps>> = ({
  member,
  status,
  hoveredDiscord,
  setHoveredDiscord,
  lang,
  isMcOnlineForMember,
}) => {
  const discordColor = getStatusColor(status?.discord ?? 'offline');
  const badgeUrl = getBadge(member.role);

  return (
    <motion.div
      key={member.id}
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, ease: 'easeOut' }}
      className="flex min-w-0 flex-col items-start border-l border-white/10 pl-6 text-left"
    >
      <div className="relative mb-4">
        <div className="size-24 overflow-hidden rounded-full">
          <MinecraftAvatar
            src={member.image || member.mc_nickname || member.name}
            alt={member.name}
            size={120}
            className="size-full object-cover"
          />
        </div>

        <div className="absolute -bottom-1 -right-1 z-20 flex flex-col-reverse gap-1.5">
          {status?.mc === 'online' && (
            <div
              title="Jugando en Minecraft"
              className="flex size-6 items-center justify-center overflow-hidden rounded-full border-2 border-emerald-500 bg-[#18181b] shadow-[0_0_10px_rgba(16,185,129,0.5)]"
            >
              <img
                src="/images/ui/minecraft_logo_icon_168974.png"
                alt="Jugando en Minecraft"
                className="size-3.5"
              />
            </div>
          )}

          {status && (
            <div
              title={`Discord: ${status.discord.toUpperCase()}`}
              className="flex size-6 items-center justify-center rounded-full border-2 bg-[#5865F2] shadow-lg"
              style={{
                borderColor: discordColor,
                boxShadow: `0 0 10px ${discordColor}80`,
              }}
            >
              <svg
                viewBox="0 0 24 24"
                fill="currentColor"
                width="10"
                height="10"
                className="text-white"
                aria-label={`Discord: ${status.discord.toUpperCase()}`}
              >
                <path d="M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028 14.09 14.09 0 0 0 1.226-1.994.076.076 0 0 0-.041-.106 13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128c.125-.094.249-.192.37-.291a.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.01c.12.098.246.198.37.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.03zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418z" />
              </svg>
            </div>
          )}
        </div>
      </div>

      <h3 className="wrap-anywhere mb-2 text-[22px]/tight font-extrabold tracking-tight text-white">
        {member.name}
      </h3>

      {badgeUrl ? (
        <img
          src={badgeUrl}
          alt={member.role}
          className="mb-4 size-auto max-h-8 max-w-36 object-contain object-left"
        />
      ) : (
        <span
          className="mb-4 rounded-full border px-3 py-1 text-[10px] font-black uppercase tracking-widest"
          style={{
            color: member.color,
            backgroundColor: `${member.color}10`,
            borderColor: `${member.color}30`,
          }}
        >
          {lang === 'en' && member.role_en ? member.role_en : member.role}
        </span>
      )}

      <p className="mb-5 grow text-pretty text-[15px]/relaxed text-gray-200">
        {lang === 'en' && member.description_en ? member.description_en : member.description}
      </p>

      {/* Social Links */}
      <StaffSocials
        member={member}
        discordColor={discordColor}
        isDiscordOnline={status !== null && status.discord !== 'offline'}
        hoveredDiscord={hoveredDiscord}
        setHoveredDiscord={setHoveredDiscord}
        isMcOnlineForMember={isMcOnlineForMember}
      />
    </motion.div>
  );
};
