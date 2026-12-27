# 同一 RPC R4 digest 安装版工程证据复用

来源：RPC 2026-12-27 第八轮正式启动回执（RPC 复核保留容器中的原始结果，非重跑）。Web 接受下列索引及脱敏结果，未启动 RPC 保留容器，未独立重新计算这些文件的 SHA-256。不能代替第八轮新组合的浏览器测试。

- `pi-agent-rpc@sha256:b3bdcd6c3127e06fd9cd62e05fe13adb4ba36c703b334145d5f92fd60684362c`
- `rpc-r4-check` / `2f6b201c122dc3da0c7a7e4323e2a91175f2688283d7ef829c19794cd4e9c7f6`，node 1000:1000，network none。
- RPC 工程报告 `/app/Pi-Agent-RPC/.worktrees/r4/docs/pi-1.11-round4-verification.md`。脚本均相对该工作树根目录。完成时间均为 2026-12-27 UTC。

| 分项与脚本 | 原始日志（容器内） | 时间 | SHA-256（RPC 提供） |
|---|---|---|---|
| J10-H `tests/sse-replay-lifecycle.mjs` | `/tmp/sse-replay-lifecycle.log` | 11:16:43 | `ca6d583b0a5dcd7c0cc9f8f313a84b47e8acf37cd6e7399c4920018d345b33b6` |
| J12 `tests/credential-shutdown.mjs` | `/tmp/credential-shutdown.log` | 11:16:02 | `3e08cf742335cbffb8f7255fadcc54a57de5f611bd27f3860184d61abf271333` |
| J12 `tests/round2-runtime.mjs` | `/tmp/round2-runtime.log` | 11:16:10 | `bad5e4d47a81dab6d650e803c2ea3beebfb145fa2bb96e2b1b86c97b9e673852` |

## J10-H

真实 HTTP/TCP + 合成事件源。替换 216.16 ms、Channel shutdown 217.57 ms，各 destroy=1，lateWrites=0。队列超限 348.11 ms、断开 218.94 ms、超时 30000.92 ms，分别 destroy=1/0/1，均无迟到写入。同会话和其他会话旁路可用。非浏览器、非进程带载 SIGTERM。

## J12

真实 CredentialStore、受控写入和 SIGTERM，按探针顺序记录毫秒时间戳，同毫秒不靠时间值推断先后。

- 成功：1798370157547 shared-1 → 7549 pending → 7591 SIGTERM → 7594 settle-start → 9050 release → 9051 written → settle-end → exit。新实例读到持久化凭据。
- 失败：1798370161204 shared-1 → 1206 pending → 1230 SIGTERM → 1232 settle-start → 2707 release → failed → settle-end → exit。新实例确认未错误写入。
- 父子：1798370168667 shared-2 → 8669 pending → 8693 SIGTERM → 8695 settle-start ×2 → 1798370170170 release → 1798370170171 written ×1 → settle-end ×2 → exit。

不覆盖外部 OAuth、SIGKILL、永不结算及无限并发。
