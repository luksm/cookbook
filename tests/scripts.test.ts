import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { spawn } from 'node:child_process';
import { createServer, type Server } from 'node:http';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import sharp from 'sharp';
import { slugify } from '../src/lib/slug';

const root = resolve(__dirname, '..');
const fixtures = resolve(__dirname, 'fixtures');
const fixtureRecipes = join(fixtures, 'recipes');
// Copies of the sample recipes: the tests must not depend on recipes/, which may be deleted.
const sampleRecipes = join(fixtures, 'sample-recipes');

// Async (not spawnSync): the fetch-image tests need this process's event loop to serve HTTP.
function run(script: string, args: string[], stdin?: string) {
  return new Promise<{ code: number | null; out: string; err: string }>((done) => {
    const p = spawn(process.execPath, [join(root, 'scripts', script), ...args], { cwd: root });
    p.stdin.end(stdin ?? '');
    let out = '';
    let err = '';
    p.stdout.on('data', (d) => (out += d));
    p.stderr.on('data', (d) => (err += d));
    p.on('close', (code) => done({ code, out: out.trim(), err: err.trim() }));
  });
}

describe('extract-jsonld', () => {
  it('finds a Recipe inside @graph, with @type as an array, skipping bad JSON', async () => {
    const r = await run('extract-jsonld.mjs', [join(fixtures, 'graph.html')]);
    expect(r.code).toBe(0);
    expect(JSON.parse(r.out).name).toBe('Graph Soup');
  });

  it('exits 2 when there is no Recipe', async () => {
    const r = await run('extract-jsonld.mjs', [join(fixtures, 'none.html')]);
    expect(r.code).toBe(2);
  });
});

describe('find-by-source', () => {
  it('matches ignoring www, utm params and trailing slash (fixture dir)', async () => {
    const r = await run('find-by-source.mjs', ['https://www.example.com/x/?utm_source=a', fixtureRecipes]);
    expect(r.code).toBe(1);
    expect(r.out).toBe('x');
  });

  it('keeps non-utm params significant', async () => {
    expect((await run('find-by-source.mjs', ['https://example.com/x?id=2', fixtureRecipes])).code).toBe(0);
  });

  it('exits 0 with no output when nothing matches', async () => {
    const r = await run('find-by-source.mjs', ['https://example.com/other', fixtureRecipes]);
    expect(r.code).toBe(0);
    expect(r.out).toBe('');
  });

  it('exits 3 (not 1) with a stderr message when a recipe is malformed', async () => {
    const r = await run('find-by-source.mjs', ['https://example.com/x', join(fixtures, 'bad-recipes')]);
    expect(r.code).toBe(3);
    expect(r.out).toBe('');
    expect(r.err).toMatch(/failed/);
  });

  it('matches a sample recipe source with variants (sample-recipes fixture)', async () => {
    for (const u of [
      'https://example.com/lemon-garlic-roast-chicken',
      'https://www.example.com/lemon-garlic-roast-chicken/',
      'https://example.com/lemon-garlic-roast-chicken?utm_medium=x&utm_campaign=y',
    ]) {
      const r = await run('find-by-source.mjs', [u, sampleRecipes]);
      expect(r.code, u).toBe(1);
      expect(r.out).toBe('lemon-garlic-roast-chicken');
    }
  });
});

describe('fetch-image', () => {
  let server: Server;
  let base = '';
  let dir = '';
  beforeAll(async () => {
    dir = mkdtempSync(join(tmpdir(), 'fetch-image-'));
    const png = await sharp({
      create: { width: 2400, height: 1200, channels: 3, background: '#c33' },
    })
      .png()
      .toBuffer();
    server = createServer((req, res) => {
      if (req.url === '/pic.png') {
        res.writeHead(200, { 'content-type': 'image/png' });
        res.end(png);
      } else {
        res.writeHead(200, { 'content-type': 'text/html' });
        res.end('<html>nope</html>');
      }
    });
    await new Promise<void>((ok) => server.listen(0, '127.0.0.1', ok));
    const addr = server.address();
    base = `http://127.0.0.1:${typeof addr === 'object' && addr ? addr.port : 0}`;
  });
  afterAll(async () => {
    await new Promise((ok) => server.close(ok));
    rmSync(dir, { recursive: true, force: true });
  });

  it('downloads, resizes to <=1600px wide and writes WebP', async () => {
    const out = join(dir, 'hero.webp');
    const r = await run('fetch-image.mjs', [`${base}/pic.png`, out]);
    expect(r.code).toBe(0);
    expect(r.out).toBe(out);
    const meta = await sharp(readFileSync(out)).metadata();
    expect(meta.format).toBe('webp');
    expect(meta.width).toBe(1600);
  });

  it('fails on non-image content', async () => {
    const r = await run('fetch-image.mjs', [`${base}/page.html`, join(dir, 'bad.webp')]);
    expect(r.code).not.toBe(0);
  });
});

describe('list-taxonomy', () => {
  it('lists used values from the recipes dir', async () => {
    const r = await run('list-taxonomy.mjs', [fixtureRecipes]);
    expect(r.code).toBe(0);
    const t = JSON.parse(r.out);
    expect(t.courses).toEqual(['main']);
    expect(t.categories).toEqual(['fixture']);
    expect(t.tags).toEqual(['test-tag']);
    expect(t.items).toEqual(['fixture item']);
    expect(t.cuisines).toEqual([]);
  });

  it('lists sample recipe items and slugs', async () => {
    const t = JSON.parse((await run('list-taxonomy.mjs', [sampleRecipes])).out);
    expect(t.items).toContain('garlic');
    expect(t.items).toContain('olive oil');
    expect(t.slugs).toEqual(['crispy-smashed-potatoes', 'lemon-garlic-roast-chicken', 'pao-de-queijo']);
  });

  it('runs on the default recipes dir (whatever it holds, even nothing)', async () => {
    const r = await run('list-taxonomy.mjs', []);
    expect(r.code).toBe(0);
    expect(Array.isArray(JSON.parse(r.out).slugs)).toBe(true);
  });
});

describe('slugify.mjs', () => {
  it('slugifies Bacalhau à Brás to bacalhau-a-bras', async () => {
    expect((await run('slugify.mjs', [], 'Bacalhau à Brás\n')).out).toBe('bacalhau-a-bras');
    expect((await run('slugify.mjs', ['Bacalhau à Brás'])).out).toBe('bacalhau-a-bras');
  });

  it('reads the title from stdin and treats $(...) and backticks literally', async () => {
    const title = 'Soup $(echo x) `echo y` "q" \'s\'';
    const r = await run('slugify.mjs', [], title);
    expect(r.code).toBe(0);
    expect(r.out).toBe(slugify(title));
    expect(r.out).toBe('soup-echo-x-echo-y-q-s');
  });

  it('exits 65 with no output when the slug would be empty (non-Latin title)', async () => {
    const r = await run('slugify.mjs', [], 'Борщ\n');
    expect(r.code).toBe(65);
    expect(r.out).toBe('');
    expect(r.err).toMatch(/empty slug/);
  });

  it('agrees with src/lib/slug.ts on accented input', async () => {
    for (const title of ['Pão de Queijo', 'Frango à Brasileira!', '  Crème brûlée -- ÇÃO  ', 'a'.repeat(100)]) {
      expect((await run('slugify.mjs', [title])).out).toBe(slugify(title));
    }
  });
});
