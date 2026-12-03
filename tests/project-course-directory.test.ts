import assert from 'node:assert/strict';
import test from 'node:test';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import Home from '../src/app/page';
import {ModelProvider} from '../src/components/course/model-settings';
import {projectLessons} from '../src/lib/project-course/lessons';

test('the home directory derives current mainline lessons and keeps old completion outside the new course',()=>{
 const html=renderToStaticMarkup(createElement(ModelProvider,null,createElement(Home)));
 assert.match(html,/aria-label="工程主线目录"/);
 assert.ok(html.includes(`主线 ${projectLessons.filter(lesson=>!lesson.optional).length} 课`));
 assert.ok(html.includes('/project/first-model-request'));
 assert.match(html,/href="\/archive"/);
 assert.doesNotMatch(html,/基础篇进度|href="\/lessons\/0\.2"|17 章 · 208/);
});

import CurriculumPage from '../src/app/curriculum/page';
import {KnowledgeMapContent} from '../src/components/course/knowledge-map-content';
import ArchivePage from '../src/app/archive/page';
import {projectNavigation} from '../src/lib/project-course/navigation-data';
import {searchProjectNavigation} from '../src/lib/project-course/navigation';
import {futureCourses} from '../src/lib/project-course/future-courses';
import {knowledgeMap} from '../src/lib/project-course/knowledge-map';
import {ProjectLessonNavigation} from '../src/components/course/project-lesson-navigation';

test('directory search resolves exact old topic IDs and preserves free access to published lessons',()=>{
 assert.deepEqual(searchProjectNavigation(projectNavigation,'0.8').map(item=>item.id),['stream-text','stream-interruption']);
 assert.equal(searchProjectNavigation(projectNavigation,'not-a-course').length,0);
 assert.ok(searchProjectNavigation(projectNavigation,'mcp').length>0);
 assert.equal(searchProjectNavigation(projectNavigation,'E0').length,projectNavigation.filter(item=>item.optional).length);
 const first=projectNavigation.find(item=>item.id==='first-model-request')!;
 const html=renderToStaticMarkup(createElement(ProjectLessonNavigation,{items:projectNavigation,currentId:first.id}));
 assert.ok((html.match(/href=/g)??[]).length<=4);
 assert.match(html,/全部阶段与课时/);
 assert.doesNotMatch(html,/disabled/);
});

test('planned electives and independent courses explain prerequisites without fabricated run links',()=>{
 const html=renderToStaticMarkup(createElement(ModelProvider,null,createElement(CurriculumPage)));
 for(const course of futureCourses){assert.ok(html.includes(`id="${course.id}"`));assert.ok(html.includes(course.goal));assert.ok(html.includes(course.prerequisite));assert.ok(!html.includes(`href="/project/${course.id}"`));}
 assert.match(html,/可跳过的真实模型配置/);assert.match(html,/待上线/);
 const archive=renderToStaticMarkup(createElement(ModelProvider,null,createElement(ArchivePage)));
 assert.match(archive,/旧版课时与草稿归档/);assert.doesNotMatch(archive,/标记本节完成<\/button>/);
});

test('the complete knowledge page keeps all 208 rows and exact search exposes all actual new locations',async()=>{
 const render=async(q:string)=>renderToStaticMarkup(createElement(ModelProvider,null,await KnowledgeMapContent({searchParams:Promise.resolve({q})})));
 const all=await render('');for(const row of knowledgeMap)assert.ok(all.includes(`id="topic-${row.id}"`),row.id);
 const found=await render('0.8');assert.match(found,/1 个对应项/);assert.ok(found.includes('/project/stream-text#project-block-'));assert.ok(found.includes('/project/stream-interruption#project-checks'));assert.ok(found.includes('/lessons/0.8'));assert.ok(!found.includes('id="topic-0.9"'));
});

import {ProjectGuide} from '../src/components/course/project-guide';
test('long actual teaching snippets stay available to expand and locate without filling the first view',()=>{
 const lesson=projectLessons.find(lesson=>!lesson.conversation&&lesson.blocks.some(block=>block.kind==='code'&&block.endLine-block.startLine+1>24))!;
 const html=renderToStaticMarkup(createElement(ProjectGuide,{lesson,onLocate:()=>{},onCheck:()=>{},onReference:()=>{},checks:null,checking:false,disabled:true,stale:false,onCheckLocate:()=>{}}));
 assert.match(html,/<details><summary>展开本课片段/);
 assert.match(html,/aria-label="定位代码片段 /);
 assert.match(html,/完整文件：/);
});
