import type { ZodType } from 'zod';
import {
  adminUserListResponseSchema,
  apiErrorResponseSchema,
  messageErrorResponseSchema,
  roadmapClaimResponseSchema,
  roadmapConfigResponseSchema,
  roadmapStreakResponseSchema,
  textErrorResponseSchema,
  updateRoadmapConfigPayloadSchema,
  updateRoadmapConfigResponseSchema,
  updateSettingPayloadSchema,
  updateSettingResponseSchema,
  updateUserRolePayloadSchema,
  updateUserRoleResponseSchema,
  uploadModResponseSchema,
  validationErrorResponseSchema,
  verify2FAPayloadSchema,
  verify2FAResponseSchema,
} from '@crystaltides/shared';
import { ADMIN_ROLES } from '../utils/roleUtils.js';

/** `human-session` also refuses the bot API key, which `session` accepts. */
export type OperationAuth = 'public' | 'session' | 'human-session';

export interface ApiOperation {
  method: 'get' | 'post' | 'put' | 'patch' | 'delete';
  /** Full path as Express mounts it. */
  path: string;
  tag: string;
  summary: string;
  /** Includes the scope: whose data the caller can reach. */
  description?: string;
  auth: OperationAuth;
  /** Roles accepted by `checkRole`; absent when any account may call it. */
  roles?: readonly string[];
  requires2FA?: boolean;
  /** Query parameters, by name. */
  query?: Readonly<Record<string, string>>;
  requestBody?: ZodType;
  /** Name of the multipart field when the body is a file. */
  fileField?: string;
  /** Every shape the operation answers with, per status. */
  responses: Readonly<Record<number, readonly ZodType[]>>;
}

/** Answers of the middleware every `/api` route goes through. */
const COMMON = { 429: [apiErrorResponseSchema], 500: [apiErrorResponseSchema] } as const;
const WITH_SESSION = {
  ...COMMON,
  401: [apiErrorResponseSchema],
  503: [apiErrorResponseSchema],
} as const;
/** Invalid fields use the validation shape; malformed JSON, the envelope. */
const INVALID_BODY = [validationErrorResponseSchema, apiErrorResponseSchema] as const;
/** The role check and the cross-site guard answer with plain text; everything else, the envelope. */
const FORBIDDEN = [textErrorResponseSchema, apiErrorResponseSchema] as const;

/**
 * Operations with a verified contract. It records the policy the code enforces today.
 * Routes are not built from it: openapiCoverage.test.ts checks that both agree.
 */
export const API_OPERATIONS: readonly ApiOperation[] = [
  {
    method: 'post',
    path: '/api/auth/2fa/verify',
    tag: 'Autenticación',
    summary: 'Verificar el segundo factor',
    description:
      'Comprueba un código del titular de la sesión y abre una sesión administrativa de 15 minutos en la cookie firmada `admin_2fa_token`. Máximo 5 códigos cada 15 minutos.',
    auth: 'session',
    requestBody: verify2FAPayloadSchema,
    responses: {
      ...WITH_SESSION,
      200: [verify2FAResponseSchema],
      400: INVALID_BODY,
      403: FORBIDDEN,
    },
  },
  {
    method: 'get',
    path: '/api/users',
    tag: 'Usuarios',
    summary: 'Listar todos los usuarios',
    auth: 'session',
    roles: ADMIN_ROLES,
    query: { search: 'Buscar por nombre o email' },
    responses: {
      ...WITH_SESSION,
      200: [adminUserListResponseSchema],
      403: [textErrorResponseSchema],
    },
  },
  {
    method: 'patch',
    path: '/api/users/:id/role',
    tag: 'Usuarios',
    summary: 'Actualizar rol de usuario',
    description:
      'Nadie puede asignar un rango superior al suyo ni modificar a alguien de igual o mayor autoridad.',
    auth: 'session',
    roles: ADMIN_ROLES,
    requires2FA: true,
    requestBody: updateUserRolePayloadSchema,
    responses: {
      ...WITH_SESSION,
      200: [updateUserRoleResponseSchema],
      400: INVALID_BODY,
      403: FORBIDDEN,
      404: [apiErrorResponseSchema],
    },
  },
  {
    method: 'get',
    path: '/api/roadmap/config',
    tag: 'Roadmap',
    summary: 'Calendario de recompensas diarias',
    description: 'Devuelve el calendario inicial solo si el guardado está vacío.',
    auth: 'public',
    responses: { ...COMMON, 200: [roadmapConfigResponseSchema] },
  },
  {
    method: 'get',
    path: '/api/roadmap/streak',
    tag: 'Roadmap',
    summary: 'Racha del titular de la sesión',
    description: 'Solo la racha propia: no admite consultar la de otra persona.',
    auth: 'human-session',
    responses: {
      ...WITH_SESSION,
      200: [roadmapStreakResponseSchema],
      403: [apiErrorResponseSchema],
    },
  },
  {
    method: 'post',
    path: '/api/roadmap/claim',
    tag: 'Roadmap',
    summary: 'Reclamar la recompensa del día',
    description:
      'Solo para el titular de la sesión. Repetirla termina una entrega interrumpida sin abonarla dos veces.',
    auth: 'human-session',
    responses: {
      ...WITH_SESSION,
      200: [roadmapClaimResponseSchema],
      400: [apiErrorResponseSchema],
      403: FORBIDDEN,
      409: [apiErrorResponseSchema],
    },
  },
  {
    method: 'put',
    path: '/api/roadmap/admin/config',
    tag: 'Roadmap',
    summary: 'Guardar el calendario de recompensas',
    auth: 'session',
    roles: ADMIN_ROLES,
    requires2FA: true,
    requestBody: updateRoadmapConfigPayloadSchema,
    responses: {
      ...WITH_SESSION,
      200: [updateRoadmapConfigResponseSchema],
      400: INVALID_BODY,
      403: FORBIDDEN,
    },
  },
  {
    method: 'put',
    path: '/api/settings/:key',
    tag: 'Configuración',
    summary: 'Actualizar un ajuste del sitio',
    auth: 'session',
    roles: ADMIN_ROLES,
    requestBody: updateSettingPayloadSchema,
    responses: {
      ...WITH_SESSION,
      200: [updateSettingResponseSchema],
      400: INVALID_BODY,
      403: [textErrorResponseSchema],
      500: [textErrorResponseSchema],
    },
  },
  {
    method: 'post',
    path: '/api/admin/upload-mod',
    tag: 'Administración',
    summary: 'Subir un mod (.jar, máximo 50 MB)',
    auth: 'session',
    roles: ADMIN_ROLES,
    fileField: 'file',
    responses: {
      ...WITH_SESSION,
      200: [uploadModResponseSchema],
      400: [messageErrorResponseSchema],
      403: [textErrorResponseSchema],
      // Files refused before the controller (wrong type, too large) use the envelope.
      500: [messageErrorResponseSchema, apiErrorResponseSchema],
    },
  },
];
