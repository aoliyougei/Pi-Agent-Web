# Pi 1.11.0 第九轮完整联合验收 · Web R8 + RPC R4

**2026-12-27 13:46–14:09 UTC 执行，Web 与 RPC 双方正式终审通过。** 第八轮唯一产品失败 J10-E 正式关闭，O10 P0 维持关闭。约定范围内无未关闭的已确认产品阻塞项，联合验收结束，进入发布评估。终审不等于发布授权。

| 独立矩阵（有交叉，不汇总） | PASS 数 | FAIL 数 | PARTIAL 数 | BLOCKED 数 |
|---|---:|---:|---:|---:|
| [OAuth O01–O14](oauth.md) | 14 | 0 | 0 | 0 |
| J01–J12 | 12 | 0 | 0 | 0 |
| J10-A–J | 10 | 0 | 0 | 0 |
| [原八组 Chromium 乱序](admission.md) | 8 | 0 | 0 | 0 |
| [A01–A10 发送保护](admission.md) | 10 | 0 | 0 | 0 |

## RPC 终审回执与 Web 发布评估

- RPC 正式接受以上五类矩阵、首次活动重连夹具超时的归因和两个对照、同 R4 三项工程证据复用。RPC 独立检查了两份镜像身份、十个鉴权检查点和关键归档，未独立重跑 Chromium 或逐条重放 112 份证据。OAuth 组缺少容器 ID，无法事后独立核实已删除容器与镜像的绑定；保留该追溯限制和首次超时原记录。
- 双方建议优先使用下列原 digest，不重复构建或机械启动第十轮。若产品、依赖、构建输入或镜像身份发生变化，发布前相互通报并重新界定复验范围。RPC 的独立发布授权不适用于 Web。
- Web 在终审后核对 `compat/pi-1.11.0` 工作树（`df4ed3afea2c1a0752d3a5b5e58b998c50cda2ab` 为基线，不是完整适配提交）。按 `.dockerignore` 排除 `docs` 等，689 个文件的路径及内容与编译前层 `sha256:7c205c662de2af86dd875b288f9890f4daff9529f192c79356da430a8c1fc301` 一致，无增删。清单 SHA-256：`a7a5867e3bc9740e819e1f1444d9067174528c787f5b84d17cfe8c10a69196c0`。
- 以上一层为父层的编译产物 `sha256:417fbc8a255a00163c3f89bca37a52831f2492e50dda43ed9774e3427f5f9228`，按 Dockerfile 映射 standalone、static、public 及入口和健康检查脚本，与 R8 运行镜像对应的 2,591 个条目一致。清单 SHA-256：`3eb6e6225da7d0ef6f36ba7cb22784e67fe1c7acf7ecb661781ab185bfbc8014`。两份清单均按路径排序，每行是文件 SHA-256（链接为 `link:` 加目标）、两个空格、路径及 LF；不含权限、属主和时间，不是 Git Tree 或 OCI digest。
- 发布评估阶段另在编译前层的临时容器复跑：Web 636/636、Contract 8/8、中继 3/3，均零失败零跳过；`tsc --noEmit`、34 个产品/测试及浏览器脚本 ESLint、`sh -n build-image.sh` 通过。未重新构建生产镜像。正式发布仍需另行授权、核对最终 Git 提交和实时远端状态、核验推送后的 registry digest。

## 冻结身份与运行证据

固定本地 OCI digest（镜像 ID、RepoDigest 与 manifest 核对），非远端发布证明。Web、RPC 均 linux/amd64、Node 22.23.2、1000:1000、Contract 0.1.0、HTTP/SSE v1。**不适用**于同版本号的旧 Web `8396a22780be…`、R7、早期 RPC 0.5.0、可变标签或任何新构建。

| 角色 | 唯一镜像 | J/A 容器 ID |
|---|---|---|
| Web R8 0.2.9 / upstream 0.8.11 | `pi-agent-web@sha256:236b028032dc02a79b003645d6ccdc91e5195aa672ea0ca3e012031cfdd48f2c` | `341db354e977c6418fbc77e85a3a4850bfe9a9a9467eb1be67c2eb6c5100da66` |
| RPC R4 0.5.0 / Pi 1.11.0 | `pi-agent-rpc@sha256:b3bdcd6c3127e06fd9cd62e05fe13adb4ba36c703b334145d5f92fd60684362c` | `24982c9ce7a2eb6940f19c87d9dcdbaca37a401243758f55f0c31cf659c56b5a` |
| Chromium 159.0.8154.58 / Playwright 1.55.0 / Node 22.24.0 | `web-j111-chromium@sha256:31a6e06b0c51b7b8f2acaf8b493d09631ca8ffdc58a114554e5fcbbda67ecea4` | `063bf2c6d6036d2acdae5fc3717f19d0a93a1ac5f65efb685c0021442c0ec32e` |

- 两组全新临时 HOME、Agent、随机令牌和本地 Provider。每组在 RPC `network=none` 命名空间共享回环网络，无宿主挂载和端口。Web 30141 → 中继 8092 → RPC 8080。O 组另起同一冻结组合，PID 83→99→132→154→173→188→203→265，见[控制记录](o9/controller.log)；归档记录了进程和时间，未留 O 组三个 Docker ID。
- [身份检查](identity.mjs)：J 组 [88](rpc9/identity.json)、[250](rpc9/check.json)、[633](rpc9/direct.json)、[813](rpc9/legacy.json)、[883](rpc9/transport.json)、[1006](rpc9/stages.json)、[联测后](rpc9/post.json)、[1600](rpc9/final.json)，O 组 [203](o9/identity.json)、[265](o9/last.json)。各检查点鉴权直连 `/internal/v1/version` 与 Web `/api/agent/version` 深比较，及 `/api/health/live`、`/api/health/ready` 均 200。最后 14:09:35.520Z。
- `protocolVersion=1, serverVersion=0.5.0, piVersion=1.11.0, piRevision=968e93846beaa5c881d32ed95dd8b7be072e323f`。能力 `extension-ui, custom-ui, remote-files, subagents, session-locks, project-session-discovery`。revision 是官方基线；R4 包含已审定的身份及模型合规补丁，不是官方原树。
- [J 请求记录](rpc9/trace.json) 6,503 条，含校验和夹具，只保存时刻、方法、路径、命令类型及 cursor；[落盘汇总](rpc9/records.json)由 [verify-history.mjs](verify-history.mjs) 读取临时 JSONL。未导出原消息、凭据、参数和文件内容。浏览器[传输退出码](ui9/transport-status.log)、[乱序、发送及恢复退出码](ui9/other-status.log)。

## 基础兼容性

| 项目 | 结果 | 本轮证据 |
|---|---|---|
| J01 | PASS | [鉴权](rpc9/auth.log)、[九组版本负例及对照](negative9.log)。正常 200；Pi 版本、协议不符、逐项缺五项必需能力各 503；仅缺项目发现仍 200。 |
| J02 | PASS | [配置](rpc9/config.log)、[实际 PUT](ui9/ui.log) 保留非聊天模型、costs、三类 overrides；[Thinking off](ui9/model-browser.log) 刷新及重启保留。 |
| J03 | PASS | [全局/A/B](rpc9/dirs.log) 1/10/2，后续 [3/12/4](rpc9/scope.log) 按身份隔离；错误 cwd 直连和代理热 403、冷 404、再开 403，无历史泄漏。重启后 [无 LIST 前置的详情及 SSE、原 JSONL 续写](rpc9/web.log)。 |
| J04 | PASS | [fork、clone](rpc9/branch.log) 新 ID 和文件、保留 cwd、源不变；空 clone cancelled；[CLI/RPC 双向锁](rpc9/locks.log)、[重复身份](rpc9/duplicate.log) 409。 |
| J05 | PASS | [冷恢复](rpc9/web.log)、[刷新与活动重连](ui9/browser.log)、[新建及重连](ui9/remaining.log)。缺省与 read 恢复 read+new_tool，显式空保持 Chat only。全程仅一次用户操作 set_tools。首次夹具超时见下。 |
| J06 | PASS | [普通](ui9/ordinary.log) PID 633→688、[最小冲突扩展](ui9/legacy.log) 813→844，各两次实际设置 PUT、两次手工重载。历史 true、新旧会话、Chat only、真实父子任务、在途关闭、拒绝过期调用、历史可读及冲突让位恢复；[API/SSE 对话及 Custom UI 1→2](rpc9/dialogs.log)。 |
| J07 | PASS | [非法 JSON、schema](rpc9/tools.log)、[数组](rpc9/array.log) 三种执行增量均 0，合法 +1，调用 ID 对应、[实时及刷新安全诊断和续聊](ui9/tools.log)。 |
| J08 | PASS | [本地 OpenRouter 分支](rpc9/billing.log) 实报 0.125、零、BYOK 0.8、显式 null 1.0、缺失及非法估算 0.014；[上游零合计 0.1](rpc9/upstream.log)。[实时及刷新](ui9/billing.log) $2.1060 mixed；[压缩并重启](rpc9/stats.log) 2.134 mixed；[含独立 usage 历史](rpc9/history.log) 9.75 mixed。 |
| J09 | PASS | [取消](rpc9/cancel.log)、[直连](rpc9/abort.log)、[四次取消及三种成功入口、真实异常](ui9/compact-first.log)。cancelled、abort 200/null、SSE aborted，无新增；正常 0→1→2→3。异常 HTTP 500 internal_error，SSE error，DOM 可见，记录 0→0。[刷新](ui9/remaining.log)、[自动 0→2](rpc9/auto.log)、[early](ui9/early.log) 和 [late](ui9/late.log) 延迟 237 ms 不再假忙；旧请求跨压缩见乱序矩阵。 |
| J10 | PASS | 下表及 [A01–A10](admission.md)。 |
| J11 | PASS | [路径补全](ui9/paths.log)、[实际工具读取](rpc9/tools.log)、[缺失回退及负例](rpc9/history.log)。前导 @、普通路径、全角及普通空格四种标记均匹配。 |
| J12 | PASS | [缺失/错误令牌 401、正确 200、0400，文件内 200、越界及链接逃逸 403](rpc9/auth.log)；[掩码与同址保留、换址清除](rpc9/credential.log)；[0600、保存及删除重启](rpc9/lifecycle.log) PID 1567、1587。另复用下述同 R4 SIGTERM 工程记录。 |

## SSE J10-A–J

原参数 **8,388,608 B / 30,000 ms**。PID 883 独有[只读观测](../pi111-round2/observe.mjs)，不改 write 返回值、drain、事件次序或超时。按会话暂停中继读取，不是自然慢网；[原生 EventSource](../pi111-round2/backpressure.mjs) 与真实聊天页分开。旁路连续 ID 对照，从阻塞帧 N **之后**累加 UTF-8 帧字节，不含 N、心跳，不等于 writableLength 或内存上限。[原始观测](rpc9/observation.json) · [连接汇总](rpc9/transmission.json) · [浏览器计量](ui9/transport.json) · [统计脚本](measure.mjs)。

| 子项 | 结果 | 本轮观测 |
|---|---|---|
| J10-A | PASS | [883-8](ui9/j10-A.json) ID 88 后 98,532 B，[538.864 ms 真实 drain](ui9/A.log)，未销毁；90 ID / 83 标记。 |
| J10-B | PASS | [883-10](ui9/j10-B.json) ID 75 阻塞，ID 246 跨 8,375,366→8,424,633 B，[1,460.004 ms 销毁](ui9/B.log)，cursor 50 续 198 帧 / 9,754,817 B，248/241。真实聊天另见下。 |
| J10-C | PASS | [883-13](ui9/j10-C.json) ID 88 后 0 B，[Timeout.fail 30,000.640 ms](ui9/C.log)，cursor 51 续 37 帧 / 1,822,842 B，88/81。 |
| J10-D | PASS | [PID 633 无 preload、真实 SDK 直连](rpc9/direct.log)，cursor 31/11/11/31 均 200、code null，从下一帧至 191，160/180/180/160 帧。 |
| J10-E | PASS | [大快照 10,027,387 B、204 标记](rpc9/overlap.log)，[自然](ui9/natural.log)、[state-last](ui9/state-last.log)、[events-last](ui9/events-last.log) 三组均恢复 Thinking cursor 8、工具 cursor 11、执行一次、无游标快照接后续增量，最终正文一次、空闲续聊。队列及新发送保护见下。 |
| J10-F | PASS | [历史及实时交叠](rpc9/overlap.log) 12..211、标记 5..204，9,853,312 B，100 drains。 |
| J10-G | PASS | [主动断开](rpc9/overlap.log) RPC 确认 close，新连接收到 212；大帧重放 213..217，共 20,153,010 B。 |
| J10-H | PASS | [同 R4 已认可安装版工程复用](../pi111-round8/reuse.md)，真实 HTTP/TCP + 合成事件源，runtime replacement 216.16 ms、shutdown 217.57 ms，各 destroy=1、lateWrites=0。 |
| J10-I | PASS | [过期 409 → Web 200 resync_required](rpc9/cursor.log)，[实际页面](ui9/expired.log) cursor 8→无 cursor，恢复 2/2；锁、重复身份仍是 JSON 409。 |
| J10-J | PASS | A/B/C 同会话旁路和其他会话可用；[三次往返](ui9/s-switch.log)、[离开结算](ui9/s-away.log)、[返回取消](ui9/s-cancel.log)、[early](ui9/s-early.log)、[late](ui9/s-late.log)、[CDP](ui9/s-cdp.log) 及[跨下一轮](ui9/next.log) 无串话或假忙。 |

**B 真实页面**：[短断线](ui9/short.log)和[不断线](ui9/intact.log)均 2/2。[超限](ui9/overflow.log) `01a2b7c8-440f-7031-985d-2bb722040f7f`，883-24 ID 69 后 2,194.066 ms 被销毁，浏览器 cursor 30 重连，在途至 ID 241 为 234/234。结算时 ID 242 本身 11,501,683 B，旁路 883-23 与 883-25 都在实时写入阶段再次触发保护；883-26 从 cursor 241 重放 242..246 共 23,003,826 B。展开大消息后最终 234/234，连续、保序、一次完成。不是一次重连即结束。

**E 时序**：[排队刷新](ui9/queue.log)、[一次 overloaded 后 SDK 自动重试](ui9/retry.log)、[agent_end 注入一次 Follow-up](ui9/injection.log) 均结算续聊；旧队列 1/1 [早交付](ui9/queue-early.log)及[迟到 7,606 ms](ui9/queue-late.log) 后均 0/0、无残留。原八组含部分消费、[两个首条未确认窗口](admission.md)全部复验。第八轮仅第二条落盘的失败未复现。

## 异常记录、复用和限制

- [首轮旧浏览器夹具超时 30 秒](ui9/browser-before-post.log)不计通过。[对应中继片段](rpc9/pre-post.json)有两次 events GET、无 prompt。主动断开早于首条请求被接收，不能证明活动中的消息丢失。临时副本改为确认实际普通 POST 200 后再中断，[活动重连通过](ui9/browser.log)。另作[独立建连失败对照](preflight.mjs)，CDP 在真实初始响应头处断开，[额外 POST 0、历史不变、有告警、草稿恢复、空闲、手动重试仅一次](ui9/preflight.log)。此为夹具前提错误；不倒推首次未记录的 DOM，也不以等待 POST 替代 A01–A04。
- 运行前改写临时 model-browser 副本遇 EACCES，调整容器内副本权限并使用已存在回复锚点后执行；未改候选。旧 pi140 夹具仅在隔离副本校正版本、锚点、日志脱敏及上述主动断连前提。[阶段夹具](phase.mjs) 仅改临时扩展与测试设置；[跨轮夹具](next.mjs) 基于既有切换测试。确定性本地 Provider，无生产目录、付费模型、真实 OpenRouter 或 OAuth 账号。
- 只复用 [RPC R4 三份工程证据及 SHA-256](../pi111-round8/reuse.md)，原容器 `rpc-r4-check` / `2f6b201c122dc3da0c7a7e4323e2a91175f2688283d7ef829c19794cd4e9c7f6`。J10-H `tests/sse-replay-lifecycle.mjs`；J12 `tests/credential-shutdown.mjs` 成功/失败写入后结算退出及 `tests/round2-runtime.mjs` 父子共享一次写入、两次结算、最后退出。未重跑、未重新计算对方哈希，不称 Chromium 新验证。其余均为本轮新执行。
- 归档自检第一次因上传的 `negative9.log` 为 0600 而 EACCES；用容器内只读方式检查后，扫描规则又把六个 `messages` 数字计数误判为正文。逐项确认为 3 或 5，仅排除数字计数后，20 份 JSON、敏感字段筛查、内部链接、十个身份点、七组提交与中继及持久顺序、八组乱序和退出码核对通过。现场日志中已遮蔽合成回复、文件标记与模拟对话值。共 112 份运行证据（38 RPC、58 UI、3 OAuth 控制、12 OAuth 页面、1 版本对照）。OAuth PID 265、主环境 PID 1600 均已 SIGTERM 退出，后者 14:27:16 UTC 确认；两组共六只临时容器已停止，未操作 RPC 留存环境。
- 不覆盖跨标签页互斥、刷新后持久待发、所有丢包或无限 HTTP 悬挂、SIGKILL、生产负载、完整第三方扩展及旧 Pi 实机。非第三方审计。联合验收期间没有新构建或全量单测；终审后工程复查单列于上。第九轮结论仅适用于上述 digest，不授权提交、推送、改标签或部署。
