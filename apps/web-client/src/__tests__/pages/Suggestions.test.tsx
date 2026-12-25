import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import i18n from '@/i18n';
import Suggestions from '@/pages/Suggestions';
import { renderWithProviders } from '@/utils/test-utils';

const { useAuthMock, getSessionMock } = vi.hoisted(() => ({
  useAuthMock: vi.fn(),
  getSessionMock: vi.fn(),
}));

vi.mock('@/context/AuthContext', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/context/AuthContext')>()),
  useAuth: useAuthMock,
}));
vi.mock('@/services/supabaseClient', () => ({
  supabase: { auth: { getSession: getSessionMock } },
}));

const fetchMock = vi.fn<typeof fetch>();
let stored: unknown[];
let listStatus: number;
let createAnswer: () => Response;

const posts = () => fetchMock.mock.calls.filter(([, init]) => init?.method === 'POST');

async function fillAndSend(message: string) {
  const user = userEvent.setup();
  await user.type(screen.getByLabelText('Tu Nick / Correo'), 'Steve');
  await user.type(screen.getByLabelText('Mensaje'), message);
  await user.click(screen.getByRole('button', { name: 'Enviar Propuesta' }));
}

beforeEach(async () => {
  await i18n.changeLanguage('es');
  stored = [];
  listStatus = 200;
  createAnswer = () => Response.json({ id: 1 }, { status: 201 });
  useAuthMock.mockReturnValue({ user: { id: 'u1' } });
  getSessionMock.mockResolvedValue({ data: { session: { access_token: 'token' } } });
  fetchMock.mockReset();
  fetchMock.mockImplementation(async (input, init) => {
    const url = String(input);
    if (!url.endsWith('/suggestions')) return Response.json({ success: false });
    if (init?.method === 'POST') return createAnswer();
    return Response.json(stored, { status: listStatus });
  });
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('the wall', () => {
  it('says there are none instead of inventing them', async () => {
    renderWithProviders(<Suggestions />);
    expect(await screen.findByText(/Aún no hay sugerencias/)).toBeInTheDocument();
  });

  it('offers to retry when they cannot be loaded', async () => {
    listStatus = 500;
    renderWithProviders(<Suggestions />);
    const notice = await screen.findByText('No se pudieron cargar las sugerencias.');
    expect(notice).toBeInTheDocument();
    expect(screen.queryByText(/Aún no hay sugerencias/)).not.toBeInTheDocument();
  });
});

describe('the form', () => {
  it('stops offensive language before sending it', async () => {
    renderWithProviders(<Suggestions />);
    await fillAndSend('el lag es una puta mierda');
    expect(await screen.findByText(/Hay palabras ofensivas/)).toBeInTheDocument();
    expect(posts()).toHaveLength(0);
  });

  it('sends the suggestion with the session and shows what the server stored', async () => {
    renderWithProviders(<Suggestions />);
    await screen.findByText(/Aún no hay sugerencias/);
    stored = [
      { id: 1, nickname: 'Steve', type: 'General', message: 'Un puerto', created_at: '2026-12-23' },
    ];
    await fillAndSend('Añadir un puerto con barcos');

    expect(await screen.findByText('¡Recibido!')).toBeInTheDocument();
    expect(await screen.findByText(/Un puerto/)).toBeInTheDocument();
    expect(posts()[0][1]?.headers).toMatchObject({ Authorization: 'Bearer token' });
  });

  it('shows why the moderation refused it', async () => {
    createAnswer = () => Response.json({ error: 'Parece spam.', isValid: false }, { status: 400 });
    renderWithProviders(<Suggestions />);
    await fillAndSend('Añadir un puerto con barcos');
    await waitFor(() => expect(screen.getByText('Parece spam.')).toBeInTheDocument());
  });

  it('asks guests to sign in', () => {
    useAuthMock.mockReturnValue({ user: null });
    renderWithProviders(<Suggestions />);
    expect(screen.getByRole('link', { name: 'Inicia sesión para enviar' })).toHaveAttribute(
      'href',
      '/login',
    );
    expect(screen.queryByRole('button', { name: 'Enviar Propuesta' })).not.toBeInTheDocument();
  });
});
