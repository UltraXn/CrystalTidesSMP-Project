const NOTIFY_TIMEOUT_MS = 4000;

export interface TicketNotificationPayload {
  ticketId: string | number;
  subject: string;
  user: string;
  action: string;
}

export interface TicketNotificationResult {
  sent: boolean;
  skipped: boolean;
  status?: number;
}

/**
 * Notifies the Discord bot HTTP internal API (`/ticket/notify`) about ticket lifecycle events.
 * Fails open with a warning so ticket operations remain resilient when the bot is unavailable.
 */
export async function notifyDiscordTicket(
  payload: TicketNotificationPayload,
): Promise<TicketNotificationResult> {
  const rawUrl = (process.env.DISCORD_BOT_URL ?? '').trim();
  let end = rawUrl.length;
  while (end > 0 && rawUrl[end - 1] === '/') {
    end--;
  }
  const baseUrl = rawUrl.slice(0, end);
  const apiKey = (process.env.BOT_API_KEY ?? process.env.SERVER_API_KEY ?? '').trim();

  if (!baseUrl || !apiKey) {
    return { sent: false, skipped: true };
  }

  let targetUrl: URL;
  try {
    targetUrl = new URL('/ticket/notify', `${baseUrl}/`);
  } catch {
    console.warn('⚠️ [TicketNotify] Invalid DISCORD_BOT_URL configured.');
    return { sent: false, skipped: true };
  }

  if (targetUrl.protocol !== 'http:' && targetUrl.protocol !== 'https:') {
    console.warn('⚠️ [TicketNotify] Unsupported DISCORD_BOT_URL protocol.');
    return { sent: false, skipped: true };
  }

  try {
    const response = await fetch(targetUrl.toString(), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        ticketId: payload.ticketId,
        subject: payload.subject,
        user: payload.user,
        action: payload.action,
      }),
      signal: AbortSignal.timeout(NOTIFY_TIMEOUT_MS),
    });

    if (!response.ok) {
      console.warn(`⚠️ [TicketNotify] Discord bot responded with HTTP ${response.status}`);
      return { sent: false, skipped: false, status: response.status };
    }

    return { sent: true, skipped: false, status: response.status };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    console.warn('⚠️ [TicketNotify] Failed to notify Discord bot:', msg);
    return { sent: false, skipped: false };
  }
}
