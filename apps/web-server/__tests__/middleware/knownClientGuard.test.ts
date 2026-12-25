import { describe, it, expect } from 'vitest';
import express from 'express';
import request from 'supertest';
import { requireKnownClient } from '../../middleware/knownClientGuard.js';

const app = express();
app.use('/api', requireKnownClient());
app.use((_req, res) => {
  res.json({ ok: true });
});

const status = async (path: string, headers: Record<string, string> = {}) =>
  (await request(app).get(path).set(headers)).status;

describe('requireKnownClient', () => {
  it('answers the website, with or without Fetch Metadata', async () => {
    expect(await status('/api/wiki', { Origin: 'https://crystaltidessmp.net' })).toBe(200);
    expect(await status('/api/wiki', { 'Sec-Fetch-Site': 'same-origin' })).toBe(200);
    expect(await status('/api/wiki', { 'Sec-Fetch-Site': 'same-site' })).toBe(200);
  });

  it('refuses scripts, other sites and the address typed in the browser', async () => {
    expect(await status('/api/wiki')).toBe(403);
    expect(await status('/api/wiki', { Origin: 'https://evil.example' })).toBe(403);
    expect(await status('/api/wiki', { 'Sec-Fetch-Site': 'cross-site' })).toBe(403);
    expect(await status('/api/wiki', { 'Sec-Fetch-Site': 'none' })).toBe(403);
  });

  it('lets the bot through: the route checks its key', async () => {
    expect(await status('/api/tickets/1', { Authorization: 'Bearer key' })).toBe(200);
  });

  it.each([
    '/api/system/ready',
    '/api/webhooks/kofi',
    '/api/webhooks/minecraft',
    '/api/launcher/versions',
    '/api/news/feed',
    '/api/news/launcher-feed',
    '/api/rag/ingest',
    '/api/ai/internal/run-pipeline',
    '/sitemap.xml',
  ])('keeps %s open for programs', async (path) => {
    expect(await status(path)).toBe(200);
  });

  it('does not open a path that only looks like an open one', async () => {
    expect(await status('/api/systemx')).toBe(403);
    expect(await status('/api/wiki/system/')).toBe(403);
  });
});
