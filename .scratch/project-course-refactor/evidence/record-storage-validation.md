# 工程记录存储容量修复

Status: 实现与独立验收完成；原 4100 容量失败现场待合入后由根代理补验。

本修复属于工程平台，不新增 issue 计数，也不提前认领 30。工作树 `project-course-record-storage/learn-build-agent`，分支 `codex/project-course-record-storage`；起点 `7ebdefe`，实现提交 `3f29f56`，已合入集成 `f4f3bba`（合并提交 `9b4bf9a`）。

## 改动与边界

草稿、完整代码检查点和检查报告改用浏览器 IndexedDB。`RecordStorage` 提供异步读写，`ProjectDraftStore` / `ProjectProgressStore` 保留同步、稳定的 `getSnapshot`；界面等待写入完成再显示已保存。每个 Store 持有一个稳定后端实例，写入串行化；旧编辑的迟到完成不会替换新编辑。保存期间改源码会取消旧的切参考意图，并保存新源码；连续切参考仍逐份保存切换前工程。

旧 `agent-lab:project-*` 记录先通过原领域校验，再在同一严格持久性读写事务中保存有效记录与完整原文。事务完成后才移除对应旧副本，原文仍可下载。损坏、不可用、事务中断、旧副本变化和清理失败都保留原数据，不显示已保存。独立页面的过期快照使用同一事务内比较后写入，冲突保留数据库新记录及当前页面的未保存内容，可分别导出核对。

没有缩短源码、轨迹或检查点历史，没有扩大 100KB / 64 文件规则，没有增加依赖。旧单课 legacy keys、业务任务、会话、偏好和报告存储均保持原边界。26 的评测记录复用此后端，使用自己的 key；这份验收不宣称已经验证其评测 UI。

离开保护读取同步保存状态。`beforeunload` 对未保存记录请求浏览器离开提示，不把 Promise 当成功，也不假设页面卸载会等待异步写入。工程内部导航保留现有 Provider；离开工程前提示等待保存或导出。大量检查点只在展开时挂载源码内容，保持原有详情与下载入口。

## 红绿与行为证据

- `record-storage-red/green-async.log`：异步后端公开读写从失败到通过，完成的检查报告连同全部源码和事件等待实际写入完成后可恢复。
- `red/green-order`、`red/green-draft-races`：慢写、连续编辑、失败重试和编辑中切参考；最终 `store-final.log` 为 18/18。
- `red/green-migration`、`red/green-draft`：验证后迁移、迁移失败保留可读旧记录与原文、异步草稿恢复。
- `browser-red.json/png`：隔离 Chrome origin 用旧 localStorage 后端重现第 33 份报告保存失败，刷新仅 32 份。`browser-green.json`：改为 IndexedDB 后保存成功并恢复 33 份，源码与事件等值。
- `browser-migration-red/green.json`：仅换后端会读到 0 份；补完整迁移后恢复 32 份，备份原文逐字一致，移除对应旧工程副本，旧单课哨兵保持不变。
- `browser-failures-final.json`：使用原生 IndexedDB。实际在备份写请求成功后、事务提交前 abort，主记录与备份一起回滚；损坏、不可用、旧副本变化均保留原文。清理失败时新记录与原文已提交、旧副本仍在，页面显示失败；新实例可完成清理后恢复已保存。
- `browser-writers-red/green.json`：两个独立后端实例先读同一旧值。修复前第二写者覆盖第一；修复后第一成功、第二返回 false，数据库保留第一份，第二页面保留自己的编辑并显示未保存。

## 完整课程累计记录

`scripts/collect-project-records.mjs` 实际逐课调用公开 `runProjectChecks`、草稿和进度 Store，记录参考实现的全部报告与两份检查点。起点分支的 87 课全部通过，174 个检查点，共 27,669,923 UTF-8 字节；随后只补跑合入的 5 节重试课，不重跑之前 87 课。合并后累计 **92 课、184 个检查点、30,269,487 字节**：进度 18,054,145 字节，草稿 12,215,342 字节。逐课结果见 `record-storage-full-summary.json`，新增结果见 `record-storage-appended.log`。

在隔离 Chrome `http://localhost:4147`，真实 IndexedDB 保存累计记录后刷新页面，再点击“仅读回全部课程记录”，没有重新播种。`browser-92-save.json` / `browser-92-reload.json` / `browser-92.png` 显示两类 Store 均为 saved、92/184 完整恢复、源码与所有报告事件深度等值。87 课的上一轮同样有 `browser-full-*-final.json`。这证明实际容量与恢复，不把参考运行记录称为个人连续编程验收。

实际生产构建 UI 在独立 `127.0.0.1:4149` 使用 87 课记录：未展开时没有检查点源码节点，展开列表只有 174 个条目，展开单个文件才呈现准确源码。原生编辑后立即刷新，修订 88 保留并显示已保存；这次未观察到 beforeunload 弹窗。再次更快编辑后点击课程总览，确实出现“工程尚未确认保存……”确认框，证明未把异步 flush 当成已保存。该框后续取消受 CDP 焦点超时及 Mac 锁屏阻塞，没有完成取消后的复验；见 `record-storage-app-ui.json`。相关 Chrome 页为 1808710168，保留供根代理处理，不能据此宣称取消流程已验证。

## 最终检查

- 合入前受影响测试文件：70/70，退出码 0（`related-tests.log`）。
- 合入后存储、草稿、进度与新增重试组合：35/35，退出码 0（`merged-tests.log`）。
- 最终 `pnpm lint`、`pnpm exec tsc --noEmit`、`pnpm build` 分别退出 0（`lint-merged.log`、`types-final.log`、`build-final.log`），build 包含 runtime preparation 与 Next 语义检查。
- `git diff --check` 通过。课程 UI 新增提示已按 humanizer 通读；本次不改课程业务实现或扩大内容范围。

## 复现与交接

在私有依赖完整的工作树中运行：

```sh
pnpm_config_verify_deps_before_run=false pnpm exec tsx scripts/collect-project-records.mjs .
pnpm_config_verify_deps_before_run=false pnpm exec esbuild tests/browser/record-storage-fixture.ts --bundle --platform=browser --format=esm --outfile=/tmp/project-record-storage-browser.js
PORT=4147 node tests/browser/record-storage-server.mjs /tmp
```

仅在专用测试 origin 打开夹具。完整课程按钮使用生成的 `/tmp/project-record-storage-full-{progress,draft}.json`；容量/迁移重现按钮另使用根代理已保全的 `/tmp/project-course-progress-quota-{before,after}.json` 和 `project-course-draft-quota-after.json`。它们保留在本机，没有把 30MB 原始记录重复提交到 Git。独立服务 4147/4149 在交付前停止；未操作原失败现场 `http://127.0.0.1:4100`，未清除其任何站点数据。根代理将在合入后于这个原 origin 验证迁移和第 33 课继续保存，并补证据。

无真实凭据、付费模型请求或外部业务发送。实际浏览器操作、事务故障与模拟课程检查分别记录，不混作模型或生产存储可靠性证明。
