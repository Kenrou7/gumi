import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { Pressable, Text, View } from 'react-native';

import { useColors } from '@/design/ThemeProvider';
import type { BusinessVocabulary } from '@/features/vocabulary/businessVocabulary';
import { Card } from '@/ui/Card';

import { readinessSteps, type ReadinessFacts, type ReadinessStep } from './readinessLogic';

type SetupChecklistProps = {
  facts: ReadinessFacts;
  /** The shop's words ("clases", "alumnos"…). */
  vocabulary: Pick<BusinessVocabulary, 'booker' | 'bookable'>;
  /** Opens the new-class form in place (the checklist already lives in the Agenda). */
  onAddClass: () => void;
};

// react-native-web forwards `title` to the DOM, which gives the hover description on web.
const hoverTitle = (title: string) => ({ title }) as object;

/** "Para abrir reservas": the three steps; each pending one leads to the form that completes it. */
export function SetupChecklist({ facts, vocabulary, onAddClass }: SetupChecklistProps) {
  const router = useRouter();
  const { booker, bookable } = vocabulary;
  const steps = readinessSteps(facts, bookable);
  if (steps.every((step) => step.done)) return null;

  function open(step: ReadinessStep) {
    if (step.id === 'classes') onAddClass();
    else router.push(step.href);
  }

  return (
    <Card tone="highlight">
      <Text accessibilityRole="header" className="font-heading text-title text-ink">
        Para abrir reservas
      </Text>
      <Text className="font-body text-caption text-inkSoft">
        {`Hasta que estén los tres pasos, tus ${booker.plural} no ven tus ${bookable.plural}.`}
      </Text>
      {steps.map((step) =>
        step.done ? (
          <DoneStep key={step.id} step={step} onPress={() => open(step)} />
        ) : (
          <PendingStep key={step.id} step={step} onPress={() => open(step)} />
        ),
      )}
    </Card>
  );
}

/** Done steps stay links while something is missing: the list doubles as a setup menu. */
function DoneStep({ step, onPress }: { step: ReadinessStep; onPress: () => void }) {
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityHint={step.destination}
      onPress={onPress}
      className="min-h-touch flex-row items-center gap-3 rounded-input"
      {...hoverTitle(step.destination)}
    >
      <Ionicons aria-hidden name="checkmark-circle" size={24} color={colors.mint} />
      <Text className="flex-1 font-bodyBold text-body text-ink">{step.title} · Hecho</Text>
      <Ionicons aria-hidden name="chevron-forward" size={20} color={colors.inkSoft} />
    </Pressable>
  );
}

/** The whole row is the link: title, what is missing and where it goes. */
function PendingStep({ step, onPress }: { step: ReadinessStep; onPress: () => void }) {
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole="link"
      // No custom label: the name comes from the visible text (WCAG label-in-name).
      accessibilityHint={step.destination}
      onPress={onPress}
      className="min-h-touch flex-row items-center gap-3 rounded-input"
      {...hoverTitle(step.destination)}
    >
      <Ionicons aria-hidden name="ellipse-outline" size={24} color={colors.inkSoft} />
      <View className="flex-1">
        <Text className="font-bodyBold text-body text-ink">{step.title} · Falta</Text>
        <Text className="font-bodyBold text-body text-raspberry underline">{step.action}</Text>
      </View>
      <Ionicons aria-hidden name="chevron-forward" size={20} color={colors.raspberry} />
    </Pressable>
  );
}
