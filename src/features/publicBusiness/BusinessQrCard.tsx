import { Text } from 'react-native';

import { businessUrl } from '@/config/links';
import { canDownloadFiles, downloadTextFile } from '@/features/calendar/downloadIcs';
import { useOwnVocabulary } from '@/features/vocabulary/useOwnVocabulary';
import { phrase } from '@/features/vocabulary/vocabulary';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { useToast } from '@/ui/toast/ToastProvider';

import { qrSvg } from './qr';
import { QrCode } from './QrCode';

/** The teacher's shareable link and QR: students scan it, see the schedule and sign up. */
export function BusinessQrCard({ slug }: { slug: string }) {
  const { booker } = useOwnVocabulary();
  const showToast = useToast();
  const url = businessUrl(slug);

  function download() {
    try {
      downloadTextFile(qrSvg(url), `gumi-${slug}-qr.svg`, 'image/svg+xml');
    } catch (error) {
      console.error('No se pudo descargar el QR', error);
      showToast('No pudimos descargar el QR. Probá de nuevo.', 'error');
    }
  }

  return (
    <Card>
      <Text accessibilityRole="header" className="font-heading text-title text-ink">
        Tu link y tu QR
      </Text>
      <Text className="font-body text-body text-inkSoft">
        {phrase(
          'Pegalo en tu local o mandalo por WhatsApp: tus {word} ven los horarios y se suman.',
          booker,
          2,
        )}
      </Text>
      <QrCode value={url} label={`Código QR de ${url}`} />
      <Text selectable className="text-center font-bodyStrong text-body text-ink">
        {url}
      </Text>
      {canDownloadFiles() ? (
        <Button label="Descargar QR" variant="secondary" block onPress={download} />
      ) : null}
    </Card>
  );
}
