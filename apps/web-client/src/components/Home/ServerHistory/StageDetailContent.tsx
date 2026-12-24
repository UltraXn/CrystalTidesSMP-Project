import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import MinecraftAvatar from '../../UI/MinecraftAvatar';
import { Minecraft3DServerRackMiniCanvas } from '../Minecraft3DServerRackMiniCanvas';
import { Minecraft3DSkullCanvas } from '../Minecraft3DSkullCanvas';
import type { FeatureItem, MemberCard, Stage } from './types';

const PHOTOS = [
  { src: '/images/memories/memory_1.jfif', titleKey: 'history_section.stage3.nether_citadel' },
  { src: '/images/memories/memory_4.webp', titleKey: 'history_section.stage3.sakura_forest' },
  { src: '/images/memories/memory_2.jfif', titleKey: 'history_section.stage3.nether_battle' },
  { src: '/images/memories/memory_3.png', titleKey: 'history_section.stage3.grand_vault' },
];

const UPGRADES = [
  { icon: '/images/items/Impulse_Command_Block_JE1.png', key: 'ubuntu_tps' },
  { icon: '/images/items/xp_bottle.webp', key: 'daily_loot' },
  { icon: '/images/items/enchanted_book.webp', key: 'live_metrics' },
  { icon: '/images/killucoin.png', key: 'economy_system' },
];

/** Locale id of each member, in the order of the stage data. */
const MEMBER_IDS = ['killu', 'nero', 'churly', 'japa'];

function DetailSection({ title, children }: Readonly<{ title: string; children: ReactNode }>) {
  return (
    <section>
      <h3 className="text-xl font-extrabold tracking-tight text-white sm:text-2xl">{title}</h3>
      {children}
    </section>
  );
}

function FeatureArt({ feature }: Readonly<{ feature: FeatureItem }>) {
  if (feature.title.includes('Forgotten')) {
    return <Minecraft3DSkullCanvas size={48} className="size-full" />;
  }
  if (feature.imageSrc?.endsWith('server_rack_icon.png'))
    return <Minecraft3DServerRackMiniCanvas />;
  if (feature.imageSrc) {
    return <img src={feature.imageSrc} alt="" className="size-9 object-contain" />;
  }
  if (!feature.icon) return null;
  return (
    <span style={{ color: feature.brandColor }}>
      <feature.icon className="size-7" />
    </span>
  );
}

function Highlights({ features }: Readonly<{ features: FeatureItem[] }>) {
  const { t } = useTranslation();
  return (
    <DetailSection title={t('history_section.detail.highlights')}>
      <ul className="mt-5 grid gap-x-10 gap-y-6 sm:grid-cols-2">
        {features.map((feature) => (
          <li key={feature.title} className="flex items-center gap-4">
            <div className="bg-white/6 flex size-14 shrink-0 items-center justify-center rounded-2xl">
              <FeatureArt feature={feature} />
            </div>
            <div className="min-w-0">
              <p className="text-base font-semibold text-white">{feature.title}</p>
              <p className="mt-0.5 text-pretty text-sm/relaxed text-gray-300">{feature.desc}</p>
            </div>
          </li>
        ))}
      </ul>
    </DetailSection>
  );
}

interface TeamProps {
  members: MemberCard[];
  linkedMembers: string[];
  onToggleMember: (name: string) => void;
  onHoverMember: (name: string | null) => void;
}

/** Each member lights their colour on the altar of the header. */
function Team({ members, linkedMembers, onToggleMember, onHoverMember }: Readonly<TeamProps>) {
  const { t } = useTranslation();
  return (
    <DetailSection title={t('history_section.detail.team')}>
      <p className="mt-2 text-sm text-gray-300">{t('history_section.detail.team_hint')}</p>
      <ul className="mt-5 grid gap-4 md:grid-cols-2">
        {members.map((member, index) => {
          const isLinked = linkedMembers.includes(member.name);
          const key = `history_section.members.${MEMBER_IDS[index]}`;
          return (
            <li key={member.name}>
              <button
                type="button"
                aria-pressed={isLinked}
                onClick={() => onToggleMember(member.name)}
                onPointerEnter={() => onHoverMember(member.name)}
                onPointerLeave={() => onHoverMember(null)}
                onFocus={() => onHoverMember(member.name)}
                onBlur={() => onHoverMember(null)}
                className="focus-visible:outline-(--accent) bg-white/4 hover:bg-white/8 flex size-full cursor-pointer items-start gap-4 rounded-2xl border border-white/10 p-5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2"
                style={
                  isLinked
                    ? { borderColor: member.color, backgroundColor: `${member.color}33` }
                    : undefined
                }
              >
                <span className="size-14 shrink-0 overflow-hidden rounded-xl">
                  <MinecraftAvatar
                    src={member.image || member.mc_nickname || member.name}
                    alt=""
                    size={56}
                  />
                </span>
                <span className="min-w-0">
                  <span className="block text-lg/tight font-bold text-white">{member.name}</span>
                  <span className="text-(--accent) mt-1 block text-sm font-medium">
                    {member.role}
                  </span>
                  <span className="mt-2.5 block text-pretty text-sm/relaxed text-gray-300">
                    {member.desc}
                  </span>
                  <span className="mt-3 block text-[13px] text-gray-400">
                    {[1, 2, 3].map((n) => t(`${key}.tag${n}`)).join(' · ')}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      <p className="mt-8 max-w-3xl text-pretty text-lg/relaxed text-gray-200">
        {t('history_section.stage2.banner_text')}
      </p>
    </DetailSection>
  );
}

function Memories({ onOpenPhoto }: Readonly<{ onOpenPhoto: (src: string) => void }>) {
  const { t } = useTranslation();
  return (
    <DetailSection title={t('history_section.detail.photos')}>
      <ul className="mt-5 grid grid-cols-2 gap-3 sm:gap-4">
        {PHOTOS.map(({ src, titleKey }) => (
          <li key={src}>
            <button
              type="button"
              onClick={() => onOpenPhoto(src)}
              className="focus-visible:outline-(--accent) group w-full cursor-zoom-in rounded-2xl text-left focus-visible:outline-2 focus-visible:outline-offset-4"
            >
              <span className="block overflow-hidden rounded-2xl">
                <img
                  src={src}
                  alt=""
                  loading="lazy"
                  className="aspect-video w-full object-cover transition-transform duration-500 group-hover:scale-105"
                />
              </span>
              <span className="mt-2 block text-sm font-semibold text-white">{t(titleKey)}</span>
            </button>
          </li>
        ))}
      </ul>
    </DetailSection>
  );
}

function Upgrades() {
  const { t } = useTranslation();
  return (
    <DetailSection title={t('history_section.detail.upgrades')}>
      <ul className="mt-5 grid grid-cols-2 gap-x-6 gap-y-7 md:grid-cols-4">
        {UPGRADES.map(({ icon, key }) => (
          <li key={key}>
            <img src={icon} alt="" className="size-11 object-contain" />
            <p className="mt-3 text-pretty text-[15px]/snug font-semibold text-white">
              {t(`history_section.stage4.${key}`)}
            </p>
          </li>
        ))}
      </ul>
    </DetailSection>
  );
}

interface StageDetailContentProps extends Omit<TeamProps, 'members'> {
  stage: Stage;
  onOpenPhoto: (src: string) => void;
}

export function StageDetailContent({
  stage,
  onOpenPhoto,
  ...team
}: Readonly<StageDetailContentProps>) {
  return (
    <div className="space-y-12 px-5 pb-10 pt-8 sm:px-10 sm:pb-12">
      {stage.members && <Team members={stage.members} {...team} />}
      {stage.id === 3 && <Memories onOpenPhoto={onOpenPhoto} />}
      {stage.id === 4 && <Upgrades />}
      {stage.features && <Highlights features={stage.features} />}
    </div>
  );
}

/** Which members are lit on the altar, and which one is being pointed at. */
export function useAltarMembers() {
  const [linkedMembers, setLinkedMembers] = useState<string[]>([]);
  const [hoveredMember, setHoveredMember] = useState<string | null>(null);

  const toggleMember = (name: string) =>
    setLinkedMembers((current) =>
      current.includes(name) ? current.filter((n) => n !== name) : [...current, name],
    );

  return {
    linkedMembers,
    hoveredMember,
    toggleMember,
    setHoveredMember,
  };
}
