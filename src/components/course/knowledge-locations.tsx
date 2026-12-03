import {getKnowledgeMapping} from '@/lib/project-course/knowledge-map';
import {CourseLink} from './course-link';

export function KnowledgeLocations({id}:{id:string}){
 const topic=getKnowledgeMapping(id);if(!topic)return null;
 const electives=topic.positions.filter(position=>position.startsWith('E'));
 return <div className="space-y-3">
  <p>{topic.category} · 原知识点：{topic.title}</p><p>{topic.requirement}</p>
  {topic.lessons.length?<ul className="space-y-3">{topic.lessons.map(lesson=><li key={lesson.id}>
   <CourseLink href={`/project/${lesson.id}`}>{lesson.stage} · {lesson.title}</CourseLink>
   <details><summary>对应源码与行为检查</summary><p>起点 {lesson.starterVersion} → 参考 {lesson.referenceVersion}</p>
    <ul>{lesson.code.map((block,index)=><li key={index}><CourseLink href={`/project/${lesson.id}#${block.anchor}`}>{block.version==='starter'?'起点':block.version==='intermediate'?'初版':'参考'} · {block.file}:{block.startLine}–{block.endLine}</CourseLink></li>)}</ul>
    {!lesson.code.length&&<p>本课观察预置能力或对照文件，工程入口为 {lesson.entry}。</p>}
    <CourseLink href={`/project/${lesson.id}#project-checks`}>本课行为检查 · 规则 {lesson.checksVersion}</CourseLink>
   </details>
  </li>)}</ul>:<p>尚无已发布的新课入口；保留原目标，后续按对应范围补充。</p>}
  {electives.length>0&&<p>{electives.map((position,index)=><span key={position}>{index>0?'、':''}<CourseLink href={`/curriculum#${position}`}>{position} 选修范围与上线状态</CourseLink></span>)}。选修不阻塞主线。</p>}
 </div>;
}
