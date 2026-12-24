import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { renderWithProviders } from '@/utils/test-utils';
import WikiArticleHeader from '@/components/Wiki/WikiArticleHeader';

describe('WikiArticleHeader', () => {
  it('shows the article title, its origin and the opening paragraph', () => {
    renderWithProviders(
      <WikiArticleHeader
        article={{
          id: 1,
          title: 'Ignis (Flame Monarch)',
          slug: 'ignis',
          category: 'bosses',
          description: '',
          content: '',
          boss_mod_name: 'Cataclysm',
          boss_subtitle: 'Señor del Nether',
        }}
        lead="Jefe ancestral nacido del núcleo ígneo."
      />,
    );

    expect(
      screen.getByRole('heading', { level: 1, name: 'Ignis (Flame Monarch)' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Cataclysm • Señor del Nether')).toBeInTheDocument();
    expect(screen.getByText('Jefe ancestral nacido del núcleo ígneo.')).toBeInTheDocument();
  });
});
