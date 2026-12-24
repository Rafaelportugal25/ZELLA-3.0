import { StyleSheet, View } from 'react-native';
import Svg, { Circle, G, Path, Rect } from 'react-native-svg';

import { buildRoute } from '@/lib/activity';
import { createRandom } from '@/lib/random';
import { useTheme } from '@/theme';

interface ActivityMapProps {
  /** The same activity always gets the same route. */
  activityId: string;
  color: string;
  accessibilityLabel: string;
  shape?: 'wide' | 'tall';
}

const W = 360;
const MARGIN = 22;

/** Drawn route over a quiet city plan. Fills its parent. No map service involved. */
export function ActivityMap({
  activityId,
  color,
  accessibilityLabel,
  shape = 'wide',
}: ActivityMapProps) {
  const { colors, isDark } = useTheme();
  const h = shape === 'wide' ? 180 : 260;
  const random = createRandom(`map:${activityId}`);
  const tilt = random.between(-24, 24);
  const streets = [-1, 0].flatMap((axis) =>
    Array.from({ length: 13 }, (_, i) => ({
      vertical: axis === 0,
      at: -120 + i * 50 + random.between(-10, 10),
      wide: random.chance(0.22),
    })),
  );
  const park = { x: random.between(0, W * 0.6), y: random.between(0, h * 0.5) };
  const shore = random.between(0.76, 0.9) * h;

  // The route fills the frame above the water, whatever its shape, without a too thin loop.
  const raw = buildRoute(activityId);
  const xs = raw.map((p) => p.x);
  const ys = raw.map((p) => p.y);
  const [left, top] = [Math.min(...xs), Math.min(...ys)];
  const [wide, high] = [Math.max(...xs) - left, Math.max(...ys) - top];
  const room = { w: W - MARGIN * 4, h: shore - MARGIN * 2 };
  const scaleY = room.h / high;
  const scaleX = Math.min(room.w / wide, scaleY * 1.7);
  const points = raw.map(({ x, y }) => ({
    x: W / 2 + (x - left - wide / 2) * scaleX,
    y: MARGIN + (y - top) * scaleY,
  }));
  const route =
    `M${points[0].x} ${points[0].y}` +
    points
      .slice(1)
      .map((p, i) => {
        const q = points[i];
        return `Q${q.x} ${q.y} ${(q.x + p.x) / 2} ${(q.y + p.y) / 2}`;
      })
      .join('');
  const start = points[0];
  // The route is a loop; stopping short of the start keeps the two marks apart.
  const end = points[points.length - 4];

  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={accessibilityLabel}
      style={styles.fill}
    >
      <Svg
        width="100%"
        height="100%"
        viewBox={`0 0 ${W} ${h}`}
        preserveAspectRatio="xMidYMid slice"
      >
        <Rect width={W} height={h} fill={isDark ? colors.surfaceRaised : colors.track} />
        <G transform={`rotate(${tilt} ${W / 2} ${h / 2})`}>
          <Rect {...park} width={96} height={62} rx={10} fill={colors.good} opacity={0.14} />
          {streets.map(({ vertical, at, wide }, i) => (
            <Path
              key={i}
              d={vertical ? `M${at} -200V500` : `M-200 ${at}H600`}
              stroke={isDark ? colors.line : colors.surface}
              strokeWidth={wide ? 7 : 2.5}
            />
          ))}
        </G>
        <Path
          d={`M0 ${shore + 8}Q${W * 0.3} ${shore - 12} ${W * 0.6} ${shore + 6}T${W} ${shore - 4}V${h}H0Z`}
          fill={colors.brand}
          opacity={0.2}
        />
        <Path
          d={route}
          fill="none"
          stroke={colors.surface}
          strokeWidth={8}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <Path
          d={route}
          fill="none"
          stroke={color}
          strokeWidth={4}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <Circle
          cx={end.x}
          cy={end.y}
          r={6}
          fill={colors.ink}
          stroke={colors.surface}
          strokeWidth={3}
        />
        <Circle
          cx={start.x}
          cy={start.y}
          r={6}
          fill={colors.good}
          stroke={colors.surface}
          strokeWidth={3}
        />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, overflow: 'hidden' },
});
