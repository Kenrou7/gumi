import { useRouter, type Href } from 'expo-router';
import { Pressable, Text } from 'react-native';

type TextLinkProps = {
  label: string;
  href: Href;
  /** On its own line (not inside a sentence): gets the 44 px touch area. */
  standalone?: boolean;
};

const LINK_CLASS = 'font-bodyBold text-raspberry underline';

/** In-app link; inline by default (nested in a parent Text), or `standalone` with a 44 px target. */
export function TextLink({ label, href, standalone = false }: TextLinkProps) {
  const router = useRouter();
  const open = () => router.push(href);

  if (standalone) {
    return (
      <Pressable
        accessibilityRole="link"
        onPress={open}
        className="min-h-[44px] justify-center px-2"
      >
        <Text className={LINK_CLASS}>{label}</Text>
      </Pressable>
    );
  }

  return (
    <Text accessibilityRole="link" onPress={open} className={LINK_CLASS}>
      {label}
    </Text>
  );
}
