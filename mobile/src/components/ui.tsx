import type { ReactNode } from 'react';
import {
  ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View,
  type StyleProp, type TextInputProps, type TextStyle, type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { space, useColors } from '../lib/theme';

export function Screen({ title, subtitle, children, refreshing, onRefresh }: {
  title: string; subtitle?: string; children: ReactNode; refreshing?: boolean; onRefresh?: () => void;
}) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  return (
    <ScrollView
      style={{ backgroundColor: c.bg }}
      contentContainerStyle={{ padding: space.m, paddingTop: insets.top + space.m, gap: space.m }}
      keyboardShouldPersistTaps="handled"
      refreshControl={onRefresh ? <RefreshControl refreshing={!!refreshing} onRefresh={onRefresh} tintColor={c.brand} /> : undefined}>
      <View>
        <T style={styles.title}>{title}</T>
        {subtitle ? <T muted>{subtitle}</T> : null}
      </View>
      {children}
    </ScrollView>
  );
}

export function T({ children, muted, style }: { children: ReactNode; muted?: boolean; style?: StyleProp<TextStyle> }) {
  const c = useColors();
  return <Text style={[{ color: muted ? c.muted : c.text, fontSize: 15 }, style]}>{children}</Text>;
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const c = useColors();
  return <View style={[styles.card, { backgroundColor: c.card, borderColor: c.line }, style]}>{children}</View>;
}

export function Button({ label, onPress, busy, disabled, outline }: {
  label: string; onPress: () => void; busy?: boolean; disabled?: boolean; outline?: boolean;
}) {
  const c = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={busy || disabled}
      style={({ pressed }) => [
        styles.button,
        outline ? { borderWidth: 1, borderColor: c.line } : { backgroundColor: c.brand },
        { opacity: pressed || disabled ? 0.6 : 1 },
      ]}>
      {busy ? <ActivityIndicator color={outline ? c.brand : '#fff'} /> : (
        <Text style={{ color: outline ? c.text : '#fff', fontWeight: '600', fontSize: 16 }}>{label}</Text>
      )}
    </Pressable>
  );
}

export function Field({ label, ...props }: TextInputProps & { label: string }) {
  const c = useColors();
  return (
    <View style={{ gap: 6 }}>
      <T muted style={{ fontSize: 13 }}>{label}</T>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={c.muted}
        {...props}
        style={[styles.input, { color: c.text, borderColor: c.line, backgroundColor: c.card }]}
      />
    </View>
  );
}

export function Badge({ label, tone }: { label: string; tone: 'good' | 'warn' | 'bad' | 'brand' }) {
  const c = useColors();
  return (
    <View style={{ backgroundColor: c[tone] + '22', borderRadius: 99, paddingHorizontal: 10, paddingVertical: 3 }}>
      <Text style={{ color: c[tone], fontSize: 12, fontWeight: '700', textTransform: 'capitalize' }}>{label}</Text>
    </View>
  );
}

export function Skeleton({ rows = 3 }: { rows?: number }) {
  const c = useColors();
  return (
    <View style={{ gap: space.m }} accessibilityLabel="Loading">
      {Array.from({ length: rows }, (_, i) => <View key={i} style={{ height: 88, borderRadius: 16, backgroundColor: c.line }} />)}
    </View>
  );
}

export function Message({ text, onRetry }: { text: string; onRetry?: () => void }) {
  return (
    <Card style={{ alignItems: 'center', gap: space.m, paddingVertical: space.l }}>
      <T muted style={{ textAlign: 'center' }}>{text}</T>
      {onRetry ? <Button outline label="Try again" onPress={onRetry} /> : null}
    </Card>
  );
}

export const styles = StyleSheet.create({
  title: { fontSize: 28, fontWeight: '800' },
  card: { borderRadius: 16, borderWidth: 1, padding: space.m, gap: space.s },
  button: { minHeight: 50, borderRadius: 12, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.m },
  input: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 14, minHeight: 48, fontSize: 16 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.s },
});
