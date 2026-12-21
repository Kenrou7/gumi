import { Text, View } from 'react-native';

type ReadValueProps = {
  label: string;
  /** Saved value as plain text; empty shows the placeholder. */
  value: string;
  placeholder?: string;
};

/** A saved value shown as fixed text (no input): label above, value below. */
export function ReadValue({ label, value, placeholder = 'Sin cargar' }: ReadValueProps) {
  return (
    <View className="gap-1 self-stretch">
      <Text className="font-bodyStrong text-small text-ink">{label}</Text>
      <Text className={`font-body text-body ${value ? 'text-ink' : 'text-inkSoft'}`}>
        {value || placeholder}
      </Text>
    </View>
  );
}
