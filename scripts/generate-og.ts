// Link preview (public/og.jpg) and the iOS home screen icon. Runs with `npm run icons`.
import sharp from 'sharp';

const [width, height] = [1200, 630];
const words = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">
  <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="0">
    <stop offset="0" stop-color="#000" stop-opacity="0.92"/><stop offset="0.75" stop-color="#000" stop-opacity="0"/>
  </linearGradient></defs>
  <rect width="100%" height="100%" fill="url(#g)"/>
  <g transform="translate(80 200) scale(0.9)">
    <rect width="100" height="100" rx="24" fill="#1F4BFF"/>
    <path d="M24 24H78L76 38L45 62H74L71 76H20L22 62L53 38H22Z" fill="#fff"/>
  </g>
  <text x="80" y="380" fill="#fff" font-family="Inter, Helvetica, Arial, sans-serif" font-weight="700" font-size="60">Seu esporte inteiro.</text>
  <text x="80" y="450" fill="#fff" font-family="Inter, Helvetica, Arial, sans-serif" font-weight="700" font-size="60">Num app só.</text>
</svg>`;

async function main() {
  await sharp('assets/photos/hero-running.jpg')
    .resize(width, height, { fit: 'cover' })
    .composite([{ input: Buffer.from(words) }])
    .jpeg({ quality: 82, mozjpeg: true })
    .toFile('public/og.jpg');
  await sharp('assets/images/icon.png').resize(180, 180).png().toFile('public/apple-touch-icon.png');
}

void main();
