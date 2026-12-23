// @vitest-environment node
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/** nginx serves the HTML of the site, so its file is the policy visitors get. */
const NGINX = readFileSync(
  new URL('../../../../../deploy/nginx/nginx.conf', import.meta.url),
  'utf8',
);

const policy = /set \$csp_policy "([^"]+)"/.exec(NGINX)?.[1] ?? '';
const directives = new Map(
  policy
    .split(';')
    .map((directive) => directive.trim().split(/\s+/))
    .map(([name, ...sources]) => [name, sources]),
);

describe('Content-Security-Policy of the site', () => {
  it('runs no inline code and no script of another host', () => {
    const scripts = directives.get('script-src') ?? [];

    expect(scripts).toContain("'self'");
    expect(scripts).not.toContain("'unsafe-inline'");
    expect(scripts).not.toContain("'unsafe-eval'");
    // Hosts with JSONP or old libraries, like www.google.com, let an injected tag run anything.
    expect(scripts.filter((source) => source.includes('//'))).toEqual([]);
  });

  // None of these falls back to default-src, except object-src.
  it.each([
    ['base-uri', "'self'"],
    ['form-action', "'self'"],
    ['frame-ancestors', "'none'"],
    ['object-src', "'none'"],
  ])('%s is %s', (name, value) => {
    expect(directives.get(name)).toEqual([value]);
  });

  it('talks to the API and to Supabase', () => {
    expect(directives.get('connect-src')).toEqual(
      expect.arrayContaining([
        "'self'",
        'https://api.crystaltidessmp.net',
        'https://*.supabase.co',
        'wss://*.supabase.co',
      ]),
    );
  });

  it('shows the images of other sites and the textures inside the 3D models', () => {
    // Avatars of Discord and Twitch, Ko-fi, wiki icons and the banners of the news.
    expect(directives.get('img-src')).toEqual(["'self'", 'data:', 'https:', 'blob:']);
    expect(directives.get('connect-src')).toEqual(expect.arrayContaining(['data:', 'blob:']));
  });

  it('is repeated wherever a location sets its own headers, which drops the inherited ones', () => {
    const locations = NGINX.split(/^ {4}location /m).slice(1);
    const withOwnHeaders = locations.filter((block) =>
      block.split(/^ {4}\}/m)[0].includes('add_header'),
    );

    expect(withOwnHeaders.length).toBeGreaterThan(0);
    for (const block of withOwnHeaders) {
      expect(block).toContain('add_header Content-Security-Policy $csp_policy always;');
    }
  });
});
