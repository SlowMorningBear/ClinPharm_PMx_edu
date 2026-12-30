# 开发依赖与验证范围

本轮对应 [#17](https://github.com/SlowMorningBear/PMx_edu/issues/17)，以 0c7a22c 的依赖树为对照。采用 Node.js 24、npm 11、Python 3.12 和 Chromium。保留 React 18 和 Vite 6.4.6。本轮安装结果如下，公告库会变化，请用同一时间的两份审计结果比较。

| 锁文件组合 | 全量受影响包名数 | 省略开发依赖 |
|---|---:|---:|
| 原版 | 8 | 2 |
| 单独升级 Vitest 至 4.1.12 | 2 | 未单测 |
| 同时升级 KaTeX 至 0.18.2、Zod 至 4.6.6 | 0 | 0 |

[原始公告清单](dependency-advisories.tsv)按依赖路径保留各公告的标识、范围和等级。8 个包名共涉及 17 个不同的 GHSA。该统计反映受影响的安装版本，不能用来推断已部署站点的实际风险。

- Vitest 4 需要更新的 Node 运行环境。升级后测试依赖复用了顶层 Vite，移除了旧的嵌套 Vite、esbuild、vite-node 和 tinypool。验证时从干净安装运行测试、构建及浏览器检查。
- Zod 用于构建时校验。迁移后为参数记录明确指定字符串键。旧版与新版分别解析同一批 238 份资料及一份复核台账，检查深度相等。
- KaTeX 渲染仓库内公式。分别使用升级前后的版本对所有课程公式调用 `renderToString` 并设置 `throwOnError: true`，185 条均可渲染。公式能渲染不代表其适用条件已获独立确认。

复核时先在相邻目录以 `git worktree add --detach ../pmx-before 0c7a22c` 准备原版。两边运行 `npm ci`、`npm audit --json` 和 `npm audit --omit=dev --json`。比较锁文件、入口包体积和依赖路径。若出现新告警，保留输出并标出适用范围、负责人和复查日。再运行 `npm run verify:all` 与 `npm run test:e2e`。PR 工作流不发布站点，发布仍沿用既有流程。

Recharts 2 的维护状态和图表分块大小仍需单独评估，相关性能工作见 [#18](https://github.com/SlowMorningBear/PMx_edu/issues/18)。
