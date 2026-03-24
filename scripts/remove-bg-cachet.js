/**
 * Supprime le fond blanc/gris de l'image cachet_signature_doc.jpeg
 * et génère cachet_signature_doc.png avec fond transparent.
 *
 * Usage : node scripts/remove-bg-cachet.js
 */

const sharp = require('sharp');
const path  = require('path');

const INPUT  = path.join(__dirname, '../public/cachet_signature_doc.jpeg');
const OUTPUT = path.join(__dirname, '../public/cachet_signature_doc.png');

// Seuil : pixels plus clairs que cette valeur (0-255) deviennent transparents
const THRESHOLD = 210;
// Tolérance de nuance (pour gérer les ombres légères, papier légèrement jauni)
const TOLERANCE = 18;

async function removeBg() {
  const { data, info } = await sharp(INPUT)
    .ensureAlpha()          // ajoute canal alpha si absent
    .raw()
    .toBuffer({ resolveWithObject: true });

  const { width, height, channels } = info; // channels = 4 (RGBA)
  const buf = Buffer.from(data);

  for (let i = 0; i < buf.length; i += channels) {
    const r = buf[i];
    const g = buf[i + 1];
    const b = buf[i + 2];

    // Pixel "blanc/gris papier" : R, G, B tous élevés ET proches l'un de l'autre
    const isLight = r > THRESHOLD && g > THRESHOLD && b > THRESHOLD;
    const isNeutral = Math.max(r, g, b) - Math.min(r, g, b) < TOLERANCE;

    if (isLight && isNeutral) {
      // Transparence progressive selon la luminosité (évite les bords durs)
      const luma = (r * 299 + g * 587 + b * 114) / 1000;
      const alpha = Math.max(0, Math.round((255 - luma) * 2.5));
      buf[i + 3] = Math.min(alpha, 255);
    }
  }

  await sharp(buf, { raw: { width, height, channels } })
    .png({ compressionLevel: 9 })
    .toFile(OUTPUT);

  console.log(`✓ Image générée : ${OUTPUT}`);
}

removeBg().catch((err) => { console.error('Erreur :', err.message); process.exit(1); });
