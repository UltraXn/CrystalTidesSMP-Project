import { describe, it, expect, vi, afterEach } from 'vitest';
import request from 'supertest';
import app from '../../app.js';
import supabase from '../../services/supabaseService.js';
import { signInAs } from '../helpers/signInAs.js';

type RpcResult = Awaited<ReturnType<typeof supabase.rpc>>;
const rpcReturning = (data: unknown) =>
  vi.spyOn(supabase, 'rpc').mockResolvedValue({ data, error: null } as unknown as RpcResult);

describe('POST /api/news/:id/like', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('rejects anonymous likes with 401', async () => {
    const rpc = vi.spyOn(supabase, 'rpc');
    const res = await request(app).post('/api/news/7/like');

    expect(res.status).toBe(401);
    expect(rpc).not.toHaveBeenCalled();
  });

  it('records the like through the atomic RPC for authenticated user', async () => {
    const { session, userId } = signInAs('user');
    const rpc = rpcReturning([{ liked: true, likes_count: 5 }]);
    const res = await request(app).post('/api/news/7/like').set(session);

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ success: true, liked: true, likes_count: 5 });
    expect(rpc).toHaveBeenCalledWith('like_news_article', {
      p_news_id: 7,
      p_user_id: userId,
    });
  });

  it('returns 404 when the news article does not exist', async () => {
    rpcReturning([]);
    const res = await request(app).post('/api/news/999/like').set(signInAs('user').session);

    expect(res.status).toBe(404);
  });

  it('rejects ids that are not positive integers with 400', async () => {
    const rpc = vi.spyOn(supabase, 'rpc');
    const res = await request(app).post('/api/news/1.5/like').set(signInAs('user').session);

    expect(res.status).toBe(400);
    expect(rpc).not.toHaveBeenCalled();
  });

  it('rejects negative or zero ids with 400', async () => {
    const rpc = vi.spyOn(supabase, 'rpc');
    const res = await request(app).post('/api/news/-3/like').set(signInAs('user').session);

    expect(res.status).toBe(400);
    expect(rpc).not.toHaveBeenCalled();
  });
});

describe('GET /api/news/likes/mine', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('rejects unauthenticated requests with 401', async () => {
    const res = await request(app).get('/api/news/likes/mine');
    expect(res.status).toBe(401);
  });

  it('returns the list of news IDs liked by the authenticated user', async () => {
    const { session, db, userId } = signInAs('user');
    db.rows('news_likes').push(
      { news_id: 3, user_id: userId },
      { news_id: 5, user_id: 'somebody-else' },
      { news_id: 7, user_id: userId },
    );

    const res = await request(app).get('/api/news/likes/mine').set(session);

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ liked_ids: [3, 7] });
  });
});
