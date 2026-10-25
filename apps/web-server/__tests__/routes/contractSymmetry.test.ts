import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import app from '../../app.js';
import {
  launcherVersionsResponseSchema,
  staffListResponseSchema,
  gachaTierContractSchema,
  taskListResponseSchema,
} from '@crystaltides/shared';
import supabase from '../../config/supabaseClient.js';
import { z } from 'zod';

describe('Zero-Cost Contract Symmetry Routes Suite', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('GET /api/launcher/versions', () => {
    it('returns 200 and matches launcherVersionsResponseSchema strictly', async () => {
      const res = await request(app).get('/api/launcher/versions');

      expect(res.status).toBe(200);
      expect(() => launcherVersionsResponseSchema.parse(res.body)).not.toThrow();
      expect(Array.isArray(res.body)).toBe(true);
      expect(res.body[0].id).toBe('1.20.1-fabric');
      expect(res.body[0].recommended).toBe(true);
    });
  });

  describe('GET /api/server/staff', () => {
    it('returns 200 and matches staffListResponseSchema strictly', async () => {
      const res = await request(app).get('/api/server/staff');

      expect(res.status).toBe(200);
      expect(() => staffListResponseSchema.parse(res.body)).not.toThrow();
      expect(Array.isArray(res.body)).toBe(true);
    });
  });

  describe('GET /api/gacha/tiers', () => {
    it('returns 200 and matches gacha tier contract items', async () => {
      const res = await request(app).get('/api/gacha/tiers');

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.data)).toBe(true);

      const tiersArraySchema = z.array(gachaTierContractSchema);
      expect(() => tiersArraySchema.parse(res.body.data)).not.toThrow();
    });
  });

  describe('GET /api/staff/tasks', () => {
    it('returns 200 and strictly conforms to taskListResponseSchema when authorized as staff', async () => {
      // Mock authenticated staff user
      vi.spyOn(supabase.auth, 'getUser').mockResolvedValueOnce({
        data: {
          user: {
            id: 'staff-user-id',
            email: 'staff@crystaltides.net',
            user_metadata: {},
            app_metadata: {},
          } as unknown as import('@supabase/supabase-js').User,
        },
        error: null,
      });

      vi.spyOn(supabase, 'from').mockReturnValueOnce({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        single: vi.fn().mockResolvedValueOnce({
          data: { username: 'StaffKeeper', role: 'admin' },
          error: null,
        }),
      } as unknown as ReturnType<typeof supabase.from>);

      // Mock database query for tasks
      vi.spyOn(supabase, 'from').mockReturnValueOnce({
        select: vi.fn().mockReturnValue({
          order: vi.fn().mockResolvedValue({
            data: [
              {
                id: 101,
                title: 'Deploy Patch v1.4.2',
                status: 'done',
                priority: 'High',
                columnId: 'done',
                assignee: 'StaffKeeper',
                created_at: '2026-09-01T00:00:00Z',
              },
            ],
            error: null,
          }),
        }),
      } as unknown as ReturnType<typeof supabase.from>);

      const res = await request(app)
        .get('/api/staff/tasks')
        .set('Authorization', 'Bearer valid-staff-token');

      expect(res.status).toBe(200);
      expect(() => taskListResponseSchema.parse(res.body)).not.toThrow();
    });
  });
});
