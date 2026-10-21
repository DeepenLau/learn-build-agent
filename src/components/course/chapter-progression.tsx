import type { Chapter } from '@/lib/course/catalog';

export function ChapterProgression({ progression }: { progression: Chapter['progression'] }) {
  return <div className="chapter-progression">
    <p>{progression.adds}</p>
    <p>{progression.buildsOn}</p>
    <p>{progression.next}</p>
  </div>;
}
