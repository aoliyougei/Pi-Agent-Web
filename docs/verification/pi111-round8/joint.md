# Pi 1.11.0 第八轮联合重验 · Web R7 + RPC R4

**2026-12-27 12:17–12:46 UTC，Web 执行结论：不通过。** OAuth O01–O14 **14 PASS**（含 O10）；J01–J12 **11 PASS、1 FAIL（J10）**；J10-A–J **9 PASS、1 FAIL（E）**；八组指定 Chromium 乱序 **8 PASS**。各表其余状态为 0。后两表与主表有交集，不相加。虽然部分消费后的旧响应不再覆盖新队列，但在进入该场景之前发现首条消息尚未发出时队列请求可抢先执行；不能用成功重跑覆盖这一失败。

- [立即查看 Web 发送顺序缺陷及复现](#admission) · [同 R4 工程复用索引](reuse.md) · [上一轮历史记录](../pi111-round7/joint.md)
- 无产品变更、构建、提交、推送或部署。Web 0.2.9 `8396a22780be` 不参与；本报告既不适用于该镜像，也不撤销 R7 + R3 原范围结论。先前预检只作准入，本轮重新发起请求。

## 身份与验证方式

| 角色 | 本地不可变镜像 | J 组容器 | O 组容器 |
|---|---|---|---|
| Web R7，0.2.8 / upstream 0.8.11 | `pi-agent-web@sha256:fc026796f3f9c0f5da769bbb9320e2f28dd96ab5cabd0f13649c7581aa1e6e98` | `9c3645506009` | `17af76801557` |
| RPC R4，0.5.0 | `pi-agent-rpc@sha256:b3bdcd6c3127e06fd9cd62e05fe13adb4ba36c703b334145d5f92fd60684362c` | `60d909e3ba97` | `0b43083b98bd` |
| Chromium 159.0.8154.58 | `web-j111-chromium@sha256:31a6e06b0c51b7b8f2acaf8b493d09631ca8ffdc58a114554e5fcbbda67ecea4` | `83a404dec7a0` | `bc211d803303` |

按上表 digest 创建；Docker 镜像清单的 ID、RepoDigest、OCI descriptor 一致。两组独立 network none，各自 Web、浏览器共享其 RPC 回环网络，无挂载及宿主端口，临时 HOME、随机令牌、1000:1000。linux/amd64，产品 Node 22.23.2，Contract 0.1.0，协议 1。RPC Pi 1.11.0 revision `968e93846beaa5c881d32ed95dd8b7be072e323f` 为官方基线，不是未修改的上游树；适配树 `af948589cfb6fe7a903bf48483636a209cd56c98`。RPC 的 `/internal/v1/version` 与 Web `/api/agent/version` 深比较相同，含 extension-ui、custom-ui、remote-files、subagents、session-locks、project-session-discovery。

- J 请求身份检查点：[135](rpc8/identity.json)、[226](rpc8/check.json)、[636](rpc8/direct.json)、[920](rpc8/legacy.json)、[993](rpc8/transport.json)、[1142](rpc8/ordered.json)、[1743](rpc8/final.json)；鉴权直连、代理、live、ready 均 200。最后 12:45:38.532Z。另有 [O 进程记录](oe/controller.log)。末次 PID 1743、577 分别 SIGTERM 退出，六只本轮容器均已停止 AutoRemove，未操作 RPC 留存容器。
- [J 中继请求序列](rpc8/trace.json) 6558 条（包括夹具和校验请求），记录路径、时刻、类型及游标，不含请求正文。测试只在临时副本中适配 pi140 脚本的版本、回复锚点、断连前等待实际 POST。沿用 [bootstrap](../pi111-round2/bootstrap.mjs)、[只读 HTTP 观测](../pi111-round2/observe.mjs)、[慢读中继](../pi111-round2/slow-relay.mjs)；观测仅用于传输阶段。未改变产品 write、drain、事件顺序或参数。
- 原始运行记录分 [RPC](rpc8/)、[Chromium](ui8/)、[OAuth 控制](oe/)、[OAuth 客户端](ou/) 及 [J01 负例](negative8.log)。保留失败；工具参数、文件正文等不归档。文中相对分组路径以此为准。

## OAuth 矩阵

[控制夹具](oauth-rpc.mjs) 和 [Chromium 夹具](oauth-ui.mjs) 运行在独立容器；前者与 `slow-relay.mjs`、`scripts/fixtures/pi140/phase2.ts.txt` 同放 `/tmp`，后者使用 `settings reject empty available switch restart extension compatible google` 各模式。历史会话 `01a2b77d-34cd-7465-9c87-8df60e0eee65`。真实安装版 `SessionManager` 建立历史模型选择，临时模拟凭据；真实 Web 页面发起 prompt 和切换，不伪造 HTTP 响应。`calls` 只计本地替代 Provider 的 POST `/v1/chat/completions`，`other` 单独计该服务的其他请求。日志中 `unchanged` 为整个 JSONL 与冷启动前快照逐字节比较；`authUnchanged` 为原模拟凭据逐字节比较。成功续聊后文件应改变，非错误。

| 项目 | 状态 | 实际证据 |
|---|---|---|
| O01 | PASS | [直连及 SDK](oe/controller.log)与 [Web](ou/settings.log) 均 9 项，无默认 Ultra。 |
| O02 | PASS | [真实 Settings → Models → Add provider](ou/settings.log)：九个其他名称可见，无 Ultra，其他登录按钮可用。 |
| O03 | PASS | 同日志 initial / refresh：初始化历史 `oauth` 选择，刷新重开未显示旧入口，自动登录请求 0。 |
| O04 | PASS | [直连](oe/controller.log)、[代理](ou/settings.log) HTTP 200 SSE，Unknown provider、无授权 URL；200 仅代表通道。 |
| O05 | PASS | [普通 Google](ou/google.log) 一次性模拟 API Key 经 Web 设置及删除，configured false→true→false。 |
| O06 | PASS | [安装版](oe/controller.log) `google-vertex` 注册存在，仅验证注册。 |
| O07 | PASS | [其他 Provider](ou/settings.log) Codex 入口可用；[独立模拟 Codex grant](ou/other.log) Chromium Disconnect 真实 POST 200，loggedIn=false 并回到可选列表。 |
| O08 | PASS | [拒绝](ou/reject.log)、[重启](ou/restart.log)、[认证不匹配](ou/extension.log) 原凭据字节不变。 |
| O09 | PASS | [正文、详情、原模型 UI/状态](ou/reject.log) 及 [冷读](ou/available.log) 一致，原历史正文可见。 |
| O10 | PASS | 下表。无自动 set_model；拒绝后原消息与凭据不变，草稿恢复，无假回复及假忙，调用 0。 |
| O11 | PASS | [空配置](ou/empty.log) modelList 0，明确拒绝、可见告警及输入恢复，调用 0。 |
| O12 | PASS | [主动切换](ou/switch.log) 一次 set_model 不触发推理，发出后由 local 回复一次；[重启保持](ou/restart.log)。 |
| O13 | PASS | [认证不兼容](ou/extension.log) 安全拒绝；[匹配认证](ou/compatible.log) 目录、页面及实际助手回复 provider/model 均验证，替代调用无增量。 |
| O14 | PASS | [397](ou/empty.log)、[412](ou/available.log)、[431](ou/restart.log) 及扩展场景先详情和 SSE，检查此前无 LIST，随后真实页面恢复。 |

### O10 阻塞判据

| 阶段 | RPC PID | 推理计数 | 结果 |
|---|---|---:|---|
| [可回答的正向对照](oe/controller.log) | 256 | 1，随后清零 | 先完成真实 HTTP 回复再写入历史选择 |
| [可用默认模型](ou/reject.log) | 304 | 0 | 页面原模型可见，普通 prompt 明确拒绝 |
| [无可用模型](ou/empty.log) | 397 | 0 | 同上 |
| [再配置默认模型并重启](ou/available.log) | 412 | 0 | 同上 |
| [主动选择 local/echo](ou/switch.log) | 412 | 0 | set_model 由 0 变 1，尚未推理 |
| [主动发送](ou/switch.log) | 412 | 1 | 一条真实回复，重启后仍为 1 |
| [独立扩展获得匹配认证](ou/compatible.log) | 468 | 1 | 原模型回答，未再次请求替代 Provider |

三次拒绝普通 prompt 都是 `prompt_rejected`、`accepted:false`，诊断含 `google-ai-ultra/gemini-helium`，UI 可见 unavailable；`restored=true`、`busy=0`、`running=false`、`streaming=false`、消息及 JSONL 均不变。其余入口由 Web HTTP 验证：steer、follow_up、compact 各 400，auto-name 500，业务错误均明确指向原模型，不要求同一 HTTP 码。未记录普通 prompt 的数值状态（首版日志遗漏调用 `status()`，归档脚本已改记录方式），判据依据真实响应体及页面行为。

O13 [首次失败](ou/compatible-locator.log)：扩展恢复后等待模型 ID 文本 10 秒超时。独立读取目录和选择器确认同一 ID 的显示名是 `Phase 2 Echo`。在同 PID 468 对照目录、模型标签和回复身份，使用 `compatible resume` 通过；没有把首次超时作为通过。只有夹具在不兼容拒绝后主动移开模拟 grant，未声称自动迁移。O07 另行注入隔离测试 grant 后操作实际断开按钮，不含外部授权。

## 基础矩阵

| 项目 | 状态 | 实际证据 |
|---|---|---|
| J01 | PASS | [负例](negative8.log)：基线 200；Pi 1.11.1、协议 2、逐项缺五个必需能力各 503；仅缺可选发现能力 200。首次启动与 dirs/web 的 RPC 重启窗口冲突，8080 ECONNREFUSED、无结果；确认旧负例进程占用 30145，结束该进程后稳定 PID 226 串行跑完九项。 |
| J02 | PASS | [真实 PUT](ui8/ui.log)、[配置](rpc8/config.log)、[Thinking](ui8/model-browser.log)、[重启](rpc8/scope.log)。保留非聊天模型、费用和三类 overrides，phase2/echo 的 off 刷新重启保持。 |
| J03 | PASS | [初始](rpc8/dirs.log)全局/A/B 1/10/2，[后续](rpc8/scope.log) 3/76/4，按 ID 检查隔离；错误 cwd 直连与代理热 403、冷 404、再开 403，无正文。[重启无 LIST](rpc8/web.log)详情、SSE、原 JSONL 续写。 |
| J04 | PASS | [分支](rpc8/branch.log)、[空 clone](rpc8/scope.log)、[锁](rpc8/locks.log)、[重复身份](rpc8/duplicate.log)。独立 ID 和文件、继承 cwd、源不变；CLI/RPC 双向锁；409 session_locked、session_id_conflict。 |
| J05 | PASS | [工具](rpc8/web.log)、[冷开与刷新](ui8/browser.log)、[在途与新建](ui8/remaining.log)。缺省与 read 恢复 read+new_tool，Chat only 空；全程一次显式 set_tools。 |
| J06 | PASS | [普通](ui8/ordinary.log)、[最小冲突扩展](ui8/legacy.log) 各两次真实 PUT、两次手工重载，历史 true、父子任务、在途关闭、过期调用拒绝、历史可读和让位恢复；[对话及 Custom UI](rpc8/dialogs.log)。 |
| J07 | PASS | [工具](rpc8/tools.log)、[数组](rpc8/array.log)、[页面](ui8/tools.log)：非法 JSON、数组、schema 各执行 0，合法 +1，安全诊断及续聊。 |
| J08 | PASS | [本地计费](rpc8/billing.log)、[上游边界](rpc8/upstream.log)、[页面](ui8/billing.log) 实时/刷新 $2.1060 mixed；[压缩后再启动](rpc8/stats.log) 2.134 mixed；[历史](rpc8/history.log) 9.75 mixed。 |
| J09 | PASS | [自动](rpc8/auto.log) 0→2、[手动中刷新](ui8/remaining.log)、[取消](rpc8/cancel.log)、[三入口、取消四组及真实错误](ui8/compact-first.log)：500 可见告警，取消无新增，正常记录 0→1→2→3；[early](ui8/early.log)、[late](ui8/late.log) 旧 true 延迟 242 ms 后仍 stop=0。 |
| J10 | FAIL | E 的新增入队前时序失败；其余分项见下。 |
| J11 | PASS | [补全](ui8/paths.log)、[实际读取](rpc8/tools.log)、[回退](rpc8/history.log)，真实前导 @、宽/普通空格，四个标记及负例。 |
| J12 | PASS | [鉴权和文件](rpc8/auth.log) 无/错误 401、正确 200、0400，内 200 外及逃逸 403；[掩码](rpc8/credential.log) 同地址保留换地址清除；[凭据](rpc8/lifecycle.log) 0600、1693 保存后、1706 删除后；另[复用 R4 SIGTERM](reuse.md)。 |

## J10 与四组发送顺序对照

[A–C 汇总](ui8/transport.json)、[RPC 观测原始行](rpc8/observation.json)。中继暂停读取，非自然慢网。旁路在阻塞帧后按实际 SSE 字节估算待发，排除当前已接受的帧和心跳；不是进程内存或 writableLength。A/B/C 为原生 EventSource；另行验证真实聊天页面。

| 子项 | 状态 | 证据 |
|---|---|---|
| A | PASS | [993-8](ui8/j10-A.json) ID88 后 98532 B，563.777 ms drain，90 事件/83 标记。 |
| B | PASS | [993-10](ui8/j10-B.json) ID108 后 ID279 跨 8375390→8424657 B，1553.363 ms destroy；cursor 90 续 190 帧/9360721 B，280/273。[聊天页超限](ui8/overflow.log) 993-24 阻塞约 2323.48 ms，cursor 30、249，展开大消息后在途和最终均 242/242；[正常](ui8/intact.log)、[短断线](ui8/short.log)、[过期](ui8/expired.log) 对照。 |
| C | PASS | [993-13](ui8/j10-C.json) ID88 后 0 B，30001.359 ms destroy；cursor 60 续 28 帧/1379448 B，88/81。 |
| D | PASS | [无 preload](rpc8/direct.log) 31/11/11/31 均 200、code null、起点 cursor+1、末端 191，160/180/180/160 帧。 |
| E | FAIL | [大帧](rpc8/replay.log)、[快照 10027387 B/204 标记](rpc8/overlap.log)、[自然](ui8/natural.log)、[状态后到](ui8/state-last.log)、[事件后到](ui8/events-last.log) 均正常，Thinking 8、工具 11、单次执行。[队列](ui8/queue.log)、[early](ui8/queue-early.log)、[late](ui8/queue-late.log) 旧 1/1 延迟 7496 ms 交付仍清空，[重试](ui8/retry.log)、[注入](ui8/injection.log)、[跨轮](ui8/next.log) 正常。但普通请求未接收时后发消息可抢先执行，详见下文。 |
| F | PASS | [交叠](rpc8/overlap.log) 12..211 连续，标记 5..204，9853312 B，100 drains。 |
| G | PASS | [主动断开](rpc8/overlap.log) RPC 观察 close，新连接收到 212，213..217 重放 20153010 B。 |
| H | PASS | [同 R4 安装版工程复用](reuse.md)：替换和关闭各销毁一次，迟到写入 0。 |
| I | PASS | [过期 409 转控制事件](rpc8/cursor.log)、[页面恢复](ui8/expired.log)，另两类 409 保持 JSON。 |
| J | PASS | A/B/C 旁路及其他会话；[三次往返](ui8/s-switch.log)、[离开时结束](ui8/s-away.log)、[返回取消](ui8/s-cancel.log)、[early](ui8/s-early.log)、[late](ui8/s-late.log)、[CDP](ui8/s-cdp.log) 无跨会话污染。 |

<a id="admission"></a>
### 新阻塞：Web R7 先显示可排队，普通 prompt 仍在等 SSE

1. [首次 partial](ui8/partial-first.log) 未等到 QUEUED。无额外门闩的[第二次诊断](ui8/partial-diag.log) 记录真实 Steer 200，普通 prompt 500 `prompt_rejected, accepted:false`。[两次详情](rpc8/early.json) 均无第一条、有第二条。不是旧状态回填，也不是缺少 3000 ms slow 夹具。
2. [最小对照](admission.mjs)：与 `api.mjs` 同目录，在隔离 Chromium 运行 `node admission.mjs early|ready steer|followUp`（每次一个时机和一种类型），使用 phase2 slow=3000 ms。仅 CDP 暂停初始 SSE 响应头的交付，不改内容、服务器或 POST。early 在连接就绪前点击已启用的队列按钮，ready 则先释放连接并等普通 POST 返回。30 秒外部超时。四条样本 [RPC 落盘及 POST 到达时间](rpc8/admission.json)，每组首个 POST 为预热，recorded 排除预热。

| 对照 | 浏览器与服务端结果 |
|---|---|
| [early Steer](ui8/admit-early-steer.log) | 1798375308489 SSE 头到达；8616 发 Steer、8643 返回 200 后放行；8668 才发普通消息、8699 返回 500。只有第二条落盘。 |
| [early Follow-up](ui8/admit-early-followUp.log) | 1798375316769 发 Follow-up、6799 返回 200，6829 才发普通消息、6861 返回 500。只有第二条落盘。 |
| [ready Steer](ui8/admit-ready-steer.log) | 普通 200 → Steer 200，第一条、第二条依次落盘。 |
| [ready Follow-up](ui8/admit-ready-followUp.log) | 普通 200 → Follow-up 200，第一条、第二条依次落盘。 |

两组 early 均为真实界面先提交普通消息、随后点队列按钮；普通请求被明确拒绝并恢复为草稿。服务端空闲后约 600 ms 采样时 Stop 仍可见，未测持续时间。失败依据是实际执行顺序和落盘，而非按钮暂留。未证明跨版本引入时间，不归因于 OAuth 修改。

**归属 Web。** `hooks/useAgentSession.ts:1365,1399–1405` 先置 agentRunning，普通请求等待 `ensureEventsConnected`；`components/ChatWindow.tsx:501–504` 据此开放队列；`components/ChatInput.tsx:843,1219,1980,2003` 输入可用即允许提交；`hooks/useAgentSession.ts:1738–1757` 直接发 streamingBehavior。服务端收到的顺序已经颠倒，RPC 按到达次序处理。建议另行授权 Web 修复：在本地首条请求确认接收前，不让后续队列请求越过它；覆盖按钮、快捷键、首条拒绝时草稿保护及远端恢复中已运行会话。不调整 RPC 协议、SSE 或超时。

## 八组 Chromium 指定乱序

使用 [ordered.mjs](../pi111-round7/ordered.mjs)。下表统计的是满足各自时序前提后的旧响应保护；新增 early/ready 不混入八项。原始 partial 两次早发失败另列 J10-E，不把失败样本计入成功。

| 组 | 状态 | 实测 |
|---|---|---|
| [button](ui8/button.log) | PASS | 首次取消 HTTP 暂停 315 ms，第二次压缩仍在进行，结束正常。 |
| [slash](ui8/slash.log) | PASS | 旧响应暂停 283 ms，未清除下一次按钮压缩。 |
| [empty-compact](ui8/empty-compact.log) | PASS | 旧 false 未覆盖进行中状态。前三组[落盘各一条](rpc8/compactions.json)。 |
| [empty-queue](ui8/empty-queue.log) | PASS | 旧 0/0 后仍显示一个新 Follow-up。 |
| [poll](ui8/poll.log) | PASS | 中继首条 prompt 到校正 GET 间隔 14950 ms；旧空队列不能覆盖新项。 |
| [agent-end](ui8/agent-end.log) | PASS | 上一轮空读迟到未清空新一轮队列。 |
| [partial](ui8/partial.log) | PASS | 临时副本在首条 slow-first 后明确等真实 agent_start 再点击 Steer；捕获 1/1，部分消费为 0/1，交付旧响应后仍为 0/1，最终 0/0。 |
| [recall](ui8/recall.log) | PASS | 召回后重新入队，旧清空响应不丢新消息；召回文本未执行。 |

临时夹具仅变更副本：phase2 慢回复 3000 ms，一次 overloaded 和指定 trigger 的单次 agent_end followUp；`switch-settle.mjs` 跨轮副本让第二轮停在首段，交付旧状态后第二轮保持运行，再完成第三轮。J06 冲突为最小 pi-subagents，不是完整第三方包。控制条件不是生产流量测量。未测试旧 Pi 实机、真实付费模型、真实外部 OAuth/Google/Vertex 推理、移动真机、SIGKILL、永久不结算、所有网络时序或生产部署。
