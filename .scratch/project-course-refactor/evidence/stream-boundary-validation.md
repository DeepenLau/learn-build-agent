# 独立输出边界修复验证

工作树 `project-course-stream-boundary/learn-build-agent`，分支 `codex/project-course-stream-boundary`，基线 `a0691a6`。本切片不增加30票计数，不修改任务状态或地图。没有访问浏览器，也不替代30待验的界面QA。

## 流协议

公共红灯首先使用实际导出包及Node服务。U+0001日志200×75=15,000字符，低于原16,000输出额度；executeSandbox和JSON API都completed，但原最终NDJSON行重复携带全部events/logs，达到225,174字符（227,182 UTF-8字节），真实startStandaloneExecution误报infrastructure失败。120日志的相同原始字节逐行/1024字节分块成功，合成一个chunk失败。见 [stream-boundary-before.json](stream-boundary-before.json)；原始后端字节保留在 `/tmp/project-stream-boundary-niSzd5/`。

提交 `029843e` 只改变两个传输接点：

- 流式terminal省略已逐事件发送、客户端已累积的events/logs/outputText；普通JSON API仍返回完整证据，snapshot与返回value保留。
- execution与evaluation transport按完整NDJSON单行检查现有200,000/8,000,000字符限额，再检查尚未结束的行残留。多个合法消息合在一个网络chunk不会失败，真正超大单行仍拒绝。

六项公开transport测试覆盖实际包、同一真实执行证据的分块、实际评测报告的合块、超大完整行与残留、连接提前结束和主动停止。失败或停止后已接收日志/事件/评测进度仍可查看。评测仍向原运行发送stop；没有调整运行输出、CPU、内存或时间额度。

## NUL字符串是另一处VM边界

原NUL日志不是上面的传输反例：实际200条日志全变空字符串。公开run对照进一步得到：直接返回“\0suffix”变成空字符串，返回对象里的同一个字符串却保留；“prefix\0suffix”日志与直接拒绝值只剩prefix。原证据见 [stream-boundary-nul-before.json](stream-boundary-nul-before.json)。

本地固定依赖 `quickjs-emscripten-core@0.32.0/dist/index.js` 显示：dump(string)调用getString，getString经consumeJSCharPointer最终调用UTF8ToString(ptr)，按零终止C字符串提取。SDK的对象dump先JSON序列化，因此对象内NUL未丢失。这与公开对照一致。

共享sandbox现在在学习者代码执行前持有原生JSON.stringify句柄。仅primitive string先调用这个已捕获的原生函数，将NUL转成JSON转义，再经getString并在宿主JSON.parse；其它类型保持原dump行为。日志、返回和错误提取共用该路径。学习者覆盖JSON.stringify不能改变此边界，临时值与原生函数句柄均在finally释放，没有依赖升级。

公开测试覆盖NUL、汉字、emoji、孤立代理项、日志和直接拒绝值；15,000 NUL日志可以完整保留，16,001日志或序列化后超额度的返回仍limited。低内存失败后下一次运行正常。共享回归还覆盖CPU循环、promise任务、分析内存/输出、取消、错误定位和分析修复。

## 最终验证与范围

- [stream-boundary-shared-tests.txt](stream-boundary-shared-tests.txt)：串行共享回归80/80，exit0。覆盖旧执行/新工程、流式链路、源码边界、分析/修复、评测、导出及新transport/string测试。
- [stream-boundary-after.json](stream-boundary-after.json)、[stream-boundary-export-after.txt](stream-boundary-export-after.txt)：最终实际tar离线安装，导出server与当前源码逐字一致；executeSandbox、JSON API、原始NDJSON和真实客户端在U+0001、NUL日志、NUL直接返回四组输入上完全一致；同bytes逐行/1024字节/单chunk均completed。200条U+0001日志的terminal降到376字符，日志与201事件均保留。
- 最终独立包与原始响应在 `/tmp/project-stream-boundary-JQ8NaT/`；临时服务63549已停止，stderr为空。验收脚本 `/tmp/project-course-stream-fixed.mjs`，仅把真实客户端的相对fetch解析到该受控API；回放固定关联runId并保留原bytes，结束后恢复全局函数。
- [stream-boundary-lint.txt](stream-boundary-lint.txt)、[stream-boundary-build.txt](stream-boundary-build.txt)：最终lint/build分别exit0。首次build因测试里的固定UUID回调返回类型过宽失败，原日志 [stream-boundary-build-first.txt](stream-boundary-build-first.txt) 保留；修正测试类型后，受影响用例 [stream-boundary-uuid-test.txt](stream-boundary-uuid-test.txt) 通过，再完成最终lint/build。80项共享回归的生产逻辑与最终版本相同。

文本日志只去掉行尾空白，原始日志保留在 `/tmp/project-course-stream-*`。所有红灯日志仍保留。独立包在第二笔提交前由最终工作树生成；JSON里的commit字段是当时HEAD，包SHA及完整输入源码已一并记录。没有调用真实模型供应商或外部业务服务，没有打开被拒的4122/4126/127.0.0.1:4100网页。
