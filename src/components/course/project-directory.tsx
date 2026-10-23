'use client';
import {useState} from 'react';
import {Search,ChevronDown} from 'lucide-react';
import {searchProjectNavigation,type ProjectNavigationItem} from '@/lib/project-course/navigation';
import {projectStageTitle} from '@/lib/project-course/stages';
import {CourseLink} from './course-link';

export function ProjectDirectory({items,currentId,onNavigate}:{items:ProjectNavigationItem[];currentId?:string;onNavigate?:()=>void}){
 const [query,setQuery]=useState('');const needle=query.trim().toLocaleLowerCase();
 const visible=searchProjectNavigation(items,query);
 const current=items.find(item=>item.id===currentId),groups=[...new Set(items.filter(item=>!item.optional).map(item=>item.stage)),'E0'];
 return <nav className="course-directory" aria-label="工程主线目录">
  <CourseLink href="/curriculum" className="directory-overview" onClick={onNavigate}>新版课程目录<span>主线 {items.filter(item=>!item.optional).length} 课</span></CourseLink>
  <p className="directory-note">每课延续同一工程。阅读、参考使用和当前代码验收分别记录，可自由跳课。</p>
  <label className="catalog-search"><Search size={15}/><input aria-label="搜索工程目录" value={query} onChange={event=>setQuery(event.target.value)} placeholder="标题、阶段或原课号"/></label>
  {needle&&<p role="status" className="search-count">{visible.length} 个匹配课时</p>}
  {!visible.length&&<p role="status">没有匹配课时。原知识点也可在对应表中查找。</p>}
  {groups.map(stage=>{const rows=visible.filter(item=>stage==='E0'?item.optional:!item.optional&&item.stage===stage);return rows.length>0&&<details className="directory-chapter" key={`${stage}-${currentId}-${!!needle}`} open={!!needle||(current?.optional?stage==='E0':stage===(current?.stage??groups[0]))}>
   <summary><span className="chapter-number">{stage}</span><span>{stage==='E0'?'可跳过的模型配置':projectStageTitle(stage)}</span><ChevronDown size={13}/></summary>
   <ul>{rows.map(item=><li key={item.id}><CourseLink href={`/project/${item.id}`} aria-current={currentId===item.id?'page':undefined} onClick={onNavigate}><span>{item.title}<small>{item.optional?'选做 · ':''}已上线</small></span></CourseLink></li>)}</ul>
  </details>;})}
  <div className="space-y-2 py-4"><CourseLink className="block" href="/knowledge-map" onClick={onNavigate}>按原知识点查新版位置</CourseLink><CourseLink className="block" href="/curriculum#electives" onClick={onNavigate}>选修与后续课程</CourseLink><CourseLink className="block" href="/archive" onClick={onNavigate}>旧版课时与草稿归档</CourseLink></div>
 </nav>;
}
