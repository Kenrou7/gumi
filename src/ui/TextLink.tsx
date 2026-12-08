import { useRouter, type Href } from 'expo-router';
import { Text } from 'react-native';

type TextLinkProps = {
  label: string;
  href: Href;
};

/** Inline in-app link; can sit inside a sentence (nested in a parent Text). */
export function TextLink({ label, href }: TextLinkProps) {
  const router = useRouter();

  return (
    <Text
      accessibilityRole="link"
      onPress={() => router.push(href)}
      className="font-bodyBold text-raspberry underline"
    >
      {label}
    </Text>
  );
}
