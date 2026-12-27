# Pi 1.11.0 第四轮联合验收 · 2026-12-27 UTC

**11 PASS、1 FAIL（J10）、0 PARTIAL、0 BLOCKED。暂不建议进入发布准备。** 第三轮的有效游标续接缺陷已关闭。新阻塞项是切回生成中会话时，Web 可能清掉刚显示的无游标快照，直到回复结束才恢复。未观察到串会话、落盘内容丢失或重复执行。无需 RPC 重建、增加协议字段、扩大队列或延长超时。

## 身份、环境与复用范围

双方确认的唯一组合。核对 daemon 的镜像 Id、RepoDigests、manifest、版本标签与实际运行容器 Config.Image、Image 和 manifest，非远端仓库引用。下表前列为本次 04:14–04:53 全量环境，后列为同日较早的 [R4 专项](README.md)；未混用进程、会话或 Token。

| 组件 | 全量 / 专项容器 | 固定镜像 |
|---|---|---|
| Web 0.2.8 / upstream 0.8.11 | `58f72b2c68ca` / `4adf03444967` | `pi-agent-web:pi111-df4ed3a-r4-candidate` · `pi-agent-web@sha256:99c1c1ddd96cef3e185990d9224c3932a24a2ea507fb26ee72cafd06d8b2777e` |
| RPC 0.4.1 开发候选 / Pi 1.11.0 | `c975e61d7ff1` / `84cb0ceb0154` | `pi-agent-rpc:pi-1.11.0-r3-candidate` · `pi-agent-rpc@sha256:ba46d040f69547e3b20a1402b1a0fe21872eecc0637ed951ae6baa28dba278f8` |
| Chromium 159.0.8154.58 / Playwright 1.55.0 | `a6c34e3b000a` / `ccb7cdcc14f2` | `web-j111-chromium@sha256:31a6e06b0c51b7b8f2acaf8b493d09631ca8ffdc58a114554e5fcbbda67ecea4` |

Web/RPC linux/amd64、Node 22.23.2、UID/GID 1000:1000、Contract 0.1.0、HTTP/SSE v1。Web `compat/pi-1.11.0` 基线 `df4ed3a` 加未提交适配，并非候选的完整提交号。共享 network none loopback，生产 `node server.js` :30141 → 定向中继 :8092 → RPC :8080，:8081 为控制端。隔离 HOME、Agent、项目、本地确定性 HTTP Provider、真实 SDK，无挂载或宿主端口，不访问外部模型或生产数据。重启为 SIGTERM、等退出、同目录新 PID。RPC 等待夹具时有早期拒连，启动后双方 healthy。

04:14:37 启动 RPC 夹具，初始 PID 119；04:14:57 Web 启动。[鉴权直连](final-rpc/auth.log)与[经 Web](final-rpc/web.log)版本深比较相同，04:46:41 [PID 1324](final-rpc/identity.json)、04:53:03 [PID 1453](minimal-rpc.json) 再核对，Web live 和鉴权均 200：

```json
{"protocolVersion":1,"serverVersion":"0.4.1","piVersion":"1.11.0","piRevision":"968e93846beaa5c881d32ed95dd8b7be072e323f","capabilities":["extension-ui","custom-ui","remote-files","subagents","session-locks","project-session-discovery"]}
```

- 新执行：J01–J09、J11–J12 Web 侧，J10 的游标过期/冲突、增量、切换与续聊等。R = [final-rpc/](final-rpc/)，B = [final-ui/](final-ui/)。[时间线](final-rpc/timeline.json)选取命令、SSE、设置和状态请求，不含正文，不是全量日志。
- 经认可复用同一对 digest 的 R4 专项：[r4browser/](r4browser/)、[r4rpc/](r4rpc/)。同日约 03:07–03:10 的[游标记录](r4rpc/cursors.json)及背压观测见下；直连 D 在 PID 1686 观测前执行，日志无秒级时间。未把 04 时段的核对写成第二次完整压测。另复用同 RPC digest 的安装版 H 和进程级 J12，见各行。未将旧 Web 的 PASS 转移过来。

## J01–J12

| 场景 | 结果 | 观察与证据 |
|---|---|---|
| J01 身份与能力 | PASS | R/auth.log、web.log、identity.json；[同镜像独立 Web 负例](final-negative.log)基线 200，错误版本、协议或分别缺五项必需能力均 503，仅缺可选项目发现 200。 |
| J02 模型与 Thinking | PASS | R/web.log、config.log、check.json，B/thinking.log、config.log。切换模型，phase2/echo 显式 off 刷新和重启均保持；image/classifier 不进入聊天列表，浏览器完整 PUT 保留非聊天模型、费用和三类 overrides。 |
| J03 发现及冷恢复 | PASS | R/dirs.log、web.log、[check.json](final-rpc/check.json)。全局/A/B 1/10/2；重启后无 LIST 先取详情、SSE、prompt，续写原 JSONL。错误 cwd 热态 403、冷态 404、重新打开 403，直连与 Web 一致且不泄露正文。 |
| J04 分支、锁、身份 | PASS | R/branch.log、check.json、locks.log、duplicate.log。clone/fork 新文件独立、cwd 一致、源文件未变；空 clone cancelled。双向锁及释放，get_state、SSE 409 session_locked；重复身份详情和 SSE 409 session_id_conflict。未模拟创建瞬间竞态。 |
| J05 工具三态 | PASS | R/web.log、lifecycle.log、timeline.json，B/active.log、remaining.json。缺省和显式 read 恢复 read + new_tool，空恢复 []；新建偏好、刷新、被动重连和 Chat only 重启通过；仅显式操作一次 set_tools。 |
| J06 设置与子代理 | PASS | B/[ordinary.log](final-ui/ordinary.log)、[legacy.log](final-ui/legacy.log)，R/dialogs.log、lifecycle.log。真实设置和运行见下；Extension UI select/confirm/input/editor、Custom UI revision 1→2 及关闭经 Web API/SSE 验证。 |
| J07 非法参数 | PASS | R/tools.log、array.log，B/tools.log。非法 JSON、非对象数组、schema 不符均零执行，合法对照 +1；前两种有 argumentsError。实时及刷新转义诊断、继续聊天通过；数组经 Web API 验证。 |
| J08 费用及统计 | PASS | R/billing.log、upstream.log、stats.log、history.log，B/billing.log。本地 SDK OpenRouter 分支实报 0.125/0、BYOK 0.8、显式 null 完整分项 1.0、缺失或非法估算 0.014、上游零值合计 0.1。浏览器实时及刷新 $2.1060 mixed，压缩后 2.134 重启保持；独立 usage 和多角色历史 9.75 mixed。 |
| J09 压缩 | PASS | B/[compact.log](final-ui/compact.log)、remaining.json，R/abort.log、cancel.log、auto.log。按钮、`/compact`、`/compact keep details` 原请求 200 cancelled，abort 200/null、manual compaction_end.aborted=true，记录均 0→0。刷新后取消无新增，不推断导航前响应；Provider 400→RPC 500 internal_error 有提示。正常三入口 0→1→2→3，刷新中正常完成 0→1，自动压缩 0→2，续写通过。 |
| J10 SSE 与恢复 | **FAIL** | B 有效游标已修复。E 快照传输正确，**无游标切回后的在途显示失败**。两类路径分开判定，不以结束后正常代替在途检查。 |
| J11 文件 | PASS | B/paths.log，R/tools.log、history.log。补全保留 `@types/a.ts`、`会議　メモ.md`、`会議 メモ.md`。四种实际读取分别断言不同标记；缺宽空格原名回退 ASCII，缺 @ 原名 ENOENT。 |
| J12 安全及凭据 | PASS | R/auth.log、last.log、credential.log、lifecycle.log。无/错 Token 401、正确 200、0400；目录内 200，外部及逃逸链接 403。同端点保留掩码、换端点清除。随机 key 保存/0600/重启/删除/重启通过。按分工复核 RPC 2026-12-26 `/app/Pi-Agent-RPC/docs/pi-1.11-round3-verification.md`：安装版真实 SIGTERM 单会话与父子共享 runtime 在途凭据写入、持久化及失败对照，共享场景一次写入先于两次 settle 和退出。未重复执行该进程专项，报告未记精确时刻。 |

J06 使用 [agents-ui.mjs](../pi111-round3/agents-ui.mjs) 点击 Settings → Sub-agents。普通和最小旧扩展冲突环境各一次，历史 true 打开只读；开、关各 PUT 200 一次，仅手动 Reload session 才各 POST 200 一次。原会话、新会话、重启（889→1221、787→802）均正确提供 Agent、get_subagent_result、steer_subagent，Chat only 空。真实聊天触发子任务，关闭后在途任务完成、父 ID 正确，旧调用被拒；重载后历史可见可读。内置启用时冲突的 Agent/legacy_marker 让位，关闭重载后恢复，new_tool 保留。不是完整第三方包或移动真机验收。

## J10-A–J

A/B/C 为 [Chromium 原生 EventSource](../pi111-round2/backpressure.mjs) 脚本重连；B 另有[生产聊天页自动恢复](../pi111-round3/chat-reconnect.mjs)。只对指定会话暂停中继上游读取，非浏览器自然限速。[观测](../pi111-round2/observe.mjs)不改 write 返回值、drain、顺序或保护。字节按实际阻塞帧之后的旁路 SSE 帧推算，排除已接受帧和心跳，不是内部 pendingBytes。8,388,608 B 为实时队列上限，不是历史或内存上限；30 秒按每次阻塞计。

| 项目 | 结果 | 证据 |
|---|---|---|
| A 低于上限 | PASS | [A](r4browser/j10-A.json) 03:09:23，ID 109 write(false)，后续 246,335 B，573.742 ms 后 drain；114 事件/107 标记，无断开。 |
| B 超限恢复 | PASS | [B](r4browser/j10-B.json) 03:09:27，ID 114 阻塞，284→285 从 8,375,390 增至 8,424,657 B，1,833.163 ms 后销毁。cursor 71 续 217 帧/10,690,911 B，共 288 事件/281 标记。真实页面两次超限及普通续接见下。 |
| C 超时恢复 | PASS | [C](r4browser/j10-C.json) 03:09:33，ID 88 后无新帧、无 drain，30,000.663 ms 超时销毁；cursor 65 续 23 帧/1,133,118 B，共 88 事件/81 标记。 |
| D 真实 SDK 直连 | PASS | [direct.log](r4rpc/direct.log) PID 1633 无 preload，184 片，cursor 31/11/11/31 均 200、code null，32..191 或 12..191，160/180/180/160 帧，7,882,652 / 8,867,972 B，无 resync。 |
| E 大帧与无游标快照 | **FAIL（Web 显示）** | [传输通过](r4rpc/overlap.log)：10,027,387 B 初始化快照、204 标记，末尾 213..217 共 20,153,010 B；[大帧实时和回放](r4rpc/replay.log) >128 KiB、agent_end → agent_settled → prompt_done。新测普通小消息切回时快照被清空，见下。 |
| F 实时交叠 | PASS | [overlap.log](r4rpc/overlap.log) 03:10，真实 SDK 直连 ID 71 阻塞，历史至 191，期间新增至 211；12..211、标记 5..204 连续，9,853,312 B、100 drains。 |
| G 重放中断 | PASS | 同 F；经 Web 主动断开，RPC 观察 close，新 Web 连接 cursor 211 得 212。 |
| H 替换及关闭 | PASS（安装版） | 复用 2026-12-27 双方认可同 RPC digest [lifecycle.log](../pi111-round3/transport/lifecycle.log)，替换和 channel shutdown 各 destroy 一次，lateWrites=0。真实 HTTP/TCP、合成事件源，非 Chromium 或带载进程 SIGTERM；文件 01:32 已归档，未记录精确执行秒。 |
| I 游标和其他 409 | PASS | R/cursor.log、locks.log、duplicate.log。1005 次改名，过期 409 转 200 resync_required；[真实聊天页](r4browser/expired.log) 8→清游标→快照→1014，生成中和最终 2/2；锁和身份冲突仍为 409 JSON。 |
| J 消费者隔离 | PASS | r4browser/j10-{A,B,C}.log 和同名 JSON：同会话旁路完整、另一会话可答。切换时另一会话的页面和详情无串入；切回原会话的显示缺陷计 E，不重复计数。 |

### J10-B 关闭依据

- [第三轮](../pi111-round3/joint.md)在途短消息 0/2、超限 0/242；本轮[不断线](r4browser/intact.log)和[普通 cursor 8 接 9](r4browser/short.log)均 2/2。大消息按原保护展开，不要求展开状态跨重挂载保留。
- [超限一](r4browser/overflow.log) 03:08:35 cursor 50，ID 77 阻塞，248 跨 8,375,368→8,424,635 B，1,981.303 ms 后销毁；续 199 帧/9,804,084 B 至 249（含恢复后新增一片），生成中和结算均 **242/242**，结算再从 249 续至 254。
- [超限二](r4browser/repeat.log) 03:09:09 cursor 50，ID 92 阻塞，263 跨 8,375,383→8,424,650 B，2,129.904 ms 后销毁；续 215 帧/10,592,356 B 至 265，两阶段均 **258/258**，结算续至 270。均无 drain 跨限、ID 连续、标记有序、单次 prompt_done、详情一致。见 [HTTP](r4rpc/overflow.ndjson) 和[汇总](r4rpc/overflow.json)。
- 本次新测 [Thinking 和工具](final-ui/natural.log)：同一条回复主动断开两次，cursor 8、11 后分别直接接 thinking_delta、toolcall_delta；生成中各拼接一次，工具完整前执行 0 次，结束后 1 次、一个成功结果。ID 1..38 连续，无额外快照；空闲、结束清理和后续续聊通过。该段通过不覆盖后面的会话切换失败。

### J10-E 新阻塞：切回正在生成的会话

**最小复现**：两个同目录会话 A/B。A 首段文字显示后保持生成约 3.5 秒，点侧栏 B，A 再输出一段，点回 A，等状态与快照，再输出第三段，保持生成至少 5 秒。无手动断线、无先前 Thinking 或工具调用。期望三段按序显示一次。实际：[自然切换](minimal-ui/pause-natural.log) cursor 均为空，ID 8 后离开，离开期间的 9 由快照覆盖，返回收到 connected、无 ID 的 message_start 和 text_delta 10，页面显示前两段随即消失；生成仍在进行，放行结束后完整一次、可继续聊天。不是丢帧或大消息折叠。

[最小请求时间线](minimal-rpc.json)与 DOM 记录对齐（epoch ms）：`1798347138914` 无 cursor SSE，`…8980` 两段可见，`1798347139029` 请求 state，`…9039` 响应，`…9050` 两段均不可见。仅[延迟 state 请求](minimal-ui/pause-state-last.log)复现；仅[延迟 SSE 请求](minimal-ui/pause-events-last.log)通过。[立即切换](minimal-ui/natural.log)也有 state 先到的通过样本，故不声称每次必现。

**可执行复现**：按 [R3 联测拓扑](../pi111-round3/joint.md)准备配置及启用 meter 的临时扩展，Chromium 容器将 [api.mjs](../pi111/api.mjs) 与 [resume-blocks.mjs](resume-blocks.mjs) 同目录。`node resume-blocks.mjs natural`，再分别传 `state-last`、`events-last`。先测两次有效续接，再在同页切换；自然模式不拦截请求，对照组仅延迟目标请求发出 800 ms，不篡改响应。事件监听只记录类型、ID 和游标。最小组是临时副本，跳过前两次回复、从本地模型第 4 次应答分支开始，调整完成计数及执行次数预期，另在首段后等待 3.5 秒。未改镜像产品模块。

| 实测 | 结果 |
|---|---|
| [首次](final-ui/first.log) | 已见快照和下一帧，等待完整文字 15 秒超时（早期夹具行号）。 |
| [自然](final-ui/natural.log) / [复跑](final-ui/natural2.log) | 均 exit 1；快照先到，state 后 14 / 23 ms DOM 标记全部消失。[请求](final-rpc/switch.json)与浏览器时序一致。 |
| [state-last](final-ui/state-last.log) | exit 1；快照两段先可见，目标 state 响应后 10 ms 清空。 |
| [events-last](final-ui/events-last.log) | exit 0；目标 state 先到，随后快照两段与下一帧完整拼接。 |

诊断日志 `markers` 为三段文字的存在性，不包含正文；PerformanceObserver 可能包含上一个会话最后一次 state，按目标会话请求时间线区分。四次都检查了另一会话隔离、最终内容一次、空闲及续聊。失败断言 `in-flight text after snapshot and next delta` 在上述检查完成后才抛出，不能按局部 PASS 消除。

**归属 Web**：`components/AppShell.tsx:2343–2345` 传入运行状态；`hooks/useAgentSession.ts:724–740` 可提前接入 SSE，`:1156–1166` 接收快照。而挂载的 `loadSession` 在详情后才请求 state，`:1887–1901` 发现仍活动便再次 dispatch start。`lib/streaming-message.ts:125–130` 的 start 将 streamingMessage 置空，`:32–33` 没有基础消息时忽略增量。与上述先后次序对照一致。这里不是 R4 的有效游标 connected 分支；不能据此断言旧版本已动态复现。

建议下一步只在 Web 处理挂载恢复与 SSE 的先后关系：同会话已经收到的快照/增量不能被较晚的初始化覆盖；保留新一轮开始、空闲、结束、过期及切换的清理语义。先补两种顺序的失败回归，再经授权交付新 Web digest，RPC R3 继续冻结。不得仅增加等待、让 RPC 重发快照或无条件保留旧消息。

## 记录与边界

- 首次 remaining 误用旧夹具的 Pi 1.4.0 断言，在版本检查即退出；临时副本改为 1.11.0 后整组通过。active 用实际 prompt 请求同步。归档复核时上传副本 0600 导致 node 读取 EACCES，仅在隔离容器内只读复核副本，未改变产品进程身份。
- 主批次 16 个浏览器、26 个 RPC 文件和独立负例；最小复现另 5 个浏览器日志及 1 个 RPC 文件。检查 JSON/NDJSON、敏感字段与证据断言；不保存凭据、消息正文、工具参数或文件内容。最小复现前将重复身份测试副本移出临时发现目录并重启。PID 1453 已确认 SIGTERM 退出，三容器停止均 204、AutoRemove。七个历史及当前候选均保留。
- 本轮只做验收和诊断，未改产品、重建、改正式版本、提交、合并、推送或部署。未重跑旧 Pi 实机、真实 OAuth、永不 settle、SIGKILL、生产负载或独立第三方代码审查。即使后续通过，也需双方复核及用户单独发布授权。
