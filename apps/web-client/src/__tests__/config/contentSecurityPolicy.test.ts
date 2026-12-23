// @vitest-environment node
import { readdirSync, readFileSync } from 'node:fs';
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
  it('runs no inline code and no script of another host but the one of Cloudflare', () => {
    const scripts = directives.get('script-src') ?? [];

    expect(scripts).toContain("'self'");
    expect(scripts).not.toContain("'unsafe-inline'");
    expect(scripts).not.toContain("'unsafe-eval'");
    // Hosts with JSONP or old libraries, like www.google.com, let an injected tag run anything.
    // This one only serves the Web Analytics that Cloudflare adds to our HTML.
    expect(scripts.filter((source) => source.includes('//'))).toEqual([
      'https://static.cloudflareinsights.com',
    ]);
  });

  it('blocks nothing the static pages need, such as the one Microsoft sends players back to', () => {
    const folder = new URL('../../../public/', import.meta.url);
    const pages = readdirSync(folder).filter((name) => name.endsWith('.html'));

    expect(pages).toContain('ms-callback.html');
    for (const page of pages) {
      const html = readFileSync(new URL(page, folder), 'utf8');
      const scripts = [...html.matchAll(/<script\b([^>]*)>([^<]*)/gi)];
      expect(scripts.length).toBeGreaterThan(0);
      for (const [, attributes, inline] of scripts) {
        expect(attributes).toMatch(/src="\/[^/"]+"/);
        expect(inline.trim()).toBe('');
      }
      expect(html).not.toMatch(/\son\w+=|javascript:/i);
    }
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
