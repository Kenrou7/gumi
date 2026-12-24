import { Text, View } from 'react-native';

import { DeleteAccount } from './DeleteAccount';
import { DownloadMyData } from './DownloadMyData';

/**
 * Shown on the "accept the new texts" screen: whoever doesn't accept still has the right to get
 * their data and to have the account deleted (Ley 25.326, arts. 14 and 16). The server rules don't
 * need an up-to-date acceptance, and it also refuses a teacher whose business is still active.
 */
export function LegalExitOptions() {
  return (
    <View className="gap-3 self-stretch">
      <Text accessibilityRole="header" className="font-bodyStrong text-body text-ink">
        ¿No querés aceptarlos?
      </Text>
      <Text className="font-body text-body text-inkSoft">
        Igual podés llevarte tus datos o eliminar tu cuenta, sin aceptar nada.
      </Text>
      <DownloadMyData />
      <DeleteAccount blocked={false} />
    </View>
  );
}
