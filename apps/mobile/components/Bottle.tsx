import { useId } from 'react';
import { View } from 'react-native';
import Svg, { Defs, LinearGradient, Path, Rect, Stop, Text as SvgText } from 'react-native-svg';
import { darken, fonts, houseColor, lighten } from '@/constants/theme';
import { useTheme } from '@/lib/theme';

interface BottleProps {
  houseName: string;
  /** Rendered width in px; height is 1.3× that. */
  size?: number;
  /** Override the glass colour (default: derived from the house name). */
  tint?: string;
  /** Hide the initials label (brand mark). */
  plain?: boolean;
}

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('');
}

/** Height of a bottle rendered at a given width. */
export function bottleHeight(size: number) {
  return size * 1.3;
}

/**
 * A flacon in tinted glass with a paper label carrying the house's initials.
 * The glass colour is derived from the house name so each house is recognisable at a glance.
 */
export function Bottle({ houseName, size = 56, tint, plain = false }: BottleProps) {
  const t = useTheme();
  const glass = tint ?? houseColor(houseName);
  // Per-instance id: on web, SVG defs share one document and a gradient defined inside a
  // hidden (stacked) screen is not rendered, so two bottles must never share an id.
  const gradientId = `glass-${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const label = initials(houseName);
  return (
    <View style={{ width: size, height: bottleHeight(size) }} accessibilityElementsHidden importantForAccessibility="no">
      <Svg width={size} height={bottleHeight(size)} viewBox="0 0 100 130">
        <Defs>
          <LinearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={lighten(glass, t.isDark ? 0.08 : 0.18)} />
            <Stop offset="1" stopColor={darken(glass, t.isDark ? 0.3 : 0.18)} />
          </LinearGradient>
        </Defs>
        {/* cap */}
        <Rect x="34" y="2" width="32" height="20" rx="6" fill={t.colors.cap} />
        <Rect x="38" y="6" width="6" height="12" rx="3" fill={t.colors.capHighlight} />
        {/* neck */}
        <Rect x="40" y="19" width="20" height="14" fill={darken(glass, 0.25)} />
        {/* body */}
        <Path
          d="M14 48 C14 34 24 31 34 31 H66 C76 31 86 34 86 48 V110 C86 122 78 128 66 128 H34 C22 128 14 122 14 110 Z"
          fill={`url(#${gradientId})`}
        />
        {/* glass highlight */}
        <Rect x="21" y="42" width="8" height="64" rx="4" fill="#FFFFFF" opacity={t.isDark ? 0.18 : 0.28} />
        <Rect x="72" y="46" width="4" height="40" rx="2" fill="#FFFFFF" opacity={t.isDark ? 0.08 : 0.12} />
        {plain ? null : (
          <>
            <Rect x="27" y="64" width="46" height="38" rx="5" fill={t.colors.paper} opacity="0.96" />
            <Rect x="30" y="67" width="40" height="32" rx="3" fill="none" stroke={t.colors.hairlineStrong} strokeWidth="1" />
            <SvgText
              x="50"
              y="90"
              fontSize={label.length > 1 ? 17 : 20}
              fontFamily={fonts.serifBold}
              fontWeight="700"
              fill={t.colors.ink}
              textAnchor="middle"
            >
              {label}
            </SvgText>
          </>
        )}
      </Svg>
    </View>
  );
}
