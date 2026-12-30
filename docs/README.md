# 项目文档索引

按任务选择相关文档，无需每次阅读全部内容。本索引随功能和文档变化维护；项目工作流程见根目录 [AGENTS.md](../AGENTS.md)。

## 功能与接口说明

| 主题 | 文档 |
| --- | --- |
| RPC 后端连接与配置 | [Pi Agent connections](pi-agent-connections.md) |
| cwd 与项目会话发现 | [Project session discovery](project-session-discovery-web.md) |
| Worktree 使用 | [中文](worktrees.zh-CN.md) / [English](worktrees.md) |
| 工具选择与 Chat only | [ADR 0002](adr/0002-chat-only-tool-selection.md) |
| 内置子代理开关 | [ADR 0003](adr/0003-built-in-subagent-toggle.md) · [设置入口、后端全局范围和费用提醒](verification/pi111-round3/README.md#j06-变更与使用) |
| 会话信息仪表板 | [上下文、累计用量和缓存命中率口径](superpowers/specs/2026-12-25-session-dashboard-design.md) · [工具及文件活动](session-activity.md) · [右侧上下文看板对齐方案（草案）](context-dashboard-plan.md) |
| Pi 1.11.0 展示增强（Web v0.2.11） | [第一阶段 Web 设计](superpowers/specs/2026-12-28-pi111-web-display-design.md) · [实施计划](superpowers/plans/2026-12-28-pi111-web-display.md) · [验证记录](superpowers/plans/2026-12-28-display-progress.md) · [第二阶段 RPC 协作需求](pi111-rpc-display-request.md) |
| Pi 1.11.0 第二阶段第一批（P01、P02、P03、P08） | [已冻结接口及验收范围](pi111-phase2-batch1-contract.md) · [Web 界面与交互设计（已确认）](superpowers/specs/2026-12-28-pi111-phase2-batch1-design.md) · [实施计划](superpowers/plans/2026-12-28-pi111-phase2-batch1.md) · [Web 单端验证与候选准备记录](superpowers/plans/2026-12-28-pi111-phase2-batch1-progress.md) · [Web 0.2.12 本地候选 P2-Web-R1 交付及联验准备](verification/p2-web-r1/README.md) · [R1 联验失败](verification/p2-ja-web-r1/README.md) · [P2-Web-R2 安装版验证失败及复现](verification/p2-web-r2/README.md) · [P2-Web-R3 单端交付及第二轮条件确认](verification/p2-web-r3/README.md) · [第二轮联合终审 PASS（Web R3 + RPC R2）](verification/p2-ja-web-r2-final.md) |
| 国际化 | [i18n](i18n.md) |

这些文档用于理解对应功能；其中的版本示例、部署命令和实现说明仍需与当前代码及运行环境核对。

## 版本验收与历史证据

以下记录仅适用于文中候选、版本和场景，不代表后续版本自动兼容，也不替代新的联合验收。

| 适用范围 | 记录 |
| --- | --- |
| Pi 1.11.0 第九轮（Web R8 + RPC R4，双方终审通过，进入发布评估） | [五类矩阵、冻结身份、复用和限制](verification/pi111-round9/joint.md) · [OAuth](verification/pi111-round9/oauth.md) · [发送及乱序](verification/pi111-round9/admission.md) |
| Pi 1.11.0 Web R8 候选（定向复验） | [首条消息发送保护、A01–A10、O10、乱序与恢复专项](verification/pi111-r8/README.md) |
| Pi 1.11.0 第八轮（Web R7 + RPC R4，双方确认未通过） | [OAuth 14/14，J10-E 首条请求被抢先执行的队列消息阻断](verification/pi111-round8/joint.md) · [R4 工程证据索引](verification/pi111-round8/reuse.md) |
| Web v0.2.9 发布准备（未发布） | [版本差异、工程回归及新镜像定向验证](verification/web-0.2.9/README.md) |
| Pi 1.11.0 第七轮（仅 Web R7 + RPC R3 通过） | [J01–J12 全部通过，J10-A–J、压缩与队列乱序对照](verification/pi111-round7/joint.md) · [Web R7 固定候选与配对专项](verification/pi111-round7/README.md) |
| Pi 1.11.0 第六轮（联测未通过） | [J01–J12：prompt 假忙关闭，旧状态回填压缩与队列](verification/pi111-round6/joint.md) · [Web R6 固定候选与配对专项](verification/pi111-round6/README.md) |
| Pi 1.11.0 第五轮（联测未通过） | [J01–J12：快照恢复通过，结束后迟到状态使页面重新显示忙碌](verification/pi111-round5/joint.md) · [R5 固定候选和专项](verification/pi111-round5/README.md) |
| Pi 1.11.0 第四轮（联测未通过） | [J01–J12、J10-A–J：有效游标通过，切回会话时 Web 清空无游标快照](verification/pi111-round4/joint.md) · [Web R4 固定候选及修复专项](verification/pi111-round4/README.md) |
| Pi 1.11.0 第三轮（联测未通过） | [J01–J12、J10-A–J：J06 通过，Web 有效游标重连后在途文字消失](verification/pi111-round3/joint.md) · [固定候选及单端回归](verification/pi111-round3/README.md) |
| Pi 1.11.0 固定候选（第二轮联测未通过） | [第二轮结果及 J10 重放复现](verification/pi111-round2/joint.md) · [二轮 Web 交付与升级提醒](verification/pi111-round2/README.md) · [首轮 J01–J12](verification/pi111/README.md) · [首轮单端验证](pi-111-compatibility.md) |
| Pi 1.4.0 适配与联合验收 | [验收说明](pi-140-compatibility.md)、[原始证据](verification/pi140/) |
| RPC 0.2.0 / Pi 1.2.0 兼容验证 | [兼容记录](rpc-020-compatibility.md) |
| RPC 代理迁移阶段 | [阶段记录](agent-proxy-progress.md)（部分状态描述已属历史） |
| CLI 会话锁调查 | [调查记录](session-lock-cli-findings.md) |
| 项目发布记录 | [releases/](releases/) |
| 设计与实施计划 | [superpowers/](superpowers/)（不视为功能已实现的证明） |

新增版本时补充对应证据并更新索引；不要覆盖旧版本结论，或将旧候选的通过结果移用于新 digest。

## 发布流程说明

本 fork 的 Git/Docker 发布规范见 [AGENTS.md](../AGENTS.md#4-commits-and-releases)。[release.md](release.md) 是上游 npm 发布流程，仅作参考，不直接执行其中的发布命令。

## 索引维护

- 功能变更时同步更新说明及入口；移除功能时删除其当前说明入口，必要时保留历史记录。
- 专题内容转移或合并后，更新链接，避免多个文档同时充当同一规范的权威来源。
- 发现内容过时时先核实实现，再更新、归档或标注范围；不因文件名较新就认定其代表当前状态。
