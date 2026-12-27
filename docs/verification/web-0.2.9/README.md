# Web v0.2.9 发布准备 · 2026-12-27 UTC

**第一阶段：本地生产构建及针对性验证通过，未发布。** 只授权准备 Web 0.2.9。不提交、合并、创建 Git 标签、推送、更新 `test` / `latest` 或部署。RPC 发布由独立项目负责。

## 版本和差异

- [第七轮联合终审](../pi111-round7/joint.md)通过的是 Web R7 `pi-agent-web@sha256:fc026796f3f9c0f5da769bbb9320e2f28dd96ab5cabd0f13649c7581aa1e6e98` 与 RPC R3，不是下面的新镜像。
- `compat/pi-1.11.0` 未提交工作树，基线 `df4ed3afea2c1a0752d3a5b5e58b998c50cda2ab` 指向本地 v0.2.8，不是新镜像源码提交号。独立检查容器 `1a1c895bb0f1` 使用 R7 构建时 COPY 完成、编译前的镜像层 `1e2d23c4fec3`，比较 688 个构建输入文件的路径和内容（不含 docs、.git 和依赖等），仅 `release.json`、`Dockerfile`、`build-image.sh` 将 `0.2.8` 改为 `0.2.9`。未混入主工作区 Session Dashboard。Upstream 0.8.11、Contract 0.1.0、锁文件和产品逻辑不变。
- 本地 `main` 与适配工作树同基线，较本地 `origin/main` 记录领先 6 个提交；这不是对实时远端的判断。未查询远端或创建 Git 标签，发布前需核对远端分支、同名标签、待推送提交范围及未跟踪文件清单。

## 工程验证

- [检查摘录](checks-029.log)：沿用 Dockerfile 的锁文件安装层，检查容器内重建 fs-ext 和本仓库两个 workspace；Web `npm test` 631/631、Contract 8/8、慢读中继 3/3，零失败零跳过。`tsc --noEmit`、`sh -n build-image.sh`、`git diff --check` 通过。ESLint 检查 33 个产品/测试/浏览器脚本文件及 30 个文档夹具；0 错误，15 条未使用变量警告均位于历史验收夹具，未改历史文件。Node 测试有模块类型提示。首次检查触发时 fs-ext 尚在准备，未开始测试；准备完成后再跑全套。
- 独立 Dockerfile 生产构建，linux/amd64、Next.js 16.3.1 webpack；一次 TLS 连接重试后编译、类型检查及静态生成 17/17 成功。本地 `pi-agent-web:0.2.9`，Image ID、RepoDigest、运行 manifest 对应 `pi-agent-web@sha256:8396a22780bef1fdb5e180fbb54ad0b385e43ee7caedf9f603b403eca11428dc`。这是本地镜像身份，不是远端推送回执。

## 新镜像定向验证 · 10:09–10:12 UTC

隔离回环、临时 HOME 和随机凭据，Web `a264de20392a` 按新 digest 运行，1000:1000，Node 22.23.2，healthy。RPC `19e85b11e655` 仍用 `pi-agent-rpc@sha256:ba46d040f69547e3b20a1402b1a0fe21872eecc0637ed951ae6baa28dba278f8`。Chromium 159.0.8154.58 `a0aeb2e76c01`，本地确定性 Provider，无生产数据。

- [首次](smoke/identity.json)、[重启](smoke/restart.json)、[队列环境](smoke/queue.json)、[最终](smoke/final.json)：PID 461→513→641。鉴权直连和 Web 版本响应深比较一致，Pi 1.11.0 / `968e93846beaa5c881d32ed95dd8b7be072e323f`、协议 1，live 和 ready 均 200。[准入负例](negative.log)、[鉴权及文件边界](smoke/auth.log)、[真实工具、模型、SSE 续接、压缩、重启无 LIST 冷恢复及原 JSONL 续写](smoke/web.log)通过。
- [真实页面首开和刷新](ui/version.log)均显示 `v0.2.9`，无旧版本。新镜像重新执行 [ordered.mjs](../pi111-round7/ordered.mjs) 八组：[按钮](ui/button.log)、[斜杠](ui/slash.log)、[空压缩状态](ui/empty-compact.log)、[空队列](ui/empty-queue.log)、[定期校正](ui/poll.log)、[agent_end](ui/agent-end.log)、[召回](ui/recall.log)、[部分消费](ui/partial.log)全部通过。两次取消再压缩各仅一条[落盘记录](smoke/compactions.json)。另验[已结束压缩旧状态](ui/late.log)和[已消费队列旧状态](ui/queue.log)，均未重新显示；队列场景使用临时 phase2 副本 slow=3000 ms。
- [模拟 HTTP 浏览器回归](ui/simulated.log)单独覆盖模型配置、路径、费用、Thinking、压缩三入口及子代理设置，不替代真实 RPC 联测。未在新镜像上重做完整 J01–J12 或全部背压边界，不能将 R7 的 12 PASS 直接标给新 digest。
