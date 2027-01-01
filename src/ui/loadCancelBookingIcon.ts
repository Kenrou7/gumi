/**
 * Loads the calendar-with-a-cross icon on demand: the Material Community glyph list is big and
 * this is its only use. Its own module so Jest (which has no dynamic `import()`) can swap it.
 */
export function loadCancelBookingIcon() {
  return import('./CancelBookingIcon').then((module) => ({ default: module.CancelBookingIcon }));
}
