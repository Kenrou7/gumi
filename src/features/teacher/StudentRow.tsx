import { memo } from 'react';
import { Text, View } from 'react-native';

import { Avatar } from '@/ui/Avatar';
import { Card } from '@/ui/Card';
import { IconButton } from '@/ui/IconButton';

import { CreditsPanel } from './CreditsPanel';
import { StudentContactPanel } from './StudentContactPanel';
import type { StudentOverview } from './teacherApi';
import { creditsLabel } from './teacherLogic';

const dateFormat = new Intl.DateTimeFormat('es-AR', {
  timeZone: 'America/Argentina/Buenos_Aires',
  day: 'numeric',
  month: 'short',
});

function expiryText(student: StudentOverview): string {
  if (student.credits <= 0 || !student.nextExpiry) return 'Sin créditos vigentes';
  return `Vence el ${dateFormat.format(new Date(student.nextExpiry)).replace(/\./g, '')}`;
}

type Props = {
  businessId: string;
  student: StudentOverview;
  contactOpen: boolean;
  adjusting: boolean;
  onToggleContact: (userId: string) => void;
  onAdjust: (userId: string) => void;
  onCloseAdjust: () => void;
  onAdjustDone: () => Promise<void>;
};

/**
 * One student row. Memoized, and every callback it receives is stable and takes the userId,
 * so opening one row's panel re-renders only that row.
 */
export const StudentRow = memo(function StudentRow({
  businessId,
  student,
  contactOpen,
  adjusting,
  onToggleContact,
  onAdjust,
  onCloseAdjust,
  onAdjustDone,
}: Props) {
  return (
    <Card>
      <View className="flex-row items-center justify-between gap-3 self-stretch">
        <Avatar fullName={student.fullName} path={student.avatarPath} enlargeable />
        <View className="flex-1 gap-1">
          <Text className="font-bodyBold text-body text-ink">{student.fullName}</Text>
          <Text className="font-body text-small text-inkSoft">{expiryText(student)}</Text>
        </View>
        <Text className="font-heading text-title text-raspberry">
          {creditsLabel(student.credits)}
        </Text>
        <View className="flex-row items-center">
          <IconButton
            icon="call-outline"
            label={contactOpen ? 'Ocultar contacto' : 'Ver contacto'}
            onPress={() => onToggleContact(student.userId)}
          />
          <IconButton
            icon="swap-vertical-outline"
            label="Ajustar créditos"
            onPress={() => onAdjust(student.userId)}
          />
        </View>
      </View>
      {contactOpen ? <StudentContactPanel businessId={businessId} userId={student.userId} /> : null}
      {adjusting ? (
        <CreditsPanel
          businessId={businessId}
          student={student}
          onCancel={onCloseAdjust}
          onDone={onAdjustDone}
        />
      ) : null}
    </Card>
  );
});
