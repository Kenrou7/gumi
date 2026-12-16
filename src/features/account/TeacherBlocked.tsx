import { Text, View } from 'react-native';

import { TextLink } from '@/ui/TextLink';

import { TEACHER_BUSINESS_HREF, teacherBlockedMessage } from './accountLogic';

/** A teacher with an active business can't leave the account yet: points to where it gets paused. */
export function TeacherBlocked({ action }: { action: 'desactivar' | 'eliminar' }) {
  return (
    <View className="gap-1">
      <Text className="font-body text-body text-inkSoft">{teacherBlockedMessage(action)}</Text>
      <TextLink standalone label="Ir a Datos del comercio" href={TEACHER_BUSINESS_HREF} />
    </View>
  );
}
