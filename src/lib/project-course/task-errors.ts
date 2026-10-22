const messages:Record<string,string>={
 task_id:'任务标识无效。',task_scope:'一次运行只能持有一个任务锁。',task_closed:'本次运行已结束。',task_operation:'不支持的任务存储操作。',task_lock_required:'请先获取本次任务锁。',
 task_busy:'另一个运行正在推进此任务，请等它结束后重新读取。',task_store_busy:'检查点文件仍由活进程持有，请等待该进程结束。',
 task_conflict:'检查点已更新，请读取最新修订后重试。',task_storage_invalid:'检查点文件格式无效，请保留原文件并核对备份。',task_storage_limit:'任务记录超过存储边界。',
 task_lock_changed:'任务锁连续变化，请检查同目录的并发服务。',task_store_lock_changed:'检查点锁连续变化，请检查同目录的并发服务。',
};
export function taskStorageError(reason:unknown):Error{
 const text=reason instanceof Error?reason.message:'',code=/^([a-z_]+)(?:：|:|$)/.exec(text)?.[1];
 if(code&&messages[code])return new Error(code+'：'+messages[code]);
 if(code&&['task_lock_unknown','task_store_lock_unknown','task_lock_recovery','task_store_lock_recovery'].includes(code)){
  const name=/(?:^|\/)((?:run-[a-f0-9]{64}|records)\.lock(?:\.recovery)?)(?:\s|$)/.exec(text)?.[1];
  const target=name?'.course-tasks/'+name:'.course-tasks/ 中对应的锁文件';
  return new Error(code+'：无法安全确认锁所有者。先停止本目录所有服务，保留锁文件备份，再移走 '+target+' 后启动。');
 }
 return new Error('task_storage_error：任务存储操作失败，请检查存储权限并重新读取核对；不能据此宣称保存成功。');
}
