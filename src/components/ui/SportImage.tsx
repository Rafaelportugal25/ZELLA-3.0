import { Image } from 'expo-image';
import { useId } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, {
  Circle,
  Defs,
  G,
  LinearGradient,
  Path,
  RadialGradient,
  Rect,
  Stop,
} from 'react-native-svg';

import { sportPhotos } from '@/data/images';
import { mix } from '@/lib/color';
import { createRandom, hash, type Random } from '@/lib/random';
import { art, sportColors } from '@/theme';
import type { SportId } from '@/types/models';

export interface SportImageProps {
  sport: SportId;
  /** The same seed always gives the same picture. */
  seed: string;
  /** Shape of the picture; it is cropped to fill the parent. */
  shape?: 'tall' | 'square' | 'wide';
  landscape?: 'rio' | 'sao_paulo';
  runners?: 0 | 1 | 3;
  /** Motion blur behind the runners. */
  moving?: boolean;
}

/** Fills its parent with a local photo of the sport or, without one, with generated art. */
export function SportImage(props: SportImageProps) {
  const photos = sportPhotos[props.sport];
  return (
    <View aria-hidden style={styles.fill}>
      {photos ? (
        <Image
          source={photos[hash(props.seed) % photos.length]}
          style={styles.fill}
          contentFit="cover"
        />
      ) : (
        <Art {...props} />
      )}
    </View>
  );
}

const line = (points: [number, number][]) => points.map(([x, y]) => `L${x} ${y}`).join('');

/** Rounded hills between the left and right edges, closed at `base`. */
function hills(random: Random, w: number, base: number, height: number) {
  const steps = 5;
  const span = w / steps;
  const tops = Array.from({ length: steps + 1 }, () => base - height * random.between(0.25, 1));
  const curves = tops
    .slice(1)
    .map((y, i) => {
      const x = span * i;
      return `C${x + span / 2} ${tops[i]} ${x + span / 2} ${y} ${x + span} ${y}`;
    })
    .join('');
  return `M0 ${tops[0]}${curves}L${w} ${base}L0 ${base}Z`;
}

/** One steep rounded rock by the sea, with a lower one beside it. */
function bayRocks(w: number, base: number, u: number) {
  const x = w * 0.56;
  return (
    `M${x} ${base}C${x + 14 * u} ${base - 20 * u} ${x + 16 * u} ${base - 92 * u} ${x + 44 * u} ${base - 94 * u}` +
    `C${x + 74 * u} ${base - 94 * u} ${x + 74 * u} ${base - 26 * u} ${x + 96 * u} ${base}Z` +
    `M${x - 62 * u} ${base}C${x - 40 * u} ${base - 46 * u} ${x - 8 * u} ${base - 44 * u} ${x + 24 * u} ${base}Z`
  );
}

function skyline(random: Random, w: number, base: number, u: number) {
  let x = 0;
  let path = '';
  while (x < w) {
    const width = random.between(13, 27) * u;
    const top = base - random.between(26, 92) * u;
    path += `M${x} ${base}V${top}H${x + width}V${base}Z`;
    if (random.chance(0.25)) path += `M${x + width / 2 - 1} ${top}V${top - 16 * u}h2V${top}Z`;
    x += width + random.between(0, 3) * u;
  }
  return path;
}

/** Opacity of each copy in the trail, from the farthest one. */
const TRAIL = [0.03, 0.05, 0.07, 0.09, 0.12, 0.15];

function Art({
  sport,
  seed,
  shape = 'wide',
  landscape,
  runners = 0,
  moving = false,
}: SportImageProps) {
  // Gradient ids are global in the page, so each picture needs its own.
  const id = useId().replace(/\W/g, '');
  const random = createRandom(`art:${seed}`);
  const [w, h] = { tall: [390, 844], square: [400, 370], wide: [400, 240] }[shape];
  const u = shape === 'tall' ? 1.35 : 1;
  const tone = sportColors[sport];
  const horizon = h * (shape === 'tall' ? 0.42 : 0.6);
  const sunX = w * (landscape === 'rio' ? 0.36 : random.between(0.25, 0.7));
  const sunY = horizon - 24 * u;
  const lit = mix(tone, art.dawn, 0.55);
  const vanish = w * random.between(0.35, 0.6);
  const lead = { x: w * 0.36, y: horizon - 58 * u, scale: u };
  const figures =
    runners === 3
      ? [
          { x: w * 0.12, y: horizon - 52 * u, scale: 0.8 * u },
          { x: w * 0.66, y: horizon - 50 * u, scale: 0.84 * u },
          lead,
        ]
      : runners === 1
        ? [lead]
        : [];
  const lanes = [-1.5, -0.75, -0.15, 0.4, 0.95, 1.6, 2.4];

  return (
    <Svg width="100%" height="100%" viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="xMidYMid slice">
      <Defs>
        <LinearGradient id={`${id}sky`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={mix(art.night, tone, 0.1)} />
          <Stop offset="0.55" stopColor={mix(art.dusk, tone, 0.35)} />
          <Stop offset="1" stopColor={lit} />
        </LinearGradient>
        <RadialGradient id={`${id}sun`} cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor={art.sun} stopOpacity="0.85" />
          <Stop offset="0.35" stopColor={art.dawn} stopOpacity="0.35" />
          <Stop offset="1" stopColor={art.dawn} stopOpacity="0" />
        </RadialGradient>
        <LinearGradient id={`${id}ground`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={mix(art.dusk, lit, 0.42)} />
          <Stop offset="0.4" stopColor={mix(art.night, tone, 0.22)} />
          <Stop offset="1" stopColor={art.night} />
        </LinearGradient>
      </Defs>

      <Rect width={w} height={horizon + 1} fill={`url(#${id}sky)`} />
      <Circle cx={sunX} cy={sunY} r={150 * u} fill={`url(#${id}sun)`} />
      <Circle cx={sunX} cy={sunY} r={17 * u} fill={art.sun} />
      <Path d={hills(random, w, horizon, 58 * u)} fill={mix(art.dusk, lit, 0.3)} />
      {landscape === 'sao_paulo' ? (
        <Path d={skyline(random, w, horizon, u)} fill={mix(art.night, art.dusk, 0.45)} />
      ) : null}
      {landscape === 'rio' ? (
        <Path d={bayRocks(w, horizon, u)} fill={mix(art.night, art.dusk, 0.6)} />
      ) : null}

      <Rect y={horizon} width={w} height={h - horizon} fill={`url(#${id}ground)`} />
      {/* Sunlight on the ground, then lanes running to the horizon. */}
      {[6, 14, 25, 39].map((dy, i) => (
        <Rect
          key={dy}
          x={sunX - (26 - i * 4) * u}
          y={horizon + dy * u * 0.7}
          width={(52 - i * 8) * u}
          height={1.6 * u}
          rx={1}
          fill={art.sun}
          opacity={0.5 - i * 0.1}
        />
      ))}
      <G fill="none" stroke={art.light} strokeWidth={1.4 * u}>
        {lanes.map((lane, i) => (
          <Path
            key={lane}
            opacity={0.07 + (i % 3) * 0.05}
            d={`M${vanish} ${horizon}Q${vanish + lane * w * 0.12} ${horizon + (h - horizon) * 0.35} ${lane * w * 0.8} ${h}`}
          />
        ))}
      </G>
      <G stroke={mix(tone, art.light, 0.35)} strokeLinecap="round">
        {Array.from({ length: 7 }, (_, i) => {
          const x = random.between(0, w * 0.8);
          const y = random.between(horizon * 0.35, h * 0.85);
          const length = random.between(30, 110) * u;
          return (
            <Path
              key={i}
              d={`M${x} ${y}l${length} ${-length * 0.18}`}
              strokeWidth={random.between(0.8, 2.4)}
              opacity={random.between(0.1, 0.32)}
            />
          );
        })}
      </G>

      {figures.map((figure) => (
        <G key={figure.x}>
          {moving
            ? TRAIL.map((opacity, i) => (
                <G key={i} opacity={opacity}>
                  <Runner {...figure} x={figure.x - (TRAIL.length - i) * 5 * u} lit={art.night} />
                </G>
              ))
            : null}
          <Runner {...figure} lit={lit} />
        </G>
      ))}
    </Svg>
  );
}

/** Runner in mid-stride, against the light. Drawn in a 80 x 86 box. */
function Runner({ x, y, scale, lit }: { x: number; y: number; scale: number; lit: string }) {
  const limb = (points: [number, number][], strokeWidth: number) => (
    <Path d={`M${points[0]}${line(points.slice(1))}`} strokeWidth={strokeWidth} />
  );
  const body = (
    <>
      {limb(
        [
          [54, 22],
          [57, 12],
        ],
        4.6,
      )}
      {limb(
        [
          [52, 24],
          [42, 34],
        ],
        4.8,
      )}
      {limb(
        [
          [42, 34],
          [32, 28],
        ],
        3.8,
      )}
      {limb(
        [
          [46, 50],
          [35, 66],
        ],
        8,
      )}
      {limb(
        [
          [35, 66],
          [13, 63],
        ],
        5,
      )}
      {limb(
        [
          [13, 63],
          [9, 56],
        ],
        3.8,
      )}
      {limb(
        [
          [52.5, 24],
          [47, 49],
        ],
        11,
      )}
      {limb(
        [
          [47, 50],
          [65, 57],
        ],
        8.6,
      )}
      {limb(
        [
          [65, 57],
          [62, 79],
        ],
        5.4,
      )}
      {limb(
        [
          [62, 80],
          [71, 82],
        ],
        3.8,
      )}
      {limb(
        [
          [54, 25],
          [59, 39],
        ],
        4.8,
      )}
      {limb(
        [
          [59, 39],
          [72, 33],
        ],
        3.8,
      )}
    </>
  );
  return (
    <G transform={`translate(${x} ${y}) scale(${scale})`} fill="none">
      {/* The same figure, shifted, gives the rim of light. */}
      <G stroke={lit} strokeLinecap="round" strokeLinejoin="round" transform="translate(-1 -0.9)">
        {body}
        <Circle cx={58.5} cy={8} r={5.8} fill={lit} strokeWidth={0} />
      </G>
      <G stroke={art.night} strokeLinecap="round" strokeLinejoin="round">
        {body}
        <Circle cx={58.5} cy={8} r={5.8} fill={art.night} strokeWidth={0} />
      </G>
    </G>
  );
}

const styles = StyleSheet.create({
  fill: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, overflow: 'hidden' },
});
