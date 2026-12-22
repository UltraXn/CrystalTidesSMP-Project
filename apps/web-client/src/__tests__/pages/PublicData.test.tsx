import i18n from '@/i18n';
import { Link, Route, Routes } from 'react-router';
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { User } from '@supabase/supabase-js';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import DonorsManager from '@/components/Admin/DonorsManager';
import Blog from '@/pages/Blog';
import Contests from '@/pages/Contests';
import Donors from '@/pages/Donors';
import { supabase } from '@/services/supabaseClient';
import { renderWithProviders } from '@/utils/test-utils';

vi.mock('@/components/Widgets/SkinViewer', () => ({ default: () => null }));
vi.mock('@/components/Widgets/DonationFeed', () => ({ default: () => null }));

const fetchMock = vi.fn<typeof fetch>();

const unavailable = () => new Response(null, { status: 503 });

const retry = () =>
  userEvent.click(screen.getByRole('button', { name: i18n.t('common.retry') as string }));

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(async () => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  await act(() => i18n.changeLanguage('es'));
});

describe('Donors', () => {
  const EDITED_DONOR = {
    id: '3',
    name: 'Lawchihuahua',
    skinUrl: '/skins/law.png',
    description: 'Descripción editada en el panel.',
    description_en: 'Description edited in the panel.',
    ranks: ['fundador'],
  };

  const settingsWith = (donors: unknown) => Response.json({ donors_list: donors });

  const expectNoDonors = () => {
    expect(screen.queryByText('Lawchihuahua')).not.toBeInTheDocument();
    expect(screen.queryByText('Killu Bysmali')).not.toBeInTheDocument();
  };

  it.each([
    ['es', 'Todavía no hay donadores en la lista.'],
    ['en', 'There are no donors on the list yet.'],
  ])('keeps an empty list empty (%s)', async (language, message) => {
    await i18n.changeLanguage(language);
    fetchMock.mockImplementation(async () => settingsWith('[]'));
    renderWithProviders(<Donors />);

    expect(await screen.findByText(message)).toBeInTheDocument();
    expectNoDonors();
  });

  it('shows nobody when the list was never saved', async () => {
    fetchMock.mockImplementation(async () => Response.json({ theme: 'default' }));
    renderWithProviders(<Donors />);

    expect(await screen.findByText('Todavía no hay donadores en la lista.')).toBeInTheDocument();
    expectNoDonors();
  });

  it.each([
    ['es', EDITED_DONOR.description],
    ['en', EDITED_DONOR.description_en],
  ])('shows the edited description of an original donor (%s)', async (language, description) => {
    await i18n.changeLanguage(language);
    fetchMock.mockImplementation(async () => settingsWith(JSON.stringify([EDITED_DONOR])));
    renderWithProviders(<Donors />);

    expect((await screen.findAllByText(`"${description}"`)).length).toBeGreaterThan(0);
    expect(screen.queryByText(`"${i18n.t('donors.profiles.law')}"`)).not.toBeInTheDocument();
  });

  it('shows nobody while the list loads', () => {
    fetchMock.mockReturnValue(new Promise<Response>(() => {}));
    renderWithProviders(<Donors />);

    expect(screen.getByText('Cargando donadores...')).toBeInTheDocument();
    expectNoDonors();
  });

  it.each([
    ['an outage', unavailable],
    ['a list that cannot be read', () => settingsWith('[{"name":')],
    ['a list with another shape', () => settingsWith([{ nick: 'Lawchihuahua' }])],
  ])('offers a retry after %s and recovers', async (_case, failure) => {
    fetchMock.mockImplementation(async () => failure());
    renderWithProviders(<Donors />);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'No se pudo cargar la lista de donadores.',
    );
    expectNoDonors();

    fetchMock.mockImplementation(async () => settingsWith([EDITED_DONOR]));
    await retry();

    expect((await screen.findAllByText('Lawchihuahua')).length).toBeGreaterThan(0);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  describe('edited in the panel', () => {
    let saved: string;

    /** The public page and the panel share the cache, as in a real visit. */
    const openPublicPage = () =>
      renderWithProviders(
        <>
          <Link to="/donors">public page</Link>
          <Link to="/admin">panel</Link>
          <Routes>
            <Route path="/donors" element={<Donors />} />
            <Route path="/admin" element={<DonorsManager />} />
          </Routes>
        </>,
        { initialEntries: ['/donors'], auth: { user: { id: 'admin-1' } as User } },
      );

    const click = async (name: string) =>
      userEvent.click(await screen.findByRole('button', { name }));

    beforeEach(() => {
      fetchMock.mockImplementation(async (_url, init) => {
        if (init?.method !== 'PUT') return settingsWith(saved);
        saved = (JSON.parse(String(init.body)) as { value: string }).value;
        return Response.json({ key: 'donors_list', value: saved });
      });
      vi.spyOn(supabase.auth, 'getSession').mockResolvedValue({
        data: { session: { access_token: 'token' } },
        error: null,
      } as Awaited<ReturnType<typeof supabase.auth.getSession>>);
    });

    it('stays empty after the last donor is deleted', async () => {
      saved = JSON.stringify([EDITED_DONOR]);
      openPublicPage();
      expect((await screen.findAllByText('Lawchihuahua')).length).toBeGreaterThan(0);

      await userEvent.click(screen.getByText('panel'));
      await click('Eliminar');
      await click('Sí, Eliminar');
      await waitFor(() => expect(saved).toBe('[]'));

      await userEvent.click(screen.getByText('public page'));
      expect(await screen.findByText('Todavía no hay donadores en la lista.')).toBeInTheDocument();
      expectNoDonors();
    });

    it('cannot be edited while the saved list is unknown', async () => {
      saved = JSON.stringify([EDITED_DONOR]);
      const answer = fetchMock.getMockImplementation();
      fetchMock.mockImplementation(async () => unavailable());
      openPublicPage();
      await userEvent.click(screen.getByText('panel'));

      expect(await screen.findByRole('alert')).toHaveTextContent(
        'No se pudo cargar la lista guardada.',
      );
      expect(screen.queryByRole('button', { name: 'Añadir Donador' })).not.toBeInTheDocument();
      expect(
        screen.queryByRole('button', { name: 'Importar Donadores Originales' }),
      ).not.toBeInTheDocument();

      fetchMock.mockImplementation(answer!);
      await retry();
      expect(await screen.findByText('Lawchihuahua')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Añadir Donador' })).toBeInTheDocument();
    });

    it('gets the original donors back only when somebody confirms it', async () => {
      saved = '[]';
      openPublicPage();
      await screen.findByText('Todavía no hay donadores en la lista.');

      await userEvent.click(screen.getByText('panel'));
      await click('Importar Donadores Originales');
      expect(saved).toBe('[]');
      await click('Importar Ahora');
      await waitFor(() => expect(saved).not.toBe('[]'));

      const [killu] = JSON.parse(saved) as { description: string; description_en: string }[];
      expect(killu.description).toBe('Creadora y administradora principal.');
      expect(killu.description_en).toBe('Creator and main administrator.');

      await userEvent.click(screen.getByText('public page'));
      expect((await screen.findAllByText('Killu Bysmali')).length).toBeGreaterThan(0);
    });
  });
});

describe('Contests', () => {
  const finishedContest = (winners?: unknown) => ({
    id: 7,
    title: 'Torneo de construcción',
    title_en: 'Building tournament',
    description: 'Construye bajo una temática sorpresa.',
    description_en: null,
    type: 'hammer',
    status: 'finished',
    image_url: null,
    winners,
  });

  const openPodium = async (winners?: unknown) => {
    fetchMock.mockImplementation(async () => Response.json([finishedContest(winners)]));
    renderWithProviders(<Contests />);
    await userEvent.click(
      await screen.findByRole('button', { name: i18n.t('contests.view_podium_clean') as string }),
    );
    return screen.findByRole('dialog');
  };

  const PENDING = { es: 'Por confirmar', en: 'To be confirmed' };

  it.each([
    ['no result', undefined, []],
    ['an empty result', [], []],
    ['one confirmed place', ['Alex'], ['Alex']],
    ['two confirmed places', ['Alex', 'Steve'], ['Alex', 'Steve']],
    ['three confirmed places', ['Alex', 'Steve', 'Efe'], ['Alex', 'Steve', 'Efe']],
    ['a second place without a first', [null, 'Steve'], ['Steve']],
    ['a blank name', [' ', 'Steve', 'Efe'], ['Steve', 'Efe']],
  ])('names only the confirmed winners with %s', async (_case, winners, confirmed) => {
    const podium = within(await openPodium(winners));

    expect(
      podium
        .queryAllByRole('img')
        .map((img) => img.getAttribute('alt'))
        .sort(),
    ).toEqual([...confirmed].sort());
    expect(podium.queryAllByText(PENDING.es)).toHaveLength(3 - confirmed.length);
  });

  it.each([
    ['es', 'Los resultados todavía no están confirmados.', /Felicidades/],
    ['en', 'The results are not confirmed yet.', /Congratulations/],
  ] as const)(
    'congratulates nobody while there are no winners (%s)',
    async (language, message, cheer) => {
      await i18n.changeLanguage(language);
      const podium = within(await openPodium([]));

      expect(podium.getByText(message)).toBeInTheDocument();
      expect(podium.queryByText(cheer)).not.toBeInTheDocument();
      expect(podium.getAllByText(PENDING[language])).toHaveLength(3);
    },
  );

  it.each([
    ['active', 'end_date', 'Finaliza en:'],
    ['soon', 'start_date', 'Comienza en:'],
  ])('counts down an %s contest only to its real date', async (status, dateField, label) => {
    const dateless = { ...finishedContest(), id: 1, title: 'Sin fecha', status };
    const dated = { ...dateless, id: 2, title: 'Con fecha', [dateField]: '2099-01-01T00:00:00Z' };
    const broken = { ...dateless, id: 3, title: 'Fecha ilegible', [dateField]: 'pronto' };
    fetchMock.mockImplementation(async () => Response.json([dateless, dated, broken]));
    renderWithProviders(<Contests />);

    const cardOf = async (title: string) =>
      within((await screen.findByText(title)).closest('article') as HTMLElement);
    expect((await cardOf('Con fecha')).getByText(label)).toBeInTheDocument();
    expect((await cardOf('Sin fecha')).queryByText(label)).not.toBeInTheDocument();
    expect((await cardOf('Fecha ilegible')).queryByText(label)).not.toBeInTheDocument();
  });

  it('says there are no contests only when the API confirms it', async () => {
    fetchMock.mockImplementation(async () => Response.json([]));
    renderWithProviders(<Contests />);

    expect(await screen.findByText('No hay eventos activos por el momento.')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it.each([
    ['an outage', unavailable],
    ['an answer that is not a list', () => Response.json({ message: 'ok' })],
    ['contests without a title', () => Response.json([{ id: 1 }])],
  ])('offers a retry after %s and recovers', async (_case, failure) => {
    fetchMock.mockImplementation(async () => failure());
    renderWithProviders(<Contests />);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'No se pudieron cargar los concursos.',
    );
    expect(screen.queryByText('No hay eventos activos por el momento.')).not.toBeInTheDocument();

    fetchMock.mockImplementation(async () => Response.json([finishedContest(['Alex'])]));
    await retry();

    expect(await screen.findByText('Torneo de construcción')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});

describe('Blog', () => {
  const ARTICLE = {
    id: 101,
    title: 'Parche de otoño',
    title_en: 'Autumn patch',
    content: 'Contenido del parche.',
    content_en: null,
    category: 'Sistema',
    image: null,
    slug: 'parche-de-otono',
    status: 'Published',
    created_at: '2025-03-09T23:30:00.000Z',
    likes_count: 0,
    replies: 2,
  };

  const TEXTS = {
    es: {
      empty: 'No hay anuncios recientes',
      error: 'No se pudieron cargar las noticias.',
      title: ARTICLE.title,
      date: '9/3/2025',
      all: 'Todas',
    },
    en: {
      empty: 'No recent announcements',
      error: 'The news could not be loaded.',
      title: ARTICLE.title_en,
      date: '3/9/2025',
      all: 'All',
    },
  };

  const answer = (respond: () => Response) => fetchMock.mockImplementation(async () => respond());

  describe.each(['es', 'en'] as const)('in %s', (language) => {
    const texts = TEXTS[language];

    beforeEach(async () => {
      await i18n.changeLanguage(language);
    });

    it.each([
      ['no news', []],
      ['only drafts', [{ ...ARTICLE, status: 'Draft' }]],
    ])('says there is nothing published with %s', async (_case, news) => {
      answer(() => Response.json(news));
      renderWithProviders(<Blog />);

      expect(await screen.findByText(texts.empty)).toBeInTheDocument();
      expect(screen.queryByRole('article')).not.toBeInTheDocument();
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });

    it('offers a retry after an outage and recovers', async () => {
      answer(unavailable);
      renderWithProviders(<Blog />);

      expect(await screen.findByRole('alert')).toHaveTextContent(texts.error);
      expect(screen.queryByRole('article')).not.toBeInTheDocument();
      expect(screen.queryByText(texts.empty)).not.toBeInTheDocument();

      answer(() => Response.json([ARTICLE]));
      await retry();

      expect(await screen.findByRole('heading', { name: texts.title })).toBeInTheDocument();
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });

    it('keeps the original date of the article', async () => {
      answer(() => Response.json([ARTICLE]));
      renderWithProviders(<Blog />);

      expect(await screen.findByText(texts.date)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: texts.all })).toBeInTheDocument();
    });
  });

  it.each([
    ['is not a list', () => Response.json({ message: 'ok' })],
    ['is not JSON', () => new Response('<html></html>')],
    ['has articles without a date', () => Response.json([{ ...ARTICLE, created_at: null }])],
  ])('treats an answer that %s as an error', async (_case, respond) => {
    answer(respond);
    renderWithProviders(<Blog />);

    expect(await screen.findByRole('alert')).toHaveTextContent(TEXTS.es.error);
    expect(screen.queryByRole('article')).not.toBeInTheDocument();
  });

  it('shows no article while the news load', () => {
    fetchMock.mockReturnValue(new Promise<Response>(() => {}));
    renderWithProviders(<Blog />);

    expect(screen.queryByRole('article')).not.toBeInTheDocument();
    expect(screen.queryByText(TEXTS.es.empty)).not.toBeInTheDocument();
  });
});
