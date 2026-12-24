import React from 'react';
import { m as motion } from 'framer-motion';
import { MapPin, Trophy } from 'lucide-react';
import type { TFunction } from 'i18next';
import type { Role } from '../aboutRolesData';

interface AboutRolesRulesCardProps {
  currentRole: Role;
  t: TFunction;
}

export const AboutRolesRulesCard: React.FC<Readonly<AboutRolesRulesCardProps>> = ({
  currentRole,
  t,
}) => {
  const maxRankRules = [
    {
      label: t('about.roles.rules.req_label', 'Requisito Rango Máximo:'),
      text: t(
        'about.roles.rules.max_rank_req',
        'Debes ser el jugador con más puntos/estadística de la categoría en la que estás destacando.',
      ),
    },
    {
      label: t('about.roles.rules.limit_label', 'Límite de 1 Rango Activo:'),
      text: t(
        'about.roles.rules.limit_active',
        'Solo puedes poseer 1 título máximo simultáneo al mismo tiempo.',
      ),
    },
    {
      label: t('about.roles.rules.transfer_label', 'Transferencia Directa:'),
      text: t(
        'about.roles.rules.transfer',
        'Se transfiere si otro jugador supera tu puntaje. El Duelo 1v1 es exclusivo del Señor de la Guerra.',
      ),
    },
  ];

  return (
    <motion.div
      key={`${currentRole.id}-rules`}
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -12 }}
      transition={{ duration: 0.25 }}
      className="grid w-full grid-cols-1 gap-10 border-t border-white/10 pt-14 text-left md:grid-cols-2 lg:grid-cols-[17.5rem_minmax(0,1fr)_minmax(0,1fr)] lg:gap-x-6 xl:gap-x-12"
    >
      <div className="md:col-span-2 lg:col-span-1">
        <h3 className="text-balance text-[28px]/tight font-extrabold tracking-tight text-white">
          {t('about.roles.rules.header', 'Normativa y Reglas de la Maestría')}
        </h3>
        <p className="mt-3 text-pretty text-sm text-gray-300">
          {t('about.roles.rules.sub', 'Requisitos para disputar el puesto Top #1')}
        </p>
      </div>

      <div className="min-w-0">
        <div className="bg-(--surface-medium) rounded-3xl border border-white/15 p-5 sm:p-6">
          <p className="text-(--accent) text-xs font-semibold uppercase tracking-wider">
            {t('about.roles.rules.top_honor', 'Top #1')}
          </p>
          <h4 className="text-(--accent) mt-2 text-balance text-3xl/tight font-extrabold italic tracking-tight sm:text-4xl/tight">
            {t(`about.roles.branch.${currentRole.id}.topTitle`, currentRole.rules.topTitle)}
          </h4>
          <p className="mt-3 flex items-start gap-2 text-pretty text-sm/relaxed text-gray-300">
            <MapPin className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <span>
              {t(`about.roles.branch.${currentRole.id}.topReq`, currentRole.rules.topRequirement)}
            </span>
          </p>
        </div>

        <h4 className="mt-10 text-lg font-semibold text-white">
          {t('about.roles.rules.specific_rules', 'Reglas Específicas')}
        </h4>
        <ol className="mt-4 divide-y divide-white/10 border-t border-white/10">
          {currentRole.rules.rulesList.map((rule, idx) => (
            <li key={rule} className="flex items-start gap-6 py-5">
              <span
                aria-hidden="true"
                className="text-(--accent) w-5 shrink-0 text-2xl/none font-extrabold tabular-nums"
              >
                {idx + 1}
              </span>
              <span className="text-pretty text-[15px]/relaxed text-gray-200">
                {t(`about.roles.branch.${currentRole.id}.rule.${idx}`, rule)}
              </span>
            </li>
          ))}
        </ol>
      </div>

      <div className="min-w-0">
        <h4 className="flex items-center gap-2.5 text-lg font-semibold text-white">
          <Trophy className="size-5 shrink-0" aria-hidden="true" />
          {t('about.roles.rules.max_rank_title', 'Reglas del Rango Máximo')}
        </h4>
        <ul className="mt-4 divide-y divide-white/10 border-t border-white/10">
          {maxRankRules.map((rule) => (
            <li key={rule.label} className="text-pretty py-5 text-[15px]/relaxed text-gray-200">
              <strong className="font-semibold text-white">{rule.label}</strong> {rule.text}
            </li>
          ))}
        </ul>
      </div>
    </motion.div>
  );
};
