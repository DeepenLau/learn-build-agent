import { CourseLink as Link } from '@/components/course/course-link';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import type { CatalogEntry } from '@/lib/course/catalog';

export function LessonNavigation({ lessons, currentId }: { lessons: CatalogEntry[]; currentId: string }) {
  const index = lessons.findIndex(lesson => lesson.id === currentId);
  const previous = lessons[index - 1];
  const next = lessons[index + 1];
  return <nav className="lesson-navigation" aria-label="课时导航">
    {previous ? <Link href={`/lessons/${previous.id}`} aria-label={`上一节：${previous.id} ${previous.title}`}><ArrowLeft size={15} /><span>上一节<small>{previous.id} {previous.title}</small></span></Link> : <span aria-disabled="true"><ArrowLeft size={15} />已是第一节</span>}
    {next ? <Link href={`/lessons/${next.id}`} aria-label={`下一节：${next.id} ${next.title}`}><span>下一节<small>{next.id} {next.title}</small></span><ArrowRight size={15} /></Link> : <span aria-disabled="true">已是最后一节<ArrowRight size={15} /></span>}
  </nav>;
}
