import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import App from '@/App';

vi.mock('framer-motion', async () => {
  const actual = await vi.importActual<typeof import('framer-motion')>('framer-motion');
  return {
    ...actual,
    MotionConfig: ({
      reducedMotion,
      children,
    }: {
      reducedMotion?: string;
      children: React.ReactNode;
    }) => (
      <div data-testid="motion-config" data-reduced-motion={reducedMotion}>
        {children}
      </div>
    ),
  };
});

vi.mock('@/components/Layout/RootLayout', () => ({
  default: () => <div data-testid="root-layout-stub">RootLayout</div>,
}));

vi.mock('@/pages/Home', () => ({
  default: () => <div>Home</div>,
}));

describe('App', () => {
  it('configures MotionConfig with reducedMotion="never" so animations remain always active', () => {
    render(<App />);
    const motionConfig = screen.getByTestId('motion-config');
    expect(motionConfig).toHaveAttribute('data-reduced-motion', 'never');
  });
});
