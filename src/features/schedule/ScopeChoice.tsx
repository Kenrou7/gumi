import { Text, View } from 'react-native';

import { Button } from '@/ui/Button';

type Props = {
  /** What is being changed, e.g. "Editar" or "Borrar el horario". */
  title: string;
  /** "Todas las semanas" is unavailable when the class has no recurring schedule anymore. */
  allWeeksEnabled: boolean;
  allWeeksBusy?: boolean;
  /** Only this class. Without it the option stays visible but disabled ("próximamente"). */
  onThisClass?: () => void;
  onAllWeeks: () => void;
  onBack: () => void;
};

/** Edit/delete scope: only this class, or the whole recurring schedule. */
export function ScopeChoice({
  title,
  allWeeksEnabled,
  allWeeksBusy,
  onThisClass,
  onAllWeeks,
  onBack,
}: Props) {
  return (
    <View className="gap-3 self-stretch">
      <Text accessibilityRole="header" className="font-bodyBold text-body text-ink">
        {title}: ¿qué alcance?
      </Text>
      <Button
        label="Solo esta clase"
        variant="secondary"
        block
        disabled={!onThisClass}
        accessibilityHint={onThisClass ? undefined : 'Todavía no está disponible'}
        onPress={onThisClass ?? (() => undefined)}
      />
      {onThisClass ? null : (
        <Text className="font-body text-caption text-inkSoft">Solo esta clase: próximamente.</Text>
      )}
      <Button
        label="Todas las semanas"
        block
        disabled={!allWeeksEnabled}
        loading={allWeeksBusy}
        onPress={onAllWeeks}
      />
      {!allWeeksEnabled ? (
        <Text className="font-body text-caption text-inkSoft">
          Esta clase ya no tiene un horario semanal.
        </Text>
      ) : null}
      <Button label="Volver" variant="ghost" onPress={onBack} />
    </View>
  );
}
