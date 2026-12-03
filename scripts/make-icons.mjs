// Regenerates public/icons/* from assets/icon-source.webp (light icon on the
// left half, dark icon on the right, on a transparent background).
// Run: node scripts/make-icons.mjs
import sharp from 'sharp';

const SRC = 'assets/icon-source.webp';
const OUT = 'public/icons';
// Background colour of each icon tile (sampled from the source).
const VARIANTS = { light: '#fdefd4', dark: '#1d3350' };

const { width, height } = await sharp(SRC).metadata();

/** Tight square crop around the non-transparent tile in one half. */
async function crop(half) {
  const x0 = half === 'light' ? 0 : Math.floor(width / 2);
  const w = Math.floor(width / 2);
  const { data, info } = await sharp(SRC).extract({ left: x0, top: 0, width: w, height }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  let minx = w, maxx = 0, miny = height, maxy = 0;
  for (let y = 0; y < info.height; y++) for (let x = 0; x < info.width; x++) {
    if (data[(y * info.width + x) * 4 + 3] > 200) {
      if (x < minx) minx = x; if (x > maxx) maxx = x; if (y < miny) miny = y; if (y > maxy) maxy = y;
    }
  }
  const side = Math.max(maxx - minx, maxy - miny) + 1;
  const cx = Math.round((minx + maxx) / 2), cy = Math.round((miny + maxy) / 2);
  const left = Math.max(0, cx - Math.floor(side / 2)), top = Math.max(0, cy - Math.floor(side / 2));
  return sharp(SRC).extract({ left: x0 + left, top, width: Math.min(side, w - left), height: Math.min(side, height - top) })
    .resize(1024, 1024, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png().toBuffer();
}

for (const [v, bg] of Object.entries(VARIANTS)) {
  const tile = await crop(v); // 1024x1024, rounded corners transparent
  // "any" icons and favicons keep the rounded corners.
  for (const s of [32, 192, 512]) await sharp(tile).resize(s, s).png().toFile(`${OUT}/icon-${v}-${s}.png`);
  // Full-bleed square: Android masks it, iOS rounds it itself.
  const full = await sharp(tile).flatten({ background: bg }).png().toBuffer();
  await sharp(full).resize(180, 180).png().toFile(`${OUT}/apple-touch-icon-${v}.png`);
  // Maskable: art inside the 80% safe zone on a solid background.
  const inner = await sharp(full).resize(820, 820).toBuffer();
  const padded = await sharp({ create: { width: 1024, height: 1024, channels: 3, background: bg } })
    .composite([{ input: inner, gravity: 'center' }]).png().toBuffer();
  await sharp(padded).resize(512, 512).png().toFile(`${OUT}/icon-${v}-maskable-512.png`);
}
console.log('icons written to', OUT);
