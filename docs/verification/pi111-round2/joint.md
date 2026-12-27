# Pi 1.11.0 第二轮真实联合验收 · 2026-12-26

**不通过发布验收。10 PASS、1 FAIL（J10）、1 PARTIAL（J06）、0 BLOCKED。** J09 首轮缺陷已关闭。J06 运行时通过；设置界面是 Web 既有产品边界，需确认。J10-B 已在无预加载、无慢读的直连 RPC 对照复现。未改产品、重建镜像、提交、发布或部署。

## 身份及隔离

| 运行容器 | inspect：Config.Image、Image、manifest 一致，linux/amd64 |
|---|---|
| Web `89946a74b5e9` | `pi-agent-web@sha256:f43f1d6fc0fc215b3c09ab434ffef598a885eb53aec7d1795d04bcbeb2658a35`，0.2.8 / upstream 0.8.11，生产 `node server.js` |
| RPC `51175d0416a3` | `pi-agent-rpc@sha256:7b7502392beb51247c35dfdf3312d4c03c37b161c1d20aaeee8cbca5335bac3b`，0.4.1 开发候选，真实 `pi-agent-rpc` 子进程 |

两侧 Node 22.23.2、1000:1000、Contract 0.1.0。Chromium 159.0.8154.58 / Playwright 1.55.0 `2040c90d2cdb`。三者使用同一 network none 网络命名空间，仅 loopback；无挂载、宿主端口、付费模型或生产数据。独立临时 HOME、Agent、全局/A/B，随机 Token 0400。真实重启为 SIGTERM → 等待退出 → 同目录新 PID → 鉴权探活；重启窗口 RPC 健康检查出现一次连接拒绝，结束复查双方 healthy。测试容器均停止（204、AutoRemove），只保留脱敏证据。原候选未操作。

直接鉴权 `GET /internal/v1/version` 与 Web `/api/agent/version` 深比较一致（[直连](results/auth.txt)、[经 Web](results/web.txt)）：

```json
{"protocolVersion":1,"serverVersion":"0.4.1","piVersion":"1.11.0","piRevision":"968e93846beaa5c881d32ed95dd8b7be072e323f","capabilities":["extension-ui","custom-ui","remote-files","subagents","session-locks","project-session-discovery"]}
```

## J01–J12 重新执行结果

R = [results/](results/)，B = [browser-results/](browser-results/)。除注明外，Web API 均经生产 Web 30141 → 受控中继 8092 → RPC 8080；8081 用于临时夹具控制，未串入 SSE。真实浏览器未拦截 Web API。关键命令、游标及时间戳见 [timeline.json](results/timeline.json)。

| 编号 | 结果 | 实测层级、证据与限制 |
|---|---|---|
| J01 | PASS | 上述鉴权正例；[同一生产镜像独立进程负例](negative.txt)只改版本响应，错误版本、协议及分别缺少五项必需能力均 503，缺可选项目发现 200。 |
| J02 | PASS | R/web.txt、config.txt、check.json，B/config.txt、thinking.txt。phase2 模型和推理等级切换；浏览器选 off，刷新、后续重启保持；真实编辑及 PUT 后非聊天模型、费用、三类 overrides 保留，聊天列表排除非聊天模型。 |
| J03 | PASS | R/dirs.txt、web.txt、check.json。全局/A/B 1/10/2，按 ID 检查隔离，B 取 A 会话 404。重启后无 LIST 先取单条详情、SSE、prompt，原文件续写。B/remaining.json 验证新建偏好，非无 LIST 证据。 |
| J04 | PASS | R/branch.txt、locks.txt、duplicate.txt、check.json。fork/clone 独立项目文件、cwd、源文件不变，空 clone cancelled，CLI/RPC 双向锁及释放，身份冲突详情和 SSE 409；非底层文件创建瞬间竞态测试。 |
| J05 | PASS | R/web.txt、lifecycle.txt，B/active.txt、remaining.txt。缺省与显式 read 均恢复 read+new_tool，明确空为 []，被动重连无隐式覆盖。主动选择 Chat only 及原空选择重启保持。 |
| J06 | **PARTIAL** | R/dialogs.txt、lifecycle.txt，B/[agent1.txt](browser-results/agent1.txt)、[legacy.txt](browser-results/legacy.txt)。Extension UI、Custom UI 经 Web 命令与 SSE 完成交互。内置工具、子会话、在途关闭、旧扩展冲突通过；开关通过浏览器 fetch，不是设置页点击。见下。 |
| J07 | PASS | R/tools.txt、array.txt，B/tools.txt。HTTP 分片非法 JSON、数组、schema 失败均拒绝执行，增量 0；合法对照 +1。前两者有 argumentsError；schema 不强求。浏览器实时及刷新检查 JSON/schema 诊断与后续对话，数组走 Web API。 |
| J08 | PASS | R/billing.txt、upstream.txt、stats.txt、history.txt，B/billing.txt。真实 SDK openrouter 本地 HTTP：0.125/0、BYOK 0.8、显式 null 完整分项 1.0、缺字段或无效 0.014 估算，上游 0 实报 0.1。浏览器实时与刷新 2.106 mixed；压缩后 2.134 重启保持；两条统计对比一致。独立 usage 和多角色历史合成夹具 9.75，不替代原生解析。 |
| J09 | PASS | [B/cmp.txt](browser-results/cmp.txt)、B/remaining.json，R/cancel.txt、abort.txt、auto.txt。真实按钮、`/compact`、`/compact keep details` 原请求均 200 cancelled=true，abort 200/null，旁路 Web SSE manual aborted=true，记录 0→0，无误报；刷新后取消同样无新增，原请求随导航断开不宣称读到其响应。真实 Provider 返回 400 导致 RPC 500 internal_error，浏览器正确提示。三种正常入口各新增一条，续写成功。压缩中刷新后正常完成仅一条；自动压缩与续写通过。 |
| J10 | **FAIL** | R/replay.txt、cursor.txt、locks.txt、duplicate.txt；B/active.txt、remaining.txt、[summary.json](browser-results/summary.json)。普通浏览器重连、大帧有序重放、agent_end→agent_settled→prompt_done、过期 409 转控制事件及其他 409 分流通过。受控 A、C 通过，B 正确断开但重放失败，见下。 |
| J11 | PASS | B/paths.txt、R/tools.txt、history.txt。补全保留真实 @、U+3000 和普通空格。四个实际 read 标记各异，缺宽空格原名回退 ASCII，缺 @ 原名 ENOENT。补全与实际读取两段独立验证。 |
| J12 | PASS | R/auth.txt、credential.txt、lifecycle.txt。无/错 Token 401，正确 200；目录内 200、外部/符号链接 403；同端点保留、改端点清除；随机 API key 保存、0600、重启、删除和再次重启。**按分工**另核对同 digest RPC 报告 `/app/Pi-Agent-RPC/docs/pi-1.11-round2-verification.md`：实际 SIGTERM 单会话、父子共享 runtime 双等待者均在修改完成后退出，失败对照无错误落盘。该进程专项由 RPC 跑，Web 未独立复跑；不含外部 OAuth、永不 settle 或 SIGKILL。 |

### J06：已恢复运行时，Web 没有可点击设置入口

[agents.mjs](agents.mjs) 在普通会话和临时冲突扩展两种条件下，分别通过 Chromium 访问设置页并通过同源 Web API 切换设置；真实聊天输入触发 `delegate`，本地 Provider 返回 `Agent` 调用。新建/reload/重启均恢复三个工具；Chat only 为空。子任务阻塞时关闭，已启动任务仍 completed、父 ID 正确，刷新后点击 Agents 可以看到子会话。旧运行时后续调用被拒绝，reload 后不再注册内置工具，旧子会话可读。冲突对照为实际加载的 `extensions/pi-subagents/index.ts` **最小夹具**，注册 `Agent` 和 `legacy_marker`；内置开启后标记消失，关闭并 reload 后恢复。未安装第三方完整扩展包。

**Web 既有行为**：设置导航只显示 General、Pi Agent、Models、Skills、Plugins。`components/AgentsConfig.tsx` 虽定义设置开关，却没有被 `components/SettingsPanel.tsx` 挂载，`components/SettingsPanel.test.mjs:34` 明确要求不挂载。故不可把 API 切换当作用户点击，也不可据此判 RPC 修复失败。需产品方决定恢复界面还是明确只通过 API/配置管理；历史 true 升级后会真正启用并可能增加费用。

### J10：受控网络证据

真实 Chromium 在生产 Web 同源页创建原生 EventSource，通过 Web `/api/agent/:id/events`，按浏览器最后收到的 ID 重新打开；不是 React 聊天渲染或浏览器自然限速。另有真实 UI 断线重连回归。`slow-relay.mjs` 仅在 Web→RPC 暂停目标会话的读，独立对照会话三次均能返回。`observe.mjs` 只对测试 RPC 进程预加载，不修改 write 返回值、不注入 drain；旁路直连正常消费，按实际 UTF-8 帧（包括 id/data 与换行）逐 ID 交叉核对。每轮 Provider 输出 48 KiB 有序标记，最多 384 片。无正文、凭据或完整栈采集。数值为**未发生 drain 的阻塞阶段，旁路从 N+1 起推导的字节数**，不是内部 pendingBytes 或 writableLength。

| 组 | 阻塞与恢复 | 判定 |
|---|---|---|
| [A](browser-results/j10-A.json) | `671-6` ID 88 write(false)，后续 98,532 B，530.83 ms 后 drain；浏览器 90 个连续事件、83 个标记，与旁路一致。 | PASS |
| [B](browser-results/j10-B.json) | `671-8` ID 88 write(false)，无 drain；至 ID 258 累计 8,375,379 B，259 为 8,424,646 B，跨过 8,388,608。1,449 ms 后 writer `fail:96 → write:104` 销毁。旁路收到 260，浏览器只到 73。 | 保护通过，恢复 **FAIL** |
| [C](browser-results/j10-C.json) | `671-11` ID 88 write(false)，无后续帧、无 drain；30,000.45 ms 后 `Timeout.fail:96` 销毁。游标 50 重新连接 `671-12`，88 个连续事件、81 个标记完整。 | PASS |

B 的 `671-9` 重放 cursor 73，ID 75 再次 false，`fail:96 → write:104 → Object.send:139 → routeAgentEvents:210`，未收到第二次 connected 或 resync。该次[浏览器超时](browser-results/j10-B.txt)不是单独判据。[直连观测](results/direct.json)同游标重试两次均重现。独立[最小对照](results/direct-replay.txt)移除 NODE_OPTIONS，重启 PID 1189，新会话固定输出 184 片，保持流不结束，普通客户端直接读 8080，不经 Chromium、Web 或中继：

```text
last=191   Last-Event-ID=31   160 frames  7,882,652 B   HTTP 200  32..191
           Last-Event-ID=11   180 frames  8,867,972 B   UND_ERR_SOCKET ×2，均无响应状态、0 帧
           Last-Event-ID=31   160 frames  7,882,652 B   HTTP 200  32..191
```

复核方向：RPC `packages/pi-web-agent-server/src/routes/events.ts:218` 同步遍历 `replay.events`，writer 一旦阻塞，剩余重放可能在有机会 drain 前就超过队列上限。**请 RPC 复核大但仍保留的游标范围**：应有序完成重放或在发送 200 前按既有协议明确 409 `resync_required`；不要放宽 8 MiB/30 秒保护。另请覆盖结束时单个大快照及实时事件与重放交叠。不将浏览器重试次数视为根因。

## 复现与证据范围

- 仅在一次性隔离环境，把 Web `scripts/`、`docs/verification/pi111/`、本目录脚本的内容放在 RPC `/tmp/joint/`。`node bootstrap.mjs` 在临时副本中增加门闩、错误对照、Agent 调用、慢读取入口，沿用首轮一次性交接。Web 设置 `PI_AGENT_RPC_URL=http://127.0.0.1:8092`，浏览器同网络。首轮通用脚本按[首轮说明](../pi111/README.md)运行，在工具三态后才启用 meter，重复 ID 和自动压缩夹具隔离并还原。浏览器 `compact.mjs`、`agents.mjs` 使用同目录 `api.mjs`。已有真实 `joint/echo` 模型，自动压缩在专项中关闭。
- J10：RPC 临时目录启动 `node stream-fixture.mjs`，创建 `/tmp/observe-on` 标记并通过控制端重启 RPC。在浏览器容器分别运行 `node backpressure.mjs A`、`B`、`C`。原始数据见 `browser-results/j10-{A,B,C}.json`。移开标记并重启后，RPC 容器运行 `node direct-replay.mjs`，只需本地 Provider 及普通 Web 命令初始化，重放读直接走 RPC。B 和直连对照的断言在本候选均失败。
- 初次工具重连脚本在 prompt 发出前就断流（请求时间线上没有 prompt），[原超时](browser-results/browser.txt)保留，改为等待实际 POST 再断开后通过；主动重连另由门闩脚本验证。A 初次比对在旁路最后两片到达前截取，等待两片再复跑。未用这些夹具问题判产品失败。
- 未涉及大型会话加载性能、外部网络或发布。若交付第三轮候选，先核查身份及受影响范围，再重新验证，不继承本报告为新候选结论。
