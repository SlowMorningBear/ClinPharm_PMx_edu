# 01　学习效果、课程质量与课件可复现性

[总览](README.md) · [逐案数据](data/cases.csv) · [复核方法](07-reproduction.md) · [开发任务](06-roadmap.md)

## L1　选项长度可预测正确答案 · P0

学习者在第二幕提交前能看到主决策的 `label` 和 `summaryZh`、微决策的 `label`。见 [主决策界面](https://github.com/SlowMorningBear/PMx_edu/blob/bdc95a9f7b3589b56fb9e777d9b8d57f89645394/web/src/pages/CaseStudioView.tsx#L629-L673) 与 [微决策界面](https://github.com/SlowMorningBear/PMx_edu/blob/bdc95a9f7b3589b56fb9e777d9b8d57f89645394/web/src/components/ProgramDossierPanels.tsx#L413-L460)。我用一条完全不读专业内容的规则跑了全库。主决策选摘要字符数最多的一项，微决策选可见标题最长的一项。并列取原始顺序第一项，取完才与 `OPTIMAL` 比较。

| 题型 | 题量 | 按长度命中 | 命中率 | 最高长度并列 | 均匀随机期望 |
|---|---:|---:|---:|---:|---:|
| 四选一主决策 | 118 | 118 | 100% | 1 | 25% |
| 三选一微决策 | 472 | 392 | 83.1% | 18 | 33.3% |
| 合计 | 590 | 510 | 86.4% | 19 | 31.7% |

本次全部 590 题确实各有一个最优项，答案位置的总体分布也接近均匀。但 C59 至 C118 连续 60 题都可由案例编号按四项轮转预测。主决策只有 C06 的最长摘要并列，即使随机打乱顺序，另 117 题的长度信号仍保留。结果是当前题库上的描述性诊断，规则是看过题库后选的，不能推断实际作弊率或未见题成绩。

**如何改题。** 先修 8 门基础课和高风险结论涉及的案例。四项都交代行动、依据、代价和不确定性。把评价词、结论性修辞及详尽论证放到提交后，尤其是「放任」「寄希望于」这类暗示。每个干扰项应对应能说清的误区，并说明哪项新证据会改变选择。选择后先记录理由和信心，再展示专家评语。显示顺序按题和尝试固定随机，持久化只用稳定选项 ID。

**如何验收。** 建立长度、位置、措辞三种无需专业知识的对照。编辑可见训练题，另留一组由不同作者写的新题作盲测。建议把「同题型长度命中率高于随机基线 10 个百分点」作为人工复查触发线，报告题数和区间，避免靠填充废话达标。小样本逐题复核。组织有经验者与初学者独立答题，比较理由评分、选项区分度和两周后迁移题表现。完成新题验证前，首答率宜解释为练习记录。

## L2　预设能载入，学员却可能无法精确调回 · P1

对生产构建逐案打开第三幕，检查首屏加载完成后挂载的所有原生滑块。读取 React 写入的 `value` 属性和浏览器规范化后的 `input.value`，在 Chromium 中逐项比较。另用 React 服务端渲染核对最小值、最大值和步长，结论一致。

| 检查结果 | 控件实例 | 案例 |
|---|---:|---:|
| 低于最小值或超过最大值 | 35 | 24 |
| 范围内但不落在步长上 | 56 | 43 |
| 去重后存在偏差 | 91 / 499 | 60 / 118 |
| 未发现偏差 | 408 个一致实例 | 58 个无偏差案例 |

两类问题重叠 7 案。408 个一致实例分布于全库。一个滑块在两课复用计两次。另追踪了 672 个预设键实例，首轮渲染未发现完全没被读取的预设键，读取不保证单位和含义正确。当前检查不覆盖隐藏子页、按钮枚举、练习文字中新增的目标值或每一步操作。

例如 C113 载入后四个控件的原值与 DOM 值分别为 0.72 → 1、0.48 → 1、0.70 → 0.8、1.8 → 2.5。模型首算仍可使用原值。学员拖动后，界面不能精确回到原值。C08 的 284 会落到 282。详见 [91 条明细](data/sliders.csv)。[预设上下文](https://github.com/SlowMorningBear/PMx_edu/blob/bdc95a9f7b3589b56fb9e777d9b8d57f89645394/web/src/components/simulators/SimulatorPresetContext.tsx#L22-L49) 检查基础类型，[课程结构](https://github.com/SlowMorningBear/PMx_edu/blob/bdc95a9f7b3589b56fb9e777d9b8d57f89645394/library/schema/schemas.ts#L368-L389) 允许通用键值和自由文本，均不校验每个模拟器的范围、单位、枚举与实验步骤。

建议给每个参数定义键、单位、允许域、精度、校验条件和可见条件。控件、预设编译、题面提示与测试读取同一份定义。每步至少保存动作、目标控件、目标值、输出路径、期望方向或区间、容差、解释。在模型适用域内允许数值输入。越出适用域时应重写练习或换模拟器，禁止为了通过测试盲目放宽范围。

## L3　基础课逐项检查 · P0 / P1

基准为 [PMx_edu bdc95a9](https://github.com/SlowMorningBear/PMx_edu/commit/bdc95a9f7b3589b56fb9e777d9b8d57f89645394)。对 C105 至 C112 的 16 条引导实验逐项阅读，将操作要求与对应组件、引擎代码对照。八课各有至少一个步骤无法精确操作或预期与输出不符。这个结论仅涉及所列练习，不能外推到所有课程。所有数字仅用于复核教学软件。

| 课程原文 | 要求 | 发现 | 代码 | 建议验收方式 |
|---|---|---|---|---|
| [C105](https://github.com/SlowMorningBear/PMx_edu/blob/bdc95a9f7b3589b56fb9e777d9b8d57f89645394/library/cases/C105-nca-trapezoidal-extrapolation-pitfalls.json#L158-L163) | 实验 1 需选择 19 h，实验 2 要把间隔改为 48 h。 | 半衰期从 4 到 72，步长为 2。间隔只有 12 和 24。 | [控件](https://github.com/SlowMorningBear/PMx_edu/blob/bdc95a9f7b3589b56fb9e777d9b8d57f89645394/web/src/components/simulators/FihFrontierSimulatorsPack.tsx#L328-L344) | 支持精确输入和练习所需间隔。若考查 NCA，另提供可检查的浓度时间表和外推比例。 |
| [C106](https://github.com/SlowMorningBear/PMx_edu/blob/bdc95a9f7b3589b56fb9e777d9b8d57f89645394/library/cases/C106-one-vs-two-compartment-accumulation.json#L161-L166) | 预设间隔为 14 和 28 天，实验 2 还要求调整 Q 或 V2。 | 标题及图例固定为 Q3W 和 Q6W。三个滑块只能调整比较组剂量、体重和 CL。 | [控件](https://github.com/SlowMorningBear/PMx_edu/blob/bdc95a9f7b3589b56fb9e777d9b8d57f89645394/web/src/components/simulators/MabRegimenBridgeSimulator.tsx#L35-L80) [图例](https://github.com/SlowMorningBear/PMx_edu/blob/bdc95a9f7b3589b56fb9e777d9b8d57f89645394/web/src/components/simulators/MabRegimenBridgeSimulator.tsx#L127-L141) | 从实际输入生成图例，提供 Q、V2 的控制项，区分末周期和稳态。 |
| [C107](https://github.com/SlowMorningBear/PMx_edu/blob/bdc95a9f7b3589b56fb9e777d9b8d57f89645394/library/cases/C107-dose-proportionality-power-model.json#L158-L163) | 实验 1 要把 β 从 1.38 调到 0.64。 | 滑块从 0.55 起，步长 0.05，两个值均不能手动精确选取。 | [控件](https://github.com/SlowMorningBear/PMx_edu/blob/bdc95a9f7b3589b56fb9e777d9b8d57f89645394/web/src/components/simulators/FihFrontierSimulatorsPack.tsx#L328-L331) | 支持两位小数，验证手动恢复 1.38 后结果与初始化一致。 |
| [C108](https://github.com/SlowMorningBear/PMx_edu/blob/bdc95a9f7b3589b56fb9e777d9b8d57f89645394/library/cases/C108-exposure-response-logistic-foundations.json#L159-L164) | 实验 1 和 2 分别要比较 450 和 150 这两个输入。 | 滑块以 60 为起点，步长 60，两者均无法选到。 | [控件](https://github.com/SlowMorningBear/PMx_edu/blob/bdc95a9f7b3589b56fb9e777d9b8d57f89645394/web/src/components/simulators/OptimusErSimulator.tsx#L54-L61) | 允许输入题目指定的数值，核对单位、图表与当前值一致。 |
| [C109](https://github.com/SlowMorningBear/PMx_edu/blob/bdc95a9f7b3589b56fb9e777d9b8d57f89645394/library/cases/C109-poppk-covariate-scm-foundations.json#L156-L161) | 按指定顺序观察每步 ΔOFV 骤降，实验 2 将 90% 置信区间不含 1 等同于 p < 0.01。 | OFV 依次为 5115.2 → 6572.0 → 5469.7 → 1098.6 → 1063.8。首步上升，初始 ΔOFV 也非零。按同一双侧检验，90% 区间排除零假设值对应 p < 0.10，无法推出 p < 0.01。 | [模型](https://github.com/SlowMorningBear/PMx_edu/blob/bdc95a9f7b3589b56fb9e777d9b8d57f89645394/web/src/engine/pkpd/pmxMastery.ts#L589-L610) | 用同一批数据计算基线，说明相对基线或相对上一步。让学员解释首步恶化及统计显著性。 |
| [C110](https://github.com/SlowMorningBear/PMx_edu/blob/bdc95a9f7b3589b56fb9e777d9b8d57f89645394/library/cases/C110-ddi-static-model-fm-aucr-foundations.json#L159-L164) | 实验 2 要分别尝试将两个输入改为 10 和 50，观察 R1,gut 是否跌破 11。 | 前者最小值为 20，后者最大值也为 20。单独把每项直接传给引擎，分别输出 49.31 和 35.78。 | [控件](https://github.com/SlowMorningBear/PMx_edu/blob/bdc95a9f7b3589b56fb9e777d9b8d57f89645394/web/src/components/simulators/DdiCqtcLabSimulator.tsx#L127-L144) [模型](https://github.com/SlowMorningBear/PMx_edu/blob/bdc95a9f7b3589b56fb9e777d9b8d57f89645394/web/src/engine/pkpd/coreOncologyDdi.ts#L642-L659) | 让题目只使用可达输入。明确单变量与联合变化，附验证后的预期结果。 |
| [C111](https://github.com/SlowMorningBear/PMx_edu/blob/bdc95a9f7b3589b56fb9e777d9b8d57f89645394/library/cases/C111-food-effect-rba-be-90ci-foundations.json#L157-L162) | 实验 2 要把高脂系数从 1.62 改至 4.5，并观察策略反转。 | 滑块以 1 起步，步长 0.2，两值无法精确选回。直接调用引擎时 1.62、4.4、4.5、4.6 对应同一策略。 | [控件](https://github.com/SlowMorningBear/PMx_edu/blob/bdc95a9f7b3589b56fb9e777d9b8d57f89645394/web/src/components/simulators/FoodFormulationSimulator.tsx#L93-L101) [模型](https://github.com/SlowMorningBear/PMx_edu/blob/bdc95a9f7b3589b56fb9e777d9b8d57f89645394/web/src/engine/pkpd/bridgingSpecialtyPkpd.ts#L99-L106) | 先修订判断规则并验证边界，再更新题目。若考查生物等效性，还应增加区间估计练习。 |
| [C112](https://github.com/SlowMorningBear/PMx_edu/blob/bdc95a9f7b3589b56fb9e777d9b8d57f89645394/library/cases/C112-renal-hepatic-impairment-foundations.json#L167-L172) | 实验 2 要观察中度组总量比 1.35 和游离比 2.16 越过 2.0 上限。 | 预设实算 1.23 和 1.60，结论相反。中度组乘数写死为 1.3，相关滑块只作用于重度组。 | [控件](https://github.com/SlowMorningBear/PMx_edu/blob/bdc95a9f7b3589b56fb9e777d9b8d57f89645394/web/src/components/simulators/OrganImpairmentSimulator.tsx#L61-L78) [模型](https://github.com/SlowMorningBear/PMx_edu/blob/bdc95a9f7b3589b56fb9e777d9b8d57f89645394/web/src/engine/pkpd/biologicsSpecialPop.ts#L530-L551) | 统一题面与模型中的分组假设，用自动化测试校验目标分组是否响应控件。 |

### 从练习失配判断填充优先级

- **C105 和 C111** 应分别加入可操作的 NCA 数据视图和区间估计练习。现在较容易看到一个结果，难以检查产生结果的中间数据。让学员交付一张带单位、假设和不确定性的分析表，能够用独立工具复算。
- **C117** 描述每日口服依从性与漏服，却调用固定 56 天周期的长效注射模型。预设吸收半衰期为 3 天，练习还要求 0.5 天，控件从 10 天起。图题固定写四次，配置为七次。参见 [案例](https://github.com/SlowMorningBear/PMx_edu/blob/bdc95a9f7b3589b56fb9e777d9b8d57f89645394/library/cases/C117-real-world-adherence-mems-forgiveness-pk.json#L150-L174)、[控件](https://github.com/SlowMorningBear/PMx_edu/blob/bdc95a9f7b3589b56fb9e777d9b8d57f89645394/web/src/components/simulators/AdvancedSimulatorsPack.tsx#L116-L143) 和 [引擎](https://github.com/SlowMorningBear/PMx_edu/blob/bdc95a9f7b3589b56fb9e777d9b8d57f89645394/web/src/engine/pkpd/bridgingSpecialtyPkpd.ts#L249-L272)。建议将原模型限定于长效示例，另用带时间戳的虚构事件表训练漏记、漏服与观测不确定性的区分。
- **C65 和 C116** 需要区分设计阶段的理论量与观测数据的统计推断，见 [模型复核](02-models.md)。现有模拟器没有输出重估后的把握度，不能要求学员从图中读取。

## L4　下载、在线执行和教学骨架应分级 · P1

一案一段，共 118 段。静态核查发现至少 41 段需要额外数据、包装或不同的使用方式。没有把所有片段当作运行失败，也没有认定其余 77 段可以独立运行。

| 类型 | 数量 | 已查事实 | 交付建议 |
|---|---:|---|---|
| Python | 25 | 25 段通过 CPython 3.12 AST 解析。[C52](https://github.com/SlowMorningBear/PMx_edu/blob/bdc95a9f7b3589b56fb9e777d9b8d57f89645394/library/cases/C52-aiml-sciml-ichm15-credibility.json#L162-L166) 读 `df` 时没有初始化。加载 pandas 并不会创建该对象 | 给 C52 配数据字典和虚构输入。在全新隔离环境做首跑、重复运行、换课与超时测试 |
| R | 51 | 至少 C06、C27、C46、C51、C54 依赖预置对象。[C06](https://github.com/SlowMorningBear/PMx_edu/blob/bdc95a9f7b3589b56fb9e777d9b8d57f89645394/library/cases/C06-sm-ddi-ara-cqtc.json#L173-L178) 依赖 `cqtc_df`，仅取出系数和协方差，未算完所述上限 | 显示缺失对象，配最小数据、依赖版本及期望输出 |
| mrgsolve | 21 | 14 段以 `$PARAM` 开头的裸模型与 7 段带 R 包装的课件统一下载为 `.R`，如 [C01](https://github.com/SlowMorningBear/PMx_edu/blob/bdc95a9f7b3589b56fb9e777d9b8d57f89645394/library/cases/C01-tce-fih-mabel-sud.json#L180-L183) | 裸模型按模型文件交付，操作入口与模型分开，附加载方式 |
| NONMEM | 21 | 14 段无 `$DATA`，另 7 段指向库中未附的 CSV，涉及 C58、59、61、63、66、88、109 | 区分片段和完整控制流。完整包附合成数据和字段检查，在有许可环境记录运行结果 |

[下载与浏览器 Python](https://github.com/SlowMorningBear/PMx_edu/blob/bdc95a9f7b3589b56fb9e777d9b8d57f89645394/web/src/pages/CaseStudioView.tsx#L204-L289) 走扩展名分支、字符串搜包和共享 Pyodide 实例。片段依赖缺失时应先提示，避免呈现一键可运行。共享实例可能使变量跨课残留，异步返回也可能写入新课同序号的输出。建议按 `caseId + snippetId + runId` 隔离结果，单独 worker 限时、可取消、可重启。首次下载失败、离线和本地下载都要有明确反馈。本次未执行全部下载课件，未验证外部 Pyodide 的完整加载。

## L5　错题复盘与能力雷达 · P1

在新档案打开 C01 第二幕，选 B 后提交，再点 A。评语变为 A，存储仍为 B，次数为 1，没有再次提交按钮，刷新恢复 B。[代码](https://github.com/SlowMorningBear/PMx_edu/blob/bdc95a9f7b3589b56fb9e777d9b8d57f89645394/web/src/pages/CaseStudioView.tsx#L629-L706) 允许切换正在查看的选项，但写入动作仅在首次提交时可见。微决策锁定后直接阻止改选。错题列表只展示最新六项，点击只传案例与幕次，无 `issueId` 定位，见 [面板](https://github.com/SlowMorningBear/PMx_edu/blob/bdc95a9f7b3589b56fb9e777d9b8d57f89645394/web/src/components/CompetencyRadarPanel.tsx#L255-L281)。

建议区分「原提交」「对照其他方案」「重新盲答」三个状态。记录题目版本、首次答案、最新答案、历史尝试、查看提示和复习时间。复答通过后从待办移到历史，保留首次成绩。允许打开全部错题、按专题或误区筛选，直达具体议题。出现内容修订时，保留旧成绩和版本，重新生成待复习任务。

[能力计算](https://github.com/SlowMorningBear/PMx_edu/blob/bdc95a9f7b3589b56fb9e777d9b8d57f89645394/web/src/utils/learningProfile.ts#L329-L401) 在没有答题时使用 100% 完成率权重，有了答题后切成完成率与正确率各 50%。手工标记一个维度全部掌握、零答题即可得 100，之后首次答错反降至 50（不含工坊加分）。反过来零完成、只答对一题也能得 50。建议把学习覆盖率、独立作答表现、延迟复习结果和模拟盘结果分开显示。未测维度显示「待评估」，列出分子、分母与推荐理由。旧档案缺历史时显示未知，避免反推不存在的首次记录。
