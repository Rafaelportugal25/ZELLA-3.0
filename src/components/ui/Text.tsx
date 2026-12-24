import { Text as RNText, type TextProps as RNTextProps } from 'react-native';

import {
  numberMaxScale,
  typography,
  useTheme,
  type Palette,
  type TypographyVariant,
} from '@/theme';

export interface TextProps extends RNTextProps {
  variant?: TypographyVariant;
  color?: keyof Palette;
  align?: 'left' | 'center' | 'right';
}

const NUMERIC: TypographyVariant[] = ['metricXl', 'metric', 'metricSm'];
const HEADINGS: TypographyVariant[] = ['display', 'hero', 'title', 'serif'];

export function Text({ variant = 'body', color = 'ink', align, style, ...rest }: TextProps) {
  const { colors } = useTheme();
  return (
    <RNText
      accessibilityRole={HEADINGS.includes(variant) ? 'header' : undefined}
      maxFontSizeMultiplier={NUMERIC.includes(variant) ? numberMaxScale : undefined}
      {...rest}
      style={[
        typography[variant],
        { color: colors[color] },
        align ? { textAlign: align } : null,
        style,
      ]}
    />
  );
}
