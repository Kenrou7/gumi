/**
 * Copies text to the clipboard. Only the web has a clipboard without an extra native module,
 * so on a phone it reports false and the screen asks to long-press the (selectable) text.
 */
export async function copyText(text: string): Promise<boolean> {
  const clipboard = typeof navigator === 'undefined' ? undefined : navigator.clipboard;
  if (!clipboard) return false;
  await clipboard.writeText(text);
  return true;
}
