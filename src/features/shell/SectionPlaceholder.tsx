import type { ReactNode } from 'react';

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
  /** Optional trailing header action (e.g. sign out). */
  action?: ReactNode;
  /** Next step offered by the empty state. */
  emptyAction?: { label: string; onPress: () => void };
};

/** Temporary content for navigation sections whose feature cards are not built yet. */
export function SectionPlaceholder({
  title,
  subtitle,
  emptyTitle,
  emptyBody,
  flavor,
  action,
  emptyAction,
}: SectionPlaceholderProps) {
  return (
    <Screen>
      <ScreenHeader title={title} subtitle={subtitle} action={action} />
      <EmptyState title={emptyTitle} body={emptyBody} flavor={flavor} action={emptyAction} />
    </Screen>
  );
}
