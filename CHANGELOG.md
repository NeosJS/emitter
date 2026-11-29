# Changelog

此变更记录由 `@neosjs/release` 自动生成


## [2.0.0](https://github.com/NeosJS/emitter/compare/v1.0.3...v2.0.0) (2026-11-29)

### ⚠ BREAKING CHANGES

* 实例属性 release_time 重命名为 releaseTime

* test: 补充单元测试

- 覆盖订阅/发布、once、off、派发期间的增删、广播收发与异常消息、debug 日志
- 包含类型断言用例；CI 增加测试步骤

* ci: 通过 Trusted Publishing 自动发布到 npm

- 推送 v* 标签或手动触发时发布到 npm，使用 OIDC 短期凭据
- 校验标签与包版本一致，已发布版本自动跳过，预发布版本使用对应 dist-tag
- GitHub Release 的 notes 取自 CHANGELOG.md 对应段落
- package.json 补充 repository 字段

* docs: 完善 README

- 补充 subscribe / dispatch、通配符、链式调用、TypeScript 事件表与属性说明
- 更新方法签名，说明事件监听在实例间共享
- 补充多窗口同步的环境要求与限制

### 🐛 Bug Fixes

* 修复广播通道泄漏与 once 重入栈溢出等问题，优化事件派发性能 ([#1](https://github.com/NeosJS/emitter/issues/1)) ([e710daa](https://github.com/NeosJS/emitter/commit/e710daae9f9e3821e90d328181545c5d56bdd3b6))

### 🔥 Performance Improvements

* 取消CJS支持 ([cb1dd45](https://github.com/NeosJS/emitter/commit/cb1dd45041010ca5f1d9161732a9e220c8ec65de))

## [1.0.3](https://github.com/NeosJS/emitter/compare/v1.0.2...v1.0.3) (2025-10-21)

### 🔥 Performance Improvements

* 优化事件监听性能 ([43ea94d](https://github.com/NeosJS/emitter/commit/43ea94d6301613a395ae316ffd3e0030263681e7))
