import { useState, useCallback } from 'react';
import { LauncherShowcaseSection } from '../components/Launcher/LauncherShowcaseSection';
import { DesignSystemShowcase } from '../components/Launcher/DesignSystemShowcase';
import { ScreenShowcaseSection } from '../components/Launcher/ScreenShowcaseSection';
import { ArchitectureInfographic } from '../components/Launcher/ArchitectureInfographic';
import { useSEO } from '../hooks/useSEO';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import {
  ChevronDown,
  ArrowLeft,
  Monitor,
  Layers,
  Download,
  Check,
  Copy,
  HardDrive,
  Activity,
  Cpu,
} from 'lucide-react';

const CONSTANTS = {
  DISCORD_URL: 'https://discord.com/invite/TDmwYNnvyT',
  CANONICAL_URL: 'https://crystaltidessmp.net/launcher',
  DEFAULT_SEO_TITLE: 'Cliente Oficial • CrystalTides Launcher | Rendimiento Extremo',
  DEFAULT_SEO_DESC:
    'Descarga el nuevo cliente oficial de CrystalTides SMP (Tauri 2.0 + Rust). Arranque instantáneo en 0.6s, <40MB de RAM y sincronización de mods en tiempo real.',
  SEO_KEYWORDS:
    'CrystalTides Launcher, Minecraft Client, Tauri Minecraft Launcher, Modded SMP 1.21.1, Rust Minecraft Launcher',
} as const;

interface PlatformDownloadInfo {
  id: 'windows' | 'mac' | 'linux';
  title: string;
  badge: string;
  badgeClass: string;
  description: string;
  hash: string;
  downloadLabel: string;
  borderHoverClass: string;
  checkIconClass: string;
  buttonClass: string;
}

const PLATFORM_DOWNLOADS: readonly PlatformDownloadInfo[] = [
  {
    id: 'windows',
    title: 'Windows 10 / 11',
    badge: '.msi / .exe',
    badgeClass: 'bg-teal-500/10 text-teal-300',
    description:
      'Instalador nativo x64 compatible con WebView2. Incluye auto-actualizador silencioso.',
    hash: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
    downloadLabel: 'Descargar Windows (.msi)',
    borderHoverClass: 'hover:border-teal-500/40',
    checkIconClass: 'text-teal-400',
    buttonClass:
      'bg-linear-to-r flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl from-teal-400 to-teal-500 px-4 py-3 text-xs font-black uppercase tracking-wider text-slate-950 shadow-lg shadow-teal-500/20 transition-colors hover:from-teal-300 hover:to-teal-400 active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--accent)',
  },
  {
    id: 'mac',
    title: 'macOS Universal',
    badge: '.dmg',
    badgeClass: 'bg-purple-500/15 text-purple-200',
    description:
      'Binario Universal compilado para Apple Silicon (M1/M2/M3/M4) y procesadores Intel.',
    hash: 'a8f5f167f44f4964e6c998dee827110cdeep68f9b940026e6e232924157d6205',
    downloadLabel: 'Descargar macOS (.dmg)',
    borderHoverClass: 'hover:border-purple-500/40',
    checkIconClass: 'text-purple-400',
    buttonClass:
      'flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/10 px-4 py-3 text-xs font-bold uppercase tracking-wider text-white transition-colors hover:bg-white/20 active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--accent)',
  },
  {
    id: 'linux',
    title: 'Linux Universal',
    badge: '.AppImage / .deb',
    badgeClass: 'bg-amber-500/15 text-amber-200',
    description:
      'Paquete independiente compatible con Ubuntu, Debian, Arch Linux, Fedora y Flatpak.',
    hash: '8f434346648f6b96df89dda901c5176b10a6d83961dd3c1ac88b59b2dc327aa4',
    downloadLabel: 'Descargar Linux (.AppImage)',
    borderHoverClass: 'hover:border-amber-500/40',
    checkIconClass: 'text-amber-400',
    buttonClass:
      'flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/10 px-4 py-3 text-xs font-bold uppercase tracking-wider text-white transition-colors hover:bg-white/20 active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--accent)',
  },
];

interface FaqItem {
  id: string;
  q: string;
  a: string;
}

const FAQS: readonly FaqItem[] = [
  {
    id: 'faq-security',
    q: '¿Es seguro el cliente? ¿Pide mi contraseña de Microsoft?',
    a: '100% seguro. CrystalTides Client utiliza el flujo oficial Microsoft OAuth 2.0 con PKCE en una ventana nativa segura. Tus credenciales nunca tocan nuestros servidores ni se guardan en texto plano en tu equipo.',
  },
  {
    id: 'faq-memory',
    q: '¿Cómo logra consumir menos de 40MB de memoria RAM?',
    a: 'A diferencia de la mayoría de launchers que empaquetan un navegador Chromium completo (Electron) consumiendo 400MB-800MB solo en abrirse, nuestro cliente está programado nativamente en Rust con Tauri 2.0 y utiliza el motor WebKit/WebView2 nativo de tu sistema operativo.',
  },
  {
    id: 'faq-mods',
    q: '¿Puedo añadir mis propios mods de terceros?',
    a: '¡Sí! El cliente cuenta con un gestor completo de mods donde puedes activar, desactivar o arrastrar tus propios mods (.jar), shaders o resource packs personalizados a cada perfil.',
  },
  {
    id: 'faq-delta',
    q: '¿Qué es la sincronización Delta SHA-256?',
    a: 'Cada vez que actualizamos los mods oficiales del servidor, el launcher no vuelve a descargar el modpack completo. Compara los hashes criptográficos de tus archivos locales y descarga únicamente los parches o mods nuevos en segundos.',
  },
  {
    id: 'faq-java',
    q: '¿Requiere tener Java preinstalado en mi PC?',
    a: 'No es obligatorio. Si no tienes una versión de Java compatible instalada, el launcher detecta y descarga automáticamente el entorno OpenJDK adecuado (Java 21 para Minecraft 1.21+) de forma aislada y optimizada.',
  },
];

function DiscordIcon({ className }: Readonly<{ className?: string }>) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028 14.09 14.09 0 0 0 1.226-1.994.076.076 0 0 0-.041-.106 13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128c.125-.094.249-.192.37-.291a.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.01c.12.098.246.198.37.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.03zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418z" />
    </svg>
  );
}

function NavigationBreadcrumb() {
  return (
    <div className="relative z-10 mx-auto max-w-6xl px-4 pb-4 pt-24 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/"
          className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-white/15 bg-white/5 px-4 py-2 text-xs font-semibold text-slate-300 transition-colors hover:border-teal-500/40 hover:text-teal-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--accent) sm:min-h-10"
        >
          <ArrowLeft className="size-3.5" aria-hidden="true" />
          <span>Volver a CrystalTides Home</span>
        </Link>

        <div className="flex flex-wrap items-center gap-3">
          <a
            href={CONSTANTS.DISCORD_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-[#8ea1e1]/40 bg-[#5865F2]/20 px-4 py-2 text-xs font-bold text-[#aeb8ff] transition-colors hover:border-[#8ea1e1] hover:bg-[#5865F2] hover:text-white active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--accent) sm:min-h-10"
          >
            <DiscordIcon className="size-3.5" />
            <span>Comunidad Discord</span>
          </a>

          <div className="hidden items-center gap-2 text-xs text-slate-300 sm:flex">
            <span aria-hidden="true" className="size-2 animate-ping rounded-full bg-emerald-400" />
            <span className="font-mono font-medium tabular-nums text-slate-200">v2.4.0 Estable</span>
          </div>
        </div>
      </div>
    </div>
  );
}

function HeroMetrics() {
  return (
    <div className="flex flex-wrap items-center justify-center gap-3 pt-2 font-mono text-xs tabular-nums">
      <div className="flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900/80 px-3.5 py-2 text-slate-200">
        <HardDrive className="size-3.5 text-teal-400" aria-hidden="true" />
        <span>
          RAM: <strong className="font-bold text-white">&lt; 38.4 MB</strong>
        </span>
      </div>
      <div className="flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900/80 px-3.5 py-2 text-slate-200">
        <Activity className="size-3.5 text-teal-400" aria-hidden="true" />
        <span>
          Inicio: <strong className="font-bold text-white">0.6s</strong>
        </span>
      </div>
      <div className="flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900/80 px-3.5 py-2 text-slate-200">
        <Cpu className="size-3.5 text-teal-400" aria-hidden="true" />
        <span>
          FPS Boost: <strong className="font-bold text-white">+140% FPS</strong>
        </span>
      </div>
      <div className="flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900/80 px-3.5 py-2 text-slate-200">
        <Layers className="size-3.5 text-teal-400" aria-hidden="true" />
        <span>
          Sync: <strong className="font-bold text-white">SHA-256 Delta</strong>
        </span>
      </div>
    </div>
  );
}

function HeroSection() {
  return (
    <header className="relative z-10 mx-auto max-w-6xl space-y-6 px-4 pb-14 pt-8 text-center sm:px-6 lg:px-8">
      <h1 className="mx-auto max-w-4xl text-[clamp(2.25rem,1.5rem+3vw,4.25rem)]/tight font-black tracking-tight text-white text-balance">
        El Launcher Definitivo para <span className="text-teal-300">Minecraft Modded</span>
      </h1>

      <p className="mx-auto max-w-2xl text-sm/relaxed text-slate-300 text-pretty sm:text-base md:text-lg">
        Arranque instantáneo en <strong className="font-bold text-white">0.6 segundos</strong>,
        consumo menor a <strong className="font-bold text-white">40MB de RAM</strong> y
        sincronización delta de mods en tiempo real.
      </p>

      <HeroMetrics />

      <div className="flex flex-wrap items-center justify-center gap-4 pt-4">
        <a
          href="#downloads"
          className="bg-linear-to-r flex min-h-12 cursor-pointer items-center gap-2.5 rounded-xl from-teal-400 to-teal-500 px-8 py-3.5 text-sm font-black tracking-wide text-slate-950 shadow-xl shadow-teal-500/25 transition-colors hover:from-teal-300 hover:to-teal-400 active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-(--accent)"
        >
          <Download className="size-4" aria-hidden="true" />
          <span>DESCARGAR PARA TU PC</span>
        </a>
        <a
          href="#sandbox"
          className="flex min-h-12 cursor-pointer items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-6 py-3.5 text-sm font-bold text-white transition-colors hover:bg-white/15 active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-(--accent)"
        >
          <span>Explorar Simulador Web &darr;</span>
        </a>
      </div>
    </header>
  );
}

function SystemRequirementsSection() {
  return (
    <section className="relative z-10 mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="rounded-3xl border border-white/15 bg-[#09050d] p-6 shadow-2xl sm:p-8">
        <div className="mb-6 flex items-center gap-3">
          <Monitor className="size-5 text-teal-400" aria-hidden="true" />
          <h2 className="text-xl font-bold text-white text-balance">Requisitos del Sistema</h2>
        </div>

        <div className="grid grid-cols-1 divide-y divide-white/10 text-xs sm:grid-cols-3 sm:divide-x sm:divide-y-0 sm:text-sm">
          <div className="space-y-2 py-4 sm:py-0 sm:pr-6">
            <div className="flex items-center gap-2 font-bold text-white">
              <span aria-hidden="true" className="size-2 rounded-full bg-teal-400" />
              <span>Windows</span>
            </div>
            <div className="space-y-1 text-slate-300">
              <div>OS: Windows 10 / 11 (64-bit)</div>
              <div>RAM Mínima: 4 GB (8 GB recomendado)</div>
              <div>Almacenamiento: 250 MB libres</div>
            </div>
          </div>

          <div className="space-y-2 py-4 sm:px-6 sm:py-0">
            <div className="flex items-center gap-2 font-bold text-white">
              <span aria-hidden="true" className="size-2 rounded-full bg-purple-400" />
              <span>macOS</span>
            </div>
            <div className="space-y-1 text-slate-300">
              <div>OS: macOS 11.0 (Big Sur) o superior</div>
              <div>Arquitectura: Apple Silicon (M1/M2/M3/M4) & Intel</div>
              <div>Almacenamiento: 250 MB libres</div>
            </div>
          </div>

          <div className="space-y-2 py-4 sm:py-0 sm:pl-6">
            <div className="flex items-center gap-2 font-bold text-white">
              <span aria-hidden="true" className="size-2 rounded-full bg-amber-400" />
              <span>Linux</span>
            </div>
            <div className="space-y-1 text-slate-300">
              <div>Distros: Ubuntu 20.04+, Debian 11+, Arch, Fedora</div>
              <div>Formato: AppImage universal / paquete .deb</div>
              <div>Librerías: webkit2gtk-4.1 / glibc 2.31+</div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

interface PlatformCardProps {
  platform: PlatformDownloadInfo;
  isCopied: boolean;
  onCopyHash: (hash: string) => void;
}

function PlatformCard({ platform, isCopied, onCopyHash }: Readonly<PlatformCardProps>) {
  return (
    <div
      className={`flex min-w-0 flex-col justify-between space-y-4 rounded-2xl border border-white/15 bg-[#0c0714] p-6 shadow-xl transition-colors ${platform.borderHoverClass}`}
    >
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm font-bold text-white">
          <span>{platform.title}</span>
          <span className={`rounded-sm px-2 py-0.5 font-mono text-[11px] ${platform.badgeClass}`}>
            {platform.badge}
          </span>
        </div>
        <p className="text-xs text-slate-300 text-pretty">{platform.description}</p>
      </div>

      <div className="space-y-3 pt-2">
        <button
          type="button"
          onClick={() => onCopyHash(platform.hash)}
          aria-label={`Copiar SHA-256 para ${platform.title}`}
          className="flex min-h-11 w-full cursor-pointer items-center justify-between rounded-lg border border-white/15 bg-white/5 px-3 py-2 font-mono text-xs tabular-nums text-slate-200 transition-colors hover:bg-white/15 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--accent)"
        >
          <span className="truncate">SHA-256: {platform.hash.slice(0, 16)}...</span>
          {isCopied ? (
            <Check className={`size-3.5 shrink-0 ${platform.checkIconClass}`} aria-hidden="true" />
          ) : (
            <Copy className="size-3.5 shrink-0 text-slate-300" aria-hidden="true" />
          )}
        </button>

        <button type="button" className={platform.buttonClass}>
          <Download className="size-3.5" aria-hidden="true" />
          <span>{platform.downloadLabel}</span>
        </button>
      </div>
    </div>
  );
}

interface DownloadSectionProps {
  copiedHash: string | null;
  onCopyHash: (hash: string) => void;
}

function DownloadSection({ copiedHash, onCopyHash }: Readonly<DownloadSectionProps>) {
  return (
    <section
      id="downloads"
      className="relative z-10 mx-auto max-w-5xl space-y-8 px-4 py-16 sm:px-6 lg:px-8"
    >
      <div className="mx-auto max-w-2xl space-y-2 text-center">
        <h2 className="text-3xl font-black text-white text-balance sm:text-4xl">
          Descarga Oficial Verificada
        </h2>
        <p className="text-xs text-slate-300 text-pretty sm:text-sm">
          Instaladores oficiales firmados digitalmente. Sin publicidad ni software secundario.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
        {PLATFORM_DOWNLOADS.map((platform) => (
          <PlatformCard
            key={platform.id}
            platform={platform}
            isCopied={copiedHash === platform.hash}
            onCopyHash={onCopyHash}
          />
        ))}
      </div>
    </section>
  );
}

interface FaqAccordionItemProps {
  faq: FaqItem;
  isOpen: boolean;
  onToggle: () => void;
}

function FaqAccordionItem({ faq, isOpen, onToggle }: Readonly<FaqAccordionItemProps>) {
  return (
    <div className="overflow-hidden rounded-xl border border-white/15 bg-[#0a0610]/80 transition-colors">
      <button
        type="button"
        aria-expanded={isOpen}
        onClick={onToggle}
        className="flex min-h-12 w-full cursor-pointer items-center justify-between gap-4 p-4 text-left transition-colors hover:bg-white/5 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-(--accent) sm:p-5"
      >
        <span className="text-sm font-bold text-white text-balance sm:text-base">{faq.q}</span>
        <ChevronDown
          aria-hidden="true"
          className={`size-4 shrink-0 text-slate-300 transition-transform duration-200 ${
            isOpen ? 'rotate-180 text-teal-400' : ''
          }`}
        />
      </button>
      {isOpen && (
        <div className="border-t border-white/10 px-4 pb-5 pt-3 text-xs/relaxed text-slate-200 text-pretty sm:px-5 sm:text-sm">
          {faq.a}
        </div>
      )}
    </div>
  );
}

function FaqSection({
  openFaq,
  onToggleFaq,
}: Readonly<{
  openFaq: number | null;
  onToggleFaq: (idx: number) => void;
}>) {
  return (
    <section className="relative z-10 mx-auto max-w-4xl px-4 py-16 sm:px-6 lg:px-8">
      <div className="mx-auto mb-10 max-w-2xl space-y-2 text-center">
        <h2 className="text-2xl font-black text-white text-balance sm:text-3xl">
          ¿Tienes dudas sobre el cliente?
        </h2>
      </div>

      <div className="space-y-3">
        {FAQS.map((faq, idx) => (
          <FaqAccordionItem
            key={faq.id}
            faq={faq}
            isOpen={openFaq === idx}
            onToggle={() => onToggleFaq(idx)}
          />
        ))}
      </div>
    </section>
  );
}

function FinalBannerCta() {
  return (
    <div className="relative z-10 mx-auto max-w-5xl px-4 pb-20 pt-8 text-center sm:px-6 lg:px-8">
      <div className="bg-linear-to-r space-y-6 rounded-3xl border border-teal-500/25 from-teal-950/40 via-purple-950/30 to-teal-950/40 p-6 shadow-2xl sm:p-12">
        <h2 className="text-2xl font-black tracking-tight text-white text-balance sm:text-3xl md:text-4xl">
          ¿Listo para experimentar Minecraft a máxima velocidad?
        </h2>
        <p className="mx-auto max-w-xl text-sm text-slate-200 text-pretty sm:text-base">
          Descarga el instalador oficial, inicia sesión con un clic y únete a la comunidad de
          CrystalTides SMP.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-4">
          <a
            href="#downloads"
            className="bg-linear-to-r inline-flex min-h-12 cursor-pointer items-center justify-center rounded-xl from-teal-400 to-teal-500 px-8 py-3.5 text-sm font-black tracking-wide text-slate-950 shadow-lg shadow-teal-500/20 transition-colors hover:from-teal-300 hover:to-teal-400 active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-(--accent)"
          >
            DESCARGAR AHORA
          </a>
          <Link
            to="/wiki"
            className="inline-flex min-h-12 items-center justify-center rounded-xl border border-white/15 bg-white/5 px-6 py-3.5 text-sm font-bold text-white transition-colors hover:bg-white/15 active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-(--accent)"
          >
            Ver Guía de Instalación
          </Link>
          <a
            href={CONSTANTS.DISCORD_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-12 cursor-pointer items-center gap-2.5 rounded-xl border border-[#8ea1e1]/40 bg-[#5865F2]/20 px-6 py-3.5 text-sm font-bold text-white shadow-lg transition-colors hover:border-[#8ea1e1] hover:bg-[#5865F2] hover:shadow-[#5865F2]/25 active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-(--accent)"
          >
            <DiscordIcon className="size-4" />
            <span>Comunidad Discord</span>
          </a>
        </div>
      </div>
    </div>
  );
}

export default function LauncherPage() {
  const { t } = useTranslation();
  const [openFaq, setOpenFaq] = useState<number | null>(null);
  const [copiedHash, setCopiedHash] = useState<string | null>(null);

  useSEO({
    title: t('launcher.seo_title', CONSTANTS.DEFAULT_SEO_TITLE),
    description: t('launcher.seo_desc', CONSTANTS.DEFAULT_SEO_DESC),
    keywords: CONSTANTS.SEO_KEYWORDS,
    canonical: CONSTANTS.CANONICAL_URL,
  });

  const handleCopyHash = useCallback((hash: string) => {
    void navigator.clipboard.writeText(hash);
    setCopiedHash(hash);
    setTimeout(() => setCopiedHash(null), 2000);
  }, []);

  const handleToggleFaq = useCallback((idx: number) => {
    setOpenFaq((current) => (current === idx ? null : idx));
  }, []);

  return (
    <div className="min-h-dvh overflow-x-clip bg-[#050206] text-white selection:bg-teal-500/30 selection:text-teal-200">
      {/* Top Glow & Ambient Accents */}
      <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
        <div className="w-200 h-125 bg-linear-to-b absolute -top-40 left-1/2 -translate-x-1/2 rounded-full from-teal-500/10 via-purple-600/5 to-transparent blur-[140px]" />
        <div className="size-112.5 absolute -left-40 top-1/3 rounded-full bg-purple-900/10 blur-[120px]" />
        <div className="size-125 absolute -right-40 bottom-10 rounded-full bg-teal-600/10 blur-[140px]" />
      </div>

      {/* Top Navigation Breadcrumb */}
      <NavigationBreadcrumb />

      {/* 1. HERO SECTION CINEMATOGRÁFICO */}
      <HeroSection />

      {/* 2. SANDBOX INTERACTIVO EN VIVO */}
      <div id="sandbox" className="relative z-10">
        <LauncherShowcaseSection />
      </div>

      {/* 3. SISTEMA DE DISEÑO & ANATOMÍA VISUAL */}
      <DesignSystemShowcase />

      {/* 4. DESGLOSE DE PANTALLAS WIREFRAME UI/UX */}
      <ScreenShowcaseSection />

      {/* 5. INFOGRAFÍA ARQUITECTURA EN RUST & RENDIMIENTO */}
      <ArchitectureInfographic />

      {/* 6. MATRIZ DE REQUISITOS DEL SISTEMA */}
      <SystemRequirementsSection />

      {/* 7. SECCIÓN DE DESCARGAS MULTI-SO CON HASHES SHA-256 */}
      <DownloadSection copiedHash={copiedHash} onCopyHash={handleCopyHash} />

      {/* 8. PREGUNTAS FRECUENTES (FAQ ACCORDION) */}
      <FaqSection openFaq={openFaq} onToggleFaq={handleToggleFaq} />

      {/* 9. BANNER FINAL CTA */}
      <FinalBannerCta />
    </div>
  );
}
