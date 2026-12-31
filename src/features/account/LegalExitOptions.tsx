import { useState } from 'react';
import { Text, View } from 'react-native';

import { PanelModal } from '@/features/schedule/PanelModal';
import { ModalHeader } from '@/ui/ModalHeader';
import { TextLink } from '@/ui/TextLink';

import { DeleteAccount } from './DeleteAccount';
import { DownloadMyData } from './DownloadMyData';

/**
 * Under "Aceptar y seguir" in the legal update modal: whoever doesn't accept still has the right
 * to get their data and to have the account deleted (Ley 25.326, arts. 14 and 16). Almost nobody
 * leaves over a change of texts, so it starts as a small link; it isn't styled as a danger zone
 * because leaving without cost is exactly what the terms promise. The server rules don't need an
 * up-to-date acceptance, and it also refuses a teacher whose business is still active.
 */
export function LegalExitOptions() {
  const [open, setOpen] = useState(false);
  return (
    <View className="items-center gap-3 self-stretch">
      <TextLink standalone label="No estoy de acuerdo" onPress={() => setOpen(true)} />
      {open ? (
        <PanelModal onClose={() => setOpen(false)}>
          <ModalHeader title="No estoy de acuerdo" onClose={() => setOpen(false)} />
          <Text className="font-body text-body text-inkSoft">
            Igual podés llevarte tus datos o eliminar tu cuenta, sin aceptar nada.
          </Text>
          <DownloadMyData />
          <DeleteAccount blocked={false} />
        </PanelModal>
      ) : null}
    </View>
  );
}
