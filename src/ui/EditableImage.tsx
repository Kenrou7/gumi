import Ionicons from '@expo/vector-icons/Ionicons';
import { useState, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';

import { useColors } from '@/design/ThemeProvider';

import { Button } from './Button';
import { type EditableImageTexts, tapLabel, tapOpensPicker } from './editableImageLogic';
import { ImageViewer } from './ImageViewer';
import { MenuRow } from './MenuRow';

export type ImageOption = {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress: () => void;
};

type EditableImageProps = {
  /** The picture as it shows on the screen; only drawn when there is one (`uri`). */
  children: ReactNode;
  /** Side of the picture, for the empty spot drawn in its place. */
  size: number;
  /** Profile photos are round; logos have rounded corners. */
  round?: boolean;
  /** URL of the current picture; null when there is none. */
  uri: string | null;
  /** Who or what it shows ("Estudio Gumi"): the title of the big view. */
  title: string;
  texts: EditableImageTexts;
  /** Saving or removing: the picture can't be tapped and shows a spinner. */
  busy: boolean;
  /** Opens the file picker; must run inside the tap (browsers only allow it there). */
  onPick: () => void;
  /** Runs after the person confirmed. */
  onRemove: () => void;
  /** Other ways to set it (e.g. the Google photo), listed after Cambiar. */
  extraOptions?: ImageOption[];
};

// react-native-web forwards `title` to the DOM, which gives the hover description on web.
const hoverTitle = (title: string) => ({ title }) as object;

/**
 * The owner's own picture (shop logo, profile photo): tapping it opens it big with the options
 * to change or remove it. Without one, tapping uploads one.
 */
export function EditableImage(props: EditableImageProps) {
  const { children, uri, texts, busy, onPick, size, round = false } = props;
  const extraOptions = props.extraOptions ?? [];
  const [open, setOpen] = useState(false);
  const label = tapLabel(Boolean(uri), texts);

  function tap() {
    if (tapOpensPicker(Boolean(uri), extraOptions.length)) onPick();
    else setOpen(true);
  }

  return (
    <>
      <Pressable
        // "button", not "imagebutton": react-native-web has no ARIA role for the latter, and a
        // label on a role-less div is invalid ARIA (axe flags it).
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ disabled: busy, busy }}
        // react-native-web ignores accessibilityState.busy: the ARIA prop reaches the DOM.
        aria-busy={busy}
        disabled={busy}
        onPress={tap}
        className="self-start"
        {...hoverTitle(label)}
      >
        {uri ? (
          <>
            {children}
            <Badge busy={busy} />
          </>
        ) : (
          <EmptySpot busy={busy} size={size} round={round} />
        )}
      </Pressable>
      {open ? <ImageMenu {...props} onClose={() => setOpen(false)} /> : null}
    </>
  );
}

/** Camera corner that says "this can be changed"; a spinner while saving. */
function Badge({ busy }: { busy: boolean }) {
  const colors = useColors();
  return (
    <View
      aria-hidden
      importantForAccessibility="no-hide-descendants"
      className="absolute -bottom-1 -right-1 h-8 w-8 items-center justify-center rounded-pill border-2 border-surface bg-raspberry"
    >
      {busy ? (
        <ActivityIndicator size="small" color={colors.white} />
      ) : (
        <Ionicons name="camera" size={16} color={colors.white} />
      )}
    </View>
  );
}

/**
 * Dashed spot with a camera where the picture will go. An icon and not the initials: the
 * initials would be visible text missing from the button's name ("Subir logo").
 */
function EmptySpot({ busy, size, round }: { busy: boolean; size: number; round: boolean }) {
  const colors = useColors();
  return (
    <View
      aria-hidden
      importantForAccessibility="no-hide-descendants"
      className="items-center justify-center border-2 border-dashed border-raspberry bg-raspberrySoft"
      style={{ width: size, height: size, borderRadius: round ? size / 2 : size / 4 }}
    >
      {busy ? (
        <ActivityIndicator color={colors.raspberry} />
      ) : (
        <Ionicons name="camera-outline" size={Math.round(size * 0.36)} color={colors.raspberry} />
      )}
    </View>
  );
}

type ImageMenuProps = EditableImageProps & { onClose: () => void };

function ImageMenu({
  uri,
  title,
  texts,
  onPick,
  onRemove,
  extraOptions = [],
  onClose,
}: ImageMenuProps) {
  const [confirming, setConfirming] = useState(false);
  // Every option closes the sheet first: the result (toast, new picture) shows on the screen.
  const run = (action: () => void) => () => {
    onClose();
    action();
  };

  return (
    <ImageViewer uri={uri} title={title} onClose={onClose}>
      {confirming ? (
        <View className="gap-3">
          <Text className="font-bodyStrong text-body text-ink">{texts.removeQuestion}</Text>
          <View className="flex-row flex-wrap gap-2">
            <Button label="Sí, quitar" onPress={run(onRemove)} />
            <Button label={texts.keepLabel} variant="ghost" onPress={() => setConfirming(false)} />
          </View>
        </View>
      ) : (
        <View className="gap-1">
          <MenuRow
            icon="camera-outline"
            label={uri ? texts.changeLabel : texts.uploadLabel}
            onPress={run(onPick)}
          />
          {extraOptions.map((option) => (
            <MenuRow
              key={option.label}
              icon={option.icon}
              label={option.label}
              onPress={run(option.onPress)}
            />
          ))}
          {uri ? (
            <MenuRow
              icon="trash-outline"
              label={texts.removeLabel}
              onPress={() => setConfirming(true)}
            />
          ) : null}
        </View>
      )}
    </ImageViewer>
  );
}
