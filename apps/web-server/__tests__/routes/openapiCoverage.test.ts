import fs from 'node:fs';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import SwaggerParser from '@apidevtools/swagger-parser';
import app from '../../app.js';
import supabase from '../../config/supabaseClient.js';
import { API_OPERATIONS, type ApiOperation } from '../../config/apiOperations.js';
import { buildOpenApiDocument, toOpenApiPath } from '../../config/swagger.js';
import { signInAs } from '../helpers/signInAs.js';

const PLACEHOLDER_ID = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const label = ({ method, path }: Pick<ApiOperation, 'method' | 'path'>) =>
  `${method.toUpperCase()} ${path}`;

/**
 * Signed in, because a router that authenticates everything (/api/auth) would answer
 * 401 for a route that does not exist. Bodies are empty, so nothing is written.
 */
async function isMounted({ method, path }: Pick<ApiOperation, 'method' | 'path'>) {
  const { headers } = signInAs('owner');
  const res = await request(app)[method](path.replace(/:\w+/g, PLACEHOLDER_ID)).set(headers);
  return !String(res.body?.error?.message ?? '').startsWith('Ruta no encontrada');
}

interface DocumentedOperation {
  responses: Record<string, { content: Record<string, { schema: object }> }>;
  security?: object[];
  requestBody?: object;
}
const documented = ({ method, path }: ApiOperation) =>
  buildOpenApiDocument().paths[toOpenApiPath(path)]?.[method] as DocumentedOperation;

beforeEach(() => {
  vi.restoreAllMocks();
  vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.spyOn(supabase, 'rpc').mockResolvedValue({
    data: null,
    error: { message: 'not available in this suite' },
  } as unknown as Awaited<ReturnType<typeof supabase.rpc>>);
});

describe('OpenAPI coverage of the registered operations', () => {
  it.each(API_OPERATIONS.map((operation) => [label(operation), operation] as const))(
    '%s is mounted and documented',
    async (_label, operation) => {
      expect(await isMounted(operation)).toBe(true);

      const entry = documented(operation);
      expect(Object.keys(entry.responses)).toEqual(Object.keys(operation.responses));
      expect(entry.responses).toHaveProperty('200');
      for (const { content } of Object.values(entry.responses)) {
        expect(Object.keys(content['application/json'].schema)).not.toHaveLength(0);
      }
      expect(Boolean(entry.requestBody)).toBe(
        Boolean(operation.requestBody ?? operation.fileField),
      );
    },
  );

  it.each([
    { method: 'get', path: '/api/made-up' },
    // Behind a router that authenticates every request, and with the wrong method.
    { method: 'post', path: '/api/auth/2fa/made-up' },
    { method: 'delete', path: '/api/roadmap/config' },
  ] as const)('notices that $method $path is not mounted', async (operation) => {
    expect(await isMounted(operation)).toBe(false);
  });

  it('marks public operations and how the session and the second factor combine', () => {
    const security = Object.fromEntries(
      API_OPERATIONS.map((operation) => [label(operation), documented(operation).security]),
    );

    expect(security['GET /api/roadmap/config']).toEqual([]);
    expect(security['GET /api/roadmap/streak']).toEqual([{ bearerAuth: [] }]);
    for (const name of ['GET /api/users', 'PATCH /api/users/:id/role']) {
      expect(security[name]).toEqual([
        { bearerAuth: [], adminCookie: [] },
        { bearerAuth: [], adminHeader: [] },
      ]);
    }
  });

  it('does not publish the access route before it exists', () => {
    expect(buildOpenApiDocument().paths).not.toHaveProperty('/admin/access');
  });
});

describe('OpenAPI document', () => {
  type ValidDocument = Parameters<typeof SwaggerParser.validate>[0];

  it('is a valid OpenAPI 3.1 document', async () => {
    const document = buildOpenApiDocument();

    expect(document.openapi).toBe('3.1.0');
    await expect(
      SwaggerParser.validate(document as unknown as ValidDocument),
    ).resolves.toBeTruthy();
  });

  it('would be rejected if a response had no description', async () => {
    const broken = {
      ...buildOpenApiDocument(),
      paths: { '/x': { get: { responses: { 200: {} } } } },
    };

    await expect(SwaggerParser.validate(broken as unknown as ValidDocument)).rejects.toThrow();
  });

  it('matches docs/api/openapi.json (refresh with `pnpm openapi:generate`)', () => {
    const committed = JSON.parse(
      fs.readFileSync(new URL('../../../../docs/api/openapi.json', import.meta.url), 'utf8'),
    );

    expect(committed).toEqual(JSON.parse(JSON.stringify(buildOpenApiDocument())));
  });
});
