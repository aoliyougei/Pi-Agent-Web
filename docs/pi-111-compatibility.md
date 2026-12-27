# Pi 1.11.0 Web 本地候选交付（2026-12-26）

**本页保留 Web 单端验证阶段的记录。[首轮真实 RPC 联测](verification/pi111/README.md)未通过；[第七轮 Web R7 + RPC R3 联测](verification/pi111-round7/joint.md)只适用于原组合。[第八轮 Web R7 + RPC R4](verification/pi111-round8/joint.md) OAuth 通过、J10-E 失败；[Web R8 定向复验](verification/pi111-r8/README.md)后，[第九轮 R8 + R4 五类联合验收](verification/pi111-round9/joint.md)双方正式终审通过，J10-E 关闭，进入发布评估。仅适用于报告所列镜像，不代表已发布。** 设计、分工及范围见[协作约定](superpowers/specs/2026-12-26-pi-111-web.md)和[计划](superpowers/plans/2026-12-26-pi-111-web.md)。

## 身份

- Web `compat/pi-1.11.0`，基线 `df4ed3afea2c1a0752d3a5b5e58b998c50cda2ab` 加工作树未提交变更；基线 SHA 不是候选代码提交号。未包含 Session Dashboard 分支上的未提交工作。
- `pi-agent-web:pi111-df4ed3a-candidate`；Docker inspect 核对 `pi-agent-web@sha256:e0c04aea6c4d52f9f36bffc522e8b046e5ddef8eed48005d0c71479cb3000952`，linux/amd64，Node 22.23.2，UID/GID 1000。Web 0.2.8、upstream 0.8.11、contract 0.1.0 和 Dockerfile 标签均未改。不是已发布的 0.2.8，继承的 release-ready 标签不表示通过联合验收。
- 待配对 RPC `pi-agent-rpc@sha256:ae7629bcf038ced2138a9d76dab152ff53f05a95439d885d159bcda39f338d04`，目标 Server 0.4.1 / Pi 1.11.0 / revision `968e93846beaa5c881d32ed95dd8b7be072e323f`。未启动该 RPC，实际鉴权版本和能力待联测核实。两镜像按共享 daemon 本地 digest 使用，不是远端拉取地址。

## Web 验证摘要

在任务 Docker 中准备 `npm ci --ignore-scripts`、`npm rebuild fs-ext --nodedir=/usr/local`、contract 与仓库内保留的 server workspace build。未改独立 RPC。Node 22.24.0 Alpine，Chromium 159.0.8154.58，外置 Playwright 1.55.0。无宿主挂载、公开端口、生产数据或付费调用。

| 检查 | 结果及边界 |
| --- | --- |
| `npm test` | 基线 619/619；最终 624/624，0 失败、0 跳过，退出 0。包含模拟事件、恢复与代理用例，不等同真实进程重启或背压验收 |
| `npm test -w @aoliyougei/pi-agent-contract` | 8/8，退出 0 |
| `node_modules/.bin/tsc --noEmit`、`node_modules/.bin/eslint`（25 个改动的代码和测试文件，含浏览器脚本） | 各退出 0，无诊断 |
| Docker API 单独构建工作树 Dockerfile | `next build --webpack` 通过，生成 17/17 静态页；构建中一次 TLS 连接重试后成功 |
| `node scripts/pi111-web-browser-check.mjs` | Web dev 30141 通过；按 digest 启动上述 Web 候选，`WEB_TEST_URL=http://127.0.0.1:30152` 复跑通过，两次退出 0。脚本用 Playwright 拦截浏览器 API，**不经过真实 RPC** |

浏览器脚本：[scripts/pi111-web-browser-check.mjs](../scripts/pi111-web-browser-check.mjs)。容器内 Chromium 位于 `/usr/bin/chromium`，Playwright 安装在 `/tmp/web-browser`，服务项目根使用 `/web`，避免 Turbopack 扫描 `/tmp` 下的 Chromium socket。初次开发环境热重载曾受该 socket 干扰；已隔离目录，并将冷编译导航超时与控件等待分开。下列为最终候选脚本输出摘要，不保留临时容器原始日志。

```text
PASS full PUT, re-read, non-chat costs and overrides, explicit removal
PASS failed config load cannot overwrite stored configuration
PASS file completion, literal @, manual prefix and legacy mode
PASS same-cost source refresh, provider selection, restricted thinking, failed switches and passive tools
```

## 已验证的变化

1. 版本正反例和按后端隔离的路径模式：精确增加 `1.11.0`，保留 `0.84.4`、`1.2.0`、`1.4.0`、protocol v1 及五项必需能力；项目发现仍可选。相邻版、预发行、缺能力、协议错误仍拒绝。
2. 路径：旧逻辑在新版会把 `@types/a.ts` 自动插入为 `@@types/a.ts`。现按所选后端的版本响应仅切换自动合成前缀，不替换手输文本。批量、目录、空格、Unicode 空格和行号有 helper 用例；真实读写及路径授权需联测。
3. 费用：消息按 `usage.cost.total` 显示，true 标服务商报告，false/缺省为估算。会话以 `costSource` 标识来源，增量不明时中性，零值有效。独立 usage 与汇总有单测。浏览器复现并修正旧 `/session` 结果挡住同金额新详情的问题，已验证 $0.0000 的 provider → mixed。
4. 工具：`toolcall_end` 原先丢失 `argumentsError`，现与历史归一化共用逻辑。测试非对象输入、错误转义与公开增量。无真实工具执行证明。
5. 配置：完整 PUT 保留非聊天模型、费用、专用 overrides、模型级 API 及 headers；保留用户显式删除。浏览器复现并修正失败 GET 仍可保存，以及打开未设 provider.api 的配置即写入默认值的问题。会话模型按 provider 区分；thinking 请求拒绝和服务端调整均重新核对有效状态。

## 测试前待双方确认

不删减 12 类场景：① 版本、协议与能力；② 模型与 thinking；③ 全局/项目、新建、目录切换、无 LIST 真实重启后原文件续写；④ fork/clone/锁与冲突；⑤ 工具三态；⑥ 扩展、子代理与主动修改；⑦ 非法工具执行计数为 0 和错误结果；⑧ 实报、估算、混合、零费用及统计一致性；⑨ 压缩中刷新、取消与后续运行；⑩ SSE 游标重放、409 分流、8 MiB/30 秒背压；⑪ 文件路径；⑫ 鉴权、文件隔离与凭据。D3 另按模型专项经真实代理执行配置往返。

建议使用临时 Agent 与 A/B 项目、随机受限 token 文件、隔离网络及确定性本地 HTTP 模型。Chat only 不依赖扩展；费用同时验证 SDK 原生兼容响应和历史 fixture，核对 detail.stats 与 get_session_stats；压缩用可控响应门闩。保存双方运行镜像 ID、脱敏鉴权版本、关键请求和 SSE 顺序，逐场景回传结果与缺口。未确认前不开始联测，不发布、不部署。
