/** Words for one editable picture (logo, profile photo), with its grammatical gender baked in. */
export type EditableImageTexts = {
  /** Name of the picture when there is one: "Logo del comercio, tocá para cambiarlo". */
  openLabel: string;
  /** Name of the empty spot, which uploads one: "Subir logo". */
  uploadLabel: string;
  /** Option to replace the current picture: "Cambiar logo". */
  changeLabel: string;
  /** Option to remove it: "Quitar logo". */
  removeLabel: string;
  /** Question before removing: "¿Quitar el logo?". */
  removeQuestion: string;
  /** Answer that keeps it ("No, dejarlo"): never "Cancelar", it reads as part of the question. */
  keepLabel: string;
};

/**
 * What tapping the picture does. With nothing to show and nothing else to offer, a menu
 * with a single "upload" would be an extra step: the file picker opens straight away.
 */
export function tapOpensPicker(hasImage: boolean, extraOptionCount: number): boolean {
  return !hasImage && extraOptionCount === 0;
}

/** The accessible name (and web hover description) of the tappable picture. */
export function tapLabel(hasImage: boolean, texts: EditableImageTexts): string {
  return hasImage ? texts.openLabel : texts.uploadLabel;
}
