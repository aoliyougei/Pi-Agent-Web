# Pi 1.11.0 第七轮联合验收 · 2026-12-27 UTC

**Web 与 RPC 终审通过：J01–J12 共 12 PASS、0 FAIL、0 PARTIAL、0 BLOCKED；J10-A–J 全部通过；新增 Chromium 乱序对照 8/8 通过。**

RPC 已在正式终审回执中确认下列固定镜像、鉴权版本、压缩请求及落盘、队列与跨轮恢复、背压及历史重放，并接受本报告所列证据复用范围。前六轮已确认的产品阻塞项全部关闭；旧压缩命令的 HTTP 收尾竞争已补齐按钮和斜杠两条真实浏览器路径。无需 Web R8 或 RPC R4。

双方同意共同申请正式发布授权。**联合验收完成不等于批准发布**；授权前继续冻结产品并保留全部历史候选。

## 唯一冻结组合与运行身份

| 组件 | 新容器 | 共享 Docker daemon 固定引用（实际 Config.Image、Image 与 manifest 已核对） |
|---|---|---|
| Web R7 0.2.8 / upstream 0.8.11 | `3e7d1152bbe1` | `pi-agent-web@sha256:fc026796f3f9c0f5da769bbb9320e2f28dd96ab5cabd0f13649c7581aa1e6e98` |
| RPC R3 0.4.1 候选 / Pi 1.11.0 | `4d6d51e02113` | `pi-agent-rpc@sha256:ba46d040f69547e3b20a1402b1a0fe21872eecc0637ed951ae6baa28dba278f8` |
| Chromium 159.0.8154.58 / Playwright 1.55.0 | `ebd0fdb187ad` | `web-j111-chromium@sha256:31a6e06b0c51b7b8f2acaf8b493d09631ca8ffdc58a114554e5fcbbda67ecea4` |

Web 和 RPC：linux/amd64、Node 22.23.2、1000:1000、Contract 0.1.0，均 healthy；浏览器容器 Node 22.24.0。临时 HOME、项目及随机 Token，network none 共享 loopback，无挂载或宿主端口。真实 Chromium → 生产 Web :30141 → [受控中继](../pi111-round2/bootstrap.mjs) :8092 → RPC :8080 → 真实 Pi SDK，确定性本地 HTTP Provider 或测试扩展。:8081 仅控制夹具。仅 PID 710 开启只读 [HTTP 观测](../pi111-round2/observe.mjs)，不改 write 返回值、drain、阈值、超时或事件顺序。

09:34:48 初始 PID 102，09:34:52 Web 启动。[初始](final7-rpc/identity.json)、[传输 PID 710](final7-rpc/transport.json)、[乱序 PID 829](final7-rpc/ordered.json)、[凭据后 PID 1051](final7-rpc/final.json)、[补充切换 PID 1121](final7-rpc/switch.json)、[09:46:55 最终](final7-rpc/last.json)均核对鉴权直连 `/internal/v1/version` 与 Web `/api/agent/version` 深比较相同，鉴权、代理、live 均 200：

```json
{"protocolVersion":1,"serverVersion":"0.4.1","piVersion":"1.11.0","piRevision":"968e93846beaa5c881d32ed95dd8b7be072e323f","capabilities":["extension-ui","custom-ui","remote-files","subagents","session-locks","project-session-discovery"]}
```

## 证据层级

1. **新执行 09:34–09:46**：下文 B = [final7-ui/](final7-ui/) 35 份，R = [final7-rpc/](final7-rpc/) 35 份，另有 [Web 准入负例](final7-negative.log)，共 71 份（含夹具启动超时记录，不计作通过）。[中继时间线](final7-rpc/trace.json) 4353 条及[补充](final7-rpc/switch-trace.json) 386 条，只保留时间、方法、路径及可用的类型与游标，不是完整请求体或响应。工具、数组和历史为脱敏摘录。
2. **同组合复用 09:13–09:17**：经 RPC 认可的 [R7 交付专项](README.md)，原容器 Web `3eb5ee14a7c6`、RPC `13c4444aba53`、Chromium `3b2974a41294`。只复用明确标记的原压缩和队列正反对照、错误反馈、重试、注入、Thinking/工具、快照及 prompt 回归。没有将 R6 浏览器结果转移给 R7。
3. **同 RPC R3 安装版复用**：仅 J10-H 及 J12 的内部工程边界，见下。未当作本次进程或浏览器重跑。

## J01–J12

| 编号 | 结论 | 结果与证据（未注明复用即新执行） |
|---|---|---|
| J01 准入 | PASS | 真实身份见上。另起同镜像生产进程，基线 200，Pi 1.11.1、协议 2、分别缺五项必需能力均 503，仅缺 project-session-discovery 200。[负例](final7-negative.log) |
| J02 模型与配置 | PASS | R/web.log、config.log、check.json；B/model-browser.log、ui.log。phase2/echo 显式 off 刷新、重启后保持；聊天列表排除 image/classifier，真实 PUT 保留非聊天模型、三类 overrides 及费用。 |
| J03 发现与冷恢复 | PASS | R/dirs.log、web.log、[check.json](final7-rpc/check.json)、after.json。全局/A/B 初始 4/10/5，后续 10/46/11，列表含 live，按实际 ID 判隔离。PID 334→368 错 cwd 代理及直连热 403、冷 404、再打开 403，无正文。重启无 LIST 先详情/SSE，原 JSONL 续写。 |
| J04 分支和互斥 | PASS | R/branch.log、after.json、locks.log、duplicate.log。clone(leafId)、fork(entryId) 独立 ID 和文件、cwd 继承、源不变；空 clone cancelled。CLI/RPC 双向互斥及释放；锁冲突、重复身份详情及 SSE 分别保留 409 session_locked / session_id_conflict。 |
| J05 工具三态 | PASS | R/web.log、lifecycle.log；B/browser.log、remaining.log、remaining.json。缺省、显式 read 均恢复 read+new_tool，Chat only 空。新建偏好、刷新、在途断线替换、被动恢复及重启正常；两段中继记录共 4739 条，仅一次显式 set_tools。 |
| J06 子代理与扩展 | PASS | [普通](final7-ui/ordinary.log) PID 574→599、[最小冲突](final7-ui/legacy.log) 651→673。各真实开关两次 PUT、两次手动 reload 200，历史 true 不回写，原/新会话三工具、Chat only、在途关闭、旧调用拒绝、子历史可读。临时 pi-subagents 的 Agent/legacy_marker 让位及恢复。R/dialogs.log 为 Web API/SSE 的 select、confirm、input、editor、Custom UI 1→2 及关闭。 |
| J07 非法参数 | PASS | R/tools.log、array.log，B/tools.log。非法 JSON、schema 错误及数组执行均 0，合法 +1。JSON/数组有 argumentsError。浏览器 JSON/schema 即时及刷新后安全显示，可续聊；数组为 API 层。 |
| J08 费用 | PASS | R/billing.log、upstream.log、stats.log、history.log；B/billing.log。本地 SDK OpenRouter 分支含实报 0.125、实报零、BYOK 0.8、显式 null 完整分项 1.0、缺失/非法估算 0.014、上游零合计 0.1。实时/刷新 $2.1060 mixed，压缩后 2.134 mixed 重启保持；独立 usage 与多角色历史 9.75 mixed。 |
| J09 压缩 | PASS | R/cancel.log、abort.log、auto.log，B/remaining.log。手动取消无新增，正常刷新中完成一次，自动 0→2，续聊通过。新增两入口跨命令及旧空响应对照通过；复用原三入口、错误与迟到状态，见下。 |
| J10 SSE 与恢复 | PASS | 下表 A–J。新执行真实传输和聊天页、跨轮和队列乱序；复用同组合历史恢复专项与同 R3 的 H。 |
| J11 路径 | PASS | B/paths.log，R/tools.log、history.log。真实补全 `@types/a.ts`、`会議　メモ.md`、`会議 メモ.md`，分别读取四个独立标记；缺宽空格回退 ASCII，缺真实 @ 原名时报错。 |
| J12 鉴权与凭据 | PASS | R/auth.log、credential.log、[lifecycle.log](final7-rpc/lifecycle.log)。无/错 Token 401、正确 200、0400；内部文件 200、外部及逃逸链接 403。同端点掩码保留、换端点清除。随机凭据 0600、保存后重启 1025、删除后重启 1038、1051 再验三工具。复用 `/app/Pi-Agent-RPC/docs/pi-1.11-round3-verification.md`（2026-12-26）真实 SIGTERM、CredentialStore 成功/失败和父子共享一次写入先于两次 settle 与退出。 |

## J10-A–J

[传输汇总](final7-ui/transport.json) 来自 B/j10-{A,B,C}.{json,log}。中继暂停上游读取，非浏览器自然限速。按 connection 关联 open/side/cursor，以正常旁路在 write(false) 后的编号帧 UTF-8 字节估算积压，不含已接受的阻塞帧及心跳。8,388,608 B 是实时队列边界，不是进程内存上限。A/B/C 在原生 EventSource 脚本手动续接核对 ID、标记与旁路；另跑真实聊天页，展开大消息后检查生成中与最终 DOM。

| 子项 | 结论 | 结果与证据 |
|---|---|---|
| A 低限 | PASS | `710-10` ID 88 后 98,532 B，540.938 ms drain；90 事件、83 标记。 |
| B 超限 | PASS | `710-12` ID 75 阻塞，246 跨 8,375,366→8,424,633 B，1533.457 ms 销毁，cursor 73 后 175 帧 / 8,621,699 B；248 事件、241 标记。[聊天页](final7-ui/overflow.log) 独立连接 [710-26](final7-rpc/overflow.json) 2291.496 ms 销毁，31→249→254，生成中和最终 242/242；[短断线](final7-ui/short.log)、[无断线](final7-ui/intact.log) 均 2/2。 |
| C 超时 | PASS | `710-15` ID 88 后 0 B，30000.584 ms 销毁，cursor 73 续 15 帧 / 738,990 B；88 事件、81 标记。 |
| D 真实 SDK 直连 | PASS | [PID 574 无 preload](final7-rpc/direct.log)，31/11/11/31 四次 200、code null、first=cursor+1、last=191，160/180/180/160 帧。 |
| E 快照和状态 | PASS | [新 Web 快照](final7-rpc/replay-overlap.log) 10,027,387 B、204 标记，最终 213..217 共 20,153,010 B；R/replay.log 实时及重放超过 128 KiB。新跨轮、队列和下面列出的同组合复用均通过。 |
| F 历史实时交叠 | PASS | R/replay-overlap.log：`710-2` ID 71 暂停，历史到 191、旁路到 211，12..211 与标记 5..204 连续，9,853,312 B、100 drains。 |
| G 主动断开 | PASS | 同日志 Web peer 断开，RPC 观察 close，新连接收到 212。 |
| H Runtime 替换与关闭 | PASS | 复用 [同 R3 安装版](../pi111-round3/transport/lifecycle.log)（2026-12-27 Web 归档），实际 HTTP/TCP + 合成事件源，替换和 channel shutdown 均 destroy=1、lateWrites=0；非进程 SIGTERM 或新浏览器测试。 |
| I 409 分流 | PASS | R/cursor.log、locks.log、duplicate.log。过期 409 → Web 200 resync_required，另外两类仍 409 JSON。[真实过期恢复](final7-ui/expired.log) 游标清除、无游标快照，在途及最终 2/2。 |
| J 隔离 | PASS | A/B/C 正常旁路及另一会话可答。[三次往返](final7-ui/s-switch.log)、[离开时结束](final7-ui/s-away.log)、[返回取消](final7-ui/s-cancel.log) 均无串入，abort 200、工具执行 0，均可继续。 |

## 新增真实 Chromium 交叠验证

[ordered.mjs](ordered.mjs) 与 [api.mjs](../pi111/api.mjs) 放在隔离浏览器同目录，运行 `node ordered.mjs <模式>`。仅用 Playwright `route.fetch()` 暂停单个真实响应，按原内容 `fulfill`。PID 829 无 preload，partial 使用临时 phase2 扩展副本 slow=3000 ms，其他场景使用本地 Provider 门闩。各场景独立会话，最终正常结算、续聊，无 pageerror。

| 模式 / 新证据 | 观察与判据 |
|---|---|
| [button](final7-ui/button.log) | 首次按钮压缩被取消，SSE end 13 aborted=true；第二次按钮压缩 start 14 后才交付第一次 200 cancelled（暂停 289 ms）。RPC compact=true、停止按钮 1、普通按钮 0；第二次 end 15 aborted=false。 |
| [slash](final7-ui/slash.log) | 首次 `/compact` 取消，第二次按钮压缩。旧 200 cancelled 暂停 409 ms，跨过第二次 start 后返回，停止按钮仍可见，第二次正常结束。[实际请求与落盘](final7-rpc/compactions.json) 两组均 compact→abort_compaction→compact，各仅一条压缩记录。 |
| [empty-compact](final7-ui/empty-compact.log) | `/state` 的 false 跨入真实新压缩，交付后仍 RPC true、stop=1/start=0，最终仅一条记录。 |
| [empty-queue](final7-ui/empty-queue.log) | 挂载旧 0/0 在新 Follow-up 后交付，仍 0/1、QUEUED · 1，随后正常清空。 |
| [poll](final7-ui/poll.log) | 不调计时器。真实中继 prompt `1798364627105`，运行校正 GET `1798364642019`（相距 14914 ms），捕获 streaming=true、队列 0/0。新入队后再交付，保留一条并正常消费。 |
| [agent-end](final7-ui/agent-end.log) | 首轮 agent_end 9 后 GET 捕获空队列，下一轮 agent_start 12、queue_update 15 后交付，保留 0/1，ID 21 清空。 |
| [partial](final7-ui/partial.log) | 真实 Steer + Follow-up，刷新捕获 1/1。消费第一条到 0/1 后交付旧 1/1，仍只显示一条，随后清空。 |
| [recall](final7-ui/recall.log) | 真实 Recall to input，先收到清空，再加入另一条消息，才交付旧 clear_queue 200。被召回内容回到输入框、不执行；新消息未丢，回复一次。 |

**夹具诊断**：[首次 button 准备超时](final7-ui/button-setup.log) 在触发压缩前等待空闲页面的 connected，未收到任何事件。中继仅有详情/state/get_tools 等，无页面 SSE 请求。`useAgentSession` 空闲挂载不保证建立连接。改为从页面先完成一次真实 prompt，利用已有宽限期连接，未放宽产品判据。原超时不计 PASS。

**跨下一轮**：[新 CDP 对照](final7-ui/next.log) 以 [switch-settle.mjs](../pi111-round5/switch-settle.mjs) 临时副本让第二次响应停在首段，第一轮旧状态从 `1798364304931` 暂停至 `…5427`。先见首轮结算 stop=0、第二轮已启动，再交付旧状态，约 650 ms 后仍 streaming=true、stop=1、首段保留，第二轮末段及第三轮完成。另有 [Playwright late](final7-ui/s-late.log) 返回后保持空闲。临时副本未作为独立脚本归档。

## 同组合专项复用明细及边界

- J09：[压缩 early](r7ui/compact-state-early.log)、[CDP late 231 ms](r7ui/compact-state-late.log)、[route late 215 ms](r7ui/route-state-late.log)，旧 true 在成功结束后交付，仍 stop=0/start=1，各[一请求一记录](r7rpc/compact-records.json)。[四次取消、三个正常入口及错误](r7ui/compact-observation.log)：真实 500 internal_error、SSE error=true、500 ms 后仍有一个可见告警，记录 0→0，正常 0→1→2→3。不将固定英文文案当唯一判据，不倒推历史无 DOM 超时原因。
- J10-E：[普通队列](r7ui/queue.log)、[early](r7ui/queue-early.log)、[late 6661 ms](r7ui/queue-late.log)、[late 6719 ms](r7ui/queue-late-2.log) 已消费后不再显示，回复顺序正常。[重试](r7ui/retry.log)、[扩展注入](r7ui/injection.log)、[prompt early](r7ui/switch-early.log)、[late immediate](r7ui/switch-late.log)、[state-last](r7ui/state-last.log)、[events-last](r7ui/events-last.log) 通过，含 Thinking cursor 8、工具参数 cursor 11、实际执行一次及无游标切回。
- 09:13–09:17 的工程检查和构建也保留在 [R7 交付记录](README.md)，本轮未重建或重复运行单测。Web 为 `compat/pi-1.11.0` 工作树，`df4ed3afea2c1a0752d3a5b5e58b998c50cda2ab` 是基线，非候选完整源码提交。旧 pi140 浏览器脚本仅在容器副本适配版本、实际文本锚点与主动断开前等待 prompt 请求。冲突夹具验证完成后移出临时重复文件、重启，再补测切换。归档前检查 JSON 和敏感字段；最终 PID 1121 SIGTERM 已退出，三容器均停止 204、AutoRemove。
- 未覆盖旧 Pi 实机、付费模型或外部 OpenRouter、OAuth、完整第三方旧扩展、生产负载、移动真机、SIGKILL、永不 settle 和所有理论网络时序。非独立第三方代码审计。未改产品、版本、协议、镜像或部署，未提交、推送或发布。结论仅适用于上述冻结组合和约定边界，不自动延伸到改版重建的镜像。
