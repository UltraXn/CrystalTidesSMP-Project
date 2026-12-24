import { useState, useId } from 'react';
import { useTranslation } from 'react-i18next';
import { Minus, Plus } from 'lucide-react';

/** Each one has a label, a question and an answer under `home.faq`. */
const FAQ_IDS = ['join', 'bedrock', 'launcher', 'survival', 'kofi', 'voice', 'support'] as const;

export default function FaqSection() {
  const { t } = useTranslation();
  const [openId, setOpenId] = useState<string | null>('join');
  const baseId = useId();

  const handleToggle = (id: string) => {
    setOpenId((prev) => (prev === id ? null : id));
  };

  const faqAccordion = (
    <div>
      {FAQ_IDS.map((id) => {
        const isOpen = openId === id;
        const contentId = `${baseId}-${id}-content`;
        const headerId = `${baseId}-${id}-header`;

        return (
          <div key={id} className="border-t border-white/10">
            <button
              id={headerId}
              type="button"
              aria-expanded={isOpen}
              aria-controls={contentId}
              onClick={() => handleToggle(id)}
              className="focus-visible:outline-(--accent) group flex min-h-12 w-full cursor-pointer items-end justify-between gap-6 py-5 text-left focus-visible:outline-2 focus-visible:-outline-offset-2"
            >
              <div className="min-w-0">
                <span className="text-(--accent) mb-1.5 block text-xs font-semibold">
                  {t(`home.faq.${id}_label`)}
                </span>
                <h3 className="group-hover:text-(--accent) text-balance text-lg/snug font-extrabold tracking-tight text-white transition-colors sm:text-xl/snug">
                  {t(`home.faq.${id}_q`)}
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
                  <p>{t(`home.faq.${id}_a`)}</p>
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
