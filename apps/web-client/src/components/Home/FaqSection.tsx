import { useState, useId } from 'react';
import { useTranslation } from 'react-i18next';
import { Minus, Plus } from 'lucide-react';

interface FaqEntry {
  id: string;
  questionKey: string;
  defaultQuestion: string;
  answerKey: string;
  defaultAnswer: string;
  category: 'general' | 'launcher' | 'gameplay' | 'donations';
  categoryLabel: string;
}

const FAQ_LIST: readonly FaqEntry[] = [
  {
    id: 'join-server',
    questionKey: 'home.faq.join_q',
    defaultQuestion: '¿Cómo me uno a jugar en CrystalTides SMP?',
    answerKey: 'home.faq.join_a',
    defaultAnswer:
      'Puedes ingresar directamente desde tu cliente de Minecraft Java 1.21+ conectándote a la IP mc.crystaltidessmp.net. También puedes descargar nuestro Launcher Oficial para contar con optimizaciones gráficas, mods de sonido y texturas exclusivas instaladas de forma automática en 1-click.',
    category: 'general',
    categoryLabel: 'Conexión',
  },
  {
    id: 'bedrock-support',
    questionKey: 'home.faq.bedrock_q',
    defaultQuestion: '¿Qué versión y edición de Minecraft necesito para jugar?',
    answerKey: 'home.faq.bedrock_a',
    defaultAnswer:
      'CrystalTides SMP es exclusivo para Minecraft Java Edition 1.21+ (PC: Windows, macOS y Linux). No contamos con soporte para Bedrock Edition para garantizar compatibilidad total con nuestros modelos 3D, jefes y mecánicas personalizadas.',
    category: 'general',
    categoryLabel: 'Java 1.21+',
  },
  {
    id: 'launcher-required',
    questionKey: 'home.faq.launcher_q',
    defaultQuestion: '¿Es obligatorio descargar y usar el Launcher Oficial?',
    answerKey: 'home.faq.launcher_a',
    defaultAnswer:
      'No es obligatorio, pero sí muy recomendado. El Launcher integra Sodium/Iris para triplicar los FPS, soporte para skins personalizadas en HD, chat de voz de proximidad y compatibilidad con nuestros ítems y modelos 3D sin complicaciones manuales.',
    category: 'launcher',
    categoryLabel: 'Launcher',
  },
  {
    id: 'survival-type',
    questionKey: 'home.faq.survival_q',
    defaultQuestion: '¿Qué tipo de servidor es CrystalTides (Vanilla, RPG o Anárquico)?',
    answerKey: 'home.faq.survival_a',
    defaultAnswer:
      'Es un Survival Semi-RPG con economía balanceada de 7 gemas, bosses de mazmorra semanales en el Nether y dimensiones exclusivas, sistema de skills/clases, protecciones de terrenos respetuosas y eventos comunitarios guiados por el Staff.',
    category: 'gameplay',
    categoryLabel: 'Mecánicas',
  },
  {
    id: 'kofi-ranks',
    questionKey: 'home.faq.kofi_q',
    defaultQuestion: '¿Cómo funcionan los rangos y donaciones de Ko-fi?',
    answerKey: 'home.faq.kofi_a',
    defaultAnswer:
      'El 100% de las donaciones se destina al mantenimiento de los servidores dedicados Ubuntu y mitigación DDoS. Los rangos son puramente cosméticos (títulos en chat, estéticas en Discord, acceso a betas tempranas y cosméticos visuales). En CrystalTides mantenemos una filosofía estricta Anti-P2W (sin ventajas injustas de combate).',
    category: 'donations',
    categoryLabel: 'Donaciones',
  },
  {
    id: 'voice-chat',
    questionKey: 'home.faq.voice_q',
    defaultQuestion: '¿El servidor cuenta con Chat de Voz de proximidad?',
    answerKey: 'home.faq.voice_a',
    defaultAnswer:
      '¡Sí! Soportamos Simple Voice Chat. Si utilizas el Launcher Oficial, el mod y sus dependencias ya vienen preinstalados y calibrados. Si usas tu propio cliente Fabric/Forge, solo necesitas instalar Simple Voice Chat 1.21.',
    category: 'gameplay',
    categoryLabel: 'Comunidad',
  },
  {
    id: 'support-contact',
    questionKey: 'home.faq.support_q',
    defaultQuestion: '¿Dónde puedo pedir ayuda, apelar una sanción o reportar un error?',
    answerKey: 'home.faq.support_a',
    defaultAnswer:
      'Puedes abrir un ticket directo en nuestra sección de Soporte web, unirte al canal #tickets en nuestro Discord oficial, o enviar tu reporte a través del buzón de sugerencias e incidencias en esta misma página principal.',
    category: 'general',
    categoryLabel: 'Soporte',
  },
] as const;

export default function FaqSection() {
  const { t } = useTranslation();
  const [openId, setOpenId] = useState<string | null>('join-server');
  const baseId = useId();

  const handleToggle = (id: string) => {
    setOpenId((prev) => (prev === id ? null : id));
  };

  const faqAccordion = (
    <div>
      {FAQ_LIST.map((faq) => {
        const isOpen = openId === faq.id;
        const contentId = `${baseId}-${faq.id}-content`;
        const headerId = `${baseId}-${faq.id}-header`;

        return (
          <div key={faq.id} className="border-t border-white/10">
            <button
              id={headerId}
              type="button"
              aria-expanded={isOpen}
              aria-controls={contentId}
              onClick={() => handleToggle(faq.id)}
              className="focus-visible:outline-(--accent) group flex min-h-12 w-full cursor-pointer items-end justify-between gap-6 py-5 text-left focus-visible:outline-2 focus-visible:-outline-offset-2"
            >
              <div className="min-w-0">
                <span className="text-(--accent) mb-1.5 block text-xs font-semibold uppercase tracking-wider">
                  {faq.categoryLabel}
                </span>
                <h3 className="group-hover:text-(--accent) text-balance text-lg/snug font-extrabold tracking-tight text-white transition-colors sm:text-xl/snug">
                  {t(faq.questionKey, faq.defaultQuestion)}
                </h3>
              </div>
              <span aria-hidden="true" className="mb-1 shrink-0 text-gray-300">
                {isOpen ? <Minus size={18} /> : <Plus size={18} />}
              </span>
            </button>

            <section
              id={contentId}
              aria-labelledby={headerId}
              className={`ease-[cubic-bezier(0.16,1,0.3,1)] grid overflow-hidden transition-[grid-template-rows,opacity] duration-300 ${
                isOpen ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
              }`}
            >
              <div className="min-h-0">
                <div className="text-pretty pb-6 text-base/relaxed text-gray-200">
                  <p>{t(faq.answerKey, faq.defaultAnswer)}</p>
                </div>
              </div>
            </section>
          </div>
        );
      })}
    </div>
  );

  const discordCallout = (
    <div className="border-(--accent) relative z-10 flex flex-col items-start justify-between gap-4 border-t-2 pt-6 sm:flex-row sm:items-center">
      <div className="space-y-0.5">
        <h4 className="text-base font-semibold text-white">
          {t('home.faq.footer_q', '¿Tienes alguna otra duda o consulta?')}
        </h4>
        <p className="text-pretty text-sm text-gray-300">
          {t(
            'home.faq.footer_a',
            'Nuestra comunidad y equipo de Staff están siempre disponibles en Discord.',
          )}
        </p>
      </div>
      <a
        href="https://discord.com/invite/TDmwYNnvyT"
        target="_blank"
        rel="noopener noreferrer"
        className="hover:text-(--accent) inline-flex min-h-11 shrink-0 items-center text-[15px] font-semibold text-white underline decoration-white/40 underline-offset-8 transition-colors"
      >
        <span>{t('home.faq.join_discord', 'Ir a Discord')}</span>
      </a>
    </div>
  );

  return (
    <div id="faq" className="flex flex-col gap-6">
      <div>
        <div className="mb-3 flex items-center gap-3">
          <h3 className="text-balance text-2xl font-extrabold tracking-tight text-white sm:text-[34px]/tight">
            {t('home.faq.section_title', 'Preguntas Frecuentes')}
          </h3>
        </div>
        <p className="text-pretty text-base/relaxed text-gray-300">
          {t(
            'home.faq.section_subtitle',
            'Resolvemos las dudas más habituales sobre conexión, compatibilidad, reglas y el launcher de CrystalTides SMP.',
          )}
        </p>
      </div>

      {faqAccordion}
      {discordCallout}
    </div>
  );
}
