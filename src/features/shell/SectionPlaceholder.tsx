import type { ColorToken } from '@/design/tokens';
import { EmptyState } from '@/ui/EmptyState';
import { Screen } from '@/ui/Screen';
import { ScreenHeader } from '@/ui/ScreenHeader';

type SectionPlaceholderProps = {
  title: string;
  subtitle: string;
  emptyTitle: string;
  emptyBody: string;
  flavor?: ColorToken;
};

/** Temporary content for navigation sections whose feature cards are not built yet. */
export function SectionPlaceholder({
  title,
  subtitle,
  emptyTitle,
  emptyBody,
  flavor,
}: SectionPlaceholderProps) {
  return (
    <Screen>
      <ScreenHeader title={title} subtitle={subtitle} />
      <EmptyState title={emptyTitle} body={emptyBody} flavor={flavor} />
    </Screen>
  );
}
