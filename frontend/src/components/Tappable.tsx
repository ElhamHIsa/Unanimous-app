// A Pressable that takes a plain style and dims itself while pressed.
// Inside <Link asChild>, the child's style must be ONE style object:
//   - not a style function  ({ pressed }) => [...]
//   - not an array          [styles.a, styles.b]   -> use StyleSheet.flatten([styles.a, styles.b])
import { Pressable, StyleSheet, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';

interface TappableProps extends Omit<PressableProps, 'style'> {
  style?: StyleProp<ViewStyle>;
}

export function Tappable({ style, ...rest }: TappableProps) {
  return <Pressable {...rest} style={({ pressed }) => [style, pressed && styles.pressed]} />;
}

const styles = StyleSheet.create({
  pressed: { opacity: 0.85 },
});