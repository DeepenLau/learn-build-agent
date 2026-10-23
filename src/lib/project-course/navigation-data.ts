import {projectLessons} from './lessons';
import type {ProjectNavigationItem} from './navigation';
// Pass metadata to client navigation; reference source stays with the chosen lesson.
export const projectNavigation:ProjectNavigationItem[]=projectLessons.map(({id,title,stage,order,optional,legacyTopics})=>({id,title,stage,order,optional:!!optional,legacyTopics}));
