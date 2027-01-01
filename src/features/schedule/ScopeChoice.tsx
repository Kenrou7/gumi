import { Text, View } from 'react-native';

import { phrase, type Word } from '@/features/vocabulary/vocabulary';
import { Button } from '@/ui/Button';

/** The word of the class, for the "this class" wording. */
type Props = {
  word: Word;
  /** What is being changed, e.g. "Editar" or "Borrar". */
  title: string;
  /** "Todas las semanas" is unavailable when the class has no recurring schedule anymore. */
  allWeeksEnabled: boolean;
  allWeeksBusy?: boolean;
  /** Only this class. Without it the option stays visible but disabled, with `thisClassBlocker`. */
  onThisClass?: () => void;
  /** Why "Solo esta clase" is disabled (e.g. the class already started). */
  thisClassBlocker?: string;
  onAllWeeks: () => void;
  onBack: () => void;
};

/** Edit/delete scope: only this class, or the whole recurring schedule. */
export function ScopeChoice({
  word,
  title,
  allWeeksEnabled,
  allWeeksBusy,
  onThisClass,
  thisClassBlocker,
  onAllWeeks,
  onBack,
}: Props) {
  return (
    <View className="gap-3 self-stretch">
      <Text accessibilityRole="header" className="font-bodyBold text-body text-ink">
        {title}: ¿qué alcance?
      </Text>
      <Button
        label={phrase('Solo est{a/e} {word}', word)}
        variant="secondary"
        block
        disabled={!onThisClass}
        accessibilityHint={onThisClass ? undefined : thisClassBlocker}
        onPress={onThisClass ?? (() => undefined)}
      />
      {!onThisClass && thisClassBlocker ? (
        <Text className="font-body text-caption text-inkSoft">{thisClassBlocker}</Text>
      ) : null}
      <Button
        label="Todas las semanas"
        block
        disabled={!allWeeksEnabled}
        loading={allWeeksBusy}
        onPress={onAllWeeks}
      />
      {!allWeeksEnabled ? (
        <Text className="font-body text-caption text-inkSoft">
          {phrase('Est{a/e} {word} ya no tiene un horario semanal.', word)}
        </Text>
      ) : null}
      <Button label="Volver" variant="ghost" onPress={onBack} />
    </View>
  );
}
