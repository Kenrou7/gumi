import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';

import { useUserId } from '@/features/auth/AuthProvider';
import { getSupabase } from '@/lib/supabase/client';
import { Button } from '@/ui/Button';
import { TextField } from '@/ui/TextField';
import { useToast } from '@/ui/toast/ToastProvider';

import { loadProfileContact, updateProfileContact, type ProfileContact } from './accountApi';
import { formatArgentinePhone, validateContact, type ContactErrors } from './accountLogic';

const EMPTY: ProfileContact = { phone: '', contactEmail: '' };

/** Optional phone and contact mail. Only the teachers of the businesses the person joined can see them. */
export function ContactSection() {
  const userId = useUserId();
  const showToast = useToast();
  const [saved, setSaved] = useState<ProfileContact | null>(null);
  const [form, setForm] = useState<ProfileContact>(EMPTY);
  const [errors, setErrors] = useState<ContactErrors>({});
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!userId) return;
    loadProfileContact(getSupabase(), userId)
      .then((value) => {
        setSaved(value);
        setForm(value);
      })
      .catch((cause: unknown) => {
        console.error('No se pudo leer el contacto', cause);
        setFailed(true);
      });
  }, [userId]);

  async function save() {
    const found = validateContact(form);
    setErrors(found);
    if (found.phone || found.contactEmail || !userId) return;
    const next: ProfileContact = {
      phone: formatArgentinePhone(form.phone) ?? '',
      contactEmail: form.contactEmail.trim().toLowerCase(),
    };
    setBusy(true);
    try {
      await updateProfileContact(getSupabase(), userId, next);
      setSaved(next);
      setForm(next);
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
  const unchanged =
    saved !== null && form.phone === saved.phone && form.contactEmail === saved.contactEmail;
  return (
    <View className="gap-3">
      <Text className="font-bodyStrong text-small text-ink">Contacto</Text>
      <Text className="font-body text-caption text-inkSoft">
        Es opcional. Lo ven solo los profes de los comercios donde te sumaste, para avisarte de sus
        clases. Los otros alumnos no lo ven.
      </Text>
      <TextField
        label="Teléfono"
        hint="Celular con código de área, por ejemplo 11 5555-1234."
        value={form.phone}
        onChangeText={(phone) => setForm({ ...form, phone })}
        error={errors.phone}
        keyboardType="phone-pad"
        autoComplete="tel"
      />
      <TextField
        label="Mail de contacto"
        hint="Si querés que te escriban a otro mail distinto del de ingreso."
        value={form.contactEmail}
        onChangeText={(contactEmail) => setForm({ ...form, contactEmail })}
        error={errors.contactEmail}
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="email"
      />
      <Button
        label="Guardar contacto"
        variant="secondary"
        loading={busy}
        disabled={saved === null || unchanged}
        onPress={() => void save()}
      />
    </View>
  );
}
