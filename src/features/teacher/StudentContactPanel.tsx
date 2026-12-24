import { useEffect, useState } from 'react';
import { Linking, Text, View } from 'react-native';

import { getSupabase } from '@/lib/supabase/client';
import { IconButton } from '@/ui/IconButton';

import { contactActions } from './contactLinks';
import { loadStudentContact, type StudentContact } from './teacherApi';

const ICONS = { call: 'call-outline', whatsapp: 'logo-whatsapp', email: 'mail-outline' } as const;

type Props = { businessId: string; userId: string };

/** Phone and mail of one student with call / WhatsApp / mail buttons; read only when opened. */
export function StudentContactPanel({ businessId, userId }: Props) {
  const [contact, setContact] = useState<StudentContact | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    loadStudentContact(getSupabase(), businessId, userId)
      .then(setContact)
      .catch((error) => {
        console.error('No se pudo leer el contacto', error);
        setFailed(true);
      });
  }, [businessId, userId]);

  if (failed) {
    return <Text className="font-body text-small text-ink">No pudimos cargar el contacto.</Text>;
  }
  if (!contact) return <Text className="font-body text-small text-inkSoft">Cargando…</Text>;
  if (!contact.phone && !contact.email) {
    return (
      <Text className="font-body text-small text-ink">Todavía no cargó datos de contacto.</Text>
    );
  }
  return (
    <View className="gap-1 self-stretch">
      {contact.phone ? (
        <Text selectable className="font-body text-small text-ink">
          Teléfono: {contact.phone}
        </Text>
      ) : null}
      {contact.email ? (
        <Text selectable className="font-body text-small text-ink">
          Mail: {contact.email}
        </Text>
      ) : null}
      <View className="flex-row">
        {contactActions(contact).map((action) => (
          <IconButton
            key={action.key}
            icon={ICONS[action.key]}
            label={action.label}
            onPress={() =>
              Linking.openURL(action.url).catch((error) =>
                console.error('No se pudo abrir el contacto', error),
              )
            }
          />
        ))}
      </View>
    </View>
  );
}
