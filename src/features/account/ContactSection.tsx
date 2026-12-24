import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';

import { useAuth, useUserId } from '@/features/auth/AuthProvider';
import { SwitchRow } from '@/features/business/BusinessFields';
import { getSupabase } from '@/lib/supabase/client';
import { EditModal } from '@/ui/EditModal';
import { ReadField } from '@/ui/ReadField';
import { ReadValue } from '@/ui/ReadValue';
import { TextField } from '@/ui/TextField';
import { useToast } from '@/ui/toast/ToastProvider';

import { loadProfileContact, updateProfileContact, type ProfileContact } from './accountApi';
import { formatArgentinePhone, validateContact, type ContactErrors } from './accountLogic';

type Form = { phone: string; useStaffPhone: boolean; staffPhone: string };

const EMPTY: Form = { phone: '', useStaffPhone: false, staffPhone: '' };

function toForm({ phone, staffPhone }: ProfileContact): Form {
  return { phone, useStaffPhone: staffPhone !== '', staffPhone };
}

/** Optional phone, and for teachers a separate one. The contact mail is the sign-in mail. */
export function ContactSection() {
  const userId = useUserId();
  const { access } = useAuth();
  const isTeacher = access.status === 'ready' && access.role === 'profe';
  const showToast = useToast();
  const [saved, setSaved] = useState<Form | null>(null);
  const [form, setForm] = useState<Form>(EMPTY);
  const [errors, setErrors] = useState<ContactErrors>({});
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    if (!userId) return;
    loadProfileContact(getSupabase(), userId)
      .then((value) => {
        setSaved(toForm(value));
        setForm(toForm(value));
      })
      .catch((cause: unknown) => {
        console.error('No se pudo leer el contacto', cause);
        setFailed(true);
      });
  }, [userId]);

  async function save() {
    const found = validateContact(form);
    setErrors(found);
    if (found.phone || found.staffPhone || !userId) return;
    const next: ProfileContact = {
      phone: formatArgentinePhone(form.phone) ?? '',
      staffPhone: form.useStaffPhone ? (formatArgentinePhone(form.staffPhone) ?? '') : '',
    };
    setBusy(true);
    try {
      await updateProfileContact(getSupabase(), userId, next);
      setSaved(toForm(next));
      setForm(toForm(next));
      setEditing(false);
      showToast('Guardamos tus datos de contacto.', 'success');
    } catch (cause) {
      console.error('No se pudo guardar el contacto', cause);
      showToast('No pudimos guardar tus datos de contacto. Probá de nuevo.', 'error');
    } finally {
      setBusy(false);
    }
  }

  if (failed) {
    return <Text className="font-body text-body text-ink">No pudimos cargar tus datos.</Text>;
  }
  const startEditing = () => setEditing(true);
  function cancel() {
    if (saved) setForm(saved);
    setErrors({});
    setEditing(false);
  }
  const unchanged =
    saved !== null &&
    form.phone === saved.phone &&
    form.useStaffPhone === saved.useStaffPhone &&
    (!form.useStaffPhone || form.staffPhone === saved.staffPhone);
  return (
    <View className="gap-3">
      <Text className="font-bodyStrong text-small text-ink">Contacto</Text>
      <Text className="font-body text-caption text-inkSoft">
        Es opcional. Lo ven solo los comercios donde te sumaste, junto con el mail con el que
        ingresás. Los otros alumnos no lo ven.
      </Text>
      {saved === null ? null : (
        <>
          <ReadField label="Teléfono" value={saved.phone} onEdit={startEditing} />
          {isTeacher && saved.staffPhone ? (
            <ReadValue label="Teléfono del comercio" value={saved.staffPhone} />
          ) : null}
        </>
      )}
      {editing ? (
        <EditModal
          title="Contacto"
          busy={busy}
          dirty={!unchanged}
          onAccept={() => void save()}
          onCancel={cancel}
        >
          <TextField
            label="Teléfono"
            hint="Celular con código de área, por ejemplo 11 5555-1234."
            value={form.phone}
            onChangeText={(phone) => setForm({ ...form, phone })}
            error={errors.phone}
            keyboardType="phone-pad"
            autoComplete="tel"
          />
          {isTeacher ? (
            <>
              <SwitchRow
                title="Usar otro teléfono para tu comercio"
                detail={
                  form.useStaffPhone
                    ? 'Tu comercio usa el teléfono de abajo.'
                    : 'Tu comercio usa este mismo teléfono.'
                }
                accessibilityLabel="Usar otro teléfono para tu comercio"
                value={form.useStaffPhone}
                onChange={(useStaffPhone) => setForm({ ...form, useStaffPhone })}
              />
              {form.useStaffPhone ? (
                <TextField
                  label="Teléfono del comercio"
                  hint="Si es distinto del tuyo, por ejemplo el del local."
                  value={form.staffPhone}
                  onChangeText={(staffPhone) => setForm({ ...form, staffPhone })}
                  error={errors.staffPhone}
                  keyboardType="phone-pad"
                  autoComplete="tel"
                />
              ) : null}
            </>
          ) : null}
        </EditModal>
      ) : null}
    </View>
  );
}
