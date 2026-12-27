import { Text, View } from 'react-native';

import { businessUrl } from '@/config/links';
import { canDownloadFiles, downloadTextFile } from '@/features/calendar/downloadIcs';
import { copyText } from '@/features/checkout/copyText';
import { useOwnVocabulary } from '@/features/vocabulary/useOwnVocabulary';
import { phrase } from '@/features/vocabulary/vocabulary';
import { Button } from '@/ui/Button';
import { IconButton } from '@/ui/IconButton';
import { useToast } from '@/ui/toast/ToastProvider';

import { qrSvg } from './qr';
import { QrCode } from './QrCode';
import { shareLink } from './shareLink';

/**
 * The shop's shareable link and QR, to sit inside the "Cómo te encuentran" card. The link is
 * fixed: changing it would break every link and QR already shared or printed.
 */
export function BusinessLinkAndQr({ slug, name }: { slug: string; name: string }) {
  const { booker } = useOwnVocabulary();
  const showToast = useToast();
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
      <Text className="font-body text-body text-inkSoft">
        {phrase(
          'Pegalo en tu local o mandalo por WhatsApp: tus {word} ven los horarios y se suman.',
          booker,
          2,
        )}
      </Text>
      <View className="gap-1 self-stretch">
        <Text className="font-bodyStrong text-small text-ink">Tu link</Text>
        <View className="flex-row items-center gap-1">
          <Text selectable className="min-w-0 flex-1 font-bodyStrong text-body text-ink">
            {url}
          </Text>
          <IconButton icon="copy-outline" label="Copiar link" onPress={() => void copy()} />
          <IconButton icon="share-outline" label="Compartir link" onPress={() => void share()} />
        </View>
      </View>
      <QrCode value={url} label={`Código QR de ${url}`} />
      {canDownloadFiles() ? (
        <Button label="Descargar QR" variant="secondary" block onPress={download} />
      ) : null}
    </>
  );
}
