const messages = {
 report_id:'报告标识无效。', report_subject:'报告审批对象不符合约定。', report_size:'报告记录超过大小上限。', report_decision:'审批决定无效。',
 report_changed:'预览版本已变化，请重新查看。', report_review_closed:'当前请求已关闭，请创建新的审批请求。', report_source_changed:'工程源码或审批来源已变化。',
 report_conflict:'报告记录已变化，请重新读取。', report_storage_limit:'报告记录达到存储上限。', report_new_request_required:'变更后的报告需要新的审批请求。',
 report_operation:'未开放这个报告操作。', report_missing:'没有找到报告记录。', report_expired:'当前审批已经过期。', report_not_approved:'当前报告尚未取得有效批准。',
 report_store_busy:'报告记录正在使用，请等待现有操作结束。',
 report_store_lock_unknown:'无法确认报告锁的归属。停止本目录服务并备份后，核对 .course-reports/lock。',
 report_store_lock_recovery:'报告恢复锁需要人工核对。停止本目录所有服务并确认没有操作后，将 .course-reports/lock.recovery 备份移走，再重试。',
 report_store_lock_changed:'报告锁已变化，本次操作停止，请重新核对记录。',
 report_storage:'报告记录暂不可用，请检查宿主存储。',
} as const;
export type ReportErrorCode=keyof typeof messages;
export class ReportBoundaryError extends Error {
 constructor(public readonly code:ReportErrorCode){super(`${code}：${messages[code]}`);this.name='ReportBoundaryError';}
}
/** Preserve known decisions, never return storage/provider exception text or paths. */
export function safeReportError(error:unknown){
 const message=error instanceof Error?error.message:'';
 const code=(Object.keys(messages) as ReportErrorCode[]).find(key=>message===key||message.startsWith(key+'：')||message.startsWith(key+':'))??'report_storage';
 return new ReportBoundaryError(code);
}
