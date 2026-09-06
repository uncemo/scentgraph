import { StyleSheet, Text, View } from 'react-native';
import { colors } from '@/constants/theme';

export function NotePill({ label }: { label: string }) {
  return (
    <View style={styles.pill}>
      <Text style={styles.text}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.hairline,
    backgroundColor: colors.card,
  },
  text: {
    fontSize: 13,
    color: colors.ink,
  },
});
