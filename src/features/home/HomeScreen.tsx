import { StyleSheet, Text, View } from 'react-native';

import { colors, spacing } from '@/theme';

export function HomeScreen() {
  return (
    <View style={styles.screen}>
      <View style={styles.mark}>
        <View style={styles.gummy} />
        <Text accessibilityRole="header" style={styles.wordmark}>
          Gumi
        </Text>
      </View>
      <Text style={styles.tagline}>Tus clases y turnos, en un solo lugar.</Text>
      <View style={styles.badge}>
        <Text style={styles.badgeText}>Muy pronto</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
    backgroundColor: colors.background,
  },
  mark: {
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.lg,
  },
  gummy: {
    position: 'absolute',
    width: 220,
    height: 150,
    borderTopLeftRadius: 110,
    borderTopRightRadius: 90,
    borderBottomLeftRadius: 70,
    borderBottomRightRadius: 120,
    backgroundColor: colors.gummy,
    transform: [{ rotate: '-6deg' }],
  },
  wordmark: {
    fontSize: 88,
    fontWeight: '900',
    letterSpacing: -3,
    color: colors.white,
  },
  tagline: {
    maxWidth: 320,
    fontSize: 20,
    lineHeight: 28,
    textAlign: 'center',
    color: colors.ink,
  },
  badge: {
    marginTop: spacing.xl,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: 999,
    borderWidth: 2,
    borderColor: colors.mint,
  },
  badgeText: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.inkSoft,
  },
});
