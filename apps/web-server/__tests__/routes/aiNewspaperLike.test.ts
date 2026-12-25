import { describe, it, expect, vi, afterEach } from 'vitest';
import request from 'supertest';
import app from '../../app.js';
import { supabase } from '../../services/ragService.js';
import { signInAs } from '../helpers/signInAs.js';

type RpcResult = Awaited<ReturnType<typeof supabase.rpc>>;
const rpcReturning = (data: unknown) =>
  vi.spyOn(supabase, 'rpc').mockResolvedValue({ data, error: null } as unknown as RpcResult);

describe('POST /api/ai/newspaper/:id/like', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('rejects anonymous likes', async () => {
    const rpc = vi.spyOn(supabase, 'rpc');
    const res = await request(app).post('/api/ai/newspaper/7/like');

    expect(res.status).toBe(401);
    expect(rpc).not.toHaveBeenCalled();
  });

  it('records the like through the atomic RPC for the caller', async () => {
    const { session, userId } = signInAs('user');
    const rpc = rpcReturning([{ liked: true, likes_count: 3 }]);
    const res = await request(app).post('/api/ai/newspaper/7/like').set(session);

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ success: true, liked: true, likes_count: 3 });
    expect(rpc).toHaveBeenCalledWith('like_newspaper_edition', {
      p_edition_id: 7,
      p_user_id: userId,
    });
  });

  it('answers 404 when the edition does not exist', async () => {
    rpcReturning([]);
    const res = await request(app).post('/api/ai/newspaper/999/like').set(signInAs('user').session);

    expect(res.status).toBe(404);
  });

  it('rejects ids that are not positive integers', async () => {
    const rpc = vi.spyOn(supabase, 'rpc');
    const res = await request(app).post('/api/ai/newspaper/1.5/like').set(signInAs('user').session);

    expect(res.status).toBe(400);
    expect(rpc).not.toHaveBeenCalled();
  });
});

describe('GET /api/rag/search', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('is not public: every query computes embeddings', async () => {
    const res = await request(app).get('/api/rag/search?q=Ignis');

    expect(res.status).toBe(401);
  });

  it.each([
    ['missing', ''],
    ['blank', '?q=%20%20'],
    ['too long', `?q=${'a'.repeat(201)}`],
  ])('rejects a %s query before computing embeddings', async (_label, query) => {
    const { headers } = signInAs('moderator');
    const res = await request(app).get(`/api/rag/search${query}`).set(headers);

    expect(res.status).toBe(400);
  });
});
