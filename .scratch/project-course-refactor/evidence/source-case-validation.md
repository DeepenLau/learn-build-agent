# 共享源码大小写路径冲突修复

独立平台修复，不新增课程任务计数。新工作树 `project-course-source-case` / 分支 `codex/project-course-source-case` 从集成 `badd109` 建立；最终已合入 `fca7cd3`（17、25与共享错误码回归校正）。原始checkout和25工作树没有用于这次编辑。

## 已观察问题与修改

`source-case-original-overwrite.json` 是修复前在本工作树复跑公开探针的结果：同一 ProjectSource 有 `src/I.ts` 和 `src/i.ts`，公共执行得到 upper/ lower；实际 createProjectArchive → tar解压 → 按manifest读取物理源码后，两者都变为lower。

修复只在 `readProjectSource` 增加路径前缀的ASCII大小写唯一检查。文件名或目录名仅大小写不同时明确拒绝，目录别名即使包含不同叶子文件也拒绝，避免目录在当前大小写不敏感文件系统合并。完全相同拼写的共享目录允许使用；`I-upper.ts` / `i-lower.ts` 等不同名称保留原样，不改名或覆盖。错误显示实际冲突路径。100 KB / 64文件、路径语法和其他课程策略未变。

这是允许路径范围内的大小写冲突规则，不声称覆盖所有操作系统的全部文件命名限制。

## 红绿与公共边界

- `source-case-red.txt`：新增用例先失败，公共运行、导出包Node manifest、草稿补文件/切参考均曾接受冲突，3项失败。
- `source-case-tests.txt`：在最终17/25集成上23/23通过，退出0。覆盖运行/读取/导出的一致拒绝、文件和目录大小写冲突、已保存源码不被覆盖、原字符/UTF-8额度、实际Node服务在worker启动前拒绝manifest，以及MCP的64文件/100 KB边界。
- 合法正例真实生成并解压tar，逐文件核对物理源码字节与manifest原名，再执行不同大小写风格的导入，得到 `{upper:'upper',lower:'lower',part:'part'}`。Node manifest服务还使用同一合法/非法用例集实际运行。
- `source-case-fixed.json`：最终公共执行返回failed且无事件，读取/导出抛出同一“工程路径大小写冲突”消息；保存失败保留旧源码。合法真实tar读回仍为upper/lower。
- `source-case-refused-original-script.txt`：原覆盖脚本修后退出1，原因是校验明确拒绝；危险归档未生成。这是预期拒绝，不记为测试失败后隐去。

`tests/project-report-identity.test.ts` 的非法 `I.ts/i.ts` 夹具改为合法 `I-upper.ts/i-lower.ts`。真实en_US/tr_TR新进程仍有不同locale和不同localeCompare顺序，但sourceDigest一致；源码模块与实际归档中的built reports.mjs都执行同样验证，未降低原验证意图。

## 验证范围

- `source-case-inventory.json`：87课、174起点/参考全部被共享校验接受；最大32文件/56708 UTF-8字节。
- `source-case-lint.txt`、`source-case-build.txt`：命令分别退出0。
- 相关测试命令：`pnpm prepare:export`，再运行 `pnpm exec tsx --test tests/project-source-boundaries.test.ts tests/project-report-identity.test.ts tests/project-drafts.test.ts tests/project-export.test.ts tests/project-mcp.test.ts`。环境使用 `pnpm_config_verify_deps_before_run=false` 避免pnpm重新安装工作树依赖。
- 没有重跑全课程慢测试、浏览器UI或干净依赖安装；本次无UI/依赖变更，Node服务测试复用已安装的固定依赖。没有修改存储容量策略或课程业务逻辑。所有临时归档目录与测试服务由测试清理，没有创建浏览器页面或常驻预览服务。
