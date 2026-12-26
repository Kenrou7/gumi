import { Text, View } from 'react-native';

/** The tags of a shop as small read-only chips; nothing when it has none. */
export function TagChips({ tags }: { tags: readonly string[] }) {
  if (tags.length === 0) return null;
  return (
    <View accessibilityLabel={`Etiquetas: ${tags.join(', ')}`} className="flex-row flex-wrap gap-2">
      {tags.map((tag) => (
        <View
          key={tag}
          accessible={false}
          className="rounded-pill border border-hairline bg-sunken px-3 py-1"
        >
          <Text className="font-body text-caption text-ink">{tag}</Text>
        </View>
      ))}
    </View>
  );
}
