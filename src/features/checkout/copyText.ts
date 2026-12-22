import * as Clipboard from 'expo-clipboard';

/**
 * Copies text to the clipboard on the web and on a phone (expo-clipboard covers both).
 * Returns false when the system refuses; a thrown error means the clipboard was unreachable.
 */
export async function copyText(text: string): Promise<boolean> {
  return Clipboard.setStringAsync(text);
}
