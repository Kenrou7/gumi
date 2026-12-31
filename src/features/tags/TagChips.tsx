import { useRouter, type Href } from 'expo-router';
import { Pressable, Text, View } from 'react-native';

import { exploreTagHref, tagDisplayName } from './tagLogic';

type TagChipsProps = {
  tags: readonly string[];
  /** Each chip opens Explorar filtered by its tag (the public page of a shop). */
  linkable?: boolean;
};

// react-native-web forwards `title` to the DOM, which gives the hover description on web.
const hoverTitle = (title: string) => ({ title }) as object;

/** The tags of a shop as small chips; read-only, or links to Explorar. Nothing when it has none. */
export function TagChips({ tags, linkable = false }: TagChipsProps) {
  const router = useRouter();
  if (tags.length === 0) return null;
  if (linkable) {
    return (
      <View className="flex-row flex-wrap gap-2">
        {tags.map((tag) => {
          const label = `Ver comercios con la etiqueta ${tagDisplayName(tag)}`;
          return (
            <Pressable
              key={tag}
              accessibilityRole="link"
              accessibilityLabel={label}
              onPress={() => router.push(exploreTagHref(tag) as Href)}
              className="min-h-touch justify-center rounded-pill border-2 border-outline bg-surface px-4"
              {...hoverTitle(label)}
            >
              <Text className="font-bodyStrong text-small text-raspberry underline">{tag}</Text>
            </Pressable>
          );
        })}
      </View>
    );
  }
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
