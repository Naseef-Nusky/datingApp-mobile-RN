import { Image, StyleSheet, View, type ImageStyle, type StyleProp, type ViewStyle } from 'react-native';

const logoSource = require('../../assets/brand/logo.png');

type Props = {
  height?: number;
  style?: StyleProp<ViewStyle>;
  imageStyle?: StyleProp<ImageStyle>;
};

export function Logo({ height = 48, style, imageStyle }: Props) {
  return (
    <View style={[styles.wrap, style]}>
      <Image
        source={logoSource}
        style={[{ height, width: height * (362 / 143) }, styles.img, imageStyle]}
        resizeMode="contain"
        accessibilityLabel="Vantage Dating"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', justifyContent: 'center' },
  img: { maxWidth: '100%' },
});
