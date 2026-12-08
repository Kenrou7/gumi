/** True where the browser can save a generated file (web build only). */
export function canDownloadFiles(): boolean {
  return typeof document !== 'undefined' && typeof URL.createObjectURL === 'function';
}

/** Triggers a browser download of an .ics file; Apple Calendar and Outlook open it on click. */
export function downloadIcs(ics: string, fileName: string): void {
  if (!canDownloadFiles()) {
    throw new Error('File downloads are only available on web.');
  }
  const url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  // Revoke on the next tick so the browser has started the download.
  setTimeout(() => URL.revokeObjectURL(url), 0);
}
