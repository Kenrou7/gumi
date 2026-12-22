import { useEffect, useRef, useState } from 'react';
import { Text, View } from 'react-native';

import { IconButton } from '@/ui/IconButton';
import { useToast } from '@/ui/toast/ToastProvider';

import { copyText } from './copyText';

/** How long the check mark replaces the copy icon. */
export const COPIED_ICON_MS = 2000;

type Props = {
  /** The alias / CBU / CVU exactly as it must land in the clipboard: no label, no extra spaces. */
  value: string;
};

/** The teacher's alias, selectable, with an icon button next to it that copies it. */
export function CopyableAlias({ value }: Props) {
  const showToast = useToast();
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  async function copy() {
    try {
      if (!(await copyText(value))) throw new Error('clipboard refused the text');
    } catch (error) {
      console.error('No se pudo copiar el alias', error);
      showToast('No pudimos copiar el alias. Mantenelo apretado para copiarlo.', 'error');
      return;
    }
    showToast('Copiamos el alias.', 'success');
    setCopied(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(false), COPIED_ICON_MS);
  }

  return (
    <View className="flex-row items-center gap-2">
      <Text selectable className="flex-1 font-bodyBold text-lead text-ink">
        {value}
      </Text>
      <IconButton
        icon={copied ? 'checkmark' : 'copy-outline'}
        label="Copiar alias"
        onPress={() => void copy()}
      />
    </View>
  );
}
