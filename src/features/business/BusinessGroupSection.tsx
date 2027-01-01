import { useState, type ReactNode } from 'react';

import { getSupabase } from '@/lib/supabase/client';
import { Card } from '@/ui/Card';
import { EditModal } from '@/ui/EditModal';
import { SectionHeader } from '@/ui/SectionHeader';
import { useToast } from '@/ui/toast/ToastProvider';

import { updateBusiness, type Business } from './businessApi';
import { hasBusinessChanges, type EditedKey } from './BusinessReadView';
import { validateBusinessProfile, type BusinessProfileErrors } from './validation';

type Props = {
  business: Business;
  onSaved: (business: Business) => void;
  title: string;
  /** Accessible name and hover text of the pencil. */
  editLabel: string;
  modalTitle: string;
  /** Only the fields of this group decide whether the modal has unsaved changes. */
  keys: readonly EditedKey[];
  /** The group's saved values as fixed text. */
  read: ReactNode;
  /** The group's fields, inside the modal. */
  fields: (
    draft: Business,
    setDraft: (next: Business) => void,
    errors: BusinessProfileErrors,
  ) => ReactNode;
};

/** One group of the shop's data: a card with fixed values and a pencil that opens its own modal. */
export function BusinessGroupSection({
  business,
  onSaved,
  title,
  editLabel,
  modalTitle,
  keys,
  read,
  fields,
}: Props) {
  const showToast = useToast();
  const [draft, setDraft] = useState<Business | null>(null);
  const [errors, setErrors] = useState<BusinessProfileErrors>({});
  const [busy, setBusy] = useState(false);

  async function save() {
    if (!draft) return;
    const found = validateBusinessProfile(draft);
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    setBusy(true);
    try {
      await updateBusiness(getSupabase(), business.id, draft);
      onSaved({ ...business, ...draft });
      setDraft(null);
      showToast('Guardamos los cambios.', 'success');
    } catch (error) {
      console.error('No se pudo guardar el comercio', error);
      showToast('No pudimos guardar los cambios. Probá de nuevo.', 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <SectionHeader
        title={title}
        editLabel={editLabel}
        onEdit={() => {
          setErrors({});
          setDraft(business);
        }}
      />
      {read}
      {draft ? (
        <EditModal
          title={modalTitle}
          busy={busy}
          dirty={hasBusinessChanges(business, draft, keys)}
          onAccept={() => void save()}
          onCancel={() => setDraft(null)}
        >
          {fields(draft, setDraft, errors)}
        </EditModal>
      ) : null}
    </Card>
  );
}
