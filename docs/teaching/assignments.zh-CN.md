# 专题独立作业与评分示例

[English](assignments.md) · [文档首页](../README.zh-CN.md)

在概览页展开「专题独立作业」，或点击下表中的案例编号进入第五幕。每个专题都有一份主作业和一道迁移题。迁移题用新的数据和问题考查同一项能力。参加延迟评价时，请等到约定日期再打开迁移题。

## 作答与交卷

1. 选择「主作业」或「迁移题」。直接查看题表，或点击「下载原始表格 CSV」。数据为虚构示例，`NA` 表示缺失。
2. 完成四项回答，写清中间步骤、依据和局限。选择作答信心（1 最低，5 最高）。请勿填写个人信息。
3. 暂停时展开「保存或恢复草稿」，点击「下载草稿」。切换题型时两份回答分别保留，离开或刷新前需分别下载。续写时在对应题型下点击「选择草稿」，选中 `.draft.json`，再点「确认恢复」。恢复会替换当前回答和信心。草稿上限为 2 MB，案例、题型、题版和题面须匹配。
4. 交卷时点击「在本页提交并锁定」，再点「下载作品 JSON」。按教师指定的安全渠道交回作品。草稿不能交卷。页面不会自动上传回答，也不会将回答写入学习档案。
5. 下载后可点击「查看参考答案与自评」。两类 JSON 均不含参考答案和自评分。确认重做会清除本题的回答和自评。

## 按专题选择作业

| 专题 | 入口 | 主作业与交付格式 | 迁移题专查的误区 |
|---|---|---|---|
| 0 基础 | [C105](https://slowmorningbear.github.io/ClinPharm_PMx_edu/#/case/C105/act5) | 积分复算记录，比较两种插值 | 缺末点当零 |
| 1 小分子转化 | [C70](https://slowmorningbear.github.io/ClinPharm_PMx_edu/#/case/C70/act5) | 假设审阅表，统一清除率单位 | 体重缺失仍换算总量 |
| 2 肿瘤早期 | [C01](https://slowmorningbear.github.io/ClinPharm_PMx_edu/#/case/C01/act5) | 出处核对单，区分会议剧本与书目 | 转发同一来源被重复计数 |
| 3 生物药 | [C90](https://slowmorningbear.github.io/ClinPharm_PMx_edu/#/case/C90/act5) | 模型对照表，比较递推读数与极限 | 复用不适用的保留比例 |
| 4 新模态 | [C104](https://slowmorningbear.github.io/ClinPharm_PMx_edu/#/case/C104/act5) | 方法适用性说明，定位比较分母 | 由血浆值推断局部结果 |
| 5 肿瘤优化 | [C02](https://slowmorningbear.github.io/ClinPharm_PMx_edu/#/case/C02/act5) | 双视角简报，分别报告获益和事件 | 按可评价人数排序忽略缺失 |
| 6 生物药剂学 | [C113](https://slowmorningbear.github.io/ClinPharm_PMx_edu/#/case/C113/act5) | 决策备忘录，核对原始读数和方向 | 先舍入再判边界 |
| 7 相互作用与安全 | [C06](https://slowmorningbear.github.io/ClinPharm_PMx_edu/#/case/C06/act5) | 统计复核记录，检查上限判据 | 混用 SD 和 SE 或放宽严格不等式 |
| 8 免疫与罕见病 | [C38](https://slowmorningbear.github.io/ClinPharm_PMx_edu/#/case/C38/act5) | 来源更正单，核实标识与年份 | 混同底层来源和二手解读 |
| 9 感染与特殊人群 | [C117](https://slowmorningbear.github.io/ClinPharm_PMx_edu/#/case/C117/act5) | 敏感性分析记录，区分记录与行为 | 多个设备事件被当成多次服药 |
| 10 中枢与上市后 | [C47](https://slowmorningbear.github.io/ClinPharm_PMx_edu/#/case/C47/act5) | 风险沟通简报，复核重复报告 | 按事件数代替按人年比较 |
| 11 治理与申报 | [C52](https://slowmorningbear.github.io/ClinPharm_PMx_edu/#/case/C52/act5) | 模型验证审阅单，排查人员交叉 | 按行与按人加权的估计目标不同 |
| 12 建模 | [C61](https://slowmorningbear.github.io/ClinPharm_PMx_edu/#/case/C61/act5) | 跨专题排错表，串联 QC-03、C49 和 C61 | 比较两模型时使用不同观测子集 |

## 如何评分

教师可按作品 JSON 中的题号、题型、题版和题表核对四项回答。文件还记录信心和本地提交时间。每项独立给 0、1 或 2 分，缺失或方向错误给 0，方向正确但依据不全给 1，可复算且交代局限给 2。满分 8 分，信心不计分。重大方向错误需单独指出。

| 维度 | C105 可给 2 分的证据 | C113 可给 2 分的证据 |
|---|---|---|
| 数据判断 | 范围 0–3，首段含零，峰后仅一个点 | 写清情景与参照的比值，闭区间两端均包含 |
| 定量推理 | 线性分段 2、6，总和 8。下降段用对数梯形，总和为 2 + 4 / ln(2) ≈ 7.771 | 1.00 与 0.72 在窗内，0.48 比下限低 0.22 |
| 证据使用 | 两份摘要的观测积分可以复算，可靠外推没有足够末端点。迁移题填零会多出 8 mg·h/L | 高脂行同时推翻两份摘要。迁移题 1.80 和 1.81 均显示 1.8，结论相反 |
| 决策沟通 | 报插值与观测窗，说明缺晚期读数对外推的限制 | 点估计不足以判定等效，列出设计、样本量和变异等信息缺口 |

C61 跨专题例中，事件行不计入观测分母，三次计划观测中一次 BLQ。可计算的两个残差相消，平均绝对残差仍为 1。迁移题按共同的 p、r 两行计算，A 与 B 分别为 1 和 1.5。要求分开报告数据缺口与模型表现。

## 课堂使用范围

[英文题库](../../library/assignments/english.ts)和[中文题库](../../library/assignments/tasks.ts)均公开，参考答案随页面加载。锁定回答不能证明学员独立完成或此前未见过题目。如需分阶段发放未公开材料，或由两人独立评分，请参阅[离线分卷与双评手册](double-review.zh-CN.md)。
