// v2 "glass" score gauge, now a large ScoreRing with a caption. New code: use ScoreRing directly.
import { ScoreRing } from '@/components/ScoreRing';

interface MeniscusProps {
  /** 0–10, or null when there is no data yet. */
  score: number | null;
  size?: number;
  label?: string;
}

export function Meniscus({ score, size = 56, label }: MeniscusProps) {
  return <ScoreRing score={score} size={size} label={label} />;
}
