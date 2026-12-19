import { useState, type ReactNode } from 'react';
import { Pressable } from 'react-native';

import { sizes } from '@/design/tokens';

import { ImageViewer } from './ImageViewer';

type EnlargeableImageProps = {
  /** The picture as it shows in the list (initials included). */
  children: ReactNode;
  /** URL of the picture to open big; without one there is nothing to enlarge. */
  uri: string | null;
  /** Who it shows ("Ana"): becomes "Ver foto de Ana en grande". */
  title: string;
  /** "foto" for people, "logo" for shops. */
  kind: 'foto' | 'logo';
  /** Rendered side of the thumbnail, to grow the touch area up to 44 px. */
  size: number;
};

// react-native-web forwards `title` to the DOM, which gives the hover description on web.
const hoverTitle = (title: string) => ({ title }) as object;

/** Wraps a thumbnail so tapping it opens the same image big; no image, no button. */
export function EnlargeableImage({ children, uri, title, kind, size }: EnlargeableImageProps) {
  const [open, setOpen] = useState(false);
  if (!uri) return <>{children}</>;

  const label = `Ver ${kind} de ${title} en grande`;
  const slop = Math.max(0, Math.ceil((sizes.touch - size) / 2));
  return (
    <>
      <Pressable
        accessibilityRole="imagebutton"
        accessibilityLabel={label}
        onPress={() => setOpen(true)}
        hitSlop={slop}
        {...hoverTitle(label)}
      >
        {children}
      </Pressable>
      {open ? <ImageViewer uri={uri} title={title} onClose={() => setOpen(false)} /> : null}
    </>
  );
}
