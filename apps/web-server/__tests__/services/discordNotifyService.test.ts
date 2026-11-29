import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { notifyDiscordTicket } from '../../services/discordNotifyService.js';

describe('discordNotifyService (notifyDiscordTicket)', () => {
  const originalBotUrl = process.env.DISCORD_BOT_URL;
  const originalBotKey = process.env.BOT_API_KEY;

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    process.env.DISCORD_BOT_URL = originalBotUrl ?? '';
    process.env.BOT_API_KEY = originalBotKey ?? '';
  });

  it('skips gracefully when DISCORD_BOT_URL or BOT_API_KEY is missing', async () => {
    process.env.DISCORD_BOT_URL = '';
    process.env.BOT_API_KEY = '';

    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    const res = await notifyDiscordTicket({
      ticketId: 10,
      subject: 'Bug en dungeon',
      user: 'Nero',
      action: 'Creado',
    });

    expect(res).toEqual({ sent: false, skipped: true });
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('sends POST /ticket/notify with Bearer auth and expected payload', async () => {
    process.env.DISCORD_BOT_URL = 'https://bot.crystaltidessmp.net';
    process.env.BOT_API_KEY = 'secret-bot-key-123';

    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(JSON.stringify({ success: true }), { status: 200 }),
    );

    const res = await notifyDiscordTicket({
      ticketId: 42,
      subject: 'Problema con rango',
      user: 'Alex',
      action: 'Creado',
    });

    expect(res).toEqual({ sent: true, skipped: false, status: 200 });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('https://bot.crystaltidessmp.net/ticket/notify');
    expect(init?.method).toBe('POST');
    expect(init?.headers).toEqual({
      'Content-Type': 'application/json',
      Authorization: 'Bearer secret-bot-key-123',
    });
    expect(JSON.parse(String(init?.body))).toEqual({
      ticketId: 42,
      subject: 'Problema con rango',
      user: 'Alex',
      action: 'Creado',
    });
  });

  it('fails open without throwing when the Discord bot returns 500 or network rejects', async () => {
    process.env.DISCORD_BOT_URL = 'https://bot.crystaltidessmp.net';
    process.env.BOT_API_KEY = 'secret-bot-key-123';

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(new Response('error', { status: 500 }));
    const errStatus = await notifyDiscordTicket({
      ticketId: 43,
      subject: 'Soporte',
      user: 'Alex',
      action: 'Respuesta de Staff',
    });
    expect(errStatus).toEqual({ sent: false, skipped: false, status: 500 });

    vi.spyOn(globalThis, 'fetch').mockRejectedValueOnce(new Error('ECONNREFUSED'));
    const netErr = await notifyDiscordTicket({
      ticketId: 44,
      subject: 'Soporte',
      user: 'Alex',
      action: 'Estado: closed',
    });
    expect(netErr).toEqual({ sent: false, skipped: false });
  });
});
