import Ionicons from '@expo/vector-icons/Ionicons';
import { Text, View } from 'react-native';

import { useColors } from '@/design/ThemeProvider';
import { Card } from '@/ui/Card';
import { TextLink } from '@/ui/TextLink';

import { readinessSteps, type ReadinessFacts } from './readinessLogic';

/** "Para abrir reservas": the three steps and their state (icon + text), until all are done. */
export function SetupChecklist({ facts }: { facts: ReadinessFacts }) {
  const colors = useColors();
  const steps = readinessSteps(facts);
  if (steps.every((step) => step.done)) return null;

  return (
    <Card tone="highlight">
      <Text accessibilityRole="header" className="font-heading text-title text-ink">
        Para abrir reservas
      </Text>
      <Text className="font-body text-caption text-inkSoft">
        Hasta que estén los tres pasos, tus alumnos no ven tus clases.
      </Text>
      {steps.map((step) => (
        <View key={step.id} className="gap-1">
          <View
            accessible
            accessibilityLabel={`${step.title}: ${step.done ? 'hecho' : 'falta'}`}
            className="flex-row items-center gap-3"
          >
            <Ionicons
              name={step.done ? 'checkmark-circle' : 'ellipse-outline'}
              size={24}
              color={step.done ? colors.mint : colors.inkSoft}
            />
            <Text className="flex-1 font-bodyBold text-body text-ink">
              {step.title} · {step.done ? 'Hecho' : 'Falta'}
            </Text>
          </View>
          {step.done ? null : (
            <View className="pl-9">
              <TextLink standalone label={step.action} href={step.href} />
            </View>
          )}
        </View>
      ))}
    </Card>
  );
}
