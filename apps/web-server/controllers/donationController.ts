import { Request, Response } from 'express';
import { WebhookClient, EmbedBuilder } from 'discord.js';
import supabase from '../config/supabaseClient.js';
import { ensureString } from '../utils/typeUtils.js';

const webhookUrl = process.env.DISCORD_WEBHOOK_URL;
const DONATIONS_TABLE = 'donations';
const DEFAULT_CURRENCY = 'USD';

interface DonationRecord {
  amount?: number | string;
  created_at?: string;
  [key: string]: unknown;
}

// --- Private Helper Functions ---
const insertDonationRecord = async (donationData: Record<string, unknown>) => {
  return await supabase.from(DONATIONS_TABLE).insert([donationData]).select().single();
};

const updateDonationRecord = async (id: number, updateData: Record<string, unknown>) => {
  return await supabase.from(DONATIONS_TABLE).update(updateData).eq('id', id).select().single();
};

const deleteDonationRecord = async (id: number) => {
  return await supabase.from(DONATIONS_TABLE).delete().eq('id', id);
};

export const processDonationStats = (data: DonationRecord[], now = new Date()) => {
  const current = now.toISOString().slice(0, 7);
  const previous = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1))
    .toISOString()
    .slice(0, 7);
  const groups = new Map<string, { count: number; total: number; months: Map<string, number> }>();
  for (const row of data) {
    const currency = String(row.currency || DEFAULT_CURRENCY).toUpperCase();
    const group = groups.get(currency) ?? { count: 0, total: 0, months: new Map<string, number>() };
    const amount = Number(row.amount) || 0;
    group.count++;
    group.total += amount;
    if (row.created_at && Number.isFinite(Date.parse(row.created_at))) {
      const month = new Date(row.created_at).toISOString().slice(0, 7);
      group.months.set(month, (group.months.get(month) ?? 0) + amount);
    }
    groups.set(currency, group);
  }
  return Object.fromEntries(
    Array.from(groups, ([currency, { count, total, months }]) => {
      const value = months.get(current) ?? 0;
      const prior = months.get(previous) ?? 0;
      return [
        currency,
        {
          count,
          totalAmount: total,
          currentMonth: value.toFixed(2),
          percentChange: prior ? Math.round((100 * (value - prior)) / prior) : value ? 100 : 0,
          monthlyStats: Array.from(months.keys())
            .sort()
            .map((month) => ({ month, amount: months.get(month) })),
        },
      ];
    }),
  );
};

// Helper to send Discord Webhook
interface WebhookDonation {
  from_name: string;
  amount: number;
  currency: string;
  message?: string;
}

const sendDiscordWebhook = async (donation: WebhookDonation) => {
  if (!webhookUrl) return;
  try {
    const webhookClient = new WebhookClient({ url: webhookUrl });
    const embed = new EmbedBuilder()
      .setTitle('🎉 ¡Nueva Donación!')
      .setColor(0xffd700)
      .setDescription(
        `**${donation.from_name ?? 'Anónimo'}** ha donado **${donation.amount} ${donation.currency}**!`,
      )
      .addFields({ name: 'Mensaje', value: donation.message ?? '¡Muchas gracias por el apoyo! 🌊' })
      .setTimestamp()
      .setFooter({ text: 'CrystalTides SMP' });

    await webhookClient.send({
      embeds: [embed],
    });
  } catch (error) {
    console.error('Error sending webhook:', error);
  }
};

export const testDonation = async (req: Request, res: Response) => {
  try {
    const { username, amount, currency, message } = req.body;

    // 1. Insert into Supabase so it shows up on the frontend real-time carousel
    const { data, error } = await insertDonationRecord({
      message_id: `test_${Date.now()}`,
      from_name: username || 'Donador de Prueba',
      amount: amount || 5.0,
      currency: currency || DEFAULT_CURRENCY,
      message: message || '¡Esto es una prueba del sistema de donaciones! 🚀',
      is_public: true,
      created_at: new Date().toISOString(),
    });

    if (error) throw error;

    // 2. Send Discord Webhook (Existing behavior)
    await sendDiscordWebhook({
      from_name: data.from_name,
      amount: data.amount,
      currency: data.currency,
      message: data.message,
    });

    res.json({ success: true, message: 'Test donation recorded and alert sent', data });
  } catch (error) {
    console.error('Error in testDonation:', error);
    res.status(500).json({ success: false, message: 'Failed to process test donation' });
  }
};

export const getDonations = async (req: Request, res: Response) => {
  try {
    const page = Number.parseInt(ensureString(req.query.page), 10) || 1;
    const limit = Number.parseInt(ensureString(req.query.limit), 10) || 20;
    const search = ensureString(req.query.search);

    let query = supabase
      .from(DONATIONS_TABLE)
      .select('*', { count: 'exact' })
      .order('created_at', { ascending: false })
      .range((page - 1) * limit, page * limit - 1);

    if (search) {
      query = query.ilike('from_name', `%${search}%`);
    }

    const { data, error, count } = await query;

    if (error) throw error;

    res.json({
      data: data,
      total: count ?? 0,
      page,
      totalPages: count ? Math.ceil(count / limit) : 1,
    });
  } catch (error) {
    console.error('Error fetching donations:', error);
    res.status(500).json({ message: 'Error fetching donations' });
  }
};

export const createDonation = async (req: Request, res: Response) => {
  try {
    const { donor_name, amount, currency, message, is_public } = req.body;

    const { data, error } = await insertDonationRecord({
      from_name: donor_name,
      amount,
      currency: currency || DEFAULT_CURRENCY,
      message,
      is_public: is_public === true,
      created_at: new Date(),
    });

    if (error) throw error;

    // Optionally trigger webhook for real manual donations too
    if (data?.is_public === true) await sendDiscordWebhook(data);

    res.status(201).json(data);
  } catch (error) {
    console.error('Error creating donation:', error);
    res.status(500).json({ message: 'Error creating donation' });
  }
};

export const updateDonation = async (req: Request, res: Response) => {
  try {
    const id = Number.parseInt(ensureString(req.params.id), 10);
    const { donor_name, amount, currency, message, is_public, source, status } = req.body;
    const { data, error } = await updateDonationRecord(id, {
      from_name: donor_name,
      amount,
      currency,
      message,
      is_public,
      source,
      status,
    });

    if (error) throw error;
    res.json(data);
  } catch (error) {
    console.error('Error updating donation:', error);
    res.status(500).json({ message: 'Error updating donation' });
  }
};

export const deleteDonation = async (req: Request, res: Response) => {
  try {
    const id = Number.parseInt(ensureString(req.params.id), 10);
    const { error } = await deleteDonationRecord(id);

    if (error) throw error;
    res.json({ success: true });
  } catch (error) {
    console.error('Error deleting donation:', error);
    res.status(500).json({ message: 'Error deleting donation' });
  }
};

export const getDonationStats = async (req: Request, res: Response) => {
  try {
    // Supabase caps each response. Keep a deterministic order across pages.
    const data: DonationRecord[] = [];
    const size = 500;
    while (true) {
      const {
        data: rows,
        error,
        count,
      } = await supabase
        .from(DONATIONS_TABLE)
        .select('amount, created_at, currency', { count: 'exact' })
        .order('id', { ascending: true })
        .range(data.length, data.length + size - 1);
      if (error) throw error;
      if (!rows?.length) break;
      data.push(...rows);
      if (count !== null ? data.length >= count : rows.length < size) break;
    }

    const byCurrency = processDonationStats(data);
    // The existing dashboard KPI displays USD.
    const usd = byCurrency[DEFAULT_CURRENCY] ?? {
      totalAmount: 0,
      currentMonth: '0.00',
      percentChange: 0,
      monthlyStats: [],
    };
    res.json({ ...usd, currency: DEFAULT_CURRENCY, count: data.length, byCurrency });
  } catch (error) {
    console.error('Error fetching donation stats:', error);
    res.status(500).json({ message: 'Error fetching stats' });
  }
};
