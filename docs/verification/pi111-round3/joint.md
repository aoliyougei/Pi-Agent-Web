# Pi 1.11.0 第三轮真实联合验收 · 2026-12-27

**11 PASS、1 FAIL（J10）、0 PARTIAL、0 BLOCKED。未通过。** J06 已关闭。第二轮 RPC 大范围重放失败不再复现；本轮 J10-B 的传输与最终内容通过，但真实聊天页按有效游标续接时，生成中的文字消失，直到消息完成。属于 Web 恢复逻辑，未发现需要 RPC 修改协议或重建候选的证据。

## 冻结组合与证据范围

双方确认后使用以下本地固定引用。核对运行容器 Config.Image、Image、manifest，不按页面版本或可变标签推断身份。

| 组件 | 联测容器与镜像 |
|---|---|
| Web | `c3d46b480e40` · `pi-agent-web@sha256:0740eeedaf965855809c895b98b27babd82e7936e3a96d0e84de750324d8a771` · 0.2.8 / upstream 0.8.11，生产 `node server.js` |
| RPC | `92345ead02ee` · `pi-agent-rpc@sha256:ba46d040f69547e3b20a1402b1a0fe21872eecc0637ed951ae6baa28dba278f8` · 0.4.1 开发候选，真实 RPC 子进程与 Pi SDK 1.11.0 |
| 浏览器 | `2eeb887114c5` · `web-j111-chromium@sha256:31a6e06b0c51b7b8f2acaf8b493d09631ca8ffdc58a114554e5fcbbda67ecea4` · Chromium 159.0.8154.58 / Playwright 1.55.0 |

Web、RPC 均 Node 22.23.2、Contract 0.1.0。Web 基线 `df4ed3a` 加未提交适配，不是完整源码提交号。三容器共享 network none loopback、临时 HOME/Agent/项目及 0400 随机 Token，无挂载或宿主端口，不使用生产数据、外部模型或真实 OpenRouter。生产 Web :30141 → 定向中继 :8092 → RPC :8080；:8081 仅作夹具控制，:8083、:8087 提供确定性本地 HTTP 模型。未拦截正例浏览器 API。重启为 SIGTERM、等待退出、同目录新 PID、再鉴权。

[直连鉴权](rpc-r3/auth.log)与[经 Web](rpc-r3/web.log)版本深比较一致，最后 PID 1385 再核对通过：

```json
{"protocolVersion":1,"serverVersion":"0.4.1","piVersion":"1.11.0","piRevision":"968e93846beaa5c881d32ed95dd8b7be072e323f","capabilities":["extension-ui","custom-ui","remote-files","subagents","session-locks","project-session-discovery"]}
```

## J01–J12

R = [rpc-r3/](rpc-r3/)，含从 RPC 容器发起的 Web 请求；B = [browser-r3/](browser-r3/)。[时间线](rpc-r3/timeline.json)为中继抽样的命令、游标及设置请求，不含请求正文，不是全量访问日志。

| 编号 | 结果 | 观察与证据 |
|---|---|---|
| J01 | PASS | R/auth.log、web.log；[同镜像独立 Web 负例](negative.log)替换版本响应，版本、协议或分别缺五项必需能力均 503，缺可选项目发现仍 200。 |
| J02 | PASS | R/web.log、config.log、check.json，B/thinking.log、config.log。模型切换、显式 off 刷新及重启保留；非聊天模型不出现在聊天选择器，浏览器完整 PUT 后非聊天模型、费用和三类 overrides 未丢失。 |
| J03 | PASS | R/dirs.log、web.log、[check.json](rpc-r3/check.json)。全局/A/B 1/10/2；重启后无 LIST 先取详情、SSE、prompt，原 JSONL 续写。初始断言固定 404 不成立：错误 cwd 对同一会话热态 403 invalid_request，冷态 404，再打开后 403。直连和 Web 均拒绝，无会话正文。按目录隔离判定，不承诺统一状态码。 |
| J04 | PASS | R/branch.log、check.json、locks.log、duplicate.log。clone/fork 新文件独立、cwd 一致、源文件不变，空 clone cancelled；CLI/RPC 双向锁及释放，Web get_state 和 SSE 409 session_locked；冲突身份详情及 SSE 409 session_id_conflict。未模拟文件创建瞬间竞态。 |
| J05 | PASS | R/web.log、lifecycle.log，B/active.log、remaining.json。缺省和显式 read 恢复 read + new_tool，明确空恢复 []；刷新与被动重连不发 set_tools，显式修改有效，Chat only 重启保持。新建偏好及普通重连最终回复通过，不代表生成中持续可见。 |
| J06 | PASS | R/dialogs.log、lifecycle.log、timeline.json，B/[agents.log](browser-r3/agents.log)、[legacy.log](browser-r3/legacy.log)。四种 Extension UI 响应及 Custom UI revision 1→2、关闭经 Web API/SSE 验证；子代理设置、重载与父子任务见下。 |
| J07 | PASS | R/tools.log、array.log，B/tools.log。非法 JSON、非对象数组、schema 无效的实际执行增量均 0；合法对照 +1。前两种有 argumentsError。浏览器实时及刷新显示转义诊断并可续聊；数组由 Web API 验证。 |
| J08 | PASS | R/billing.log、upstream.log、stats.log、history.log，B/billing.log。SDK 本地 OpenRouter 分支 0.125/0、BYOK 0.8、显式 null 完整分项 1.0、缺失或非法估算 0.014、上游零值实报合计 0.1。浏览器实时与刷新 $2.1060 mixed，压缩后 2.134 重启保持；独立 usage 与多角色合成历史 9.75 mixed。 |
| J09 | PASS | B/[compact.log](browser-r3/compact.log)、remaining.json，R/cancel.log、abort.log、auto.log。按钮、`/compact`、`/compact keep details` 原请求均 200 cancelled=true，abort 200/null，manual compaction_end.aborted=true，记录 0→0，无误报。刷新后取消无新增，不推断已导航页面的响应。真实 Provider 400→RPC 500 internal_error 有提示。三种正常入口 0→1→2→3；刷新中正常完成 0→1，自动压缩 0→2，后续续写通过。 |
| J10 | **FAIL** | A–J 见下。大帧 >128 KiB 实时和回放、agent_end → agent_settled → prompt_done 通过（R/replay.log、observed-replay.log）。有效游标恢复时聊天页未保留在途消息。 |
| J11 | PASS | B/paths.log，R/tools.log、history.log。补全保留 `@types/a.ts`、`会議　メモ.md`、`会議 メモ.md` 原名；独立验证四种实际读取标记不同，缺宽空格原名回退 ASCII，缺 @ 原名 ENOENT。 |
| J12 | PASS | R/auth.log、credential.log、lifecycle.log。无/错 Token 401，正确 200，目录内 200、外部/逃逸链接 403；掩码同端点保留，换端点清除，随机 key 保存/0600/重启/删除/重启。按分工核对 RPC 同 digest `/app/Pi-Agent-RPC/docs/pi-1.11-round3-verification.md`：安装版单会话及父子共享 runtime 在途凭据写入后 settle、SIGTERM 退出及失败对照通过。Web 未重复运行该进程专项，不含真实 OAuth、永不 settle 或 SIGKILL。 |

### J06：设置页与实际运行时

[agents-ui.mjs](agents-ui.mjs) 在普通环境、真实加载最小冲突扩展的环境各执行一次。Chromium 点击 Settings → Sub-agents → 开关；每组 GET 不回写、开启和关闭各 PUT 200 一次，手动点击 Reload session 才各 POST 200 一次。已有会话重载、新会话和真实重启（495→620、656→678）后均有 Agent、get_subagent_result、steer_subagent；Chat only 为空。历史 true 打开不误写。

通过聊天输入触发真实 Agent。子任务等待时点击关闭，放行后仍 completed、父 ID 正确；旧运行时新调用被拒，重载后历史子任务仍可在 Agents 看到并经 API 读取。`extensions/pi-subagents/index.ts` 最小夹具的 Agent 与 legacy_marker 在内置开启时让位、关闭重载后恢复，无关 new_tool 保留。未安装完整第三方包。移动选择器和保存失败见[单端模拟 HTTP](README.md)，不计为移动真机联测。

## J10-A–J

A/B/C 使用[原生 EventSource 夹具](../pi111-round2/backpressure.mjs)，在生产 Web 同源页由脚本按最后收到的 ID 重连；另用[真实聊天页](chat-reconnect.mjs)验证产品自身恢复。中继只暂停指定会话的上游读，不是浏览器自然限速。[只读观测](../pi111-round2/observe.mjs)不改 write 返回值、不触发 drain。字节为旁路正常消费的实际 SSE 帧从阻塞 ID **下一帧**起、同一无 drain 周期推算，不是内部 pendingBytes 或 writableLength；8 MiB 仅限实时待发队列。各轮 ID 与时间独立，不能混用。[传输汇总](browser-r3/summary.json)中 drains 只计重连，A 取实际暂停的长阻塞周期。

| 项目 | 结果 | 证据 |
|---|---|---|
| A 低于上限 | PASS | [B/j10-A.json](browser-r3/j10-A.json) `873-4` ID 88 write(false)，后续 98,532 B，549.787 ms 后 drain，无断开，90 事件/83 标记有序。 |
| B 实时超限后恢复 | **FAIL（Web 在途显示）** | [B/j10-B.json](browser-r3/j10-B.json) `873-6` ID 88 阻塞，到 258/259 从 8,375,379→8,424,646 B，跨过 8,388,608，1,433.357 ms 后 writer 销毁。cursor 75 重连，185 帧/9,114,371 B/92 drains，完整 260 事件、253 标记，无 resync。真实聊天页另测如下。 |
| C 真实超时 | PASS | [B/j10-C.json](browser-r3/j10-C.json) `873-9` ID 88 后无新增帧、无 drain，30,000.589 ms 后 Timeout.fail 销毁。cursor 71，17 帧/837,522 B，合计 88 事件、81 标记。 |
| D 原始 SDK 直连 | PASS | [R/direct.log](rpc-r3/direct.log) PID 812 无 preload，184 片、last=191，cursor 31/11/11/31 四次均 200，32..191 或 12..191，160/180/180/160 帧，7,882,652 / 8,867,972 B，无 resync。与[联测前独立复验](transport/real-sdk.log)相符。 |
| E 大帧、初始快照 | PASS | [R/overlap.log](rpc-r3/overlap.log)：SDK 经 Web 快照 10,027,387 B，204 标记逐一匹配；末尾 213..217 共 20,153,010 B。单帧与快照边界另见[安装版](transport/window.log)。 |
| F 历史与实时交叠 | PASS | R/overlap.log：真实 SDK 直连 `873-39` ID 71 阻塞，历史至 191，期间新增 20 帧；12..211 和标记 5..204 连续，9,853,312 B，100 drains。 |
| G 重放中断 | PASS | R/overlap.log：经 Web 读取后主动断开，RPC 观察到 close，新连接 cursor 211 得 212；[安装版生命周期](transport/lifecycle.log)关闭后写入 0。 |
| H runtime 替换/关闭 | PASS（安装版） | 同一 R3 digest 联测前已独立复跑、双方认可的 [transport/lifecycle.log](transport/lifecycle.log)：替换、channel shutdown 均 destroy 一次，lateWrites=0。真实 HTTP/TCP、合成事件源，不冒充 Chromium 或带载进程 SIGTERM。 |
| I 游标与冲突 | PASS | [R/cursor.log](rpc-r3/cursor.log) 1005 次改名使旧游标过期，直连 409、Web 200 resync_required；[B/expired.log](browser-r3/expired.log) 聊天页实际清游标并重取快照。R/locks.log、duplicate.log 两种其他 409 保持 JSON 错误。 |
| J 消费者隔离 | PASS | B/j10-{A,B,C}.log 与同名 JSON，三次同会话旁路正常、独立会话均可答；F 旁路至 211。只针对受控慢连接，不保证任意实时突发都不触发队列保护。 |

### J10-B：传输完整不等于聊天页恢复

[chat-reconnect.mjs](chat-reconnect.mjs) 在实际聊天页输入，监听真实 EventSource 的事件类型与 ID，重连、游标、加载、渲染由应用执行。模型停在生成中，待浏览器已接收全部预期增量，再等最多 5 秒检查正文或大消息按钮，确认 get_state.isStreaming=true，最后才放行结束。失败断言在核对结算后执行，以同时保留两个阶段的证据。

| 对照 | 在途结果 | 结算结果 |
|---|---|---|
| [intact](browser-r3/repro-intact.log)，不断线 | 2/2 | 2/2 |
| [short](browser-r3/repro-short.log)，主动关闭并派发 error | cursor 8，connected 后直接 text_delta 9；**0/2**，共 98,304 字符，低于折叠阈值 | 14 个连续事件，2/2 |
| [overflow](browser-r3/repro-overflow.log)，真实网络超限，无脚本断线 | cursor 50，connected 后 text_delta 51..249；浏览器 ID 1..249 连续，**0/242**，连折叠按钮也没有 | 再从 249 重连，最终 1..254 连续，prompt_done 一次。点击大消息按钮后 242/242，详情长度 11,894,784 |
| [expired](browser-r3/expired.log)，暂停中继并改名 1005 次再派发 error | cursor 8 → resync_required → 无 cursor → connected + message_start 快照 → text_delta 1014，2/2 | 2/2；此例中跳过过期事件是预期行为 |

[HTTP 观测](rpc-r3/repro-http.ndjson)与[请求时间线](rpc-r3/timeline.json)：会话 `01a2b539-6246-72e3-aa9a-87ebf93daec8`，`873-52` ID 75 阻塞，无 drain，245→246 从 8,375,366→8,424,633 B，2,546.718 ms 后销毁。浏览器实际仅收到 50，而非服务器已写入的 75。`873-53` 从 51 继续。结束时 ID 250 的 11,894,899 B 帧被 Node 接受，接着另一大帧触发实时队列保护，旁路也断开；应用以最后收到的 249 在 `873-54` 成功重放 250..254。**在途消失发生在放行结束之前**，不由第二次断开导致。另一次[独立复现](browser-r3/final-overflow.log)为 0/234 → 234/234（[HTTP](rpc-r3/chat-http.ndjson)）。

**归属**：RPC `packages/pi-web-agent-server/src/routes/events.ts:215–224` 仅无 cursor 时附加当前 streamingMessage 快照，携带有效 cursor 时按增量续接，避免重复。Web `lib/agent-event-connection.ts:162–182` 记录游标并转发 connected；`hooks/useAgentSession.ts:1068–1076` 却无条件 dispatch end。`lib/streaming-message.ts:33,135–136` 清空消息后，没有基础消息的 delta 不再更新。直到 message_end 或详情加载才恢复。与上述四组观察吻合；相关清空分支基线已有，不据此声称旧版本已动态复现。建议 Web 单独修复并回归有效续接、无游标快照、过期 resync、换会话及迟到事件，避免重复叠加或残留旧内容。不要求 RPC 给有效游标补发快照。

## 复现与限制

- 复用[前轮隔离步骤](../pi111-round2/joint.md)及 `pi111/api.mjs`、`pi111-round2/bootstrap.mjs`、`stream-fixture.mjs`，只替换为上方 R3 固定镜像。准备有效 joint/echo 本地模型和临时项目。J06 在 Chromium 容器运行 `node agents-ui.mjs` 与 `node agents-ui.mjs legacy`，后者先加载最小冲突扩展。测试后移走冲突夹具。
- D 先在无 preload 进程执行 `node direct-replay.mjs`，校验四次结果；再开启 `/tmp/observe-on`、重启 RPC。Chromium 容器顺序运行 `node backpressure.mjs A`、`B`、`C` 及 `node chat-reconnect.mjs intact|short|overflow|expired`（每次一个参数）。RPC 容器运行 [node replay-overlap.mjs](replay-overlap.mjs)。冲突副本最后创建。`short` 和 `overflow` 两项退出 1 是产品断言失败，不是信号注入或脚本退出即通过。
- 夹具校正：首次未处理大消息折叠，随后点击过早仍超时；改为等待最终详情响应再展开，结算通过而在途仍失败。过期对照最初关闭过早被应用自行重连，浏览器 offline 也未可靠断开已有 SSE；最终先暂停目标连接再制造过期。早期超时不作通过依据。`final-*` 与 `repro-*` 是增加事件头记录前后的两次取证，后续只调整 expired 触发方式，行号可能不同。
- 检查脱敏与 JSON 格式后归档。只记录测试标识、事件元数据、计量和断言；过期对照 HTTP 摘录省略中间改名事件。最后 Web live 200，鉴权版本与 Web 再次相同。RPC PID 1385 SIGTERM 退出，三只任务容器停止均 204、AutoRemove。R1–R3 六个候选仍保留；本轮仅验收，未修改产品、重建、提交、推送、发布或部署。
