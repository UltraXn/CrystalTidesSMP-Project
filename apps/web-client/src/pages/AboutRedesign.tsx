import { useState } from 'react';
import { m as motion } from 'framer-motion';
import { Zap, Download, ChevronRight, ShieldCheck } from 'lucide-react';
import { MainLayout } from '../components/Launcher/MainLayout';
import { AuthProvider } from '../components/Launcher/mockLauncherState';

/* ------------------------------------------
   CONSTANTS & CONFIGURATION
   ------------------------------------------ */
type BenchmarkMetric = 'ram' | 'startup' | 'fps';
type OperatingSystem = 'windows' | 'mac' | 'linux';

interface FaqItem {
  readonly q: string;
  readonly a: string;
}

interface BenchmarkMetricData {
  readonly label: string;
  readonly activeClass: string;
  readonly crystalTides: { readonly value: string; readonly width: string };
  readonly mojang: { readonly value: string; readonly width: string };
  readonly thirdParty: { readonly value: string; readonly width: string };
}

interface OsDetails {
  readonly tabLabel: string;
  readonly title: string;
  readonly specs: string;
  readonly downloadUrl: string;
  readonly activeClass: string;
}

const FAQ_ITEMS: readonly FaqItem[] = [
  {
    q: '¿Necesito una cuenta oficial de Minecraft para usar el launcher?',
    a: 'Sí, el launcher oficial de CrystalTides se autentica directamente con los servidores de Microsoft usando OAuth 2.0 cifrado. Tu contraseña nunca toca nuestros servidores.',
  },
  {
    q: '¿Cómo funciona la sincronización automática de mods?',
    a: 'El cliente incluye un motor en Rust que calcula los hashes SHA-256 de tu carpeta de mods. Si el servidor actualiza un mod o añade uno nuevo, el launcher solo descarga los diffs necesarios en milisegundos.',
  },
  {
    q: '¿El launcher es compatible con shaders y paquetes de texturas?',
    a: '¡Totalmente! El modpack oficial integra Sodium, Iris Shaders y la API de recursos de Fabric. Puedes arrastrar tus shaders favoritos directamente a la interfaz.',
  },
  {
    q: '¿Por qué el launcher consume menos de 40MB de RAM?',
    a: 'A diferencia de launchers antiguos basados en Electron o Java swing, el nuevo launcher de CrystalTides está construido sobre Tauri + WebView2 nativo y Rust, eliminando el consumo innecesario de memoria.',
  },
] as const;

const BENCHMARK_METRICS: Record<BenchmarkMetric, BenchmarkMetricData> = {
  ram: {
    label: 'Uso de RAM (MB)',
    activeClass: 'bg-cyan-500 text-black',
    crystalTides: { value: '38.4 MB (Mínimo Extremo)', width: '10%' },
    mojang: { value: '480 MB', width: '90%' },
    thirdParty: { value: '320 MB', width: '65%' },
  },
  startup: {
    label: 'Arranque (Seg)',
    activeClass: 'bg-emerald-500 text-black',
    crystalTides: { value: '0.6s (Instantáneo)', width: '8%' },
    mojang: { value: '8.2s', width: '85%' },
    thirdParty: { value: '4.5s', width: '50%' },
  },
  fps: {
    label: 'Ganancia FPS (%)',
    activeClass: 'bg-purple-500 text-white',
    crystalTides: { value: '+140% FPS (Optimizado)', width: '95%' },
    mojang: { value: '0% (Base)', width: '20%' },
    thirdParty: { value: '+45% FPS', width: '45%' },
  },
} as const;

const OS_INSTALLER_OPTIONS: Record<OperatingSystem, OsDetails> = {
  windows: {
    tabLabel: 'Windows (10/11)',
    title: 'Instalador para Windows 64-bit',
    specs: 'Versión 2.4.0 • Formato .msi / .exe • 18.5 MB',
    downloadUrl: '/downloads/CrystalTides-Launcher-Setup.msi',
    activeClass: 'bg-cyan-500 text-black shadow-lg shadow-cyan-500/25',
  },
  mac: {
    tabLabel: 'macOS (DMG)',
    title: 'Universal Binary macOS (M1/M2/M3 & Intel)',
    specs: 'Versión 2.4.0 • Formato .dmg • 22.1 MB',
    downloadUrl: '/downloads/CrystalTides-Launcher-macOS.dmg',
    activeClass: 'bg-purple-500 text-white shadow-lg shadow-purple-500/25',
  },
  linux: {
    tabLabel: 'Linux (AppImage)',
    title: 'Portable AppImage para Linux',
    specs: 'Versión 2.4.0 • Formato .AppImage • 24.8 MB',
    downloadUrl: '/downloads/CrystalTides-Launcher-Linux.AppImage',
    activeClass: 'bg-emerald-500 text-black shadow-lg shadow-emerald-500/25',
  },
} as const;

const SHA256_HASHES = {
  windows: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
  mac: 'a8f5f167f44f4964e6c998dee827110cdeep68f9b940026e6e232924157d6205',
} as const;

const INACTIVE_TAB_CLASS = 'text-slate-300 hover:bg-white/10 hover:text-white';
const INACTIVE_OS_CLASS = 'border border-white/15 bg-white/5 text-slate-200 hover:bg-white/15 hover:text-white';

/* ------------------------------------------
   HERO SECTION
   ------------------------------------------ */
const HeroSection = () => (
  <header className="mx-auto max-w-4xl space-y-6 text-center">
    <h1 className="text-[clamp(2rem,1.25rem+3vw,3.75rem)]/tight font-black tracking-tight text-white text-balance">
      El Launcher de Próxima Generación para{' '}
      <span className="text-cyan-300">CrystalTidesSMP</span>
    </h1>

    <p className="mx-auto max-w-3xl text-base/relaxed text-slate-300 text-pretty md:text-xl">
      Arranque instantáneo, +140% rendimiento de FPS, sincronización inteligente de mods en tiempo
      real y el radar de maestrías integrado en tu escritorio.
    </p>
  </header>
);

/* ------------------------------------------
   LAUNCHER PREVIEW CONTAINER
   ------------------------------------------ */
const LauncherShowcasePreview = () => (
  <div className="relative mx-auto min-h-[34rem] w-full max-w-6xl overflow-hidden rounded-3xl border border-cyan-500/30 bg-slate-950/90 text-left shadow-[0_0_60px_rgba(6,182,212,0.2)] backdrop-blur-2xl md:h-205">
    <AuthProvider>
      <MainLayout />
    </AuthProvider>
  </div>
);

/* ------------------------------------------
   BENCHMARK SECTION COMPONENTS
   ------------------------------------------ */
interface BenchmarkBarRowProps {
  readonly label: string;
  readonly value: string;
  readonly width: string;
  readonly barClass: string;
  readonly containerBorderClass: string;
  readonly labelColorClass: string;
  readonly isPrimary?: boolean;
}

const BenchmarkBarRow = ({
  label,
  value,
  width,
  barClass,
  containerBorderClass,
  labelColorClass,
  isPrimary = false,
}: BenchmarkBarRowProps) => (
  <div className="space-y-2">
    <div className={`flex flex-wrap justify-between gap-2 text-xs font-bold ${labelColorClass}`}>
      <span className="flex items-center gap-1.5">
        {isPrimary && <Zap className="size-3.5 shrink-0" aria-hidden="true" />}
        {label}
      </span>
      <span className={`font-mono tabular-nums ${isPrimary ? 'text-cyan-300' : ''}`}>{value}</span>
    </div>
    <div
      className={`h-4 w-full overflow-hidden rounded-full border ${containerBorderClass} bg-slate-900 p-0.5`}
    >
      <div
        className={`h-full rounded-full transition-[width] duration-500 ${barClass}`}
        style={{ width }}
      />
    </div>
  </div>
);

const BenchmarkSection = () => {
  const [benchmarkMetric, setBenchmarkMetric] = useState<BenchmarkMetric>('ram');
  const metricData = BENCHMARK_METRICS[benchmarkMetric];
  const metricKeys: readonly BenchmarkMetric[] = ['ram', 'startup', 'fps'];

  return (
    <div className="mx-auto max-w-5xl space-y-8 rounded-3xl border border-white/15 bg-slate-950/70 p-6 backdrop-blur-xl sm:p-8 md:p-12">
      <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-2xl font-black text-white text-balance md:text-3xl">
            ¿Por qué cambiar al nuevo launcher?
          </h2>
        </div>

        <div
          role="group"
          aria-label="Métricas de rendimiento"
          className="flex flex-wrap gap-1.5 rounded-xl border border-white/15 bg-black/60 p-1 text-xs font-bold"
        >
          {metricKeys.map((key) => {
            const isSelected = benchmarkMetric === key;
            const data = BENCHMARK_METRICS[key];
            return (
              <button
                key={key}
                aria-label={`Seleccionar métrica de ${data.label}`}
                aria-pressed={isSelected}
                type="button"
                onClick={() => setBenchmarkMetric(key)}
                className={`min-h-11 cursor-pointer rounded-lg px-3.5 py-2 transition-colors active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--accent) sm:min-h-10 ${
                  isSelected ? data.activeClass : INACTIVE_TAB_CLASS
                }`}
              >
                {data.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="space-y-5">
        <BenchmarkBarRow
          isPrimary
          label="CrystalTides Launcher (Tauri + Rust)"
          value={metricData.crystalTides.value}
          width={metricData.crystalTides.width}
          labelColorClass="text-cyan-300"
          containerBorderClass="border-cyan-500/30"
          barClass="bg-linear-to-r from-cyan-500 to-emerald-400"
        />

        <BenchmarkBarRow
          label="Launcher Oficial de Mojang (Electron/Java)"
          value={metricData.mojang.value}
          width={metricData.mojang.width}
          labelColorClass="text-slate-300"
          containerBorderClass="border-white/15"
          barClass="bg-slate-500"
        />

        <BenchmarkBarRow
          label="Otros Launchers Secundarios (Feather/Lunar)"
          value={metricData.thirdParty.value}
          width={metricData.thirdParty.width}
          labelColorClass="text-slate-300"
          containerBorderClass="border-white/15"
          barClass="bg-slate-600"
        />
      </div>
    </div>
  );
};

/* ------------------------------------------
   MULTI-OS INSTALLER SECTION
   ------------------------------------------ */
interface SecurityChecksumDrawerProps {
  readonly showChecksum: boolean;
  readonly onToggle: () => void;
}

const SecurityChecksumDrawer = ({
  showChecksum,
  onToggle,
}: Readonly<SecurityChecksumDrawerProps>) => (
  <div className="space-y-3">
    <button
      aria-label="Alternar verificación de hashes de seguridad"
      aria-expanded={showChecksum}
      type="button"
      onClick={onToggle}
      className="inline-flex min-h-11 cursor-pointer items-center rounded-lg px-3 py-2 font-mono text-xs text-slate-300 underline transition-colors hover:text-cyan-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--accent)"
    >
      {showChecksum ? 'Ocultar Hashes SHA-256 de Seguridad' : 'Ver Hashes SHA-256 de Verificación'}
    </button>

    {showChecksum && (
      <motion.div
        initial={{ opacity: 0, y: -8 }}
        animate={{ opacity: 1, y: 0 }}
        className="mx-auto max-w-xl space-y-1.5 break-all rounded-xl border border-white/15 bg-black/65 p-4 text-left font-mono text-xs text-slate-200"
      >
        <p>
          <span className="text-cyan-300">Windows (.msi):</span> {SHA256_HASHES.windows}
        </p>
        <p>
          <span className="text-purple-300">macOS (.dmg):</span> {SHA256_HASHES.mac}
        </p>
      </motion.div>
    )}

    <div className="flex flex-wrap items-center justify-center gap-2 pt-2 text-xs font-semibold text-emerald-300">
      <ShieldCheck className="size-4 shrink-0 text-emerald-400" aria-hidden="true" />
      <span>Archivos verificados contra malware • Firmados digitalmente • 100% Gratuito</span>
    </div>
  </div>
);

const InstallerSection = () => {
  const [activeOs, setActiveOs] = useState<OperatingSystem>('windows');
  const [showChecksum, setShowChecksum] = useState(false);
  const currentOs = OS_INSTALLER_OPTIONS[activeOs];
  const osKeys: readonly OperatingSystem[] = ['windows', 'mac', 'linux'];

  return (
    <div className="bg-linear-to-r relative mx-auto max-w-5xl space-y-8 overflow-hidden rounded-3xl border border-white/15 from-cyan-950/40 via-slate-900/90 to-purple-950/40 p-6 text-center shadow-2xl sm:p-8 md:p-12">
      <div className="space-y-3">
        <h2 className="text-3xl font-black tracking-tight text-white text-balance md:text-4xl">
          Consigue el Instalador Oficial para tu Sistema
        </h2>
        <p className="mx-auto max-w-xl text-sm text-slate-300 text-pretty">
          Compatible con Windows 10/11, macOS (Apple Silicon M1/M2/M3 & Intel) y distribuciones
          Linux.
        </p>
      </div>

      <div
        role="group"
        aria-label="Seleccionar sistema operativo"
        className="flex flex-wrap justify-center gap-3"
      >
        {osKeys.map((osKey) => {
          const item = OS_INSTALLER_OPTIONS[osKey];
          const isSelected = activeOs === osKey;
          return (
            <button
              key={osKey}
              type="button"
              aria-pressed={isSelected}
              onClick={() => setActiveOs(osKey)}
              className={`inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-2xl px-6 py-3 text-xs font-bold transition-colors active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--accent) ${
                isSelected ? item.activeClass : INACTIVE_OS_CLASS
              }`}
            >
              <span>{item.tabLabel}</span>
            </button>
          );
        })}
      </div>

      <div className="mx-auto flex max-w-2xl flex-col items-center justify-between gap-6 border-y border-white/10 py-6 text-left sm:flex-row">
        <div className="space-y-1 text-center sm:text-left">
          <h3 className="text-lg font-bold text-white text-balance">{currentOs.title}</h3>
          <p className="text-xs text-slate-300 tabular-nums">{currentOs.specs}</p>
        </div>

        <a
          href={currentOs.downloadUrl}
          className="inline-flex min-h-11 shrink-0 cursor-pointer items-center gap-2.5 rounded-xl bg-cyan-400 px-8 py-3.5 text-xs font-black uppercase tracking-wider text-black shadow-lg shadow-cyan-500/20 transition-colors hover:bg-cyan-300 active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-(--accent)"
        >
          <Download className="size-4" aria-hidden="true" /> DESCARGAR AHORA
        </a>
      </div>

      <SecurityChecksumDrawer
        showChecksum={showChecksum}
        onToggle={() => setShowChecksum((prev) => !prev)}
      />
    </div>
  );
};

/* ------------------------------------------
   FAQ SECTION
   ------------------------------------------ */
interface FaqItemRowProps {
  readonly item: FaqItem;
  readonly isOpen: boolean;
  readonly onToggle: () => void;
}

const FaqItemRow = ({ item, isOpen, onToggle }: Readonly<FaqItemRowProps>) => (
  <div className="overflow-hidden rounded-2xl border border-white/15 bg-slate-950/60">
    <button
      aria-label={`Pregunta: ${item.q}`}
      aria-expanded={isOpen}
      type="button"
      onClick={onToggle}
      className="flex min-h-12 w-full cursor-pointer items-center justify-between gap-4 p-5 text-left text-sm font-bold text-white transition-colors hover:bg-white/5 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-(--accent) md:text-base"
    >
      <span className="text-balance">{item.q}</span>
      <ChevronRight
        aria-hidden="true"
        className={`size-5 shrink-0 text-cyan-400 transition-transform duration-300 ${
          isOpen ? 'rotate-90' : ''
        }`}
      />
    </button>

    {isOpen && (
      <div className="border-t border-white/10 bg-black/30 p-5 text-xs/relaxed text-slate-200 text-pretty md:text-sm">
        {item.a}
      </div>
    )}
  </div>
);

const FaqSection = () => {
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const toggleFaq = (idx: number) => {
    setOpenFaq((current) => (current === idx ? null : idx));
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="space-y-2 text-center">
        <h2 className="text-2xl font-black text-white text-balance md:text-3xl">
          Todo lo que necesitas saber
        </h2>
      </div>

      <div className="space-y-3">
        {FAQ_ITEMS.map((item, idx) => (
          <FaqItemRow
            key={item.q}
            item={item}
            isOpen={openFaq === idx}
            onToggle={() => toggleFaq(idx)}
          />
        ))}
      </div>
    </div>
  );
};

/* ------------------------------------------
   OPTION 5: NUEVO LAUNCHER CRYSTALTIDESSMP
   ------------------------------------------ */
const OptionLauncherShowcase = () => {
  return (
    <div className="animate-fade-in min-w-0 space-y-16 px-4 pb-20 pt-28 sm:px-6 sm:pt-32 lg:px-8">
      <HeroSection />
      <LauncherShowcasePreview />
      <BenchmarkSection />
      <InstallerSection />
      <FaqSection />
    </div>
  );
};

export default OptionLauncherShowcase;
