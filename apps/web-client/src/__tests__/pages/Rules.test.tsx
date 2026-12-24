import '@/i18n';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import Rules from '@/pages/Rules';
import { renderWithProviders } from '@/utils/test-utils';

vi.mock('@/services/ruleService', () => ({
  getRules: async () =>
    Array.from({ length: 7 }, (_, i) => ({
      id: i + 1,
      title: `Regla ${i + 1}`,
      content: `Detalle ${i + 1}`,
      category: 'General',
      sort_order: i + 1,
    })),
  createRule: vi.fn(),
  updateRule: vi.fn(),
  deleteRule: vi.fn(),
}));

describe('Rules on the landing', () => {
  it('shows a summary and opens the full list with its search', async () => {
    renderWithProviders(<Rules embedded />);

    expect(await screen.findByText('Regla 5')).toBeInTheDocument();
    expect(screen.queryByText('Regla 6')).not.toBeInTheDocument();
    expect(screen.queryByRole('searchbox')).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Ver todas las reglas (7)' }));
    expect(screen.getByText('Regla 7')).toBeInTheDocument();
    expect(screen.getByRole('searchbox')).toBeInTheDocument();
  });

  it('shows the text of a rule when it is opened', async () => {
    renderWithProviders(<Rules embedded />);

    const rule = await screen.findByRole('button', { name: 'Regla 1' });
    expect(screen.queryByText('Detalle 1')).not.toBeInTheDocument();
    await userEvent.click(rule);
    expect(screen.getByText('Detalle 1')).toBeInTheDocument();
  });
});
