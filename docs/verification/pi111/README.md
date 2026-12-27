# Pi 1.11.0 联合验收 · 2026-12-26 第一轮

**未通过：8 PASS、2 FAIL、2 PARTIAL、0 BLOCKED。** J06、J09 请 RPC 复核；J10、J12 仍有专项覆盖缺口。本报告只适用于以下两份本地候选，不是发布批准。Web 分支 `compat/pi-1.11.0`，基线 `df4ed3a` 加未提交适配，详见[单端记录](../../pi-111-compatibility.md)。没有修改 Web/RPC 产品、SDK 或候选镜像。

## 实际运行身份与边界

Docker inspect 的 Config.Image、Image 和 manifest digest 一致，linux/amd64，Node 22.23.2。复核时均 healthy。

- `cb7215f63601`：`pi-agent-web@sha256:e0c04aea6c4d52f9f36bffc522e8b046e5ddef8eed48005d0c71479cb3000952`；Web 0.2.8 / upstream 0.8.11 / contract 0.1.0，1000:1000，`NODE_ENV=production node server.js`。忽略继承的 release-ready 标签。
- `ccea9b19ed9d`：`pi-agent-rpc@sha256:ae7629bcf038ced2138a9d76dab152ff53f05a95439d885d159bcda39f338d04`；开发态 server 0.4.1，node 用户，实际启动 `pi-agent-rpc`，重启为 SIGTERM、等待进程退出、原目录启动新 PID、鉴权探活，不是重建容器。
- `44867dc2357f`：Chromium 159.0.8154.58 / Playwright 1.55.0。RPC 网络 none，另两容器共用该网络命名空间，无宿主端口、挂载或外网。随机 32 字节 Token 通过一次性回环交接，两侧文件 0400。临时 HOME、Agent、项目 A/B、全局 JSONL。本地 HTTP 8083、8089；无付费请求或真实 OpenRouter。三台 AutoRemove 测试容器均已停止（204）。

直接鉴权 `GET /internal/v1/version` 与 Web `GET /api/agent/version` 深比较一致：

```json
{"protocolVersion":1,"serverVersion":"0.4.1","piVersion":"1.11.0","piRevision":"968e93846beaa5c881d32ed95dd8b7be072e323f","capabilities":["extension-ui","custom-ui","remote-files","subagents","session-locks","project-session-discovery"]}
```

## 逐项结果

R = [rpc-evidence.json](rpc-evidence.json)，B = [browser-evidence.json](browser-evidence.json)，冒号后为字段名。R 包括经生产 Web :30141 → 仅记录请求元数据并透传鉴权的 :8081 → RPC :8080 → SDK，以及独立直连和合成专项；下表分别注明。B 为真实 Chromium，无 Playwright HTTP 拦截。证据按白名单摘录而非全量日志；时间线为容器时钟毫秒，省略 Token、密钥、请求正文和原始存储。

| 编号 | 判定 | 实测层级、证据与限制 |
|---|---|---|
| J01 | PASS | 直连与 Web 正例 R:version、auth.1。另起同镜像 Web 进程，经回环夹具只改真实版本响应：1.11.1、协议 2、逐一缺五项必需能力均 503；缺可选发现能力 200。[反例日志](negative.log)。准入成功不证明能力功能可用。 |
| J02 | PASS | R:web、config.2、dirs.3、dialogs.1；B:model2.log、config.log。phase2/echo 切 medium/off/high；浏览器选 off 并刷新，后续重启仍为 off。joint/echo 不支持推理，有效值 off。真实聊天列表排除 image/classifier；浏览器改 URL 与聊天模型名后完整 PUT，重新 GET 深比较两类非聊天模型（含费用）及三类 overrides。拒绝切换等模拟场景不计入本轮。 |
| J03 | PASS | R:web、dirs.3、crossDirectory。经 Web 全局/A/B 分别 1/16/2，按 ID 核对全局可见、项目互不可见；用 B 请求 A 的项目会话 404。重启 1215→1237 后先 detail、state、prompt，无 LIST，同一项目 JSONL 新增内容。R:dirs.3 的 `sessions` 是单条详情的路由摘要。首轮另测冷 SSE。B:checks 验证实际新建；未把浏览器自动 LIST 说成无缓存证据。 |
| J04 | PASS | R:branch.2、emptyClone、locks.2、duplicate.2。Web 命令 clone(leafId)/fork(entryId) 返回不同新 ID、同 cwd、项目独立文件；子会话追加不改原文件。空 clone cancelled=true。镜像内 CLI/RPC 双向互斥；CLI 拒绝退出 1，Web POST 与 SSE 409 session_locked，释放后恢复。重复 ID 详情和 SSE 409 session_id_conflict。未注入底层 import/开文件瞬间竞态。 |
| J05 | PASS | R:web；B:checks、ui.log、remaining.log；[重启复查](lifecycle.log)。历史缺省、显式 read、显式 [] 分别恢复 read+new_tool、read+new_tool、[]，旧移除/非活动工具未误启。反向本地偏好、刷新、活动重连未隐式 set_tools；新建遵循偏好。 |
| J06 | **FAIL** | R:dialogs.1、sub.2；B:ui.log；[重启复查](lifecycle.log)。浏览器主动改 Chat only 并持久化；经 Web SSE/命令完成四类对话框、notify 和 Custom UI revision 1→2→closed。非 Chat only 启用内置子代理后未注册 Agent，真实 HTTP 工具请求返回错误，未创建子会话。扩展对话框按协议交互，非鼠标逐项点击。 |
| J07 | PASS | R:tools.3、array.2；B:tools.log。原始分片 HTTP 不完整 JSON、非对象数组和合法 JSON/schema 不符，关联 toolResult.isError=true，执行计数增量均 0；前两者有 argumentsError，schema 不强求。合法对照 +1。浏览器观察解析/校验两类实时 SSE、刷新、安全文本和续聊；数组仅经 Web API。 |
| J08 | PASS | R:billing.2、stats.1、history.1；B:billing.log；[上游边界](upstream.log)。SDK 原生 openrouter 分支、JSONL、详情和 get_session_stats、实时与刷新 UI，详见下文。独立 usage 和其他历史角色另用存储夹具，不冒充原生解析。 |
| J09 | **FAIL** | R:web、auto.2、cancel.2、abort.1；B:checks、abort2.log。手动门闩中刷新，isCompacting=true，单次请求、单条记录、收到结束、可续写。极小余量触发自动压缩 0→2、空闲及续写。主动取消无新记录且可继续，但原请求 500，浏览器错误提示。 |
| J10 | **PARTIAL** | R:web、replay.1、cursor.1、locks.2、duplicate.2、pressure.1；B:remaining.log。真实浏览器主动断开 EventSource 后重连；真实 Web 大帧 >128 KiB，1–13 有序，cursor=1 后精确重放 2–13，末尾 agent_end→agent_settled→prompt_done。1005 次改名后直连 409 resync_required，Web 转 200 SSE 控制事件，其余 409 不转换。安装版 writer + 合成 runtime/响应双 drain、超 8 MiB 断开后从 100 续到 101、30.51 秒检查已销毁；**未在真实浏览器至 RPC 的慢连接上强制触发队列/超时**，中继不模拟网络背压。 |
| J11 | PASS | B:path2；R:tools.3、history.1。浏览器真实补全 `@types/a.ts`、两种空格文件名，保留原始前导 @、U+3000 和普通空格。独立原始 HTTP 工具调用同时存在的四个文件，返回 AT/PLAIN/WIDE/ASCII 各自标记。缺原始全角空格文件时回退 ASCII；缺 @ 原名时 ENOENT。两段独立验证，不宣称模型自主从文本推导路径。 |
| J12 | **PARTIAL** | R:auth.1、credential.2；[凭据生命周期](lifecycle.log) 前五行。直连无/错 Token 401，正确 200。经 Web 目录内读取 200，目录外及逃逸符号链接 403。配置凭据脱敏、同端点保留、换端点清除。临时随机 API key 经 Web 保存→重启→掩码及 0600 持久化→删除→重启确认。**未人为阻塞共享 runtime 的在途凭据写入验证退出等待**；RPC 单测不替代该场景，未使用真实 OAuth。 |

## 请 RPC 复核的两个问题

### J06：设置写入成功，但运行时未启用

1. Web `PUT /api/subagents/settings {"enabled":true}`，GET 回读 true，真实重启后仍 true。以普通工具集新建非 Chat only，执行 reload，再查 get_tools。
2. 直连 RPC 200，包含 read、扩展 meter/new_tool 等，**不含** Agent/get_subagent_result/steer_subagent。HTTP Provider 返回合法 Agent 调用 `tc-sub`，结果 `Tool Agent not found`。重启复现见 [lifecycle.log](lifecycle.log)，执行脚本 [extra.mjs](extra.mjs) `sub`、[lifecycle.mjs](lifecycle.mjs) 末段断言预期在本候选失败。已恢复原测试开关。
3. 只读核对运行镜像 `dist/dependencies/subagent-settings.js` 导出的 `isBuiltInSubagentsEnabled()` 为 `return false;`；独立仓库对应 `packages/pi-web-agent-server/src/dependencies/subagent-settings.ts:35`。Web 仓库旧副本也存在相同行为，**不能据此认定为 Pi 1.11.0 新回归**。请确认是既有禁用策略还是候选缺陷；若有意禁用，请说明能力对应的可执行入口和验收夹具，协调设置页行为；不要直接移除 required capability。

### J09：同一次主动取消，HTTP 与 SSE 语义不一致

1. `joint/echo` 会话关闭自动压缩，预热三轮，门闩阻塞 HTTP 响应；手动 `compact`，确认等待数 >0、`isCompacting=true`，发送 `abort_compaction`。见 [runtime.mjs](runtime.mjs) `cancel`、[ui.mjs](ui.mjs) `abort` 和 [extra.mjs](extra.mjs) `abort`。
2. 浏览器经 Web 返回 `abort_compaction 200`、原 `compact 500`，页面显示 `Internal error`，能继续发送。R:timeline 记录一次浏览器请求对 `1798287223047 → 1798287223264`。直连绕过 Web 仍为 `500 internal_error`，`requestId=unknown`。另开 Web SSE 并直连发命令复核，脱敏摘录如下（与 B:abort2.log 非同一轮）：

```text
1798287804333 gated isCompacting=true
1798287804370 abort_compaction 200
1798287804373 compact 500 internal_error
SSE connected → compaction_start(reason=manual) → compaction_end(reason=manual,aborted=true)
```

3. SDK 源码有 `Compaction cancelled` 抛错路径；RPC `runtime/session-runtime.ts` 的 compact 调用进入 `inner.compact`，Web `hooks/useAgentSession.ts` 的请求 catch 显示错误。已定位 500 在直接 RPC 即出现，**未取得服务端异常栈**。请 RPC 复核取消映射并协调稳定的 v1 可识别结果；Web 不应无条件吞掉 500。重验主动取消、真实失败、刷新中取消、无重复落盘及续写。

## 费用核对

`provider=openrouter`，`api=openai-completions`，仅回环 URL。R:billing.2 的 request.accounting 是 Provider 发出的原始计费字段，cost 是 SDK 经 RPC 投影的 usage.cost，pair 是两条统计核对结果。普通 0.125、零 0 均为实报；BYOK 自身 0.1 + 上游总额 0.7 = 0.8，不重复加分项。上游显式 null 且 0.6/0.3 齐全为 1.0；缺总额、分项不全、负数或非法类型均保留估算 0.014。上游总额为 0 时仍用总额，合计实报 0.1。浏览器追加一条后混合 2.1060，刷新一致；实际压缩增加 0.028 后 2.134，重启不变。独立历史样本 0 + 0.75 usage + 4 toolResult + 3 branch_summary + 2 compaction = 9.75 mixed，可见消息仅 3 条。

## 重验说明与夹具修正

仅用于隔离一次性容器。将 Web `scripts/` 的内容和本目录脚本放在 RPC `/tmp/joint/`，`node setup.mjs` 生成临时脚本，保持 `node run.mjs` 运行。Web 通过 8086 一次性交接到 0400 文件，`PI_AGENT_RPC_URL=http://127.0.0.1:8081`，生产端口 30141。浏览器容器见 [Dockerfile](browser/Dockerfile)。不复制真实配置或使用真实凭据。脚本是分阶段探针，并非可任意顺序执行的套件。

- 先运行生成的 `web.mjs`，再在浏览器容器运行 `remaining.mjs`、`browser.mjs`；后者文本锚点依赖前者续写。`negative.mjs` 在 Web 容器运行。`probe.mjs config` 先写完整合法字段（初版缺 cacheRead/cacheWrite/contextWindow 被 SDK 拒绝），`billing`、`tools` 输出 ID 给 `ui.mjs billing|tools|paths|config <id>`。先完成三态工具检查，再仅将临时 Agent 下 `extensions/meter.ts` 的 defaultActive 从 false 改 true，重启 RPC 后跑 tools。`toolNames` 只接受内置工具，初版误传 meter 的 500 不是 J07。
- URL 修改会按设计清除掩码凭据；初次还原缺少临时环境引用，导致 joint 暂不可用并回退到仍指向回环的 openrouter。用 `runtime.mjs credential` 重新配置，之后重验 dirs、branch 等。非推理 echo 的有效 thinking 为 off。GET agent 带 start=false 不抢锁；锁测试采用 POST 和 SSE。路径定位用按钮原始文本而非 Playwright 折叠空白的全页匹配。上述夹具错误不计产品失败。
- `runtime.mjs dirs|branch|locks|auth|cursor|cancel|auto|duplicate` 分开执行；`stats <billing-id>` 放在浏览器计费检查之后。`auto` 改全局 compaction 余量，之后恢复 reserveTokens=256、enabled=false 并重启；`duplicate` 注入身份冲突会令项目 LIST 409，复测其他场景前将临时冲突副本移出发现目录并重启。`extra.mjs dialogs|array|sub|abort` 各自执行。`history.mjs`、`replay.mjs`、`pressure.mjs`、`upstream.mjs` 分别核对历史与路径、大帧、合成背压、上游计费；`lifecycle.mjs` 最后运行。保存的探针含本轮定位修正，未从空环境再整套重跑。
- 未做大 Session 性能、生产部署或版本发布。后续如更换候选，需记录新 digest、变更范围，重跑失败项、相关联动及尚缺覆盖；不将本轮结果自动转移至新镜像。
