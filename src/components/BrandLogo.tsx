import { Image } from 'react-native';

const artwork = {
  symbol: {
    primary: require('../../assets/brand/brand/symbol-primary.png'),
    reversed: require('../../assets/brand/brand/symbol-reversed.png'),
    aspectRatio: 1024 / 861,
  },
  horizontal: {
    primary: require('../../assets/brand/brand/horizontal-primary.png'),
    reversed: require('../../assets/brand/brand/horizontal-reversed.png'),
    aspectRatio: 1800 / 373,
  },
  stacked: {
    primary: require('../../assets/brand/brand/stacked-primary.png'),
    reversed: require('../../assets/brand/brand/stacked-reversed.png'),
    aspectRatio: 1600 / 925,
  },
} as const;

export function BrandLogo({
  variant = 'symbol',
  color = 'primary',
  size = 64,
  onLoadEnd,
}: {
  variant?: keyof typeof artwork;
  color?: 'primary' | 'reversed';
  /** Width in density-independent pixels; artwork retains its original ratio. */
  size?: number;
  onLoadEnd?: () => void;
}) {
  const asset = artwork[variant];
  return (
    <Image
      accessible
      accessibilityLabel="TechAgroBridge"
      source={asset[color]}
      resizeMode="contain"
      onLoadEnd={onLoadEnd}
      style={{ width: size, height: size / asset.aspectRatio, flexShrink: 0 }}
    />
  );
}
