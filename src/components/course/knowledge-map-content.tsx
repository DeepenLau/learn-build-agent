import {Button} from '@/components/ui/button';
import {CourseLink} from './course-link';
import {KnowledgeLocations} from './knowledge-locations';
import {knowledgeMap} from '@/lib/project-course/knowledge-map';
export async function KnowledgeMapContent({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){
 const params=await searchParams,query=typeof params.q==='string'?params.q.trim():'';
 const numeric=/^\d+\.\d+$/.test(query),needle=query.toLocaleLowerCase();
 const rows=knowledgeMap.filter(row=>!needle||(numeric?row.id===needle:[row.id,row.title,row.requirement,...row.positions].some(value=>value.toLocaleLowerCase().includes(needle))));
 const counts=knowledgeMap.reduce<Record<string,number>>((all,row)=>({...all,[row.category]:(all[row.category]??0)+1}),{});
 return <article className="lesson-article course-document space-y-5">
  <h1>原知识点与新版位置</h1><p>保留 {knowledgeMap.length} 个原课号：{Object.entries(counts).map(([category,count])=>`${category} ${count}`).join('、')}。一个知识点可以由多课完成；选修部分保持原定范围。</p>
  <p>下方列出规格目标与实际已发布入口、源码片段和行为检查。进入课程不代表已经掌握，验收以当前工程的实际检查报告为准。</p>
  <form action="/knowledge-map" className="flex flex-wrap gap-2"><label>搜索课号或知识点<input name="q" defaultValue={query} className="ml-2 rounded border p-2"/></label><Button variant="outline" type="submit">查找</Button><CourseLink href="/knowledge-map">全部知识点</CourseLink></form>
  <p role="status">{rows.length} 个对应项</p>
  {rows.map(row=><details key={row.id} id={`topic-${row.id}`} open={numeric&&row.id===query}><summary>{row.id} · {row.title} · {row.category}</summary><div className="space-y-3 py-3"><KnowledgeLocations id={row.id}/><CourseLink href={`/lessons/${row.id}`}>查看旧版只读归档</CourseLink></div></details>)}
 </article>;
}
