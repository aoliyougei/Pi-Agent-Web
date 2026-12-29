# SDD ledger — plan: docs/superpowers/plans/2026-12-28-pi111-phase2-batch1.md

Web 439e62f / feat/pi111-phase2-batch1。Native + TDD，项目只允许 Docker 运行。以本记录和计划原文代替宿主任务脚本、逐步提交、独立代理。预检：A1→A2 共用选择器；B1→B2 共用覆盖与快照；C1→C2→C3 共用 ID、期限和待办；A2/B2/C2 共用 Hook，读序独立，接口无冲突。

- [x] Docker 任务容器 4f7b8c8503c5：锁文件 blob dde1d4972cea81d4c0376832106be16fbdbda543 一致，独立 /build/p2 源码，fs-ext rebuild、workspaces build、npm test 651/651、Contract 8/8，退出 0。Chromium 8f6ba1db5dc6 共享回环，Web dev 30141。
- [x] A1 目录及价格：RED 缺 model-metadata 模块，Chrome `[data-model-details]` 6000ms 超时；GREEN metadata + ChatInput 26/26，models 3/3，均退出 0。
- [x] A2 身份及告警：RED 写入 [] 而非 router→b→a，Chrome `[data-model-unavailable]` 6000ms 超时；GREEN useAgentSession 40/40、availability 3/3，均退出 0。浏览器使用模拟路由及合成目录。
- [x] B1 覆盖与明细：RED missing, empty, zero and legacy are distinct、costCoverageKind is not a function（1）；GREEN session-stats + SessionInfoPanel 15/15、tsc（0）。
- [x] B2 统计时效：RED 读次数 1 !== 2、Chrome 无明细；初次实现后 Chrome 等待 Tools 超时。诊断脚本目录不可写，改在容器 /tmp 记录读次数 2→3、open=false、purpose=false，确认 pending 时卸载。保留 details 和视角后 useAgentSession + B1 56/56、stats 3/3（0）。
- Ruling: 单独 useUsageSnapshot 管理请求，避免与消息和模型共用时序 — 新 Hook 需覆盖挂载清理。
- [x] C1 交互分类与队列：RED 缺 pending 模块和 question 标签（1）；Contract build、8/8、队列与旧对话框 4/4（Node MockTimers 实验性提示）。Chrome 首次简中读到 1 次响应，断言输出时已变 2 次，夹具改等待 ID b 的 POST 完成再计数，dialogs 3/3（0）。
- [x] C2 核验恢复：RED 5 项（重放、full、四态、代次、no-store），Chrome 无 editor。首次 17/18：状态计数 5 !== 3，诊断确认 get_tools POST 误计为第二次核验并导致提前 full（诊断截断输出另有 EPIPE）。区分 get_tools 后 Hook + 连接 + 代理 18/18、dialogs 3/3、tsc（0）。
- [x] C3 审批保护：同进程重复 React mock 先报 start is not a function，改成文件级 mock 后 RED 两次 POST（2 !== 1），Chrome 缺未确认提示；GREEN pending 5/5、dialogs 3/3（0）。首轮全量 665/665、tsc 0，ESLint 0 错误 3 处 Hooks 警告，进入复核。
- [x] 全量及复核：以下为最终工作树代码的单端结果。没有签发候选，也没有正式联合验收。

## 手动复核与回归

以 439e62fd1a7276cd3280f4b6c87615fa67f2f995 为基线，复核未提交差异及新增文件。无独立审查授权，由实现者手动复审。按单聊天页、一个活动会话、同一浏览器多次重连考虑；不是多实例容量测试。

- 首次恢复无 cursor 误开、工具面板 get_state 未核验、异常分组未拒绝均先 RED。修复后旧审批夹具用 `running:true` + 空待办模拟首次实时输入，实际被正确挡住（0 !== 1），改为冷启动后实时输入。专项 19/19。队列保留已展示项，晚到正文不抢焦点。
- 统计补读复用旧加载消息时会重复计算本地新增，Chrome 等待新分类 6000ms 超时。改按读开始时的消息作补读基准，分页同步基准；330 + 30 → 360，250 的用途行重新可见。503 后隐藏明细并停止补读。渲染和 Hook 负例还覆盖失效时不冒充零费用、旧 /session 完成仍打开最新面板、agent_end 的状态清理已撤销请求。
- 状态模型与告警不一致时曾继续显示旧身份（等待 Other Echo 超时）；分开处理身份和告警，并保留同身份无新字段时的详情。首次改动导致同身份告警消失，修正后三语通过，Hook + 面板 54/54。
- 审批未知后 A→B→A 的重复提醒回归先失败，再按请求记录首次展示，pending 9/9。仅验证通知触发条件，未播放系统通知实测。3 个 Hooks 警告已修复；首次严格 ESLint 报 aria-description 不受支持（1），改为 aria-describedby 关联文字。

## 最终命令与结果

Docker Node 22.23.2，`/build/p2`。以下均退出 0。数字分项报告，专项不叠加计算。

| 命令 | 结果 |
| --- | --- |
| `npm run build --workspaces --if-present` | 两个工作区编译成功，不是 Next 生产构建 |
| `npm test -w @aoliyougei/pi-agent-contract` | 8/8，0 失败、0 跳过 |
| `npm test` | 670/670，0 失败、0 跳过、0 取消；基线 651。Node MockTimers 有实验性提示 |
| `node_modules/.bin/tsc --noEmit` | 无诊断 |
| `node_modules/.bin/eslint --max-warnings 0 <逐一列举变更 TS/TSX/MJS>` | 28 文件，0 错误、0 警告 |
| `git diff --check HEAD`、新增文件逐项 no-index 空白检查 | 无空白错误；无暂存变更 |

Chromium 159.0.8154.58，`/tmp/web-browser` 执行上传自 `scripts/` 的以下脚本。使用实际 Next dev 页面、模拟 HTTP，stats/dialogs 由受控 EventSource 发合成事件。代理测试另用本地 HTTP 服务；不是实际 RPC、SDK 或原生重放证明。

| 命令 | 结果 |
| --- | --- |
| `node pi111-phase2-browser-check.mjs` | models、availability、stats、dialogs 各 3/3；en 1440 深色、zh-CN 390 浅色、zh-TW 320 深色；键盘、触屏、页面错误及横向溢出检查 |
| `node pi111-display-browser-check.mjs` | 3/3 |
| `node session-dashboard-browser-check.mjs` | 3/3 |
| `node pi111-web-browser-check.mjs` | 9/9 |

复现入口：`lib/model-metadata.test.mjs`、`lib/session-stats.test.mjs`、`components/SessionInfoPanel.test.mjs`、`lib/pending-extension-ui.test.mjs`、`hooks/useAgentSession.{availability,stats,pending}.test.mjs`、`lib/agent-event-connection.test.mjs`、`lib/agent-rpc/routes/sessions.test.mjs`。两个任务容器内新浏览器脚本 SHA-256 同为 `4deead90535f50d092971f2be0d2d8f554dbc0100026bb2ea4b109b47229e3cf`。本页保留测试摘要、失败定位与复现命令；临时容器日志不作为长期归档。

## 候选准备与限制

- Web 侧可进入候选准备审批。当前只有工作树源码，未提交、未合并，版本仍为 Web 0.2.11、Contract 0.1.0，HTTP/SSE v1 与能力集合不变。仅 `packages/agent-contract/src/events.ts` 变更，工作树 blob `cdb7131f95bda9748fb880198eff68328b69960a`，后续请 RPC 对照三种普通请求可选类型。未改独立 RPC 或官方 SDK。
- 未穷举旧 cwd 延迟、分支/分页并发、所有 HTTP 错误码、每种顺序下的多端审批或移动真机。无严格统计 revision，补读与同时写入的边界需要真实环境验证；旧 RPC 无 pending 权威状态，不能提供同等级防误开保证。冷历史无 Runtime 不保证首次发送前判定模型不可用。
- [冻结矩阵](../../pi111-phase2-batch1-contract.md) 保持未验收。待双方固定候选身份后另行授权确认 V01–09 数据及守恒、V10 实际 usage 事件、V11–12 普通交互及 A–R、V13 四组合、V14 大历史 CPU/RSS/读次数、V15 权限、Runtime 创建和推理次数。无正式镜像、Registry 变更、真实付费调用或部署。
