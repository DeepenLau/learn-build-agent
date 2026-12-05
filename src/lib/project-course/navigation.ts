export interface ProjectNavigationItem {id:string;title:string;stage:string;order:number;optional:boolean;core:boolean;legacyTopics:string[]}
export function searchProjectNavigation(items:ProjectNavigationItem[],query:string){
 const needle=query.trim().toLocaleLowerCase();
 return items.filter(item=>!needle||(/^\d+\.\d+$/.test(needle)?item.legacyTopics.includes(needle):[item.id,item.title,item.optional?'E0':item.stage,...item.legacyTopics].some(value=>value.toLocaleLowerCase().includes(needle))));
}
