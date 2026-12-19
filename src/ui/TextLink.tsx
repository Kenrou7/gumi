import { useRouter, type Href } from 'expo-router';
import { Pressable, Text } from 'react-native';

type TextLinkProps = {
  label: string;
  /** Where it goes; or pass `onPress` instead for an in-page action (opening a sheet). */
  href?: Href;
  onPress?: () => void;
  /** On its own line (not inside a sentence): gets the 44 px touch area. */
  standalone?: boolean;
};

const LINK_CLASS = 'font-bodyBold text-raspberry underline';

/** In-app link; inline by default (nested in a parent Text), or `standalone` with a 44 px target. */
export function TextLink({ label, href, onPress, standalone = false }: TextLinkProps) {
  const router = useRouter();
  const open = () => {
    if (onPress) onPress();
    else if (href) router.push(href);
  };

  if (standalone) {
    return (
      <Pressable
        accessibilityRole="link"
        onPress={open}
        className="min-h-touch justify-center px-2"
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
