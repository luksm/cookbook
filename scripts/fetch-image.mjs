// Usage: node scripts/fetch-image.mjs <url> <outPath>
// Downloads an image, resizes to at most 1600px wide, saves WebP q80, prints outPath.
// Exits non-zero on HTTP errors or non-image content.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import sharp from 'sharp';

const [url, out] = process.argv.slice(2);
if (!url || !out) {
  console.error('usage: fetch-image.mjs <url> <outPath>');
  process.exit(64);
}

try {
  const res = await fetch(url, {
    headers: { 'user-agent': 'Mozilla/5.0 (compatible; cookbook-importer)' },
    redirect: 'follow',
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const type = res.headers.get('content-type') ?? '';
  if (!type.toLowerCase().startsWith('image/')) throw new Error(`not an image (content-type: ${type || 'none'})`);
  const buf = Buffer.from(await res.arrayBuffer());
  const webp = await sharp(buf).rotate().resize({ width: 1600, withoutEnlargement: true }).webp({ quality: 80 }).toBuffer();
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, webp);
  console.log(out);
} catch (e) {
  console.error(`fetch-image failed: ${e.message}`);
  process.exit(1);
}
