import { afterAll, beforeAll, beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router';
import i18n from '../../i18n';
import { NewspaperSection } from '../../pages/Newspaper';

vi.mock('../../services/supabaseClient', () => ({
  supabase: { auth: { getSession: vi.fn() } },
}));

const edition = {
  id: 'e1',
  issue_number: 7,
  issue_date: '2026-12-01',
  headline: '',
  front_page_summary: 'Resumen',
  full_markdown: '',
  likes_count: 3,
  created_at: '2026-12-01',
};

describe('NewspaperSection in English', () => {
  beforeAll(async () => {
    await i18n.changeLanguage('en');
  });
  afterAll(async () => {
    await i18n.changeLanguage('es');
  });
  beforeEach(() => {
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string) => {
        if (url.includes('latest')) return Promise.resolve(Response.json(edition));
        return Promise.resolve(Response.json(url.includes('archive') ? {} : []));
      }),
    );
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('shows the texts and numbers of the page in English', async () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter>
          <NewspaperSection />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(await screen.findByText('FEATURED EDITION #7')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Official Server Edition' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '3 Likes' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Guild Quests (0)' })).toBeInTheDocument();
    expect(await screen.findByText('There are no active quests today.')).toBeInTheDocument();
  });
});
