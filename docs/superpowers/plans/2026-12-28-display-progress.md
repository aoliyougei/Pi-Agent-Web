# Pi 1.11.0 第一阶段 · 本地验证记录（2026-12-28，未发布）

基线 60a848c，执行清单与设计在主目录。W02/W03 共用 ModelSelector，保留原顺序与可选字段。W04/W05 只共享压缩来源，不用即时结果补历史。W01/W05/W08/W07 共用 MessageView，分开判断角色与渲染。

Ruling: 按 Docker-only 要求直接使用计划各节和本记录代替本地 task 脚本，检查未提交差异而非提交区间；未获独立代理授权，手动复审，缺少独立视角。

- [x] W01 单条用量
- [x] W02 搜索
- [x] W03 Thinking

首次 apk 在 gcc 停滞，另起同镜像容器后 fs-ext / 工作区构建通过，基线 641/641。RED 缺详情、简写命中和 Other Echo 等级；GREEN 56/56 + Chromium en 1440、zh-CN 390、zh-TW 320 模拟 HTTP，操作无请求。

- [x] W04 压缩结果
- [x] W05 历史
- [x] W08 工具
- [x] W06 分类
- [x] W07 定位
- [x] 工程回归、模拟 HTTP / 事件与真实 RPC 定向检查

第二组 RED：缺最近结果、历史前值和明确工具状态，历史入口 0/1。专项 GREEN 78/78。两个工具交错结束时，先完成者的 toolResult message_start/end 清空了仍活动的同伴。按 SDK 顺序补齐两种事件后重现并修正；以合成事件验证两个工具各自从执行中变为成功。第三组 RED：缺类型、行号和独立定位请求，Chromium 定位等待 7 秒失败。专项 GREEN 55/55。Markdown 首次打开的默认预览可能覆盖源码定位，改为有效行号优先。文件验证含 128→42→128、切回保持手动滚动、Markdown 第 81 行。

## 工程与浏览器

- Docker Node 22，`npm test` 651/651，Contract 8/8；`tsc --noEmit`、26 个 TS/TSX/MJS 文件 ESLint、`git diff --check` 退出 0。各专项与全量重叠。
- `scripts/pi111-display-browser-check.mjs` 三组通过：桌面英文深色、简中 390 浅色、繁中 320 深色。三组覆盖用量、列表和简写，桌面另查子代理筛选、工具交错、类型、文件与切回。`scripts/session-dashboard-browser-check.mjs` 3 组、`scripts/pi111-web-browser-check.mjs` 9 组通过。均为模拟 HTTP；并行工具使用合成 EventSource，不是原生网络证据。
- 夹具首次失败：旧压缩成功断言等待 `800 -> 300 tokens` 超时，实际 6 秒后已展示最近记录，更新为校验手动、估算、-62.5% 并增强取消负例。两条助手消息触发过程折叠，Ready 定位 45 秒超时，合并为单条夹具。模拟源未提供 OPEN 导致连接被丢弃；补全 readyState、按实际运行状态驱动。初始 /state 请求迟到干扰只读计数，改为等待恢复响应；文件名同时命中标签与路径，改为等待读取并限定查看器路径。两个 Hook 测试共用 React mock 曾报 mount is not a function，重放测试独立文件隔离。

## 隔离正式 RPC 定向核查

- Web 为工作树源码覆盖开发容器（基础层 `sha256:417fbc8a255a00163c3f89bca37a52831f2492e50dda43ed9774e3427f5f9228`，不是候选镜像），正式 RPC `sha256:b3bdcd6c3127e06fd9cd62e05fe13adb4ba36c703b334145d5f92fd60684362c`，Chromium `sha256:31a6e06b0c51b7b8f2acaf8b493d09631ca8ffdc58a114554e5fcbbda67ecea4`。NetworkMode none，共享回环，临时 HOME、0400 随机令牌，`docs/verification/pi111/setup.mjs` 本地确定性 Provider。鉴权直连和 Web 代理 200、无令牌直连 401；Pi 1.11.0 / RPC 0.5.0 六项能力一致。文件读取项目内、外部、越界软链接为 200/403/403。
- 真实 Chromium 手动压缩 6 秒后 1 份最近对比，刷新只剩 1 条历史，切到另一会话不串，再打开原会话无实时对比。`pi111-round7/ordered.mjs` button、slash 各一次：上一取消 HTTP 200 迟到时新操作仍忙，Stop 1，结束后可继续发送。
- `pi111-round6/compact-state.mjs late` 首次会话 `01a2babf-37c4-73b1-82b2-30034748a5a8`：CDP 挂起 /state 200、compact=true，12 秒等待响应超时；延长并单独放行多余请求仍未订阅。运行列表为 true，但重放挂载时连接维护早于挂载标志恢复，Hook RED `true,false`。调整 effect 顺序后原脚本通过；最终复验 connected → compaction_end → 交付旧状态，Stop 0、可压缩按钮 1、后续回复成功。

未做生产构建、完整联合验收、外部 OAuth、付费模型、真实 SSH 远程文件、移动真机或独立审查。历史导出复用原入口，验证未自动请求，未在本轮验证新窗口导出内容。分支切换以 Hook 导航及源码核查为主；未穷举无事件 ID 的跨分支迟到组合。未提交、未发布、未部署。
