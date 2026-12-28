import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Text, View } from 'react-native';

import { businessUrl } from '@/config/links';
import { useColors } from '@/design/ThemeProvider';
import { canDownloadFiles, downloadTextFile } from '@/features/calendar/downloadIcs';
import { copyText } from '@/features/checkout/copyText';
import { PanelModal } from '@/features/schedule/PanelModal';
import { Button } from '@/ui/Button';
import { IconButton } from '@/ui/IconButton';
import { useToast } from '@/ui/toast/ToastProvider';

import { qrSvg } from './qr';
import { QrCode } from './QrCode';
import { shareLink } from './shareLink';

/**
 * The shop's shareable link and QR, to sit inside the "Cómo te encuentran" card, as two compact
 * rows: the link is sent, the QR is printed (so it opens big in a modal). The link is fixed:
 * changing it would break every link and QR already shared or printed.
 */
export function BusinessLinkAndQr({ slug, name }: { slug: string; name: string }) {
  const colors = useColors();
  const showToast = useToast();
  const [qrOpen, setQrOpen] = useState(false);
  const url = businessUrl(slug);

  async function copy() {
    try {
      if (!(await copyText(url))) throw new Error('clipboard refused the text');
      showToast('Copiamos el link.', 'success');
    } catch (error) {
      console.error('No se pudo copiar el link', error);
      showToast('No pudimos copiar el link. Mantenelo apretado para copiarlo.', 'error');
    }
  }

  async function share() {
    const outcome = await shareLink(url, name);
    if (outcome === 'copied') showToast('Copiamos el link.', 'success');
    if (outcome === 'failed') showToast('No pudimos compartir el link. Probá de nuevo.', 'error');
  }

  function download() {
    try {
      downloadTextFile(qrSvg(url), `gumi-${slug}-qr.svg`, 'image/svg+xml');
    } catch (error) {
      console.error('No se pudo descargar el QR', error);
      showToast('No pudimos descargar el QR. Probá de nuevo.', 'error');
    }
  }

  return (
    <>
      <View className="gap-1 self-stretch">
        <View className="flex-row items-center gap-1">
          <Ionicons name="link-outline" size={22} color={colors.ink} accessible={false} />
          {/* One line, cut with "…" when long: the buttons never leave the screen. */}
          <Text
            selectable
            numberOfLines={1}
            className="min-w-0 flex-1 font-bodyStrong text-body text-ink"
          >
            {url}
          </Text>
          <IconButton icon="copy-outline" label="Copiar link" onPress={() => void copy()} />
          <IconButton icon="share-outline" label="Compartir link" onPress={() => void share()} />
        </View>
        <Text className="font-body text-small text-inkSoft">
          Para mandar por WhatsApp o Instagram.
        </Text>
      </View>
      <View className="gap-1 self-stretch">
        <View className="flex-row items-center gap-1">
          <Ionicons name="qr-code-outline" size={22} color={colors.ink} accessible={false} />
          <Text className="min-w-0 flex-1 font-bodyStrong text-body text-ink">Código QR</Text>
          <IconButton icon="expand-outline" label="Ver QR" onPress={() => setQrOpen(true)} />
          {canDownloadFiles() ? (
            <IconButton icon="download-outline" label="Descargar QR" onPress={download} />
          ) : null}
        </View>
        <Text className="font-body text-small text-inkSoft">
          Para imprimir y pegar en tu local: lo escanean con la cámara.
        </Text>
      </View>
      {qrOpen ? (
        <PanelModal onClose={() => setQrOpen(false)}>
          <View className="flex-row items-center justify-between gap-3">
            <Text accessibilityRole="header" className="flex-1 font-heading text-lead text-ink">
              Código QR
            </Text>
            <IconButton icon="close" label="Cerrar" onPress={() => setQrOpen(false)} />
          </View>
          {/* 260 px: the card leaves 288 px inside it on a 360 px phone. */}
          <QrCode value={url} size={260} label={`Código QR de ${url}`} />
          <Text selectable className="text-center font-bodyStrong text-body text-ink">
            {url}
          </Text>
          {canDownloadFiles() ? <Button label="Descargar QR" block onPress={download} /> : null}
        </PanelModal>
      ) : null}
    </>
  );
}
