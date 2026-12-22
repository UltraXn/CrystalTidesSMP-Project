import { useCopyText } from '../../hooks/useCopyText';
import { useLayoutEffect, useRef } from 'react';
import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { X, Copy, Check, Download, Server, MessageSquare, Sparkles } from 'lucide-react';
import { SERVER_ADDRESS } from '../../config/server';

interface HowToPlayModalProps {
  readonly isOpen: boolean;
  readonly onClose: () => void;
  readonly serverIp?: string;
}

const DISCORD_INVITE = 'https://discord.com/invite/TDmwYNnvyT';

export default function HowToPlayModal({
  isOpen,
  onClose,
  serverIp = SERVER_ADDRESS,
}: HowToPlayModalProps) {
  const { t } = useTranslation();
  const { copy, copied, failed } = useCopyText();
  const dialogRef = useRef<HTMLDialogElement>(null);

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (!isOpen) return;
    if (typeof dialog.showModal === 'function') dialog.showModal();
    else dialog.setAttribute('open', '');
    return () => {
      if (typeof dialog.close === 'function') dialog.close();
      else dialog.removeAttribute('open');
    };
  }, [isOpen]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="how-to-play-title"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onPointerDown={(e) => {
        if (e.target !== e.currentTarget) return;
        const { left, right, top, bottom } = e.currentTarget.getBoundingClientRect();
        if (e.clientX < left || e.clientX > right || e.clientY < top || e.clientY > bottom)
          onClose();
      }}
      className="fixed inset-0 m-auto max-h-[90vh] w-[calc(100%-2rem)] max-w-2xl overflow-y-auto overscroll-contain rounded-3xl border border-[#89d9d1]/30 bg-[#0d1117] p-6 text-left text-white shadow-2xl backdrop:bg-black/80 backdrop:backdrop-blur-md sm:p-8"
    >
      <button
        type="button"
        onClick={onClose}
        aria-label={t('common.close', 'Cerrar')}
        className="absolute right-5 top-5 flex size-9 cursor-pointer items-center justify-center rounded-xl border border-white/10 bg-white/5 text-gray-400 transition-colors hover:border-white/20 hover:bg-white/10 hover:text-white"
      >
        <X size={18} />
      </button>

      <div className="mb-6">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#89d9d1]/30 bg-[#89d9d1]/10 px-3 py-1 text-[11px] font-black uppercase tracking-widest text-[#89d9d1]">
          <Sparkles size={12} />
          {t('how_to_play.badge', 'Minecraft Java Edition 1.21+')}
        </span>
        <h2
          id="how-to-play-title"
          className="mt-3 text-2xl font-black tracking-tight text-white sm:text-3xl"
        >
          {t('how_to_play.title', 'Cómo unirte a CrystalTides SMP')}
        </h2>
        <p className="mt-1 text-sm text-gray-400">
          {t(
            'how_to_play.subtitle',
            'Exclusivo para Minecraft Java Edition 1.21+ en PC (Windows, macOS y Linux). Sigue estos 3 pasos:',
          )}
        </p>
      </div>

      <ol className="space-y-4">
        <li className="bg-white/3 rounded-2xl border border-white/10 p-4">
          <div className="flex items-start gap-3">
            <div className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-[#89d9d1]/15 font-black text-[#89d9d1]">
              1
            </div>
            <div className="flex-1">
              <h3 className="flex items-center gap-2 text-sm font-black uppercase tracking-wider text-white">
                <Download size={15} className="text-[#89d9d1]" />
                {t('how_to_play.step1_title', 'Abre Minecraft Java 1.21+ o usa el Launcher')}
              </h3>
              <p className="mt-1 text-xs/relaxed text-gray-400">
                {t(
                  'how_to_play.step1_desc',
                  'Puedes entrar con tu cliente Java 1.21+ oficial, o usar nuestro Launcher Oficial en 1-Click para tener Sodium, Iris, Simple Voice Chat y texturas 3D preconfigurados.',
                )}
              </p>
              <Link
                to="/launcher"
                onClick={onClose}
                className="mt-3 inline-flex items-center gap-2 rounded-xl border border-[#89d9d1]/40 bg-[#89d9d1]/15 px-3.5 py-2 text-xs font-bold text-[#89d9d1] no-underline transition-colors hover:bg-[#89d9d1]/25"
              >
                <Download size={14} />
                {t('how_to_play.download_launcher', 'Ir al Launcher Oficial 1-Click')}
              </Link>
            </div>
          </div>
        </li>

        <li className="bg-white/3 rounded-2xl border border-white/10 p-4">
          <div className="flex items-start gap-3">
            <div className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-[#89d9d1]/15 font-black text-[#89d9d1]">
              2
            </div>
            <div className="flex-1">
              <h3 className="flex items-center gap-2 text-sm font-black uppercase tracking-wider text-white">
                <Server size={15} className="text-[#89d9d1]" />
                {t('how_to_play.step2_title', 'Agrega la IP del servidor en Multijugador')}
              </h3>
              <p className="mt-1 text-xs/relaxed text-gray-400">
                {t(
                  'how_to_play.step2_desc',
                  'Ve a Multijugador → Añadir Servidor y pega la dirección oficial:',
                )}
              </p>
              <div className="mt-3 flex items-center justify-between gap-3 rounded-xl border border-[#89d9d1]/30 bg-black/50 px-3.5 py-2.5">
                <code className="font-mono text-sm font-bold text-white">{serverIp}</code>
                <button
                  type="button"
                  aria-live="polite"
                  onClick={() => void copy(serverIp)}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#89d9d1] px-3 py-1.5 text-xs font-black uppercase tracking-wider text-black transition-colors hover:bg-[#72cac2]"
                >
                  {copied ? <Check size={14} /> : <Copy size={14} />}
                  {copied ? t('hero.copied', '¡COPIADO!') : t('hero.copy_ip', 'COPIAR IP')}
                </button>
                {failed && (
                  <span role="alert" className="text-sm text-rose-200">
                    {t('hero.copy_failed')}
                  </span>
                )}
              </div>
            </div>
          </div>
        </li>

        <li className="bg-white/3 rounded-2xl border border-white/10 p-4">
          <div className="flex items-start gap-3">
            <div className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-[#5865F2]/20 font-black text-[#8ea1e1]">
              3
            </div>
            <div className="flex-1">
              <h3 className="flex items-center gap-2 text-sm font-black uppercase tracking-wider text-white">
                <MessageSquare size={15} className="text-[#8ea1e1]" />
                {t('how_to_play.step3_title', 'Únete a nuestra comunidad de Discord')}
              </h3>
              <p className="mt-1 text-xs/relaxed text-gray-400">
                {t(
                  'how_to_play.step3_desc',
                  'Entérate de eventos en vivo, parches, sorteos de KilluCoins y recibe soporte directo del Staff.',
                )}
              </p>
              <a
                href={DISCORD_INVITE}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-3 inline-flex items-center gap-2 rounded-xl bg-[#5865F2] px-4 py-2 text-xs font-black uppercase tracking-wider text-white no-underline transition-colors hover:bg-[#4752c4]"
              >
                {t('how_to_play.join_discord', 'Unirse al Discord Oficial')}
              </a>
            </div>
          </div>
        </li>
      </ol>
    </dialog>
  );
}
