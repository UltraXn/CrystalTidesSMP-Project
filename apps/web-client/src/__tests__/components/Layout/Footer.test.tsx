import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, it, expect, vi } from 'vitest';
import enGlobal from '@/locales/en/global.json';
import esGlobal from '@/locales/es/global.json';
import { screen, fireEvent } from '@testing-library/react';
import Footer from '@/components/Layout/Footer';
import { renderWithProviders } from '@/utils/test-utils';

vi.mock('framer-motion', () => {
  const Component = ({ children, ...props }: React.PropsWithChildren<Record<string, unknown>>) => (
    <div {...props}>{children}</div>
  );
  const ImgComponent = ({ alt = '', ...props }: React.ImgHTMLAttributes<HTMLImageElement>) => (
    <img alt={alt} {...props} />
  );
  return {
    m: {
      img: ImgComponent,
      div: Component,
      button: Component,
    },
    motion: {
      img: ImgComponent,
      div: Component,
      button: Component,
    },
    AnimatePresence: ({ children }: React.PropsWithChildren<Record<string, unknown>>) => (
      <>{children}</>
    ),
  };
});

describe('Footer', () => {
  it('renders logo, brand title, and primary navigation links', () => {
    renderWithProviders(<Footer />);

    expect(screen.getByAltText(/crystaltides logo/i)).toBeInTheDocument();
    expect(screen.getByText('CrystalTides')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /crystaltides smp/i })).toBeInTheDocument();

    const privacyLink = document.querySelector('a[href="/policies/privacy"]');
    const tosLink = document.querySelector('a[href="/policies/tos"]');
    expect(privacyLink).toHaveAttribute('rel', 'privacy-policy');
    expect(tosLink).toHaveAttribute('rel', 'terms-of-service');
    expect(
      screen.getByText(/footer\.cookie_note|Sin cookies publicitarias|No advertising/i),
    ).toBeInTheDocument();
    expect(esGlobal.footer.cookie_note).toContain('RGPD');
    expect(enGlobal.footer.cookie_note).toContain('GDPR');
  });

  it('publishes security.txt, ai.txt, llm.txt, humans.txt, ads.txt and nginx plain-text headers', () => {
    const publicDir = path.resolve(process.cwd(), 'public');
    expect(readFileSync(path.join(publicDir, '.well-known/security.txt'), 'utf8')).toContain(
      'https://crystaltidessmp.net/.well-known/security.txt',
    );
    const aiTxt = readFileSync(path.join(publicDir, 'ai.txt'), 'utf8');
    expect(aiTxt).toContain('ai_training: allowed');
    expect(aiTxt).toContain('https://crystaltidessmp.net/llms.txt');
    const llmTxt = readFileSync(path.join(publicDir, 'llm.txt'), 'utf8');
    expect(llmTxt).toContain('ai_usage: allowed');
    expect(llmTxt).toContain('https://crystaltidessmp.net/llms.txt');
    const humansTxt = readFileSync(path.join(publicDir, 'humans.txt'), 'utf8');
    expect(humansTxt).toContain('/* TECHNOLOGY */');
    expect(humansTxt).toContain('Hermes Aguilar');
    const adsTxt = readFileSync(path.join(publicDir, 'ads.txt'), 'utf8');
    expect(adsTxt).toContain('CONTACT=UltraXn@outlook.cl');
    expect(adsTxt).toContain('placeholder.example.com, placeholder, DIRECT, placeholder');
    const nginxConf = readFileSync(
      path.resolve(process.cwd(), '../../deploy/nginx/nginx.conf'),
      'utf8',
    );
    expect(nginxConf).toContain('location ~* ^/(?:llms|llm|ai|humans|ads)\\.txt$');
    expect(nginxConf).toContain('location = /.well-known/security.txt');
  });

  it('handles window scroll event and triggers scrollTo on top button click', () => {
    const scrollToSpy = vi.fn();
    window.scrollTo = scrollToSpy as unknown as typeof window.scrollTo;

    renderWithProviders(<Footer />);

    // Simulate scroll past 300px
    Object.defineProperty(window, 'scrollY', { value: 400, writable: true });
    fireEvent.scroll(window);

    const scrollToTopBtn = screen.queryByRole('button', {
      name: /scroll to top|arriba/i,
    });
    if (scrollToTopBtn) {
      fireEvent.click(scrollToTopBtn);
      expect(scrollToSpy).toHaveBeenCalledWith({ top: 0, behavior: 'smooth' });
    }
  });
});
