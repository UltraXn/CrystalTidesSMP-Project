import { beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import app from '../../app.js';
import supabase from '../../config/supabaseClient.js';

const mockRow = (data: unknown, error: unknown = null) => {
  const eq = vi.fn().mockReturnValue({ maybeSingle: vi.fn().mockResolvedValue({ data, error }) });
  const from = vi.spyOn(supabase, 'from').mockReturnValue({
    select: vi.fn().mockReturnValue({ eq }),
  } as unknown as ReturnType<typeof supabase.from>);
  return { eq, from };
};

const getHead = (path: string, lang = 'es') =>
  request(app).get(`/seo/head?lang=${lang}`).set('X-Seo-Path', path);

describe('GET /seo/head', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('describes a fixed page in the language of the address', async () => {
    const es = await getHead('/launcher/');
    const en = await getHead('/launcher', 'en');

    expect(es.status).toBe(200);
    expect(es.text).toContain('<title>Launcher Lite | Descarga');
    expect(es.text).toContain(
      '<link rel="canonical" href="https://crystaltidessmp.net/launcher" />',
    );
    expect(en.text).toContain('<title>Launcher Lite | Download');
    expect(en.text).toContain(
      '<link rel="canonical" href="https://crystaltidessmp.net/launcher?lang=en" />',
    );
    expect(en.text).toContain('<meta property="og:locale" content="en_US" />');
  });

  it.each(['/account', '/%E0%A4%A', '/constructor'])(
    'has nothing for %s, so nginx keeps the default tags',
    async (path) => {
      const res = await getHead(path);
      expect(res.status).toBe(204);
      expect(res.text).toBe('');
    },
  );

  it('describes a wiki article with its first paragraph', async () => {
    const { eq } = mockRow({
      slug: 'kraken',
      title: '• 3. Kraken',
      content: 'El **jefe** del abismo.\\n\\nSegundo párrafo.',
      created_at: '2026-04-01T10:00:00Z',
      updated_at: null,
    });
    const res = await getHead('/wiki/kraken');

    expect(eq).toHaveBeenCalledWith('slug', 'kraken');
    expect(res.text).toContain('<title>Kraken | Wiki CrystalTides SMP</title>');
    expect(res.text).toContain('<meta name="description" content="El jefe del abismo." />');
    expect(res.text).toContain('"@type":"Article"');
  });

  it('describes a policy under its own address, not the home page', async () => {
    const { eq, from } = mockRow({
      slug: 'privacy',
      title: 'Política de privacidad',
      title_en: 'Privacy policy',
      content: '# Datos\n\nGuardamos **solo** lo necesario.',
      content_en: 'We keep only what we need.',
    });
    const res = await getHead('/policies/privacy', 'en');

    expect(from).toHaveBeenCalledWith('site_policies');
    expect(eq).toHaveBeenCalledWith('slug', 'privacy');
    expect(res.text).toContain('<title>Privacy policy | CrystalTides SMP</title>');
    expect(res.text).toContain('<meta name="robots" content="index, follow" />');
    expect(res.text).toContain(
      '<link rel="canonical" href="https://crystaltidessmp.net/policies/privacy?lang=en" />',
    );
  });

  it('keeps a policy that does not exist out of the index', async () => {
    mockRow(null);
    const res = await getHead('/policies/nada');

    expect(res.text).toContain('<meta name="robots" content="noindex, nofollow" />');
    expect(res.text).not.toContain('rel="canonical"');
  });

  it('leaves an unknown wiki article to the web client, which has articles of its own', async () => {
    mockRow(null);
    expect((await getHead('/wiki/solo-en-la-web')).status).toBe(204);
  });

  it('uses the English texts and the image of a news item, under the address with its slug', async () => {
    const { eq } = mockRow({
      id: 7,
      slug: 'temporada-2',
      status: 'Published',
      title: 'Temporada 2',
      title_en: 'Season 2',
      content: 'Hola',
      content_en: 'Hello',
      image: '/images/s2.webp',
      created_at: '2026-04-01T10:00:00Z',
    });
    const res = await getHead('/news/7', 'en');

    expect(eq).toHaveBeenCalledWith('id', '7');
    expect(res.text).toContain('<title>Season 2 | CrystalTides SMP</title>');
    expect(res.text).toContain('content="https://crystaltidessmp.net/images/s2.webp"');
    expect(res.text).toContain('href="https://crystaltidessmp.net/news/temporada-2?lang=en"');
  });

  it('reveals nothing of a draft and keeps it out of the index', async () => {
    mockRow({ id: 8, slug: 'secreto', status: 'Draft', title: 'Secreto', content: 'Secreto' });
    const res = await getHead('/news/secreto');

    expect(res.text).not.toContain('Secreto');
    expect(res.text).toContain('content="noindex, nofollow"');
    expect(res.text).not.toContain('rel="canonical"');
  });

  it('escapes what a player writes in a thread', async () => {
    mockRow({
      id: 9,
      slug: 'hola',
      title: '"><script>alert(1)</script>',
      content: '</script><img src=x onerror=alert(1)>',
      author_name: '</script>',
      created_at: '2026-04-01T10:00:00Z',
    });
    const res = await getHead('/forum/thread/hola');

    expect(res.text.match(/<\/?script/g)).toHaveLength(2);
    expect(res.text).not.toContain('<img');
    expect(res.text).toContain('content="&quot;&gt;&lt;script&gt;');
  });

  it('answers 500 without a body when the database fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    mockRow(null, new Error('down'));
    const res = await getHead('/news/hola');

    expect(res.status).toBe(500);
    expect(res.text).toBe('');
  });
});
