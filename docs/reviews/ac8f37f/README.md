# 合并 PR #23 后的复核与修订

[基线 ac8f37f](https://github.com/SlowMorningBear/PMx_edu/commit/ac8f37f8b9a4366696f0496ea45a814ed307ced2) 已通过 [Pages 发布工作流](https://github.com/SlowMorningBear/PMx_edu/actions/runs/52671682299)。发布后比对了首页、入口脚本、样式、课程工坊与作业分块的响应字节。本报告描述该基线之后的修改。分支改动需合并并成功发布后才能在公开站点使用。

## 优先修复的问题

| 触发条件 | 风险与处理 | 核查入口 |
|---|---|---|
| 导入档案时备份写入成功，主档案因配额失败 | 旧备份可能被覆盖。现在还原原始备份，遇到另一标签页已改写或回滚失败时提示核查。保留当前档案，允许在配额恢复后重试。 | [存储实现](../../../web/src/utils/profileStore.ts) |
| 学员在第一版已答题，课程升级后再次打开 | 历史答案会提前揭晓，近期统计混入旧题。保留首答，当前成绩、错题与雷达的作答部分只读现行题版。打开练习记录可直达更新题。查看其他选项不会改变已提交的答案。 | [题版回归](../../../tests/revisedDecisions.test.ts) |
| 皮下桥接下限略低于 0.80，DDI 指标略低于 1.02，或 QT 上限略低于 10 ms | 舍入可使读数与结论相反。显示值只在必要时提高精度。对照 0.79996、1.0198、9.9999 及恰好等于界值的情景，核查卡片、图表与判定。 | [定量边界](../../../tests/quantitativeBoundaries.test.ts) |
| 复制权限被拒或浏览器未提供剪贴板 | 仅写入成功后显示成功。失败时提供可选中文本，Escape 返回原按钮。验证课程直达链接、方案概要、英文模板和实验室链接。 | [复制控件](../../../web/src/components/CopyButton.tsx) |
| 在 320 像素下展开练习记录、悬停皮下桥接图 | 推荐课程撑宽卡片，图表提示超出右侧。约束推荐按钮宽度，精简图轴标签，增加对展开状态和实际悬停位置的检查。 | [浏览器回归](../../../scripts/check_learning_continuity.py) |

## 继续学习与作业

- 概览沿用原有的主按钮。仅在当前标签页记忆合法课程路径、幕与选定题号。成功更换学习档案后清除位置。模拟参数、作业正文和自由文本不会写入该位置。
- 第五幕题末提供默认折叠的“保存或恢复草稿”。主作业和迁移题分别下载，恢复前校验题版、题面、题表和题型，需本人确认。草稿不能交卷。锁定作品、参考答案和自评保持隔离。详见[作业说明](../../teaching/assignments.md)。
- 位置记录依赖浏览器存储，不能跨设备同步。草稿由学员本人保管，未加密。切换页面前未下载的回答无法找回。

## 课程内容与证据

1. C38 对照 [FDA 2016 年指南](https://www.fda.gov/media/88622/download) 区分美国 351(k) 申请、使用非美国参照药资料的科学桥接和课堂三臂方案。42.4 与 39.6 mg 相对于 40 mg 标示量差 7 个百分点，不能直接当作暴露差。候选每臂 95 人仍待评估，代码只模拟一个终点。
2. C116 原脚本没有选量步骤，无法支持课件中的特定家族错误率。新增共享对照的三剂量择优、部分空假设及单一比较对照。按每个情景 20,000 次输出模拟标准误。固定阶段权重和多重性调整分别比较，完整封闭检验尚未验证。[复算表](../../teaching/course-artifacts.md#c116-的四个仿真情景)列出结果与边界。C38 与 C116 的决策题已换版，案例和选项标识沿用原值。
3. 修复 C116、C118 议题所引的指南入口和 P50 文献归属。C68、C104 均可追溯至 PMID 33768368。新增检查确保 PubMed 链接与指定标识相符。553 条为引文记录数，含重复来源。[来源复核](../../teaching/source-review.md)区分元数据、历史原文和课堂推演。
4. C06、C27、C46、C51、C54 原先缺少输入对象。现在下载的 R 脚本内含固定种子的虚构数据，并对区间、嵌套模型、反算可达性、共同起点和配对数据进行检查。[复跑说明](../../teaching/course-artifacts.md)覆盖 51 份 R 与 25 份 Python 的实际执行范围。

## 复测及后续维护

在仓库根目录按 [CI 工作流](../../../.github/workflows/verify-pr.yml) 安装依赖。先运行 `npm run verify:all` 和 `npm run test:e2e`，再用同一生产构建检查界面。CI 中另有离线演练，使用虚构作品和模拟评分。

```sh
python3 scripts/check_visual.py dist --out artifacts/layouts
python3 scripts/check_accessibility.py dist
python3 scripts/check_learning_continuity.py dist --out artifacts/continuity
python3 scripts/check_assignments.py dist
python3 scripts/check_exercises.py dist --width 320
```

- 布局矩阵覆盖 12 个页面、6 种宽度和两种主题。另测权限被拒、容量不足、草稿回读及旧版重答。自动化不能确认读屏实际听感或真实学员的理解程度。
- 普通 CI 不包含离线 Pyodide 资源和完整 R 环境。课件变更后按复跑说明执行专项检查。缓存执行不验证公网 CDN，脚本能运行也不能证明科学结论。
- 7 份带 R 入口的 mrgsolve 课件仍需在匹配版本与编译工具链下验证。14 份裸模型与 21 份 NONMEM 文件保留为教学骨架。后续应先明确模型输入、单位和参考输出，再逐案补测试数据或控制段，避免把空表头当成可拟合数据。
- [基础课盲评与试答](https://github.com/SlowMorningBear/PMx_edu/issues/6)、[真实读屏听测](https://github.com/SlowMorningBear/PMx_edu/issues/15)、[学员作业双评与第 14 天迁移](https://github.com/SlowMorningBear/PMx_edu/issues/19)保留开放。模拟材料不计入任何真人验收。
