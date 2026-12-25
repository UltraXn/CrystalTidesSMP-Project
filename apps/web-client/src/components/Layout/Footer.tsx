import { ArrowUp } from 'lucide-react';
import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { useState, useEffect } from 'react';
import { PAGE_WIDTH } from './pageStyles';

const scrollToTop = () => {
  window.scrollTo({
    top: 0,
    behavior: 'smooth',
  });
};

export default function Footer() {
  const { t } = useTranslation();
  const [showScrollBtn, setShowScrollBtn] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setShowScrollBtn(window.scrollY > 300);
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  return (
    <footer className="relative w-full overflow-hidden border-t border-white/10 bg-[#050505] pb-16 pt-24">
      <div className={`${PAGE_WIDTH} relative z-10 mb-24 grid grid-cols-1 gap-20 lg:grid-cols-2`}>
        <div className="flex flex-col items-start gap-8 text-left">
          <Link
            to="/"
            onClick={scrollToTop}
            aria-label="CrystalTides SMP"
            className="group flex min-h-11 items-center gap-3 no-underline md:gap-4"
          >
            <img
              src="/images/ui/logo.webp"
              alt="CrystalTides Logo"
              className="size-12 object-contain md:size-14"
            />
            <span className="relative flex items-center text-2xl font-extrabold tracking-tight md:text-3xl">
              CrystalTides
              <span className="ml-2 text-sm text-gray-300 md:text-base">SMP</span>
            </span>
          </Link>
          <p className="max-w-md text-lg/relaxed font-medium text-gray-300">{t('footer.slogan')}</p>
        </div>

        <div className="grid grid-cols-1 gap-16 text-left sm:grid-cols-2">
          <div className="flex flex-col gap-5">
            <h2 className="text-base font-bold text-white">{t('footer.server')}</h2>
            <ul className="flex list-none flex-col gap-1.5">
              <li>
                <Link
                  to="/rules"
                  className="inline-flex min-h-10 items-center text-gray-300 transition-colors duration-200 hover:text-white"
                >
                  {t('footer.rules')}
                </Link>
              </li>
              <li>
                <Link
                  to="/map"
                  className="inline-flex min-h-10 items-center text-gray-300 transition-colors duration-200 hover:text-white"
                >
                  {t('footer.online_map')}
                </Link>
              </li>
              <li>
                <Link
                  to="/rankings"
                  className="inline-flex min-h-10 items-center text-gray-300 transition-colors duration-200 hover:text-white"
                >
                  {t('footer.rankings', 'Rankings Globales')}
                </Link>
              </li>
              <li>
                <Link
                  to="/vote"
                  className="inline-flex min-h-10 items-center text-gray-300 transition-colors duration-200 hover:text-white"
                >
                  {t('footer.vote', 'Votar por el Servidor')}
                </Link>
              </li>
              <li>
                <Link
                  to="/support"
                  className="inline-flex min-h-10 items-center text-gray-300 transition-colors duration-200 hover:text-white"
                >
                  {t('footer.support', 'Soporte')}
                </Link>
              </li>
              <li>
                <Link
                  to="/suggestions"
                  className="inline-flex min-h-10 items-center text-gray-300 transition-colors duration-200 hover:text-white"
                >
                  {t('footer.suggestions')}
                </Link>
              </li>
            </ul>
          </div>

          <div className="flex flex-col gap-5">
            <h2 className="text-base font-bold text-white">{t('footer.community')}</h2>
            <ul className="flex list-none flex-col gap-1.5">
              <li>
                <Link
                  to="/news"
                  className="inline-flex min-h-10 items-center text-gray-300 transition-colors duration-200 hover:text-white"
                >
                  {t('footer.news')}
                </Link>
              </li>
              <li>
                <Link
                  to="/contests"
                  className="inline-flex min-h-10 items-center text-gray-300 transition-colors duration-200 hover:text-white"
                >
                  {t('footer.events')}
                </Link>
              </li>
              <li>
                <Link
                  to="/stories"
                  className="inline-flex min-h-10 items-center text-gray-300 transition-colors duration-200 hover:text-white"
                >
                  {t('footer.stories')}
                </Link>
              </li>
              <li>
                <Link
                  to="/forum"
                  className="inline-flex min-h-10 items-center text-gray-300 transition-colors duration-200 hover:text-white"
                >
                  {t('footer.forum')}
                </Link>
              </li>
              <li>
                <a
                  href="https://discord.com/invite/TDmwYNnvyT"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-10 items-center text-[#8ea1e1] transition-colors duration-200 hover:text-white"
                >
                  {t('footer.discord', 'Discord Oficial')}
                </a>
              </li>
              <li>
                <Link
                  to="/donors"
                  className="text-(--accent) inline-flex min-h-10 items-center justify-start gap-3 font-bold transition-colors duration-200 hover:text-white"
                >
                  <img
                    src="https://storage.ko-fi.com/cdn/cup-border.png"
                    alt="Ko-Fi"
                    width={25}
                    height={20}
                    loading="lazy"
                    decoding="async"
                    className="h-5 w-auto object-contain"
                  />
                  {t('footer.donate')}
                </Link>
              </li>
            </ul>
          </div>
        </div>
      </div>

      <button
        type="button"
        aria-hidden={!showScrollBtn}
        tabIndex={showScrollBtn ? 0 : -1}
        className={`hover:bg-(--accent) fixed bottom-8 right-8 z-40 hidden size-14 cursor-pointer items-center justify-center rounded-2xl bg-white text-xl text-black shadow-2xl transition-[opacity,transform,background-color] duration-200 active:scale-[0.96] md:flex ${showScrollBtn ? 'translate-y-0 opacity-100' : 'pointer-events-none translate-y-10 opacity-0'}`}
        onClick={scrollToTop}
        aria-label={t('footer.aria_scroll_top', 'Volver arriba')}
      >
        <ArrowUp aria-hidden="true" />
      </button>

      <div className={PAGE_WIDTH}>
        <div className="flex flex-col items-center gap-8 border-t border-white/10 pt-16">
          <div className="flex flex-wrap justify-center gap-6 text-sm font-medium">
            <Link
              to="/policies/privacy"
              rel="privacy-policy"
              className="inline-flex min-h-11 items-center px-2 text-gray-300 transition-colors hover:text-white"
            >
              {t('footer.privacy', 'Privacidad')}
            </Link>
            <Link
              to="/policies/tos"
              rel="terms-of-service"
              className="inline-flex min-h-11 items-center px-2 text-gray-300 transition-colors hover:text-white"
            >
              {t('footer.tos', 'Términos')}
            </Link>
          </div>
          <div className="text-center">
            <p className="mb-3 text-sm text-gray-300">
              &copy; {new Date().getFullYear()} CrystalTides SMP. {t('footer.rights')}
            </p>
            <p className="mb-3 text-xs text-gray-400">{t('footer.cookie_note')}</p>
            <p lang="en" className="mx-auto max-w-3xl text-xs/relaxed text-gray-400">
              Not an official Minecraft product. Not approved by or associated with Mojang or
              Microsoft.
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
}
