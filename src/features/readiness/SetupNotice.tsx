import { Text } from 'react-native';

import { useOwnVocabulary } from '@/features/vocabulary/useOwnVocabulary';
import { Card } from '@/ui/Card';
import { TextLink } from '@/ui/TextLink';

import { missingSentence, missingSteps } from './readinessLogic';
import { useReadiness } from './useReadiness';

/** On the teacher's own public page: why students still do not see the classes, with a link. */
export function SetupNotice() {
  const facts = useReadiness(true);
  const { booker, bookable } = useOwnVocabulary();
  if (!facts || missingSteps(facts).length === 0) return null;
  // Classes alone do not close the page (the database rule is prices + payment data).
  const first = missingSteps(facts)[0];

  return (
    <Card tone="highlight">
      <Text accessibilityRole="header" className="font-bodyBold text-lead text-ink">
        {`Tus ${booker.plural} todavía no ven tus ${bookable.plural}`}
      </Text>
      <Text className="font-body text-body text-ink">
        Te falta {missingSentence(facts, bookable)}.
      </Text>
      {first ? <TextLink standalone label={first.action} href={first.href} /> : null}
    </Card>
  );
}
