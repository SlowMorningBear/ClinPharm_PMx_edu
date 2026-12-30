# PMx_edu 文档目录

[课程首页](https://slowmorningbear.github.io/PMx_edu/) · [快速开始](../README.md) · [项目简介](../ABOUT.md)

## 学习与授课

| 想做什么 | 从哪里开始 |
| --- | --- |
| 按问题选课，查案例编号 | [13 个专题与案例索引](teaching/curriculum.md) |
| 下载数据、恢复草稿、交作业或核对答案 | [专题作业与评分示例](teaching/assignments.md) |
| 运行第三幕的 Python、R 课件，区分本地脚本与教学骨架 | [课件运行条件](teaching/course-artifacts.md) |
| 检查文献、指南版本及模拟问答的依据 | [课程出处与复核范围](teaching/source-review.md) |
| 按课程或模拟器追溯公式、数值和引文 | [118 个案例与 40 套模拟器复核](reviews/ee9abce/README.md) |
| 查清 C109 方差偏低、性别效应变号及优化警告 | [抽样、剖面区间和 SAEM 交叉验证](reviews/4204924/README.md) |
| 核对 C58 区间和 C109 的四个随机效应 | [群体估计、重复模拟与 R 交叉验证](reviews/a4a058e/README.md) |
| 查阅核心主张、边界校验、C58 稳定性和 C109 参数恢复 | [逐案证据与群体估计](reviews/193e243/README.md) |
| 下载 NONMEM 合成数据，比较 C58 的 nlme、FOCE 和 SAEM | [21 份控制流与 C58 估计诊断](reviews/2db1de5/README.md) · [首轮方程复算](reviews/5db3801/README.md) |
| 查看基础路线 40 道决策题的修改依据 | [题版与评分示例](teaching/foundations-assessment.md) |

教师可选用[离线分卷和双评工具](teaching/double-review.md)。本版无需学员反馈、真人试测或随访。工具示例和自动化检查使用合成记录，不据此评价学习效果。

## 开发与复测

从[本地运行](../README.md#本地运行与验证)开始。修改课程后先用 `npm run validate:library` 更新索引和分块，提交前运行 `npm run verify:all` 和 `npm run test:e2e`。

| 修改范围 | 复测入口 |
| --- | --- |
| 导航、主题、小屏布局、作业操作 | [视觉对照、测试矩阵和完整命令](engineering/visual-review.md) |
| 键盘、焦点、控件名称与读数错误 | [无障碍检查](engineering/accessibility.md) |
| 模拟器参数、案例预设和练习读数 | [参数及练习回归](engineering/presets.md) · [数值对照脚本](../scripts/verify_math_models.py) |
| 首屏、模拟器与引用资料的加载 | [页面性能复测](teaching/route-performance.md) |
| 工具链和依赖变更 | [依赖与验证范围](engineering/dependencies.md) |

[PR 工作流](../.github/workflows/verify-pr.yml)只执行检查。[发布工作流](../.github/workflows/deploy.yml)在推送到 `main` 或手动触发后重新验证，成功后发布 `dist/`。仓库文档由 GitHub 直接显示。

## 历史评估

- [基线 ac8f37f 与 PR #24 的修订](reviews/ac8f37f/README.md)记录了学习档案、题版、数值边界、课件和证据的回归结果。
- [首轮评估 bdc95a9](reviews/bdc95a9/README.md)保留当时的缺陷、复现材料和开发计划。文中的优先级与待办反映当时的版本。
