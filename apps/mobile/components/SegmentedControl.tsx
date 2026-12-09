// v2 segmented control, now a thin wrapper over TextTabs (underline tabs). New code: use TextTabs.
import { TextTabs } from '@/components/TextTabs';

interface SegmentedControlProps<T extends string> {
  options: { value: T; label: string; count?: number }[];
  value: T;
  onChange: (value: T) => void;
}

export function SegmentedControl<T extends string>({ options, value, onChange }: SegmentedControlProps<T>) {
  return <TextTabs tabs={options} value={value} onChange={onChange} />;
}
