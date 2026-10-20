# Monaco 依赖安装核查

2026-10-20：用户已确认采用 Monaco Editor 并安装相关依赖。

## 已安装依赖

- `monaco-editor@0.57.0`，npm 发布时间为 2026-09-24T21:33:55.189Z。
- `@monaco-editor/react@4.7.0`，npm 发布时间为 2025-02-13T16:13:41.390Z；声明支持 React 19 和 `monaco-editor >=0.25.0 <1`。
- 使用项目指定的 pnpm 11.7.0 固定上述版本，已同步更新 `package.json` 和 `pnpm-lock.yaml`。

## 当前结果

安装成功，`pnpm list monaco-editor @monaco-editor/react --depth 0` 确认两个版本。锁文件只增加了这两个直接依赖及其相关条目，原有依赖版本未变。

首次安装被 `ERR_PNPM_MINIMUM_RELEASE_AGE_VIOLATION` 拒绝。pnpm 11 默认要求依赖发布至少 24 小时，并在安装时检查已有锁文件。两个目标包满足要求；触发拦截的是下列 19 个已有版本。已逐一核实它们均存在于 HEAD 的锁文件，失败后锁文件仍与 HEAD 完全相同。

```text
@typescript-eslint/eslint-plugin@8.72.0
@typescript-eslint/parser@8.72.0
@typescript-eslint/project-service@8.72.0
@typescript-eslint/scope-manager@8.72.0
@typescript-eslint/tsconfig-utils@8.72.0
@typescript-eslint/type-utils@8.72.0
@typescript-eslint/types@8.72.0
@typescript-eslint/typescript-estree@8.72.0
@typescript-eslint/utils@8.72.0
@typescript-eslint/visitor-keys@8.72.0
baseline-browser-mapping@2.11.30
caniuse-lite@1.0.30001817
electron-to-chromium@1.5.460
fast-uri@3.1.9
ignore@7.0.13
jose@6.2.13
lucide-react@1.60.0
systeminformation@5.33.16
typescript-eslint@8.72.0
```

## 已批准的临时例外

用户明确批准“允许本次精确版本例外，继续安装”。本次安装及随后验证仅对上述精确版本临时使用 `minimumReleaseAgeExclude`，新依赖继续执行默认检查。安装与验证结束后均已自动移除临时配置，`pnpm-workspace.yaml` 与原文件一致，未修改全局安全配置。原有版本已经提交不代表已完成安全审计，此例外取消了它们本次操作的 24 小时等待保护。

pnpm 执行项目脚本前可能重新安装并验证锁文件。恢复默认配置后，这批已有版本在满足 24 小时要求前仍可能阻止命令运行。已知最新发布时间为 2026-10-20T06:36:15Z，对应北京时间 2026-10-21 14:36:15 满 24 小时。

## 验证

- `pnpm lint`：在相同临时例外下通过。
- `pnpm build`：在相同临时例外下执行，仍遇到安装前已有的 Turbopack 错误：处理 `src/app/globals.css.css` 时绑定端口被拒绝，`Operation not permitted (os error 1)`。没有为此修改构建配置。
- 选型已同步到课程设计、父规格和首个任务；本次只完成选型及依赖安装。编辑器组件及语言服务 Worker 的接入仍属于[首个在线练习任务](issues/01-first-online-lesson.md)，尚未验证浏览器中的编辑体验。

参考：[pnpm 发布时间与精确版本例外配置](https://pnpm.io/settings/dependency-resolution#minimumreleaseageexclude)、[pnpm 11 默认策略](https://pnpm.io/blog/releases/11.0)。
