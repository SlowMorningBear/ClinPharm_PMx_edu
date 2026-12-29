# 03　Campaign War Room 与 PMx Clinic

[总览](README.md) · [复核脚本](07-reproduction.md) · [实施顺序](06-roadmap.md)

模拟盘最值得保留的设计是把早期数据质量、后续决策、资源与复盘放在一局中。当前最重要的改进是让学员能从已提供的数据解释每一个结果。以下均为教学软件测试，比较的是平台自己的记录、声明与计分规则。

## W1　模拟数据和诊断结论相互矛盾 · P0

按 9 个原型各取 202600–202699 共 100 个连续种子，标准模式，不带前序干预，按测试文件中的隐含因素选项及体重项构造 Stage 3 规格，使用默认 M1。固定选法便于比较，不代表真实学习者。每局按所有记录中的 `blq` 布尔值重算比例，按界面保留一位小数。另比较系统内部 15% 分支、ΔOFV 及回执文字。

| 检查 | 复现次数 | 解释 |
|---|---:|---|
| 记录比率与显示值不同 | 600 / 900 | [引擎](https://github.com/SlowMorningBear/PMx_edu/blob/bdc95a9f7b3589b56fb9e777d9b8d57f89645394/web/src/engine/campaignEngine.ts#L1616-L1632) 对实算比例强制设置了随原型和种子变化的下限 |
| 记录比率低于 15%，却进入要求 M3 的分支 | 300 / 900 | 上一行的子集，改变尾相预测、方法提示和 M3 加分 |
| ΔOFV ≥ −10.83，回执仍称远超该门槛 | 76 / 900 | 回执由是否猜中设定因素驱动，[判断逻辑](https://github.com/SlowMorningBear/PMx_edu/blob/bdc95a9f7b3589b56fb9e777d9b8d57f89645394/web/src/engine/campaignEngine.ts#L1784-L1789) |
| 上一类中 ΔOFV 甚至为正 | 62 / 76 | 例如 CD3_TCE、202600 得 +6.2 |

[页面](https://github.com/SlowMorningBear/PMx_edu/blob/bdc95a9f7b3589b56fb9e777d9b8d57f89645394/web/src/pages/CampaignSimulatorView.tsx#L1108-L1117) 写「实测尾相 BLQ」，引擎最初计算的分母却是全时段，再应用下限。CD3_TCE、202604 这局 180 行零个 BLQ，页面仍给 **21.8%**。即使只取尾相也不可能从零个标记得到这个比例。以上为确定性样本内统计，不能相加、不能外推成所有运行的概率。15% 与 −10.83 都只是对照当前代码的内部规则。

**修复和验收。** 逐个指标公开分子、分母、时间范围和未纳入原因。如果课程需要一定比例的 BLQ，应在生成教学数据时满足条件，统计层只读记录。把「因素识别」「数值改善」「模型适用性」分成三项，文字和颜色由同一判断产生。重跑固定 900 局，要求记录、画面、反馈和评分之间的矛盾为零，再用保留的另一批种子检查。

## W2　生成参数、代理量与估计量混用 · P1

| 环节 | 可核对实现 | 应如何呈现 |
|---|---|---|
| Stage 1 | [605–611 行](https://github.com/SlowMorningBear/PMx_edu/blob/bdc95a9f7b3589b56fb9e777d9b8d57f89645394/web/src/engine/campaignEngine.ts#L605-L611) 的几个候选值源于隐藏最优值的固定比例和下限，早于展示数据的生成 | 区分关卡设定、可推导量和拟合输出。不能从表格复算时，展示生成规则并取消实证推断措辞 |
| 单位 | [440 行](https://github.com/SlowMorningBear/PMx_edu/blob/bdc95a9f7b3589b56fb9e777d9b8d57f89645394/web/src/engine/campaignEngine.ts#L435-L448) 指定 MBq，[792–804 行](https://github.com/SlowMorningBear/PMx_edu/blob/bdc95a9f7b3589b56fb9e777d9b8d57f89645394/web/src/engine/campaignEngine.ts#L790-L805) 未区分该单位就构造 `refDoseMg` 和 ng/mL。非口服分支还对标为 L/h 的 CL 乘 24 生成 [AUC 代理值](https://github.com/SlowMorningBear/PMx_edu/blob/bdc95a9f7b3589b56fb9e777d9b8d57f89645394/web/src/engine/campaignEngine.ts#L576-L600) | 将活度、质量、每体重质量和给药间隔拆为不同类型。缺少量纲依据的输出应标为模拟分数或不可计算 |
| Stage 2 | [虚构观测](https://github.com/SlowMorningBear/PMx_edu/blob/bdc95a9f7b3589b56fb9e777d9b8d57f89645394/web/src/engine/campaignEngine.ts#L765-L789) 带噪声，[estimatedBeta](https://github.com/SlowMorningBear/PMx_edu/blob/bdc95a9f7b3589b56fb9e777d9b8d57f89645394/web/src/engine/campaignEngine.ts#L964-L975) 使用生成参数 | 并列显示生成真值、从数据复算的估计和不确定性，标明何时允许学员看真值 |
| Stage 3 | [1654–1693 行](https://github.com/SlowMorningBear/PMx_edu/blob/bdc95a9f7b3589b56fb9e777d9b8d57f89645394/web/src/engine/campaignEngine.ts#L1654-L1693) 逐行计入残差，特定分支固定减 11.4。[1719–1754 行](https://github.com/SlowMorningBear/PMx_edu/blob/bdc95a9f7b3589b56fb9e777d9b8d57f89645394/web/src/engine/campaignEngine.ts#L1719-L1754) 由参数个数与倍率生成 κ，用残差均值与标准差展示 NPDE | 将情景化诊断演示与实际参数估计分区。显示「规则模拟」和参数来源，未经对应算法验证的数字不能称为实际 NONMEM 诊断 |

短期保留快速交互，增加「这个数怎样产生」说明。需要实证训练的课堂可离线制作已审阅的模拟数据、参考估计和诊断图，再在前端重放。这样仍能静态发布，也能让学员知道哪些数可复算。

## W3　目标不可达时仍显示推荐样本量 · P0

以 ORAL_KINASE、202604 直接进入 Stage 5，LOW 档显示疗效约 31.7%，按引擎返回的一位小数反算 ITT 约 31.32%，低于代码的对照 34%。系统仍给推荐 N=960。[2324–2357 行](https://github.com/SlowMorningBear/PMx_edu/blob/bdc95a9f7b3589b56fb9e777d9b8d57f89645394/web/src/engine/campaignEngine.ts#L2324-L2357) 用 `max(6.5, Δ)` 把负差转成正数，再按上下限截断，并未代回验证目标。

按当前模型的 `z = (Δ − 1.96 × SE) / 总预测标准差`，在 Δ 为负且分母为正时，任何正样本量的 z 都为负，正态分布函数值低于 50%，无法达到注释中的 80%。即使 Δ 为正，不确定性下限也可能使目标不可达。这里指出算法与自身目标冲突，未据此推荐真实样本量。

验收时区分「目标达到」「搜索范围内未达到」「模型下不可达」「输入不足」。可达时显示回代所获概率和假设，不可达时不显示推荐数。给出的 N 还应注明总计或每组，展示值裁剪与底层概率分别保留。

## W4　锁定结果、历史导航和终局计分 · P1

1. **回执会变，计分不变。** 打开 `#/campaign?archetype=CD3_TCE&seed=202600`，从 Stage 3 开始，不勾选就锁定，再勾第 1、4、6 项。[回执](https://github.com/SlowMorningBear/PMx_edu/blob/bdc95a9f7b3589b56fb9e777d9b8d57f89645394/web/src/pages/CampaignSimulatorView.tsx#L1165-L1175) 随 `liveS3` 变成「完美双因」，但[锁定值](https://github.com/SlowMorningBear/PMx_edu/blob/bdc95a9f7b3589b56fb9e777d9b8d57f89645394/web/src/pages/CampaignSimulatorView.tsx#L1231-L1241) 仍是之前的 `s3Out`，后续仍带偏倚。Stage 4 也有同类现象。锁定后应只读，若允许试算，明确标记未计分，重做时清空受影响的全部下游结果。
2. **一个事件出现两个说法。** 复核脚本中 CD3_TCE、202604 的 Stage 1 同时报触发 Hold 和零 Hold。[因果记录](https://github.com/SlowMorningBear/PMx_edu/blob/bdc95a9f7b3589b56fb9e777d9b8d57f89645394/web/src/engine/campaignEngine.ts#L1356-L1380) 应按事件事实生成，采样质量高不能覆盖已经触发的事件。
3. **PMR 标题与明细冲突。** 同一局 S/97、标题 1 项、字段 0 项。ORAL_KINASE、202604 仅把 Stage 4 附加选择由 `STRATEGIC_QUANT` 换到 `IGNORE_PUSH_THROUGH` 也得到 S/98、标题 1、明细 0。[标题](https://github.com/SlowMorningBear/PMx_edu/blob/bdc95a9f7b3589b56fb9e777d9b8d57f89645394/web/src/engine/campaignEngine.ts#L3027-L3055) 强制至少 1，[明细](https://github.com/SlowMorningBear/PMx_edu/blob/bdc95a9f7b3589b56fb9e777d9b8d57f89645394/web/src/pages/CampaignSimulatorView.tsx#L1857) 直接显示字段。建议记录逐条要求及来源，统一生成标题、计数、相关标签条款和导出内容。
4. **跳关起点定义不同。** 缺少 Stage 3 时，[可信度](https://github.com/SlowMorningBear/PMx_edu/blob/bdc95a9f7b3589b56fb9e777d9b8d57f89645394/web/src/engine/campaignEngine.ts#L1499-L1512) 可直接给高等级，[问询模块](https://github.com/SlowMorningBear/PMx_edu/blob/bdc95a9f7b3589b56fb9e777d9b8d57f89645394/web/src/engine/campaignEngine.ts#L2686-L2714) 却判证据不足。直接从 Stage 5 出发，[界面](https://github.com/SlowMorningBear/PMx_edu/blob/bdc95a9f7b3589b56fb9e777d9b8d57f89645394/web/src/pages/CampaignSimulatorView.tsx#L266-L274) 已计入 26 月和 14.5 的预算，[效率基准](https://github.com/SlowMorningBear/PMx_edu/blob/bdc95a9f7b3589b56fb9e777d9b8d57f89645394/web/src/engine/campaignEngine.ts#L3000-L3004) 未按同一规则计入历史。为跳关提供版本化的既有证据包，统一使用全程或剩余阶段口径。
5. **分享和回放。** 同页面点随机新分子后浏览器后退，地址恢复旧种子但画面仍为新种子。[本地状态](https://github.com/SlowMorningBear/PMx_edu/blob/bdc95a9f7b3589b56fb9e777d9b8d57f89645394/web/src/pages/CampaignSimulatorView.tsx#L140-L166) 仅初始化时使用传入值。[战报](https://github.com/SlowMorningBear/PMx_edu/blob/bdc95a9f7b3589b56fb9e777d9b8d57f89645394/web/src/engine/campaignEngine.ts#L3374-L3446) 包含摘要和因果轨迹，缺少完整有序动作及引擎版本。应明确「分享开局」「查看历史快照」「继续未完局」「逐步重演」四种能力。旧格式只读，新增版本用种子、难度、起点、组合模式、动作序列和引擎版本重算，并验证结果一致。

## W5　PMx Clinic 的处置与结果脱节 · P1

六个 QC 实验各固定正确异常行，遍历三个处置，共 18 次。每个实验三次的 `repairedNca` 均完全相同。[执行路径](https://github.com/SlowMorningBear/PMx_edu/blob/bdc95a9f7b3589b56fb9e777d9b8d57f89645394/web/src/engine/pmxClinicEngine.ts#L157-L184) 仅按所选行应用标准修复，处置选项参与评分。下表为选中最优处置所得的 100 分结果，斜线后为题内对照值。

| 实验 | CL/F 原值 → 修复 / 对照 | 半衰期原值 → 修复 / 对照 |
|---|---|---|
| QC-01 | 19.29 → 9.83 / 10.8 | 8.7 → 8.6 / 8.6 |
| QC-02 | 16.01 → 13.58 / 14.5 | 7.5 → 7.5 / 7.5 |
| QC-03 | 10.2 → 10.2 / 17.6 | 18 → 18 / 14.5 |
| QC-04 | 4.15 → 5.17 / 6.2 | 11.2 → 11.2 / 11.2 |
| QC-05 | 14.42 → 16.27 / 15.6 | 3.3 → 7.3 / 7.2 |
| QC-06 | 8.54 → 8.54 / 8.5 | 6.4 → 6.4 / 6.4 |

观测估计不必恰等于生成真值，真正的问题是反馈未说明算法与差值来源。[QC-03](https://github.com/SlowMorningBear/PMx_edu/blob/bdc95a9f7b3589b56fb9e777d9b8d57f89645394/web/src/engine/pmxClinicEngine.ts#L301-L315) 在第 14 天时间零点追加未来事件，不能补上已缺失的历史。题面写 0.01 h，记录为 0.05 h。[NCA](https://github.com/SlowMorningBear/PMx_edu/blob/bdc95a9f7b3589b56fb9e777d9b8d57f89645394/web/src/engine/pmxClinicEngine.ts#L61-L116) 排除给药行，末端斜率取不到时还默认 0.08，容易让缺失信息变成看似精确的数值。

优先将「你的处置结果」和「标准修复对照」分栏。每个选项展示实际发生的字段变化、排除原因及重算指标。只改变事件史的题展示时间轴或模型预测差异，解释为何观测 NCA 不变。数据不足时给出不可估标志。六个 .lst 练习应另验诊断依据、替代解释和再次失败后的检查路径。现有 [界面](https://github.com/SlowMorningBear/PMx_edu/blob/bdc95a9f7b3589b56fb9e777d9b8d57f89645394/web/src/components/PmxClinicWorkbench.tsx#L577-L607) 根据选项记完成并展示参考代码，本次没有运行 NONMEM 验证。
