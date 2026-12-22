import { useState } from 'react';
import { Image, StyleSheet, View, type ViewProps } from 'react-native';
import tokens from '@/theme/tokens.json';

// Static requires keep every hero available offline. Focal points are fractions
// of the supplied photograph and apply to both Android and web cover crops.
const photos = {
  welcome: {
    source: require('../../assets/images/welcome-field.webp'),
    width: 736,
    height: 981,
    x: 0.4,
    y: 0.25,
  },
  field: {
    source: require('../../assets/images/field-operations.webp'),
    width: 736,
    height: 981,
    x: 0.55,
    y: 0.65,
  },
  collection: {
    source: require('../../assets/images/collection-operations.webp'),
    width: 736,
    height: 1051,
    x: 0.5,
    y: 0.48,
  },
  programme: {
    source: require('../../assets/images/programme-overview.webp'),
    width: 736,
    height: 1104,
    x: 0.5,
    y: 0.35,
  },
  supervisor: {
    source: require('../../assets/images/supervisor-review.webp'),
    width: 736,
    height: 491,
    x: 0.6,
    y: 0.4,
  },
} as const;

export type HeroPhoto = keyof typeof photos;

function HeroImage({ photo }: { photo: HeroPhoto }) {
  const image = photos[photo];
  const [frame, setFrame] = useState({ width: 0, height: 0 });
  const scale = Math.max(
    frame.width / image.width,
    frame.height / image.height,
  );
  const width = image.width * scale;
  const height = image.height * scale;
  return (
    <View
      pointerEvents="none"
      accessible={false}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={StyleSheet.absoluteFill}
      onLayout={({ nativeEvent: { layout } }) =>
        setFrame((before) =>
          before.width === layout.width && before.height === layout.height
            ? before
            : { width: layout.width, height: layout.height },
        )
      }
    >
      <Image
        source={image.source}
        accessible={false}
        resizeMode="cover"
        fadeDuration={0}
        style={
          scale
            ? {
                position: 'absolute',
                width,
                height,
                left: (frame.width - width) * image.x,
                top: (frame.height - height) * image.y,
              }
            : StyleSheet.absoluteFill
        }
      />
      <View
        style={[
          StyleSheet.absoluteFill,
          { backgroundColor: tokens.colors.primary.DEFAULT, opacity: 0.76 },
        ]}
      />
    </View>
  );
}

export function HeroSurface({
  photo,
  children,
  style,
  ...props
}: ViewProps & { className?: string; photo?: HeroPhoto }) {
  return (
    <View
      {...props}
      style={
        photo
          ? [
              {
                backgroundColor: tokens.colors.primary.DEFAULT,
                overflow: 'hidden',
              },
              style,
            ]
          : style
      }
    >
      {photo && <HeroImage photo={photo} />}
      {children}
    </View>
  );
}
