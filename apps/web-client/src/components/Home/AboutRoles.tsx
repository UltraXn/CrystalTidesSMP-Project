import { useState } from 'react';
import { AnimatePresence } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import { roles } from './aboutRolesData';
import { AboutRolesSteps } from './AboutRoles/AboutRolesSteps';
import { AboutRolesBranchList } from './AboutRoles/AboutRolesBranchList';
import { AboutRolesDetailCard } from './AboutRoles/AboutRolesDetailCard';
import { AboutRolesRulesCard } from './AboutRoles/AboutRolesRulesCard';
import AccentTitle from '../UI/AccentTitle';

function buildRadarData(t: TFunction, currentRoleId: string) {
  return [
    {
      subject: t('about.roles.radar.builder', 'Constructor'),
      A: currentRoleId === 'constructor' ? 100 : 45,
    },
    {
      subject: t('about.roles.radar.fighter', 'Luchador'),
      A: currentRoleId === 'luchador' ? 100 : 50,
    },
    {
      subject: t('about.roles.radar.merchant', 'Mercader'),
      A: currentRoleId === 'mercader' ? 100 : 40,
    },
    {
      subject: t('about.roles.radar.constancy', 'Constancia'),
      A: currentRoleId === 'constancia' ? 100 : 55,
    },
    {
      subject: t('about.roles.radar.explorer', 'Explorador'),
      A: currentRoleId === 'explorador' ? 100 : 48,
    },
  ];
}

export default function AboutRoles() {
  const { t } = useTranslation();
  const [activeRoleId, setActiveRoleId] = useState<string>('constructor');
  const [activeDetailTab, setActiveDetailTab] = useState<'titles' | 'prestige'>('titles');

  const currentRole = roles.find((r) => r.id === activeRoleId) || roles[0];
  const radarData = buildRadarData(t, currentRole.id);

  return (
    <div className="max-w-360 xl:px-30 mx-auto w-full space-y-14 px-4 py-16 sm:px-8 md:py-24">
      {/* Encabezado Principal y Filosofía del Servidor */}
      <div className="space-y-5">
        <h2 className="section-title">
          <AccentTitle
            title={t('about.roles.title', 'Elige tu Camino en CrystalTides')}
            accent={t('about.roles.title_accent')}
          />
        </h2>
        <p className="section-intro">
          {t(
            'about.roles.subtitle',
            'El servidor tiene el objetivo principal de ser divertido y pasársela genial jugando, ya sea de manera relajada (chill) con amigos o tryhardeando para subir en los rankings. Tu progreso en el juego te permite desbloquear títulos cosméticos y ascender de prestigio.',
          )}
        </p>
      </div>

      {/* Banner Explicativo: 3 Pasos de la Experiencia */}
      <AboutRolesSteps />

      {/* Selector de ramas + detalle de la rama activa */}
      <div className="grid w-full grid-cols-1 items-start gap-8 border-t border-white/10 pt-10 text-left lg:grid-cols-[17.5rem_minmax(0,1fr)] lg:gap-10">
        <AboutRolesBranchList
          roles={roles}
          activeRoleId={activeRoleId}
          onSelectRole={setActiveRoleId}
          t={t}
        />

        <AnimatePresence mode="wait">
          <AboutRolesDetailCard
            key={currentRole.id}
            currentRole={currentRole}
            radarData={radarData}
            activeDetailTab={activeDetailTab}
            setActiveDetailTab={setActiveDetailTab}
            t={t}
          />
        </AnimatePresence>
      </div>

      <AnimatePresence mode="wait">
        <AboutRolesRulesCard key={`${currentRole.id}-rules`} currentRole={currentRole} t={t} />
      </AnimatePresence>
    </div>
  );
}
