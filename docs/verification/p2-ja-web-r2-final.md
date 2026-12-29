# Pi 1.11.0 第二阶段第一批 · 第二轮联合终审 PASS

2026-12-29 UTC。RPC 签署函 `RPC-WEB-PI111-PHASE2-JA-R2-05`（用户转交）；Web 签署意见 `WEB-RPC-PI111-PHASE2-JA-R2-04`（本文）。双方确认 **V15 PASS，JA-R2-C04、JA-R2-C05、RC07 CLOSED**。冻结范围内未关闭产品阻塞项为 0。本文取代此前第二轮暂评作为最终结论，不改写历史归档。

[冻结范围](../pi111-phase2-batch1-contract.md)：P01 有效模型元数据及参考价格、P02 历史模型身份与可用性、P03 全文件用量及费用分类、P08 扩展交互分类及恢复。P04–P07 不在本批。各矩阵独立计分，不累加。

| 矩阵 | PASS | FAIL | PARTIAL |
|---|---:|---:|---:|
| V01–V15 | 15 | 0 | 0 |
| V12-A–R | 18 | 0 | 0 |
| V13-A–D | 4 | 0 | 0 |
| Dashboard 五档预算 | 5 | 0 | 0 |
| RPC 冷热预算 | 10 | 0 | 0 |
| E/F 定向控制 | 2 | 0 | 0 |

## 签署对象

- Web `pi-agent-web:0.2.12-p2-r3-candidate`：`sha256:c46ba1fe0eab3ffb778cd8a0e179a9d2de48b9bbae982841698ce46e9f854fd7`。
- RPC `pi-agent-rpc:0.6.0-p2-r2-candidate`：`sha256:c0f148d0c2aa952cc8e83c0601f5cc10350d744820efe30c7a4b7c61564c526b`。
- linux/amd64，Pi 1.11.0，revision `968e93846beaa5c881d32ed95dd8b7be072e323f`，保留已审定 OAuth 适配，Contract 0.1.0，HTTP/SSE v1。已核对本地镜像 ID、OCI descriptor 和版本标签；不是远端发布证明。

## 终审核验

Web 在隔离 Docker `wj2-final-signoff`（`1e49453e26a6b70afd4dddcbe485ea3d9f944efcf3a3a1bbfc2c691f508fcb99`）按以下归档中的命令重算。四份清单共 372 个校验项，不是 372 个不同文件或功能场景。原索引、两次补证索引、汇总与 C04 转换逐字节一致，命令退出 0。此次仅复算，未重跑 Chromium、正式计时或 TCP 压力。

| 归档 | 项数 | 清单 SHA-256 |
|---|---:|---|
| [第二轮实测](p2-ja-web-r2/README.md) | 168 | `20e3b1f2197d2952a3ebd765c3b2db7a1a5664e10847dad9921d1dbe968e99ab` |
| [D 组增补](p2-ja-web-r2-review/README.md) | 50 | `eafc8d752ee6f73c0ebf2357aef24179ef1a99eae12c677ef3113cad6dd0d68b` |
| [RPC C04 副本](p2-ja-web-r2-c05/ja2-c04/README.md) | 15 | `fad1c327a8fcee41f49920e69f71512db82c1e4096331bc3453c1ab107aaaeb1` |
| [C05 定向诊断](p2-ja-web-r2-c05/README.md) | 139 | `f29a55de1ae3288a6bfe41cb60f8c792863f59939838a8807c53ce9300f9e957` |

原 55 条中 54 个成功主键各关联一次同组合后继成功计数（D 43，非 D 11）。`D/next:pages` 原错误判据失败保留。RC07 接受后继独立窗口证明业务条件，原场次未知计数不回填。C05 [索引](p2-ja-web-r2-c05/evidence/derived/cases.jsonl) SHA-256 `18570a21df35b1e33dd3e9544a6a85c009cea8a685228d39d2db8e69d66c116d`，七组 21 个容器，49 个完整窗口，48 成功、1 夹具失败；H 31/31。双入口后继 `dual2` 竞争 404/200，副作用 1、待办 0。身份保护、文件边界、锁、父子及分支核验支持 V15；父子证明非零 Token 隔离，不扩展为真实付费金额验证。

49 窗 Runtime 与 SDK 创建各 62，SDK 流及认证解析各 108，实际 Provider 106，业务 OAuth 刷新 0，交互响应 200 共 9 次（含取消）。两项主动压缩取消各有 SDK 入口 10、实际请求 9、abort_compaction 200；具体中止点未唯一证明。模拟刷新正控不混入业务计数，不推论所有外部 OAuth 路径。

## 保留项与发布边界

- [首轮失败](p2-ja-web-r1/README.md)及 [Web R2 重复 full](p2-web-r2/README.md)保留，后继组合关闭缺陷。保留 C04 子文件零访问错误假设、分页夹具缺失及 D/dual 解析错误。RPC R1 首次慢客户端异常、首次 admission 定位超时、C04 SIGTERM 和 H 首次 agents 采集 UND_ERR_SOCKET 的精确诱因仍未确定；后者不计入 49 窗，agents2 独立通过。
- 保留大历史分支遍历、稀疏历史连续分页、M/L 热统计开销、大响应体和高分组首次展开延迟。正式性能及 TCP 成绩以原无注入样本为准。
- 无需 Web R4 或 RPC R3。仅认可上述冻结配对及范围，不自动覆盖重建镜像或生产环境。建议发布获批后优先晋级原受验镜像。终审不授权提交、合并、推送、发布或部署。
