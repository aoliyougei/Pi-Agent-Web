# JA-R2 Web 执行台账
按 RPC-WEB-PI111-PHASE2-JA-R2-01 启动；仅新增本目录，冻结产品及历史证据不变。
- [x] A–F 18 个容器按不可变 ID 分离，网络 none，每组共享回环；CPU 各 2、RPC/Web/UI 内存 6/1/2 GiB。Web 旧 5758cfa073d3、R1 7fd54b42978d、R3 c46ba1fe0eab；RPC 旧 b3bdcd6c3127、R1 90a0782452b1、R2 c0f148d0c2aa；Chromium 31a6e06b0c51。
- [x] RPC ja2 独立复算及诊断核验，12/12，10 档预算。
- [x] A–D 兼容及 E/F 定向
- [x] V12 A–R，M/N 两种首连窗口和原场景
- [x] V01–11、V14 五档/G、V15 及历史专项已执行，非全绿，见 README。
- [x] Web 证据归档及自查，缺失计数不置零。
- [ ] RPC 方独立复核 Web 资料、补证及双方终审。

Ruling: 冻结验收而非产品开发，原方案与本表作执行账，不提交、改产品或重建。G 首次失败保留；仅按协议区分统计读取和 context 分页，后者单列风险，不视为无网络请求。

H 与 D 同镜像，独立历史对照，/tmp/joint 临时目录、临时 HOME 位于隔离容器 /tmp/pi111-joint-*。各行顺序 RPC/Web/Chromium，命名 wj2-<组小写>-r、wj2-<组小写>、wj2-<组小写>u。
```
A a5e8c8107c66d81cfb862767f84fe01726c8134cffb8fbdac7d91077d430f906 1ba41a2045e8572855fe85711d40c757b7cf355019a4c97b9ad6733f90530f73 96fd3b9f99d0aa8f95db37665d26f06601f6fbf790a196d6770df28bec4816e2
B 72819529c361319a2f1a2039323ec793c94086da6d83ba7c701afad98fc0348f f6cfb3e761301a2a250e64187e7f6650cfebd4e7981eee6d99076b8447b0b572 299c42783a44c002bdf0e3f1e31382a7df084e435c6e8baebeadf304bb0c2a96
C ee20d1fcc710cb9c0ac4600b80e4c8a28b4b5ff141780b50ca631ceb36601b06 ef7c0a564617d0a5b6a951acb7cb04b7ba7543bb7365cdeb15cba8a4f7c18b40 79d72956d4b3070c52ce1d62f016db7e4b46ee2b978bc909eebbad846adac0e5
D 2b7f48d588b0f7e48485c1a383524b9920cad023dd08cb8850d656a031e7daab 3254f449eaaaa14b8a17a3fb980a3f3424f30dbd0b326b548777c07fb0f7c3dd c051d67d1ae543c82883da48aaf8ce47e1a2beab52fccdcea89202fda33909f4
E 4e3f3b5d3c8e157d487ce66878cc9d4e02187ccbbde9d82eaa49b9c8087f48ca b04a6267286c70b0261f962c03e90c1acbcdf942dbb8f34cd3d87aee1a0c28b2 d1e51a4de029e04ece0b1c075345baf3af171e98c3e97f6ed691c4db49fc724d
F 50132033f50e4b4b0b943602a0403d32cc62742fa9ed3619711ef25267502cb4 3776dc34d36ed683f5c1dd26aa723c78704c4b20a99729eaf7741e554cbf287a a42c7f9573af1575e0f82e1cc4a6ff8576d4b2c96177f3893ac325ea8415625e
H 3b642c56534468be9f3101a707a044c76716bee6c785cae798cc416d6c4ad4d9 88bb6be235319199257718f542a1c2f0f27704c654d2e9bf69e0e6c8e896c66d c11197770fbbc03290370cad8d6d911b80d6e72a404ef742034986cc01bd7e25
```
