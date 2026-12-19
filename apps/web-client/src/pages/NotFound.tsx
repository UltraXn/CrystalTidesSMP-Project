import { useEffect, useRef } from 'react';
import { Link } from 'react-router';
import { gsap } from 'gsap';
import { useTranslation } from 'react-i18next';
import { useSEO } from '../hooks/useSEO';

export default function NotFound() {
  const { t } = useTranslation();

  useSEO({
    title: '404 — Página no encontrada | CrystalTides SMP',
    description: 'La página que buscas no existe en CrystalTides SMP.',
    noindex: true,
  });
  const titleRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLDivElement>(null);
  const logoRef = useRef<HTMLImageElement>(null);
  const logoAnimRef = useRef<gsap.core.Tween | null>(null);

  useEffect(() => {
    const ctx = gsap.context(() => {
      if (titleRef.current) {
        gsap.to(titleRef.current, {
          y: 10,
          duration: 2,
          repeat: -1,
          yoyo: true,
          ease: 'sine.inOut',
        });
      }

      if (buttonRef.current) {
        gsap.fromTo(
          buttonRef.current,
          { scale: 0.8, opacity: 0 },
          {
            scale: 1,
            opacity: 1,
            duration: 1.0,
            ease: 'elastic.out(1, 0.75)',
            delay: 0.25,
          },
        );
      }
    });

    return () => {
      ctx.revert();
      logoAnimRef.current?.kill();
    };
  }, []);

  const handleLogoHover = () => {
    if (!logoRef.current) return;
    if (logoAnimRef.current) logoAnimRef.current.kill();

    logoAnimRef.current = gsap.to(logoRef.current, {
      y: -10,
      duration: 0.2,
      ease: 'power2.out',
      yoyo: true,
      repeat: 3,
    });
  };

  return (
    <div
      style={{
        minBlockSize: '80dvh',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        textAlign: 'center',
        paddingBlock: 'clamp(5.5rem, 8vw, 7rem) 2.5rem',
        paddingInline: 'clamp(1rem, 4vw, 2rem)',
      }}
    >
      <div
        ref={titleRef}
        style={{
          marginBlockEnd: '2rem',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
        }}
      >
        <button
          type="button"
          onClick={handleLogoHover}
          onMouseEnter={handleLogoHover}
          onFocus={handleLogoHover}
          aria-label="CrystalTides Logo"
          className="mb-4 inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-2xl border-0 bg-transparent p-1 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-(--accent)"
        >
          <img
            ref={logoRef}
            src="/images/ui/logo.webp"
            alt=""
            width={120}
            height={120}
            className="not-found-logo"
            style={{
              inlineSize: 'clamp(88px, 16vw, 120px)',
              blockSize: 'auto',
              filter: 'drop-shadow(0 0 10px rgba(15, 150, 156, 0.5))',
            }}
          />
        </button>
        <h1
          style={{
            fontSize: 'clamp(2.5rem, 1.75rem + 3.5vw, 4rem)',
            fontWeight: 800,
            lineHeight: 1,
            fontVariantNumeric: 'tabular-nums',
            textWrap: 'balance',
            marginBlockEnd: '0.5rem',
          }}
        >
          404
        </h1>
        <h2
          style={{
            fontSize: 'clamp(1.25rem, 1rem + 1.5vw, 2rem)',
            color: 'var(--muted)',
            textWrap: 'balance',
          }}
        >
          {t('not_found_page.title')}
        </h2>
      </div>

      <p
        style={{
          maxInlineSize: '55ch',
          color: 'var(--muted)',
          marginBlockEnd: '2.5rem',
          fontSize: 'clamp(0.975rem, 0.9rem + 0.35vw, 1.1rem)',
          lineHeight: 1.6,
          textWrap: 'pretty',
        }}
      >
        {t('not_found_page.description')}
      </p>

      <div ref={buttonRef}>
        <Link
          to="/"
          className="btn-donate-hero inline-flex min-h-11 items-center justify-center focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-(--accent)"
        >
          {t('not_found_page.button')}
        </Link>
      </div>
    </div>
  );
}
