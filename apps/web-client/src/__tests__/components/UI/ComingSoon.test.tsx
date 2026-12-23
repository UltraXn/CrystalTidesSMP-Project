import '@/i18n';
import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { axe } from 'vitest-axe';
import ComingSoon, { ComingSoonAction } from '@/components/UI/ComingSoon';
import { renderWithProviders } from '@/utils/test-utils';

describe('ComingSoon', () => {
  it('names the system in a region with its own heading', async () => {
    const { container } = renderWithProviders(<ComingSoon title="Rankings" headingLevel="h1" />);

    expect(screen.getByRole('region', { name: 'Rankings' })).toHaveTextContent('Próximamente');
    expect(screen.getByRole('heading', { level: 1, name: 'Rankings' })).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });

  it('takes the place of an action without looking like one', () => {
    renderWithProviders(<ComingSoonAction label="Banear" />);

    expect(screen.getByText('Banear')).toHaveTextContent('BanearPróximamente');
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
});
