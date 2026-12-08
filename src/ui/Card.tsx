import type { ReactNode } from 'react';
import { View } from 'react-native';

type CardProps = {
  children: ReactNode;
  /** Highlighted cards (e.g. the next class) get a flavored edge instead of a hairline. */
  tone?: 'plain' | 'highlight';
};

export function Card({ children, tone = 'plain' }: CardProps) {
  const edge = tone === 'highlight' ? 'border-raspberry' : 'border-hairline';
  return (
    <View className={`gap-3 self-stretch rounded-card border-2 bg-surface p-5 ${edge}`}>
      {children}
    </View>
  );
}
