import i18n from '@/i18n';
import { Link, Route, Routes } from 'react-router';
import { act, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { User } from '@supabase/supabase-js';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import DonorsManager from '@/components/Admin/DonorsManager';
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
