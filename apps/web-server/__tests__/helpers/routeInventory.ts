import fs from 'node:fs';
import type { Router } from 'express';

export interface MountedRoute {
  method: string;
  /** Full path as Express mounts it. */
  path: string;
}

const APP_SOURCE = new URL('../../app.ts', import.meta.url);

const joinPath = (prefix: string, path: string) =>
  path === '/' ? prefix : `${prefix === '/' ? '' : prefix}${path}`;

function routesOf(prefix: string, router: Router): MountedRoute[] {
  return router.stack.flatMap(({ route }) => {
    if (!route) return [];
    const methods = new Set(route.stack.map((layer) => layer.method ?? 'all'));
    return [...methods].map((method) => ({ method, path: joinPath(prefix, String(route.path)) }));
  });
}

/**
 * Every route under /api, read from the real routers. Express does not keep the mount
 * path of a router, so it comes from the `app.use('/api/x', ...)` lines of app.ts.
 */
export async function listApiRoutes(): Promise<MountedRoute[]> {
  const source = fs.readFileSync(APP_SOURCE, 'utf8');
  const files = new Map(
    [...source.matchAll(/import (\w+) from '(\.\/routes\/\w+)\.js'/g)].map(([, name, file]) => [
      name,
      file,
    ]),
  );
  const mounts = [...source.matchAll(/app\.use\('(\/api\/[^']+)',(?:[^;]*,)? (\w+)\);/g)];
  const routers = await Promise.all(
    mounts.map(async ([, prefix, name]) => {
      const file = files.get(name);
      if (!file) throw new Error(`No route file for ${prefix}`);
      const module = (await import(new URL(`../../${file}.ts`, import.meta.url).href)) as {
        default: Router;
      };
      return routesOf(prefix, module.default);
    }),
  );
  return routers.flat();
}
