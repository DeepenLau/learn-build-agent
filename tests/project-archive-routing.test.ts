import assert from 'node:assert/strict';
import test from 'node:test';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {ModelProvider} from '../src/components/course/model-settings';
import {lessons} from '../src/lib/course/catalog';

test('all original URLs remain addressable and render a read-only archive with every new location',async()=>{
 const {default:LegacyPage,generateStaticParams}=await import('../src/app/lessons/[lessonId]/page');
 assert.deepEqual(generateStaticParams().map(value=>value.lessonId),lessons.map(value=>value.id));
 for(const id of ['0.8','16.13']){
  const content=await LegacyPage({params:Promise.resolve({lessonId:id}),searchParams:Promise.resolve({})});
  const html=renderToStaticMarkup(createElement(ModelProvider,null,content));
  assert.match(html,/旧版课时只读归档/);
  assert.doesNotMatch(html,/aria-label="代码编辑器"|检查练习<\/button>|标记本节完成<\/button>|恢复起点/);
  if(id==='0.8')for(const path of ['stream-text','stream-interruption'])assert.ok(html.includes('/project/'+path));
  else assert.match(html,/正文未发布/);
 }
});
