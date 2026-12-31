import { useState } from 'react';

import { avatarErrorMessage } from '@/features/account/avatarErrors';
import { pickSquareAvatar } from '@/features/account/pickAvatar';
import { getSupabase } from '@/lib/supabase/client';
import { useBusinessVocabulary } from '@/features/vocabulary/useBusinessVocabulary';
import { phrase, type Word } from '@/features/vocabulary/vocabulary';
import { BusinessLogo } from '@/ui/BusinessLogo';
import { EditableImage } from '@/ui/EditableImage';
import type { EditableImageTexts } from '@/ui/editableImageLogic';
import { useToast } from '@/ui/toast/ToastProvider';

import { removeLogo, uploadLogo } from './logoApi';
import { logoUrl } from './logoLogic';

const LOGO_SIZE = 88;

const texts = (booker: Word): EditableImageTexts => ({
  openLabel: 'Logo del comercio, tocá para cambiarlo',
  uploadLabel: 'Subir logo',
  changeLabel: 'Cambiar logo',
  removeLabel: 'Quitar logo',
  removeQuestion: phrase(
    '¿Quitar el logo? Tus {word} van a ver las iniciales del comercio.',
    booker,
    2,
  ),
  keepLabel: 'No, dejarlo',
});

type LogoSectionProps = {
  businessId: string;
  name: string;
  slug: string;
  path: string | null;
  onChange: (path: string | null) => void;
};

/** The shop's logo: tap it to change or remove it. Without one, the initials show instead. */
export function LogoSection({ businessId, name, slug, path, onChange }: LogoSectionProps) {
  const showToast = useToast();
  const { booker } = useBusinessVocabulary(businessId);
  const [busy, setBusy] = useState(false);

  async function change() {
    setBusy(true);
    try {
      const jpeg = await pickSquareAvatar();
      if (!jpeg) return;
      onChange(await uploadLogo(getSupabase(), businessId, jpeg, path));
      showToast('Guardamos el logo.', 'success');
    } catch (cause) {
      console.error('No se pudo subir el logo', cause);
      showToast(avatarErrorMessage(cause), 'error');
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    setBusy(true);
    try {
      await removeLogo(getSupabase(), businessId, path);
      onChange(null);
      showToast('Quitamos el logo.', 'success');
    } catch (cause) {
      console.error('No se pudo quitar el logo', cause);
      showToast('No pudimos quitar el logo. Probá de nuevo.', 'error');
    } finally {
      setBusy(false);
    }
  }

  const base = process.env.EXPO_PUBLIC_SUPABASE_URL;
  return (
    <EditableImage
      uri={path && base ? logoUrl(base, path) : null}
      title={name}
      size={LOGO_SIZE}
      texts={texts(booker)}
      busy={busy}
      onPick={() => void change()}
      onRemove={() => void remove()}
    >
      <BusinessLogo name={name} slug={slug} path={path} size={LOGO_SIZE} />
    </EditableImage>
  );
}
