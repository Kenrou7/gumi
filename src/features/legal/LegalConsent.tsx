import { Ionicons } from '@expo/vector-icons';
import { Fragment } from 'react';
import { Pressable, Text, View } from 'react-native';

import { useColors } from '@/design/ThemeProvider';
import { TextLink } from '@/ui/TextLink';

import { LEGAL_DOCUMENT_KINDS, legalDocument } from './documents';
import type { LegalDocumentKind } from './legalDocument';

type LegalConsentProps = {
  checked: boolean;
  onChange: (checked: boolean) => void;
  /** Documents to accept: all of them at sign-up, only the updated ones afterwards. */
  kinds?: readonly LegalDocumentKind[];
  /** Re-acceptance after a document changed reads "la nueva versión de…". */
  isUpdate?: boolean;
  error?: string;
};

/** Mandatory acceptance of the legal texts, with links to read each one first. */
export function LegalConsent({
  checked,
  onChange,
  kinds = LEGAL_DOCUMENT_KINDS,
  isUpdate = false,
  error,
}: LegalConsentProps) {
  const colors = useColors();
  const documents = kinds.map(legalDocument);
  const titles = documents.map((document) => document.title).join(' y ');
  const lead = isUpdate ? 'Leí y acepto la nueva versión de: ' : 'Leí y acepto: ';
  const box = checked ? 'border-raspberry bg-raspberry' : 'border-outline bg-surface';

  return (
    <View className="gap-1 self-stretch">
      <View className="flex-row items-start gap-3">
        <Pressable
          accessibilityRole="checkbox"
          accessibilityLabel={`${lead}${titles}`}
          accessibilityState={{ checked }}
          onPress={() => onChange(!checked)}
          hitSlop={10}
          className={`h-7 w-7 items-center justify-center rounded-check border-2 ${
            error && !checked ? 'border-danger bg-surface' : box
          }`}
        >
          {checked ? <Ionicons name="checkmark" size={20} color={colors.white} /> : null}
        </Pressable>
        <Text className="shrink font-body text-body text-ink">
          {lead}
          {documents.map((document, index) => (
            <Fragment key={document.kind}>
              {index > 0 ? ' y ' : null}
              <TextLink label={document.title} href={document.path} />
            </Fragment>
          ))}
          .
        </Text>
      </View>
      {error && !checked ? (
        <Text accessibilityRole="alert" className="pl-10 font-body text-small text-danger">
          {error}
        </Text>
      ) : null}
    </View>
  );
}
