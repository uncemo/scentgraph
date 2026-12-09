// v2 header, now a thin wrapper over Header (centred uppercase title). New code: use Header.
import { ReactNode } from 'react';
import { Header } from '@/components/Header';

interface ScreenHeaderProps {
  title: string;
  subtitle?: string;
  /** Ignored in v3 (the title itself is the eyebrow-style label). */
  eyebrow?: string;
  right?: ReactNode;
  /** Rendered under the title block, full width (search fields, segmented controls). */
  children?: ReactNode;
  /** Ignored in v3; every header is compact. */
  compact?: boolean;
  /** Rendered left of the title (back button). */
  left?: ReactNode;
}

export function ScreenHeader({ title, subtitle, right, children, left }: ScreenHeaderProps) {
  return (
    <Header title={title} subtitle={subtitle} left={left} right={right} border={false}>
      {children}
    </Header>
  );
}
