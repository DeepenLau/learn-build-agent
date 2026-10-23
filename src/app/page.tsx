import { CourseShell } from '@/components/course/course-shell';
import { CourseLink } from '@/components/course/course-link';
import { projectNavigation } from '@/lib/project-course/navigation-data';
import { stageReferences } from '@/lib/project-course/final-project';

export default function Home() {
  return <CourseShell navigation={projectNavigation}><section className="course-overview space-y-8">
    <header className="space-y-4"><h1>一步一步，构建你的业务助理。</h1><p>先体验查询、报告和审批，再从一次模型请求开始，把同一份 TypeScript 工程逐步补齐。界面、存储和启动脚手架已经提供，你主要编写 Agent 核心。</p>
      <div className="flex flex-wrap gap-4"><CourseLink className="primary-link" href="/experience">先体验最终成品</CourseLink><CourseLink className="primary-link" href="/project/first-model-request">从第一课开始编写</CourseLink></div>
      <p>默认模拟无需密钥。体验区与个人工程分开保存；选择参考版本继续学习时，会先保留你的代码。</p>
    </header>
    <section className="space-y-4" aria-label="工程阶段"><h2>逐步完成同一份工程</h2><ol className="space-y-3">{stageReferences.map(stage => <li key={stage.stage}><CourseLink href={`/project/${stage.id}`}>{stage.stage} · {stage.label}</CourseLink><span className="ml-3 text-sm text-muted-foreground">阶段验收与参考源码</span></li>)}</ol></section>
  </section></CourseShell>;
}
