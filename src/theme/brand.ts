/**
 * The mark: a "Z" in three strokes. The app, the icons, the link preview and the store banner all
 * draw it from here. After a change, run `npm run icons` and `npm run store:shots`.
 */
export const brand = {
  /** Navy, only for the logo. Top and bottom of the square. */
  navyTop: '#10294C',
  navyBottom: '#0A1628',
  /** Where a gradient is not possible. */
  navy: '#0B1F3A',
  white: '#F8F9FB',
  /** On a grid of 512 x 512, square included. */
  mark: 'M132 118H380V174H132ZM296 192H380L216 320H132ZM132 338H380V394H132Z',
  /** The same with wider gaps: below 48 px the strokes would run into each other. */
  markSmall: 'M132 118H380V168H132ZM288 199H380L224 313H132ZM132 344H380V394H132Z',
  /** The corner of the square, on the same grid. */
  corner: 115,
  /** "zella" in Outfit, as a drawing. The mark stands at its left, on a grid of 1024 x 272. */
  name: 'M371.1 246.4L324 246.4L421.9 115L469 115L371.1 246.4M466.8 268.3L324 268.3L324 246.4L360.5 231.8L466.8 231.8L466.8 268.3M432.4 129.6L330.6 129.6L330.6 93.1L469 93.1L469 115L432.4 129.6M578.5 272Q552.2 272 531.2 260.1Q510.2 248.3 498 227.5Q485.8 206.6 485.8 180.7Q485.8 154.8 497.8 134.2Q509.9 113.5 530.5 101.5Q551.1 89.4 576.3 89.4Q600.8 89.4 619.6 100.7Q638.4 112.1 649.2 131.8Q659.9 151.5 659.9 176.7Q659.9 181.1 659.4 185.6Q658.8 190.2 657.7 195.7L513.9 195.7L513.9 162.8L636.9 162.8L622 176Q621.2 159.9 615.8 148.9Q610.3 138 600.2 132.1Q590.2 126.3 575.6 126.3Q560.3 126.3 548.9 132.9Q537.6 139.5 531.4 151.3Q525.2 163.2 525.2 179.6Q525.2 196 531.8 208.5Q538.3 220.9 550.4 227.6Q562.4 234.4 578.1 234.4Q591.7 234.4 603.2 229.6Q614.7 224.9 622.7 215.8L648.3 241.7Q635.5 256.7 617.2 264.3Q599 272 578.5 272M730.4 268.3L690.2 268.3L690.2 5.4L730.4 5.4L730.4 268.3M813.3 268.3L773.1 268.3L773.1 5.4L813.3 5.4L813.3 268.3M929.4 272Q905.7 272 886.5 260Q867.3 247.9 856.2 227.3Q845.1 206.6 845.1 181.1Q845.1 155.2 856.2 134.5Q867.3 113.9 886.5 101.7Q905.7 89.4 929.4 89.4Q949.5 89.4 965 98Q980.5 106.6 989.7 121.6Q998.8 136.5 998.8 155.5L998.8 205.9Q998.8 224.9 989.9 239.9Q980.9 254.8 965.2 263.4Q949.5 272 929.4 272M936 234Q958.3 234 972 219.1Q985.7 204.1 985.7 180.7Q985.7 165 979.4 153Q973.2 140.9 962.1 134.2Q951 127.4 936 127.4Q921.4 127.4 910.2 134.2Q899.1 140.9 892.7 153Q886.3 165 886.3 180.7Q886.3 196.4 892.7 208.5Q899.1 220.5 910.2 227.3Q921.4 234 936 234M1023.3 268.3L983.1 268.3L983.1 221.2L990 178.5L983.1 136.2L983.1 93.1L1023.3 93.1',
  nameGrid: { width: 1024, height: 272 },
  nameMark: 'translate(-130 -116.3) scale(0.9855)',
} as const;

/** The whole mark as an SVG, for the scripts that write pictures. */
export const markSvg = ({
  size,
  corner = brand.corner,
  small = false,
}: {
  size: number;
  corner?: number;
  small?: boolean;
}) => `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 512 512">
  <defs><linearGradient id="zella" x1="0" y1="0" x2="0" y2="1"><stop stop-color="${brand.navyTop}"/><stop offset="1" stop-color="${brand.navyBottom}"/></linearGradient></defs>
  <rect width="512" height="512" rx="${corner}" fill="url(#zella)"/><path fill="${brand.white}" d="${small ? brand.markSmall : brand.mark}"/>
</svg>`;
