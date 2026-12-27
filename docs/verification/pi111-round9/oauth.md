# 第九轮 O01–O14：Web R8 + RPC R4

**14 PASS，0 FAIL，0 PARTIAL，0 BLOCKED。** 本轮新建独立容器，未沿用 R8 定向环境的模型调用、会话、进程或令牌。身份见[控制记录](o9/controller.log)、[鉴权版本及代理](o9/identity.json)、[最终身份](o9/last.json)。

| 项目 | 判定 | 本轮证据 |
|---|---|---|
| O01 | PASS | [安装版 SDK 与直连](o9/controller.log)、[代理](ou9/settings.log) 九个默认 OAuth，无 google-ai-ultra。 |
| O02 | PASS | 真实 Chromium 设置 → Models → Add provider，无专用入口，九项其他 Provider 可见。 |
| O03 | PASS | [预置历史 OAuth 选择，刷新重开](ou9/settings.log) 两次 staleEntry=false，自动登录请求 0。 |
| O04 | PASS | 直连和代理均 200 SSE，终态 Unknown provider、无授权 URL。 |
| O05 | PASS | [普通 Google API Key](ou9/google.log) 模拟值配置及删除，false → true → false。 |
| O06 | PASS | 安装版 ModelRuntime 有 google-vertex，仅注册层，不推理。 |
| O07 | PASS | 其他入口可用；[模拟 Codex grant](ou9/other.log) 真实浏览器 Disconnect POST 200，loggedIn=false，重新可选。 |
| O08 | PASS | 三次拒绝、主动切换、重启和不兼容扩展后模拟凭据仍逐字节一致。 |
| O09 | PASS | [历史正文、模型标签和状态](ou9/reject.log) 仍是原始选择。 |
| O10 | PASS | 见下，未明确选择前替代推理 0；拒绝后输入恢复、文件不变、无假回复与假忙。 |
| O11 | PASS | [空配置](ou9/empty.log) 无可用模型，拒绝且保留身份、草稿和文件。 |
| O12 | PASS | [用户切换](ou9/switch.log) 仅一次显式 set_model，主动发送成功后调用 1。 |
| O13 | PASS | [认证不匹配](ou9/extension.log) 明确拒绝，凭据不变；[匹配的独立扩展](ou9/compatible.log) 验证目录、显示名 Phase 2 Echo 及回复身份，替代推理无增量。 |
| O14 | PASS | PID 132、154、173、188、203 重启，先详情及 SSE、之前无 LIST；[主动选择保持](ou9/restart.log)。 |

## O10 / A06–A08

历史 session `01a2b7c0-7f80-77e3-b01e-6c86e0577aca`，原 `google-ai-ultra/gemini-helium`，替代 `local/echo`。只计实际命中确定性本地 HTTP 服务的 POST `/v1/chat/completions`，控制器 `other` 为其他访问该服务的请求。每次冷开另核对真实模型目录。

| PID | 操作 | 累计替代调用 | 完整性 |
|---:|---|---:|---|
| 83 | 正向对照实际推理成功 | 1，随后清零 | 安装版 SessionManager 追加历史选择，再取 JSONL 和随机模拟授权的字节基线 |
| 99 | [有可用默认模型](ou9/reject.log) | 0 | unchanged/authUnchanged=true，setModel=0 |
| 99 | [另一次带图拒绝](ou9/draft.log) | 0 | 同上，1 次 POST，原文本 + 新草稿合并、原图 1 + 新图 9 共 10，Stop 0 |
| 132 | 无可用模型 | 0 | 同上，未改写或切换 |
| 154 | [重启恢复可用默认模型](ou9/available.log) | 0 | 同上，未改写或切换 |
| 154 | 用户主动选 local/echo | 0 | setModel=1，JSONL 因选择正常改变，模拟凭据未变 |
| 154 | 用户再次主动发送 | 1 | 实际助手回复匹配 local/echo |
| 173 | 重启冷恢复 | 1 | 保留用户选择，无自动切换 |
| 188 → 203 | 两种扩展认证环境 | 1 → 1 | 先拒绝，后以原 provider/model 回复，无替代增量 |

普通 prompt HTTP 500，`prompt_rejected`、`accepted:false` 且诊断包含原选择。三次拒绝均核对原消息列表、历史文件和模拟凭据，UI visible/restored=true、busy=0、running/streaming=false。直接经 Web 发送 steer、follow_up、compact 各 400，auto-name 500，均明确指向不可用模型且零替代执行。HTTP 状态不是单独的业务判据。

使用 [控制夹具](../pi111-round8/oauth-rpc.mjs)、[页面夹具](../pi111-round8/oauth-ui.mjs)、[双草稿带图](../pi111-r8/reject-draft.mjs)。[十个串行模式退出码](ou9/status.log)。匹配扩展场景由夹具主动移置并保留原模拟授权，不是产品迁移或删除；之后另行加入模拟 Codex 授权并重启到 PID 265 检查注销。未连接外部账号、未验证真实 Google OAuth 或 Vertex 推理、GitHub Push Protection 或外部应用审批。
