# 21 模型最小修复与独立审查

## 实现与范围

- 基于51f51e0新建managed project-course-21 / codex/project-course-21，后合23到9c59ade（包含5ce04b2）。未修改原始目录、共用地图或知识映射。
- 五课1100–1140：真实错误目标、绑定原片段的单处补丁、当前与原正确样例回归、原权限/总额度、分析修复挑战。参考版本依次为analysis-evidence-v1（明确repair_not_ready）、analysis-patch-v1（只核对current）、analysis-repair-v1（完整独立review）。
- 正常个人路径只显式补六个普通TS文件，修改main/agent/prompt三接点，再逐课完成analysis-patch和analysis-review。旧analysis-tool、销售查询、比较与个人规则保留；未另建Agent循环或通用coding agent。
- 模型先收到原失败的安全类型、字段、位置、analysisId、baseDigest与独立目标事实，再提出repair_analysis。任意异常正文不进入修复请求；本地轨迹保留原错误。修复结果按新的工具call_id反馈，原错误仍留在完整历史和最终errors中。
- 补丁仅固定analysis.ts，一处唯一匹配的find/replace，各限200字符，拒绝LF、CR、U+2028和U+2029。拒绝旧摘要、无变化、歧义、工程文件、预算、数据、权限、命令和夹带其它行。有限文本范围不等于证明语义上绝对最小；真实重跑与独立规则决定是否通过。
- host按repairOf绑定本run原analysisId、代码摘要、数据集合摘要/顺序、产物名。每attempt顺序运行current和最多2个既定回归输入，合计64行/8000UTF8字节，共享同一runtime/deadline/堆/输出额度；初始+修复仍共用原max2attempt及父总预算。旧20单输入形状兼容，analysisOnly不获得23wait/receipt/reuse或preference/report/MCP/model能力。
- 修复后分别解析current和每项regressions，复用salesByRegion/RegionFact/factKey独立计算。改当前件数却破坏原正确空集/零值样例的补丁被拒绝，等价正确表达式通过；不信片段passed或模型声称已修好。两份实际快照/行差异/JSON均保留，自动修复不写工程文件。

## 自动验证

- 红绿证据涵盖首次真实修复、同集合与额度、独立回归、模拟真实执行、前后差异UI、完整检查持久读回。父审读发现CR边界：旧代码允许find跨CR行并启动第2分析（2!=1）；修后find/replace×4行终止符8组公开输入均在第2分析前拒绝。
- 完整pnpm test首次517/522，5失败均保留在21-tests-initial-failures.txt。4项是旧project-guide冒烟未传工程budget而使用单脚本8000字符，真实双产物按此额度超限；公共对照证明现用projectModelBudget（5000ms/16000字符）正常完成。只修改project起点/参考冒烟引用现有配置，不改runtime默认/上限；全部75/75参考冒烟及引用复验通过。
- 第5项是20已有CPU资源测试在全量并发下的外层wall-clock<1800ms断言；原300ms预算与断言不变，单独复验通过。未把首次全量写成全绿，也未无改动重复整轮课程检查。
- 21完整20项挑战接受等价实现、拒绝假日志/固定答案及漏回归起点；预期主动停止、用户中止和设施失败不混同；真实before/after/repairOf/regression/artifact通过ProjectProgressStore保存和新Store读回完整一致。
- 真实SDK模式传输夹具完成3轮模型、2次分析、原补丁应用，不调用模拟fallback；合成Key未进入结果。此项不代表付费供应商能力或修复质量验证。
- 最终75课/150个起点参考使用真实Zod v3声明做语义类型检查，0错误；pnpm lint和pnpm build分别exit0。
- pnpm accept:repair实际导出25源码文件、离线安装并启动Node服务：17场景与网页同源运行一致，前后JSON实际写盘并读回核对hash；第二分析开始时停止，捕获worker PID并确认退出，初始产物保留、无修复迟到产物/最终答复，下一轮与新进程正常。运行后全部project/源码逐字不变。

## 真实个人路径与界面

- 从已验证个人20下载包的实际源码建立新origin起点，保留personal-block守卫、个人提示、121234分/13件/personal-s5数据。显式补6文件并改3接点，先见repair_not_ready；实现patch后看到current-only破坏regressions.1却被误接纳；补review后同一补丁被拒绝，正常修复通过。
- 个人修订10完成20/20检查，真实reload后代码与报告保留，应用error/warn为空。手动运行只在本次结果对照/下载，验收备份需先实际跑检查；文案没有声称所有手动历史都持久保存。
- 下载的25个TS文件与预期逐字一致，包含前一阶段的个人改动；包里没有运行时analysis.ts。网页实际下载before/after分别1478/1479bytes；同一真实包4123界面运行并再次下载，两端每份JSON字节相同：before SHA bdf48179208bae5189deb3a740c544c2df6e2548b8fac47e64dc77326a49141d，after SHA fd76f7306277362dd45d65138a4d408a9780f8920c6869a2fb8f28f372e1497a。
- 同一包复验个人guard先于模型派发拒绝、原查询121234分、原两月比较差额21234；全部25源码在修复和查询后仍逐字不变。
- 父IAB在1440×960实际参考2analysis/3model、quantity1→12，真实下载逐字同预览（SHA6a54c9…4a852）；展示host两快照第11行差异；current-only实际regressions.1拒绝；在第二分析中Stop，初始artifact保留而修复无artifact/final，1500ms后结果不变，之后正常恢复。
- 父验证runtime首错定位analysis.ts:2:18只读，当前编辑文件仍main.ts；390×844手机只读/示例/禁检查，无横向溢出。个人与父截图范围分别标注，未把参考切换当个人续作证据。
- 专用Chrome页和4122/4123服务均已关闭。分析产物仍为20的受限返回值经Blob下载，没有增加文件服务或仓库扫描；OS级生产隔离与真实模型质量未验证。
