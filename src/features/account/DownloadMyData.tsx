import { useState } from 'react';
import { Platform, Share, Text, View } from 'react-native';

import { canDownloadFiles, downloadTextFile } from '@/features/calendar/downloadIcs';
import { getSupabase } from '@/lib/supabase/client';
import { Button } from '@/ui/Button';
import { useToast } from '@/ui/toast/ToastProvider';

import { exportMyData } from './accountApi';
import { dataExportFile } from './accountLogic';

/** Saves (web) or shares (app) a JSON with everything the app keeps about the person. */
export function DownloadMyData() {
  const showToast = useToast();
  const [busy, setBusy] = useState(false);

  async function download() {
    setBusy(true);
    try {
      const file = dataExportFile(await exportMyData(getSupabase()), new Date());
      if (Platform.OS === 'web' && canDownloadFiles()) {
        downloadTextFile(file.content, file.name, 'application/json;charset=utf-8');
        showToast('Descargamos tus datos.', 'success');
      } else {
        await Share.share({ message: file.content, title: file.name });
      }
    } catch (cause) {
      console.error('No se pudieron descargar los datos', cause);
      showToast('No pudimos descargar tus datos. Probá de nuevo.', 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <View className="gap-1">
      <Text className="font-body text-body text-inkSoft">
        Un archivo con tu perfil, comercios, reservas, movimientos de créditos y aceptaciones
        legales.
      </Text>
      <View className="flex-row">
        <Button
          label="Descargar mis datos"
          variant="secondary"
          loading={busy}
          onPress={() => void download()}
        />
      </View>
    </View>
  );
}
