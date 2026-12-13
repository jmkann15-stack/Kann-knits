// Generates every app icon from one SVG design: a hand holding a ball of yarn.
// Run with: npm run icons   (outputs into /public)
import sharp from 'sharp'
import { writeFile, mkdir } from 'node:fs/promises'

const ROSE = '#B5677A'
const CREAM = '#FBF3E6'
const WRAP = '#D79AA8'
const HAND = '#EAD8BF'
const HAND_PATH =
  'M206 512 L206 420 C 160 400, 126 360, 112 318 L 100 270 C 94 246, 124 236, 136 258 L 156 300 C 170 326, 196 342, 230 346 C 266 350, 300 342, 322 326 L 356 270 C 368 250, 398 256, 396 282 C 404 296, 414 314, 410 334 C 418 352, 410 372, 396 382 C 380 404, 350 418, 324 424 L 324 512 Z'
const CREASES =
  '<path d="M340 316 Q372 310 400 296"/><path d="M336 348 Q372 346 408 336"/><path d="M330 378 Q364 380 396 374"/>'

/** @param {{rounded: boolean, scale?: number}} o */
function handSvg({ rounded, scale = 1 }) {
  // A cupped hand holding a ball of yarn ("Hand" is Mom's maiden name).
  // `scale` shrinks the artwork toward the center (used for maskable safe zone).
  const t = `translate(256 256) scale(${scale}) translate(-256 -256)`
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  <defs><clipPath id="ball"><circle cx="246" cy="222" r="112"/></clipPath></defs>
  <rect width="512" height="512" rx="${rounded ? 112 : 0}" fill="${ROSE}"/>
  <g transform="${t}">
    <!-- ball -->
    <circle cx="246" cy="222" r="112" fill="${CREAM}"/>
    <g clip-path="url(#ball)" fill="none" stroke="${WRAP}" stroke-width="10" stroke-linecap="round">
      <path d="M126 178 Q246 108 366 178"/><path d="M126 214 Q246 144 366 214"/><path d="M126 250 Q246 180 366 250"/>
      <path d="M160 330 Q205 220 310 140"/><path d="M205 345 Q250 240 350 170"/>
    </g>
    <!-- loose strand -->
    <path d="M300 120 C 340 80, 400 90, 420 130" fill="none" stroke="${CREAM}" stroke-width="11" stroke-linecap="round"/>
    <!-- hand -->
    <path fill="${HAND}" stroke="${ROSE}" stroke-width="8" stroke-linejoin="round" d="${HAND_PATH}"/>
    <g fill="none" stroke="${ROSE}" stroke-width="7" stroke-linecap="round" opacity="0.55">${CREASES}</g>
  </g>
</svg>`
}

await mkdir('public', { recursive: true })

const any = Buffer.from(handSvg({ rounded: true }))
const square = Buffer.from(handSvg({ rounded: false }))
const maskable = Buffer.from(handSvg({ rounded: false, scale: 0.78 }))

await writeFile('public/favicon.svg', handSvg({ rounded: true }))
await sharp(any).resize(32, 32).png().toFile('public/favicon-32.png')
await sharp(any).resize(192, 192).png().toFile('public/pwa-192.png')
await sharp(any).resize(512, 512).png().toFile('public/pwa-512.png')
await sharp(maskable).resize(512, 512).png().toFile('public/maskable-512.png')
// Apple touch icon: full-bleed, no transparency (iOS rounds the corners itself).
await sharp(square).resize(180, 180).flatten({ background: ROSE }).png().toFile('public/apple-touch-icon.png')

console.log('Icons written to /public')
