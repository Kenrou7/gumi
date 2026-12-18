import { Platform, Share } from 'react-native';

import { copyText } from '@/features/checkout/copyText';

export type ShareOutcome = 'shared' | 'copied' | 'failed';

type WebShare = { share?: (data: { url: string; title: string }) => Promise<void> };

/**
 * Shares a link: the native share sheet on a phone, the browser's share sheet when it has
 * one, and otherwise copies the link ("copied" so the screen can say so).
 */
export async function shareLink(url: string, title: string): Promise<ShareOutcome> {
  try {
    if (Platform.OS !== 'web') {
      // Closing the sheet without sharing is the person's choice, not a failure.
      await Share.share({ message: `${title}\n${url}` });
      return 'shared';
    }
    const nav = typeof navigator === 'undefined' ? undefined : (navigator as WebShare);
    if (nav?.share) {
      await nav.share({ url, title });
      return 'shared';
    }
    return (await copyText(url)) ? 'copied' : 'failed';
  } catch (error) {
    // Closing the share sheet rejects on the web (AbortError): not an error worth reporting.
    if (error instanceof Error && error.name === 'AbortError') return 'shared';
    console.error('No se pudo compartir el link', error);
    return 'failed';
  }
}
