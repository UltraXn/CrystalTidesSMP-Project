import type { ZodType } from 'zod';
import {
  adminAccessResponseSchema,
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
  type Permission,
} from '@crystaltides/shared';

/**
 * Both kinds of session refuse the bot API key. `session` may reuse an identity for 60 s;
 * `human-session` checks it with Supabase every time.
 */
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
  /** Needed together with a verified second factor; absent when any account may call it. */
  permission?: Permission;
  /** Query parameters, by name. */
  query?: Readonly<Record<string, string>>;
  requestBody?: ZodType;
  /** Name of the multipart field when the body is a file. */
  fileField?: string;
  /** Every shape the operation answers with, per status. */
  responses: Readonly<Record<number, readonly ZodType[]>>;
}

const HUMAN_SESSION = 'human-session';

/** Answers of the middleware every `/api` route goes through. */
const COMMON = { 429: [apiErrorResponseSchema], 500: [apiErrorResponseSchema] } as const;
const WITH_SESSION = {
  ...COMMON,
  401: [apiErrorResponseSchema],
  503: [apiErrorResponseSchema],
} as const;
/** Invalid fields use the validation shape; malformed JSON, the envelope. */
const INVALID_BODY = [validationErrorResponseSchema, apiErrorResponseSchema] as const;
/** The cross-site guard, which only looks at writes, answers with plain text. */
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
    auth: HUMAN_SESSION,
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
    path: '/api/admin/access',
    tag: 'Administración',
    summary: 'Acceso al panel de quien pregunta',
    description:
      'Rol, permisos y caducidad del segundo factor. Si falta algo, el código del 403 dice qué: `INSUFFICIENT_PERMISSIONS`, `2FA_ENROLLMENT_REQUIRED` o `2FA_REQUIRED`. Nunca se guarda en caché.',
    auth: HUMAN_SESSION,
    permission: 'panel.access',
    responses: {
      ...WITH_SESSION,
      200: [adminAccessResponseSchema],
      403: [apiErrorResponseSchema],
    },
  },
  {
    method: 'get',
    path: '/api/users',
    tag: 'Usuarios',
    summary: 'Listar todos los usuarios',
    auth: HUMAN_SESSION,
    permission: 'users.read',
    query: { search: 'Buscar por nombre o email' },
    responses: {
      ...WITH_SESSION,
      200: [adminUserListResponseSchema],
      403: [apiErrorResponseSchema],
    },
  },
  {
    method: 'patch',
    path: '/api/users/:id/role',
    tag: 'Usuarios',
    summary: 'Actualizar rol de usuario',
    description:
      'Nadie puede cambiar su propio rango ni dejar el sitio sin una cuenta propietaria. El cambio vale desde la siguiente petición de la cuenta.',
    auth: HUMAN_SESSION,
    permission: 'roles.assign',
    requestBody: updateUserRolePayloadSchema,
    responses: {
      ...WITH_SESSION,
      200: [updateUserRoleResponseSchema],
      400: INVALID_BODY,
      403: FORBIDDEN,
      404: [apiErrorResponseSchema],
      409: [apiErrorResponseSchema],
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
    auth: HUMAN_SESSION,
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
    auth: HUMAN_SESSION,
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
    auth: HUMAN_SESSION,
    permission: 'rewards.manage',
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
    auth: HUMAN_SESSION,
    permission: 'settings.write',
    requestBody: updateSettingPayloadSchema,
    responses: {
      ...WITH_SESSION,
      200: [updateSettingResponseSchema],
      400: INVALID_BODY,
      403: FORBIDDEN,
      500: [textErrorResponseSchema, apiErrorResponseSchema],
    },
  },
  {
    method: 'post',
    path: '/api/admin/upload-mod',
    tag: 'Administración',
    summary: 'Subir un mod (.jar, máximo 50 MB)',
    auth: HUMAN_SESSION,
    permission: 'settings.write',
    fileField: 'file',
    responses: {
      ...WITH_SESSION,
      200: [uploadModResponseSchema],
      // Files refused before the controller (wrong type, too large) use the envelope.
      400: [messageErrorResponseSchema, apiErrorResponseSchema],
      403: FORBIDDEN,
      413: [apiErrorResponseSchema],
      500: [messageErrorResponseSchema, apiErrorResponseSchema],
    },
  },
];
