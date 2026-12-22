import { TextLink } from '@/ui/TextLink';

import { ConsentCheckbox } from './ConsentCheckbox';
import { legalDocument } from './documents';

type LegalConsentProps = {
  checked: boolean;
  onChange: (checked: boolean) => void;
  /** Re-acceptance after the texts changed reads "la nueva versión de…". */
  isUpdate?: boolean;
  error?: string;
};

function termsLead(isUpdate: boolean): string {
  return isUpdate
    ? 'Soy mayor de 18 años, acepto la nueva versión de los '
    : 'Soy mayor de 18 años, acepto los ';
}

const DATA_USE = ' y autorizo el uso de mis datos de acuerdo a la ';

/** The plain sentence of the checkbox, also its accessible name. */
export function legalConsentSentence(isUpdate: boolean): string {
  return `${termsLead(isUpdate)}Términos y condiciones${DATA_USE}Política de privacidad.`;
}

/**
 * Mandatory acceptance of both legal texts (always versioned together), with links to read them.
 * One simple box, Mercado Libre style: the transfer abroad is consented in the privacy policy itself.
 */
export function LegalConsent({ checked, onChange, isUpdate = false, error }: LegalConsentProps) {
  return (
    <ConsentCheckbox
      checked={checked}
      onChange={onChange}
      accessibilityLabel={legalConsentSentence(isUpdate)}
      error={error}
    >
      {termsLead(isUpdate)}
      <TextLink label="Términos y condiciones" href={legalDocument('terms').path} />
      {DATA_USE}
      <TextLink label="Política de privacidad" href={legalDocument('privacy').path} />.
    </ConsentCheckbox>
  );
}
