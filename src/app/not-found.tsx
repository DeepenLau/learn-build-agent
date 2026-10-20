import { CourseLink as Link } from '@/components/course/course-link';
export default function NotFound() { return <main className="course-home"><p className="eyebrow">404 · AGENT LAB</p><h1>未找到这个课时</h1><p>课号可能有误。请回到完整目录选择一个课时。</p><Link href="/">返回课程总览</Link></main>; }
