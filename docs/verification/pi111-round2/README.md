# Pi 1.11.0 · 第二轮 Web 本地候选（2026-12-26）

**以下为 Web 单端交付时记录。后续[第二轮真实联合验收](joint.md)未通过，不是正式发布。** [首轮报告](../pi111/README.md)保留原判定，结果不自动转移。对应[已确认设计](../../superpowers/specs/2026-12-26-pi-111-round2.md)和[执行计划](../../superpowers/plans/2026-12-26-pi-111-round2.md)。

## 交付身份

- `pi-agent-web:pi111-df4ed3a-r2-candidate`，共享 daemon 本地固定引用 `pi-agent-web@sha256:f43f1d6fc0fc215b3c09ab434ffef598a885eb53aec7d1795d04bcbeb2658a35`。inspect 的 Id、RepoDigests、manifest 一致，linux/amd64，Node 22.23.2，1000:1000，Web 0.2.8 / upstream 0.8.11 / contract 0.1.0。继承的 release-ready 标签不代表联测通过。
- 分支 `compat/pi-1.11.0`，基线 `df4ed3afea2c1a0752d3a5b5e58b998c50cda2ab` 加未提交适配；不是候选源码提交号。未混入 Dashboard。首轮 Web `e0c04aea6c4d…`、RPC `ae7629bcf038…` 均复核保留；未修改独立 RPC 产品或候选。
- 目标官方 Pi 1.11.0 / `968e93846beaa5c881d32ed95dd8b7be072e323f`，protocol v1、五项 required capabilities、可选项目发现与旧版准入不变。**待 RPC 交付新 digest、回归及 J12 专项证据**，联测前核验实际鉴权响应。

## J09 修改及验证

`hooks/useAgentSession.ts` 的按钮、`/compact` 与 `/compact keep details` 统一处理明确的 `200 {success:true,data:{cancelled:true}}`。不进入成功刷新/统计路径；斜杠命令直接返回已处理，不显示默认成功通知、不转为 prompt。保留 finally 恢复、真实失败提示、旧成功结果与 SSE 处理。不根据异常文本或 500 推断取消。

| Docker 内检查 | 结果 |
|---|---|
| Node 22.24.0 Alpine，锁文件 `npm ci --ignore-scripts`、fs-ext 重建、contract 与仓库内 server workspace 构建 | 基线 Web 624/624；最终 Web 626/626、Contract 8/8，0 失败、0 跳过。hook 源码约束检查先 2 失败后 30/30。见[测试摘录](r2-checks.log) |
| `node_modules/.bin/tsc --noEmit`、`node_modules/.bin/eslint` | 均退出 0，无诊断；lint 覆盖 25 个已跟踪改动代码文件、浏览器脚本及两个新 J10 文件 |
| 独立 Dockerfile 生产构建 | `next build --webpack` 完成，静态页 17/17；按新 digest 在隔离网络运行 `node server.js`，`/api/health/live` 返回 200 |
| [Playwright 回归脚本](../../../scripts/pi111-web-browser-check.mjs) | Chromium 159.0.8154.58、Playwright 1.55.0，`WEB_TEST_URL=http://127.0.0.1:30152`。首轮镜像复现三个入口用例取消后刷新及两个斜杠误报成功；二轮镜像三个用例 × 取消、正常返回、真实 HTTP 500 状态夹具均通过；原配置、路径、费用和模型用例通过。见[浏览器摘录](compact-browser.log) |

浏览器运行的是实际生产 Web，HTTP 数据由 Playwright 拦截提供；没有运行第二轮真实 RPC，不能证明其取消映射、SSE 时序或实际持久化。真实重验须使用门闩触发 `abort_compaction`，交叉核对原 HTTP、`compaction_end.aborted`、压缩记录数、刷新、失败提示和续写。

## J10 可控读取中继

[slow-relay.mjs](slow-relay.mjs) 和[独立测试](slow-relay.test.mjs)仅用于隔离容器，不进入生产镜像。`node --test docs/verification/pi111-round2/slow-relay.test.mjs` 3/3：本地 HTTP 双流隔离、原游标和有序恢复、下游阻塞时停止读上游、断开释放、409 与普通 POST 透传。不是实际 RPC 8 MiB/30 秒边界证明。

1. 真实联测时在 network none 的共享网络命名空间运行 `node slow-relay.mjs`。Web 的 `PI_AGENT_RPC_URL` 指向 `http://127.0.0.1:8092`，中继直连真实 RPC `127.0.0.1:8080`，**不能串接首轮会持续读取的 8081 中继**。8081 只保留测试夹具控制用途。使用同一受限随机 Token，禁止外部暴露。
2. 打开真实浏览器 A/B 两个会话，确认 SSE 已连接。仅在独立测试网络 POST `http://127.0.0.1:8092/control/<sessionId>/state`，对当前连接用 `pause`、`resume` 替代 `state`。空数组表示没有目标连接，不算已暂停；记录每条连接的 bytes、paused、blocked 与时间。重连是新流，不继承暂停。中继不记录鉴权头、响应正文。
3. A 短暂停读期间持续发送确定性事件，B 正常应答；恢复 A 后核对事件 ID、次序与完整性。另用独立场景持续产生大帧填满传输缓冲迫使 RPC 阻塞，再分别制造超过 8 MiB 的待发队列及单次 drain 等待超过 30 秒。核对关闭、游标重放或过期 resync、无重复及另一会话不受影响。
4. 暂停时长不等于 RPC 等待 drain 的时长，累计字节数也不等于 RPC 待发队列大小。需要结合 RPC 侧观测或可确定触发条件的夹具；只观察到断流不能单独证明两条边界，证据不足时仍报 PARTIAL。

## 联测与升级边界

- **J06 升级提醒：** RPC 恢复 [ADR 0003](../../adr/0003-built-in-subagent-toggle.md) 后，历史显式 `builtInEnabled:true` 将首次真正启用内置子代理，可能增加模型调用和费用。不需要的用户请在升级前关闭。默认、异常配置和 Chat only 保持关闭，不自动迁移或重置。新候选须验证实际 Agent 子会话、关闭保护、扩展冲突及在途任务。
- J12 由 RPC 提交安装版在途凭据写入、SIGTERM 及实际落盘与退出顺序；Web 重验鉴权、凭据和路径隔离。双方核对候选与夹具后再重验 J01–J12，按实际证据逐项判定。无 Git 提交、推送、正式版本变更或部署。
