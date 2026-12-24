import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import SectionDivider from '@/components/Layout/SectionDivider';

describe('SectionDivider', () => {
  it('renders a decorative hairline hidden from assistive technology', () => {
    const { container } = render(<SectionDivider />);

    const outerWrapper = container.firstChild as HTMLElement;
    expect(outerWrapper).toBeInTheDocument();
    expect(outerWrapper).toHaveClass('select-none', 'pointer-events-none');

    expect(outerWrapper).toHaveAttribute('aria-hidden', 'true');
    expect(container.querySelector('.h-px')).toBeInTheDocument();
  });
});
