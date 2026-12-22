import { describe, it, expect } from 'vitest';
import { findBreakingChanges } from '../../scripts/compareOpenapi.js';

const jsonBody = (schema: object) => ({ content: { 'application/json': { schema } } });

const baseDocument = () => ({
  paths: {
    '/users': {
      get: {
        responses: {
          200: jsonBody({
            type: 'object',
            properties: {
              data: {
                type: 'array',
                items: { type: 'object', properties: { id: {}, email: {} } },
              },
            },
          }),
          401: jsonBody({ anyOf: [{ $ref: '#/components/schemas/ApiError' }] }),
        },
      },
      post: {
        parameters: [{ in: 'query', name: 'notify' }],
        requestBody: jsonBody({ type: 'object', properties: { name: {} }, required: [] }),
        responses: { 200: { description: 'ok' } },
      },
    },
  },
  components: { schemas: { ApiError: { type: 'object', properties: { error: {} } } } },
});

describe('findBreakingChanges', () => {
  it('accepts identical documents and additions', () => {
    const next = structuredClone(baseDocument()) as ReturnType<typeof baseDocument> & {
      paths: Record<string, unknown>;
    };
    next.paths['/news'] = { get: { responses: {} } };
    Object.assign(next.paths['/users'].get.responses, { 503: { description: 'down' } });

    expect(findBreakingChanges(baseDocument(), next)).toEqual([]);
  });

  it('reports a removed operation', () => {
    const next = baseDocument();
    Reflect.deleteProperty(next.paths['/users'], 'post');

    expect(findBreakingChanges(baseDocument(), next)).toEqual([
      'POST /users: the operation was removed',
    ]);
  });

  it('reports removed statuses and fields, through arrays and references', () => {
    const removedStatus = baseDocument();
    Reflect.deleteProperty(removedStatus.paths['/users'].get.responses, '401');
    const removedFields = JSON.parse(
      JSON.stringify(baseDocument())
        .replace('"email":{}', '"mail":{}')
        .replace('"error":{}', '"fault":{}'),
    );

    expect(findBreakingChanges(baseDocument(), removedStatus)).toEqual([
      'GET /users: response 401 was removed',
    ]);
    expect(findBreakingChanges(baseDocument(), removedFields)).toEqual([
      'GET /users: response 200 lost the field data[].email',
      'GET /users: response 401 lost the field error',
    ]);
  });

  it('reports newly required fields and parameters', () => {
    const next = JSON.parse(
      JSON.stringify(baseDocument())
        .replace('"required":[]', '"required":["name"]')
        .replace('"name":"notify"', '"name":"notify","required":true'),
    );

    expect(findBreakingChanges(baseDocument(), next)).toEqual([
      'POST /users: name is now required',
      'POST /users: query parameter notify is now required',
    ]);
  });

  it('does not loop on a schema that references itself', () => {
    const recursive = {
      paths: { '/tree': { get: { responses: { 200: jsonBody({ $ref: '#/node' }) } } } },
      node: { properties: { child: { $ref: '#/node' } } },
    };

    expect(findBreakingChanges(recursive, recursive)).toEqual([]);
  });
});
