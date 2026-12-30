# 会话活动（R1）

Web 0.2.13 与 RPC 0.7.0 正式镜像已完成 Chromium 冒烟验证。旧后端不显示活动入口，无需迁移会话。见 [C3 功能签收及并发性能风险记录](verification/session-activity/c3/README.md)。

仅后端声明 `session-activity-analytics` 时，右上角会话概览旁显示工具活动和文件活动。第一次进入任一活动页会调用 `GET /api/sessions/{id}/analytics`，沿用本地会话查找 cwd；两个视图共享同一次快照。刷新按钮重新请求，关闭面板或切换会话丢弃结果并取消未完成的请求。没有后台轮询、自动重试或浏览器持久化。

统计包含同一会话文件的所有分支和压缩前历史，不递归统计独立子代理。时间为 RPC 确定快照边界的时间，转换为浏览器本地时间。未确认不等于正在执行；成功率仅针对已确认结果。部分记录不可解析时隐藏比例。排行截断只减少明细，不改变总量。

文件表展示 read、edit、write 的工具报告成功次数 / 请求次数，不代表实际文件改动。相同路径按快照内工作区编号区分，仅可复制；历史路径不授予读取权限。工作区编号不能跨快照关联。

Docker 内使用 `node scripts/session-dashboard-browser-check.mjs` 检查旧版降级，使用 `ANALYTICS=1 node scripts/session-dashboard-browser-check.mjs` 检查模拟 R1 响应；均不替代实际 RPC 联验。
