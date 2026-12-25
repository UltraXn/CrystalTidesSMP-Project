import React from 'react';
import { useTranslation } from 'react-i18next';

export const AboutRolesSteps: React.FC = () => {
  const { t } = useTranslation();

  const steps = [
    {
      title: t('about.roles.step1_title', '1. Juega como Quieras'),
      desc: t(
        'about.roles.step1_desc',
        'Construye, combate, comercia o explora libremente. No hay restricciones de estilo de juego.',
      ),
    },
    {
      title: t('about.roles.step2_title', '2. Títulos por Progresión'),
      desc: t(
        'about.roles.step2_desc',
        'Al acumular bloques, kills, KilluCoins o días de racha desbloqueas títulos progresivos.',
      ),
    },
    {
      title: t('about.roles.step3_title', '3. Prestigio & Top #1'),
      desc: t(
        'about.roles.step3_desc',
        'Avanza en los 5 niveles de Prestigio mundial y compite por el puesto supremo de la rama.',
      ),
    },
  ];

  return (
    <div className="grid w-full grid-cols-1 gap-8 text-left md:grid-cols-3">
      {steps.map((step) => (
        <div key={step.title} className="border-l-2 border-white/10 py-1 pl-6">
          <h4 className="mb-2.5 text-balance text-xl font-extrabold tracking-tight text-white lg:text-[26px]/tight">
            {step.title}
          </h4>
          <p className="text-pretty text-base/relaxed text-gray-300">{step.desc}</p>
        </div>
      ))}
    </div>
  );
};
