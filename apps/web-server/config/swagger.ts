import swaggerJsdoc from 'swagger-jsdoc';
import { z, type ZodType } from 'zod';
import {
  apiErrorResponseSchema,
  messageErrorResponseSchema,
  textErrorResponseSchema,
  validationErrorResponseSchema,
} from '@crystaltides/shared';
import { API_OPERATIONS, type ApiOperation } from './apiOperations.js';

export interface OpenApiDocument {
  openapi: string;
  paths: Record<string, Record<string, object>>;
  [key: string]: unknown;
}

/** Error shapes shared by most operations: published once and referenced. */
const COMPONENT_SCHEMAS: readonly (readonly [string, ZodType])[] = [
  ['ApiError', apiErrorResponseSchema],
  ['TextError', textErrorResponseSchema],
  ['ValidationError', validationErrorResponseSchema],
  ['MessageError', messageErrorResponseSchema],
];
const componentNames = new Map(COMPONENT_SCHEMAS.map(([name, schema]) => [schema, name]));

const STATUS_DESCRIPTIONS: Readonly<Record<string, string>> = {
  200: 'Operación realizada',
  400: 'Entrada inválida',
  401: 'Sesión ausente o caducada',
  403: 'Sin permiso, o falta el segundo factor',
  404: 'No encontrado',
  409: 'Conflicto con el estado actual',
  413: 'Archivo demasiado grande',
  429: 'Demasiadas solicitudes',
  500: 'Error interno',
  503: 'Dependencia no disponible',
};

const options: swaggerJsdoc.Options = {
  definition: {
    openapi: '3.1.0',
    info: {
      title: 'CrystalTides SMP API',
      version: '1.0.0',
      description:
        'API oficial para la gestión del sitio web, panel de administración y servicios de juego de CrystalTides SMP.\n\nLas operaciones con `x-verified-contract` se comprueban contra respuestas reales; el resto procede de anotaciones. Las que exigen segundo factor necesitan la sesión y, además, la cookie `admin_2fa_token` o la cabecera `x-admin-token`.',
      contact: {
        name: 'Soporte CrystalTides',
        url: 'https://crystaltidessmp.net/support',
      },
    },
    servers: [
      {
        url: 'http://localhost:3001/api',
        description: 'Servidor de Desarrollo',
      },
      {
        url: 'https://api.crystaltidessmp.net/api',
        description: 'Servidor de Producción',
      },
    ],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
        },
        adminCookie: { type: 'apiKey', in: 'cookie', name: 'admin_2fa_token' },
        adminHeader: { type: 'apiKey', in: 'header', name: 'x-admin-token' },
      },
      schemas: Object.fromEntries(
        COMPONENT_SCHEMAS.map(([name, schema]) => [name, toJsonSchema(schema, 'output')]),
      ),
    },
    security: [
      {
        bearerAuth: [],
      },
    ],
  },
  // Archivos donde buscar anotaciones @swagger
  apis: ['./routes/*.ts', './routes/*.js'],
};

function toJsonSchema(schema: ZodType, io: 'input' | 'output'): object {
  const jsonSchema = z.toJSONSchema(schema, { io });
  // Redundant here: 2020-12 is already the dialect of OpenAPI 3.1.
  delete jsonSchema.$schema;
  return jsonSchema;
}

function toResponseSchema(schemas: readonly ZodType[]): object {
  const converted = schemas.map((schema) => {
    const name = componentNames.get(schema);
    return name ? { $ref: `#/components/schemas/${name}` } : toJsonSchema(schema, 'output');
  });
  return converted.length === 1 ? converted[0] : { anyOf: converted };
}

function toSecurity({ auth: access, permission }: ApiOperation): Record<string, string[]>[] {
  if (access === 'public') return [];
  if (!permission) return [{ bearerAuth: [] }];
  // Within one entry every scheme is required; separate entries are alternatives.
  return [
    { bearerAuth: [], adminCookie: [] },
    { bearerAuth: [], adminHeader: [] },
  ];
}

function toParameters({ path, query = {} }: ApiOperation): object[] {
  const inPath = [...path.matchAll(/:(\w+)/g)].map(([, name]) => ({
    in: 'path',
    name,
    required: true,
    schema: { type: 'string' },
  }));
  const inQuery = Object.entries(query).map(([name, description]) => ({
    in: 'query',
    name,
    description,
    schema: { type: 'string' },
  }));
  return [...inPath, ...inQuery];
}

function toRequestBody({ requestBody, fileField }: ApiOperation): object | undefined {
  if (requestBody) {
    const schema = toJsonSchema(requestBody, 'input');
    return { required: true, content: { 'application/json': { schema } } };
  }
  if (!fileField) return undefined;
  const schema = {
    type: 'object',
    properties: { [fileField]: { type: 'string', contentMediaType: 'application/java-archive' } },
    required: [fileField],
  };
  return { required: true, content: { 'multipart/form-data': { schema } } };
}

function toOperationObject(operation: ApiOperation): object {
  const parameters = toParameters(operation);
  const requestBody = toRequestBody(operation);
  return {
    tags: [operation.tag],
    summary: operation.summary,
    ...(operation.description ? { description: operation.description } : {}),
    'x-verified-contract': true,
    'x-auth': operation.auth,
    ...(operation.permission ? { 'x-required-permission': operation.permission } : {}),
    security: toSecurity(operation),
    ...(parameters.length > 0 ? { parameters } : {}),
    ...(requestBody ? { requestBody } : {}),
    responses: Object.fromEntries(
      Object.entries(operation.responses).map(([status, schemas]) => [
        status,
        {
          description: STATUS_DESCRIPTIONS[status],
          content: { 'application/json': { schema: toResponseSchema(schemas) } },
        },
      ]),
    ),
  };
}

/** `/api/users/:id/role` → `/users/{id}/role`: the servers already end in `/api`. */
export const toOpenApiPath = (path: string): string =>
  path.replace(/^\/api/, '').replace(/:(\w+)/g, '{$1}');

/** The registry plus the comments of the routes that are not in it yet. */
export function buildOpenApiDocument(
  operations: readonly ApiOperation[] = API_OPERATIONS,
): OpenApiDocument {
  const document = swaggerJsdoc(options) as OpenApiDocument;
  for (const operation of operations) {
    const path = toOpenApiPath(operation.path);
    document.paths[path] = {
      ...document.paths[path],
      [operation.method]: toOperationObject(operation),
    };
  }
  return document;
}
