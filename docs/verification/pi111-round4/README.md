# Pi 1.11.0 Web R4 · 2026-12-27

**[第四轮全量联合验收](joint.md)：11 PASS、1 FAIL。** 新阻塞为切回会话时无游标快照被清空。以下保留原专项记录。

**[第三轮 J10-B](../pi111-round3/joint.md) 在途显示问题专项通过。** 这是 Web 侧使用真实 RPC R3 的修复复验，非双方第四轮全量 J01–J12 结论，不代表正式发布通过。

## 本地固定组合

| 运行容器 | 身份 |
|---|---|
| Web `4adf03444967` | `pi-agent-web:pi111-df4ed3a-r4-candidate` · `pi-agent-web@sha256:99c1c1ddd96cef3e185990d9224c3932a24a2ea507fb26ee72cafd06d8b2777e` · 0.2.8 / upstream 0.8.11 |
| RPC `84cb0ceb0154` | 复用 `pi-agent-rpc@sha256:ba46d040f69547e3b20a1402b1a0fe21872eecc0637ed951ae6baa28dba278f8` · 0.4.1 开发候选，Pi 1.11.0 |
| Chromium `ccb7cdcc14f2` | `web-j111-chromium@sha256:31a6e06b0c51b7b8f2acaf8b493d09631ca8ffdc58a114554e5fcbbda67ecea4` · Chromium 159.0.8154.58，Playwright 1.55.0 |

核对两侧镜像 Id、RepoDigests 与运行容器 Config.Image、Image、manifest 一致。linux/amd64，Web/RPC Node 22.23.2、1000:1000，Contract 0.1.0。Web `compat/pi-1.11.0` 基线 `df4ed3a` 加未提交适配，不是候选完整源码提交号。保留旧候选，没有改正式版本或 RPC。Web 和 RPC 启动后均 healthy；RPC 等待夹具期间早期探活连接拒绝。最后 Web live 200，[鉴权直连](r4rpc/auth.log)和[经 Web](r4rpc/web.log)再次深比较一致：protocol 1、server 0.4.1、Pi 1.11.0、revision `968e93846beaa5c881d32ed95dd8b7be072e323f`，extension-ui、custom-ui、remote-files、subagents、session-locks、project-session-discovery。

## 变更与单端验证

- `lib/agent-event-connection.ts` 在创建连接时捕获同会话请求 cursor，传递内部 `resumed` 布尔值，不从之后收到的 lastEventId 推测，也不改线上数据。`hooks/useAgentSession.ts` 在 connected 仅对携带游标且 isStreaming=true 的连接保留 reducer 消息。无游标、过期重同步、空闲仍重置；结束和快照逻辑不变。
- [Docker TDD 摘录](r4-checks.log)：Node 22.24.0，按锁文件安装并重建 fs-ext 和 workspace。基线 Web 626/626；`hooks/useAgentSession.test.mjs` 实际 Hook 渲染续接得到空串而不是 Hello，`lib/agent-rpc/recovery.test.mjs` 连接上下文缺失，31 通过、2 失败。修复后含连接、reducer 专项 51/51；Web 627/627，Contract 8/8，中继 3/3。`tsc --noEmit`、ESLint 31 个已跟踪改动代码/测试文件加浏览器脚本退出 0。`git diff --check` 通过。
- 独立 Dockerfile 生产构建 `next build --webpack` 出现一次 TLS 连接重试，后续编译、类型及静态页 17/17 成功，运行生产 `node server.js`。未修改依赖。

## J10-B 真实聊天页

按 [R3 方法](../pi111-round3/joint.md)在独立 network none 网络命名空间使用同一份 [chat-reconnect.mjs](../pi111-round3/chat-reconnect.mjs)，没有修改脚本、安装模块或拦截 API。Web :30141 → 受控中继 :8092 → RPC :8080，:8081 控制，真实 SDK + 本地 HTTP Provider :8083/:8087。临时 HOME、Agent、项目及 0400 随机 Token，无宿主端口、挂载或生产数据。仅 short/expired 由脚本派发断线；overflow 由慢读触发真实销毁，应用负责游标和重连。生成中以 get_state.isStreaming=true 且 prompt_done 尚未发生为准；大消息按既有保护点击展开后计数。

| 场景 | 生成中 | 结算后 |
|---|---|---|
| [不断线](r4browser/intact.log) | 2/2 | 2/2 |
| [短消息续接](r4browser/short.log) | cursor 8，直接接 text_delta 9；R3 0/2 → R4 2/2 | 2/2，14 个连续事件 |
| [过期游标](r4browser/expired.log) | 1005 次改名，8 → resync_required → 无游标、message_start 快照，2/2 | 2/2，不重放已过期 ID |
| [超限](r4browser/overflow.log) | cursor 50，ID 1..249 连续；R3 0/242 → R4 242/242 | 249 续到 254，242/242 |
| [超限复跑](r4browser/repeat.log) | cursor 50，ID 1..265 连续，258/258 | 265 续到 270，258/258 |

两次超限均检查标记 1..N 顺序、最终详情长度、单次 prompt_done、无页面异常。[HTTP 明细](r4rpc/overflow.ndjson)与[游标](r4rpc/cursors.json)核对见[摘要](r4rpc/overflow.json)：

- 首次 ID 77 write(false)，无 drain，ID 248 处从 8,375,368 增至 8,424,635 B；1,981.303 ms 后销毁。浏览器实际到 50，续接到 249 共 199 帧、9,804,084 B（含恢复后追加的一片）。
- 复跑 ID 92 阻塞，ID 263 从 8,375,383 增至 8,424,650 B，2,129.904 ms 后销毁；续接到 265 共 215 帧、10,592,356 B。字节按同会话旁路从阻塞下一帧推算，不是内部 pendingBytes。两次结束时大帧再次触发保护，按最后收到的 ID 继续取回五个事件。首次结算展开按钮重挂载，脚本再次点击后完整读到正文；不承诺展开状态跨重挂载保留。

## 其他回归和边界

- [A](r4browser/j10-A.log)、[B](r4browser/j10-B.log)、[C](r4browser/j10-C.log)：Chromium 原生 EventSource 由测试脚本重连，不代替上面的聊天页。A 573.742 ms 后 drain，114 事件/107 标记；B 超限后 cursor 71，续接 217 帧/10,690,911 B，合计 288/281；C 30,000.663 ms 超时，cursor 65，合计 88/81。均与正常旁路顺序、字节一致，另一会话可答（J）。
- [D 原始直连](r4rpc/direct.log)：PID 1633 无 preload，cursor 31/11/11/31 全部 HTTP 200，160/180/180/160 帧至 191，另断言无 resync。之后 PID 1686 仅预加载原只读观测脚本。[大帧重放](r4rpc/replay.log)、[E/F/G](r4rpc/overlap.log) 通过：经 Web 快照 10,027,387 B、历史实时交叠 12..211、主动中断后新连接取得 212、末尾 213..217 共 20,153,010 B。
- I：[过期 409 转控制事件](r4rpc/cursor.log)、[锁冲突](r4rpc/locks.log)、[身份冲突](r4rpc/duplicate.log) 保持分流。另复验冷恢复、工具三态、目录和鉴权边界、[子代理设置及在途关闭（普通环境）](r4browser/agents-ui.log)、[手动压缩取消/刷新/错误/成功及续写](r4browser/compact.log)。
- H 是 RPC 安装版内部专项，该 digest 的[原证据](../pi111-round3/transport/lifecycle.log)仍在，本次未重跑。未以此报告替代新组合全量 J01–J12；未重跑完整冲突扩展、费用矩阵、所有模型和路径、进程级凭据关停或旧 Pi 版本实机。仅自审，未委派独立审查。
- 已检查证据脱敏、JSON 格式，保存 13 个浏览器和 13 个 RPC 文件。实际 RPC PID 1965 已 SIGTERM 退出，开发验证和三只专项容器均停止 204、AutoRemove。未提交、合并、推送、发布或部署。
