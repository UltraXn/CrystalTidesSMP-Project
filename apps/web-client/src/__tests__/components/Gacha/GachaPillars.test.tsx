import { render, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { GachaPillars } from '../../../pages/Gacha/GachaPillars';

describe('GachaPillars', () => {
  it('shows the flat pillars when the browser has no WebGL', async () => {
    const { container } = render(<GachaPillars />);
    await waitFor(
      () =>
        expect(
          container.querySelectorAll('img[src="/images/gacha/pilar-capitel.webp"]'),
        ).toHaveLength(2),
      { timeout: 10000 },
    );
    expect(container.querySelector('canvas')).toBeNull();
    expect(container.firstElementChild).toHaveAttribute('aria-hidden', 'true');
  }, 15000);
});
