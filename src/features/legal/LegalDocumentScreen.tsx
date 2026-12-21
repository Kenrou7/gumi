import { useRouter } from 'expo-router';
import { Text, View } from 'react-native';

import { Button } from '@/ui/Button';
import { Screen } from '@/ui/Screen';
import { ScreenHeader } from '@/ui/ScreenHeader';
import { TextLink } from '@/ui/TextLink';

import { legalDocument } from './documents';
import { formatLegalVersion, type LegalDocumentKind } from './legalDocument';

const OTHER_DOCUMENT: Record<LegalDocumentKind, LegalDocumentKind> = {
  terms: 'privacy',
  privacy: 'terms',
};

export function LegalDocumentScreen({ kind }: { kind: LegalDocumentKind }) {
  const router = useRouter();
  const document = legalDocument(kind);
  const other = legalDocument(OTHER_DOCUMENT[kind]);

  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/'));

  return (
    <Screen pullToRefresh={false}>
      <Button label="Volver" variant="ghost" onPress={goBack} />
      <ScreenHeader
        title={document.title}
        subtitle={`Versión del ${formatLegalVersion(document.version)}`}
      />
      <Text className="font-body text-lead text-ink">{document.summary}</Text>

      {/* Legal clauses are a real sequence, referenced by number in claims. */}
      <View className="gap-8 pt-2">
        {document.sections.map((section, index) => (
          <View
            key={section.heading}
            className={
              section.highlighted
                ? 'gap-3 rounded-card border-2 border-raspberry bg-raspberrySoft p-4'
                : 'gap-3'
            }
          >
            <Text accessibilityRole="header" className="font-heading text-title text-ink">
              {`${index + 1}. ${section.heading}`}
            </Text>
            {section.paragraphs.map((paragraph) => (
              <Text key={paragraph} className="font-body text-body text-ink">
                {paragraph}
              </Text>
            ))}
          </View>
        ))}
      </View>

      <View className="mt-4 border-t-2 border-hairline pt-5">
        <Text className="font-body text-body text-inkSoft">
          Leé también: <TextLink label={other.title} href={other.path} />
        </Text>
      </View>
    </Screen>
  );
}
