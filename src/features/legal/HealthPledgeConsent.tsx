import { ConsentCheckbox } from './ConsentCheckbox';
import { HEALTH_PLEDGE } from './healthPledge';

type HealthPledgeConsentProps = {
  checked: boolean;
  onChange: (checked: boolean) => void;
  error?: string;
};

/** Mandatory pledge for business owners: no health data about their clients. */
export function HealthPledgeConsent({ checked, onChange, error }: HealthPledgeConsentProps) {
  return (
    <ConsentCheckbox
      checked={checked}
      onChange={onChange}
      accessibilityLabel={HEALTH_PLEDGE.label}
      error={error}
    >
      {HEALTH_PLEDGE.label}
    </ConsentCheckbox>
  );
}
