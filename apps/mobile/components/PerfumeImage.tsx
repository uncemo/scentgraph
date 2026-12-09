// Remote perfume image with the Bottle illustration as fallback (no image, or load error).
// The container has a fixed size so lists never shift when images land.
import { useState } from 'react';
import { StyleProp, View, ViewStyle } from 'react-native';
import { Image } from 'expo-image';
import { Bottle } from '@/components/Bottle';
import { useTheme } from '@/lib/theme';
import type { Perfume } from '@/types/api';

interface PerfumeImageProps {
  perfume: Pick<Perfume, 'image_url' | 'house' | 'name'>;
  /** Width of the box; height follows the bottle ratio (1.3×) unless `height` is given. */
  size: number;
  height?: number;
  /** Rounded "paper" tile behind the image. */
  tile?: boolean;
  style?: StyleProp<ViewStyle>;
}

export function PerfumeImage({ perfume, size, height, tile = false, style }: PerfumeImageProps) {
  const t = useTheme();
  const [failed, setFailed] = useState(false);
  const h = height ?? size * 1.3;
  const showImage = !!perfume.image_url && !failed;
  const bottleSize = Math.min(size, h / 1.3) * (tile ? 0.72 : 1);
  return (
    <View
      style={[
        { width: size, height: h, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
        tile && { backgroundColor: t.colors.paperDeep, borderRadius: t.radius.m },
        style,
      ]}
      accessibilityLabel={`${perfume.name} by ${perfume.house.name}`}
      accessibilityRole="image"
    >
      {showImage ? (
        <Image
          source={{ uri: perfume.image_url! }}
          style={{ width: size, height: h }}
          contentFit="contain"
          transition={180}
          cachePolicy="memory-disk"
          recyclingKey={perfume.image_url!}
          onError={() => setFailed(true)}
        />
      ) : (
        <Bottle houseName={perfume.house.name} size={bottleSize} />
      )}
    </View>
  );
}
