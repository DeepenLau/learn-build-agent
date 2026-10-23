# 最终回归的三项测试修正

基线 `8687c04`。根任务整轮817项中814通过、3失败；本补修只改两个测试文件，没有改学习者核心、运行器、协议、权限或资源额度。

1. 报告导出测试已独立重现：已准备的报告是完整对象，预期却是undefined。测试仍把普通字符串聊天的返回值当报告。累计工程用显式 `{action:'preview-report',question}` 生成报告，改为调用该已有入口后继续对照真实批准artifact；并发交付、重启、撤销、到期与源变更检查全部保留。
2. 两个评测NDJSON测试已独立重现：唯一差异是内存SDK的 `tools/list` 消息带 `params:undefined`，序列化后省略该可选属性。本地固定SDK1.32.1的 `client/index.js:554–555` 创建此对象，`types.js:85–88` 将params声明为可选，`shared/stdio.js:38` 使用JSON.stringify。测试现在比较自己实际编码消息内的完整report，不删业务字段、不修改接收器；同字节不同分块、单条超限、中断与停止证据断言仍保留。

红灯：[报告](final-report-red.txt)、[传输](final-transport-red.txt)。修复后命令：

```sh
pnpm exec tsx --test --test-concurrency=1 tests/project-reports-standalone.test.ts tests/standalone-transport.test.ts
pnpm exec eslint tests/project-reports-standalone.test.ts tests/standalone-transport.test.ts
```

两个文件共7项通过，exit0；针对性lint exit0。[通过记录](final-targeted-green.txt)。实际导出测试启动的自有Node服务已关闭。没有重跑整轮、访问浏览器或以测试修改替代产品修复。
