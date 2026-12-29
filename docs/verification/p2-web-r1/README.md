# WEB-RPC-PI111-PHASE2-RC-01｜P2-Web-R1 交付与专项联验准备

2026-12-28 UTC，Web 单端候选 PASS；[专项联合验收](../../pi111-phase2-batch1-contract.md) V01–V15 全部 NOT RUN。仅本地交付，非发布、非兼容性终审。[执行计划](../../superpowers/plans/2026-12-28-p2-web-r1.md)。

## Web 不可变身份

| 项 | 实测值 |
| --- | --- |
| 候选 | `pi-agent-web:0.2.12-p2-r1-candidate`（仅此本地标签；2026-12-28 07:01:12 UTC） |
| Docker Image ID | `sha256:7fd54b42978d69ef40cd613ed23aa36bffe73a037f1d2217c17cc1f7b03a83dd` |
| OCI Manifest（image.Descriptor 与容器 ImageManifestDescriptor） | `sha256:7fd54b42978d69ef40cd613ed23aa36bffe73a037f1d2217c17cc1f7b03a83dd` |
| Registry digest | 无；本地两个值恰好相同，不据此推定远端 |
| 运行 | linux/amd64，Node 22.23.2，UID:GID 1000:1000，`/opt/pi-agent-web`，`node server.js`，30141 |
| Web / upstream / Contract | 0.2.12 / 0.8.11 / 0.1.0。镜像原有 release-ready 标签不是发布授权 |
| 基线 | `feat/pi111-phase2-batch1`，`439e62fd1a7276cd3280f4b6c87615fa67f2f995` + 未提交工作树，不以基线代替实际源码 |
| 构建输入 | [703 个普通文件的 SHA-256 清单](evidence/input.sha256)，清单 SHA-256 `840526c6e26e20254c48a1f62de823a88509bf8a92089c3c98f555461a0d751d` |
| npm ci 缓存层 | `sha256:ab6ff0aac05c4678f3f19727287f101cfa948a1319f6c83083e2e4a48efa6c9f` |
| COPY 后、编译前层 | `sha256:f7c62f3b66829aa0ba4849438f0669af26bd584beff8c604e02779cbf6d9ce44` |
| 编译完成层 | `sha256:d868665ab83f8618ecfd8a0c916826baedb6fc4c40b497076bb998be7ab02f01` |
| events.ts Git Blob | `cdb7131f95bda9748fb880198eff68328b69960a`，双方工作树冻结前后相同 |

工程容器 `fa3f8b123ea41bf19e382592761ab83701a730323cb9eef6eb3c21d57a2fead4`：在 `/build/p2r1` 使用本次隔离树。对照 `7c205c662de2af86dd875b288f9890f4daff9529f192c79356da430a8c1fc301` 缓存的根 package.json、package-lock.json 和两个工作区包描述，cmp 相同后仅复用依赖。实际生产构建用单独 Docker Engine classic builder，指定当前工作树上下文、linux/amd64、PROJECT_VERSION=0.2.12、WEB_VERSION=0.8.11、CONTRACT_VERSION=0.1.0，未执行会打正式标签的 build-image.sh。

清单按 `./` 相对路径 LC_ALL=C 排序，每行是 `sha256sum` 输出。工程编译前与生产 COPY 后 `/build/web`（容器 `e7e80855a7c611fad209ab5b957ea21424ee2250a0bd07813aaf75e5c9df0a38`，排除预装 node_modules）独立枚举、逐字节 cmp 相等，含 Dockerfile、.dockerignore、锁文件、脚本和新增 9 个非文档文件。无源码链接、.git、.pi、docs、.next 或历史验收目录；清单不覆盖文件权限、时间或外部依赖，不是 Git Tree。还可在干净任务容器项目根运行 `sha256sum -c docs/verification/p2-web-r1/evidence/input.sha256` 校验列出的内容，新增文件需另核目录集合。

## 验证结果

| 检查 | 结果 |
| --- | --- |
| release.json、Dockerfile 默认值、build-image.sh 参数及默认标签 | 修改前 4 false，修改后 4 true；`sh -n build-image.sh` 退出 0 |
| `npm run build --workspaces --if-present` | 两个工作区通过 |
| `npm test`、`npm test -w @aoliyougei/pi-agent-contract`、`node --test docs/verification/pi111-round2/slow-relay.test.mjs` | [670/670](evidence/web-tests.txt)、[8/8](evidence/contract.txt)、[3/3](evidence/relay.txt)，均无失败、取消或跳过 |
| `node_modules/.bin/tsc --noEmit`、`node_modules/.bin/eslint --max-warnings 0` | 退出 0；显式 28 个变更代码文件，另查本目录两个 .mjs，均无警告 |
| `npm --workspace @aoliyougei/pi-agent-contract run build && npm run build` | Next.js 16.3.1 webpack，编译 54s、TypeScript 20.1s、静态页 17/17，26 步镜像构建成功 |
| 安装版 | 按 Image ID 启动，Docker healthy，`pi-agent-web-healthcheck` 退出 0；server.js、.next/static 存在；无内置 RPC 包、Pi SDK、部署凭据、pi/git/ssh/npm/npx/yarn/pnpm 命令 |
| HTTP 鉴权夹具与真实 Web 代理 | [实测明细](r1-http/proxy.txt)：模拟端直连、Web 版本、live、ready、模拟端无凭据、带 cwd 的 full 状态依次 200/200/200/200/401/200；full no-store。装配前无令牌且上游未启动，版本路由 503，不作为单独鉴权证据 |
| Chromium + 安装版四套脚本 | [第二阶段](r1-browser/phase2.txt) 12/12、[第一阶段](r1-browser/pi111-display.txt) 3/3、[仪表板](r1-browser/session-dashboard.txt) 3/3、[原兼容](r1-browser/pi111-web.txt) 9/9。浏览器拦截 HTTP，部分合成 EventSource，非真实 SDK/SSE |
| Chromium + 安装版代理 + HTTP 夹具 | [首次与刷新](r1-browser/versions.txt) 1440/390/320 共 6/6；Web v0.2.12 来自编译产物；Pi 1.11.0、RPC 0.6.0 由夹具提供 |

安装容器 `29ca1db015aeab88ba891cd599f7f4d6f03ceab4bd75f0ca7ad7a9e7272bc567`，NetworkMode none，无宿主端口或挂载；Chromium 159.0.8154.58 容器 `d2e706486957cac0efbf74da841e6a68bacb0a5038fe14f2ced84a7f1a1ed243` 共享其回环，镜像 `sha256:31a6e06b0c51b7b8f2acaf8b493d09631ca8ffdc58a114554e5fcbbda67ecea4`。隔离 HOME，tmpfs 随机 32 字节 hex 令牌 0400。未改正式模块。在浏览器容器分别运行 `node scripts/<name>-browser-check.mjs`，name 为 pi111-phase2、pi111-display、session-dashboard、pi111-web。另在安装容器 `/home/node` 执行 [http-fixture.mjs](http-fixture.mjs)，浏览器容器执行 [versions.mjs](versions.mjs)。夹具只验证指定路径与数据，不是 RPC 模拟器或联验 Provider。

### 首次异常（保留，不用成功覆盖）

- ENVIRONMENT：安装工具链调用提示 `Stopped waiting; remote exec may still run.`；进程检查 apk 仍在 gcc 阶段，30/32 时过早探测 `Cannot find module './build/Release/fs_ext.node'`。原进程完成，apk 49 packages，`npm rebuild fs-ext --nodedir=/usr/local` 后模块加载成功，才执行回归。原远程调用退出码未回传。
- ENVIRONMENT：生产编译 `Client network socket disconnected before secure TLS connection was established`，原构建自动 `Retrying 1/3...` 后通过，未关闭 TLS，具体网络根因未定。
- ENVIRONMENT：07:14 UTC 夹具上传返回成功，但 `/tmp` 是独立 tmpfs，运行时目录没有该文件，[首次加载失败](r1-http/first.txt)。仅改上传路径到 `/home/node`，SHA-256 `f01e432ecca4d93bff2bd01dc89aceb2b940e6c1fcb17a8aa86d83d80731811b` 与原稿一致，07:15:42 代理检查通过。未重建镜像。

## RPC 侧对照与后续准入

只读核对共享 Docker `pi-agent-rpc:0.6.0-p2-r1-candidate`：Image ID 与 OCI Manifest 均为 `sha256:90a0782452b1437fed900d70e5d1f1133e61176d75106588bfb21e5373e21b0e`，linux/amd64，标签 Pi 1.11.0、revision `968e93846beaa5c881d32ed95dd8b7be072e323f`、Contract 0.1.0。RPC 基线 `fda017dc7f74dc3123f373df0d9f68f97eed31d1` 的适配树 `af948589cfb6fe7a903bf48483636a209cd56c98`，含原 OAuth 适配。

以下来自独立项目 `Pi-Agent-RPC/.worktrees/phase2/docs/releases/0.6.0.md`，非 Web 重测：10,554 个输入，临时树 `c7061e1e0dc7ec7ad1cd377bda615cfe3acfc1c4`，清单 SHA-256 `864b9889dd7a1611bfbae4b9f3b284a23b1e60470d0ac385627bfc440506f0d8`。Contract 两用户各 8/8；Server root 首次 462 通过、1 超时、1 跳过，root 重跑与 node 各 463 通过、1 权限互补跳过。11 个既有安装检查、P2 夹具补 cwd 校验后通过（首次 403），另测 PTY。TCP 溢出 348.74ms、超时 30000.53ms；旧超时根因未证实。RPC 方运行容器 ID 和真实认证版本响应以其交付记录补齐，不能用本报告夹具代替。

**专项联验尚未授权。** 下一步先核对双方实际身份、隔离目录、确定性 Provider、合成历史及并行交互夹具；授权后按冻结协议独立记录，不能继承旧矩阵。HTTP/SSE v1、required `extension-ui/custom-ui/remote-files/subagents/session-locks` 不变，`project-session-discovery` 仍可选。

- V10 要求真实 appendUsage → SessionManager → SSE → 生产代理 → 原生 EventSource → 合并补读 → Dashboard；核对事件、次数、两视角、金额及聊天不重置。
- V12-A–R 单记；O 分请求未达、执行后丢响应，核对实际执行、权威待办和零自动重发。V13 四组合单记；旧正式 Web 0.2.11 `sha256:5758cfa073d3fb0babb03b8d9b24bcaf043b2c51c07799551847ec1169881b02`、RPC 0.5.0 `sha256:b3bdcd6c3127e06fd9cd62e05fe13adb4ba36c703b334145d5f92fd60684362c` 必须再核对容器。
- V14 先旧版同资源基线，再定预算并计分：1k/10k/100k、约 100MiB/500MiB，压力组先资源预检；普通组冷 5、热预热 2、热正式 20，留原始样本、P95、CPU/RSS、读取/遍历数。未开展性能测量。
- 保留 O10、J02、J06、J08、J09、J10-E、A01–10、真实 TCP drain/overflow/replay，保持 8 MiB 与 30 秒。产品变更升 R2，不覆盖 R1；夹具改动独立归档。无 Git 提交合并、Registry 推送、发布或部署。
