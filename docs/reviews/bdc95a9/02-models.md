# 02　定量引擎与统计方法复核

[总览](README.md) · [40 个模拟器与现有断言](data/engines.csv) · [可复算示例](07-reproduction.md)

本页所有输入、量纲和阈值都用于检查软件内部一致性。结论不用于临床决策，也不把软件的简化阈值当作监管要求。P0 表示可能把错误方向教给学员，建议先暂停相关自动结论或标注不适用，再修复和重新验收。这里没有改动运行行为。

## M1　低于下限时仍给出无限制结论 · P0

[食物效应引擎](https://github.com/SlowMorningBear/PMx_edu/blob/bdc95a9f7b3589b56fb9e777d9b8d57f89645394/web/src/engine/pkpd/bridgingSpecialtyPkpd.ts#L86-L112) 对每个场景检查上下界，汇总分支却只比较部分边界。第一分支只要求空腹不低于下限、高脂不高于上限、比值不超过 1.25，忽略了高脂过低和低脂出窗。[结果卡](https://github.com/SlowMorningBear/PMx_edu/blob/bdc95a9f7b3589b56fb9e777d9b8d57f89645394/web/src/components/simulators/FoodFormulationSimulator.tsx#L122-L141) 把所有高脂出窗统一解释为击穿上限。

| 默认案例 | 模型设定窗 | 空腹 | 低脂 | 高脂 | 实际汇总 |
|---|---|---:|---:|---:|---|
| [C48](https://github.com/SlowMorningBear/PMx_edu/blob/bdc95a9f7b3589b56fb9e777d9b8d57f89645394/library/cases/C48-oral-peptide-snac-ultra-low-f.json#L169-L177) | 0.70–2.50 | 1.00 | 0.65 | 0.35 | `NO_FOOD_RESTRICTION` |
| [C113](https://github.com/SlowMorningBear/PMx_edu/blob/bdc95a9f7b3589b56fb9e777d9b8d57f89645394/library/cases/C113-bcs3-negative-food-effect-transporter.json#L150-L170) | 0.70–1.80 | 1.00 | 0.72 | 0.48 | `NO_FOOD_RESTRICTION` |

在 C113 第三幕可直接看到「无进餐限制」「0.48×」「击穿安全上限」同时出现。0.48 明明小于 0.70。建议从同一份逐场景判定生成颜色、方向、文字和汇总。任何受评场景越界，都不能输出全部不受限。测试覆盖低、内、高三种状态的组合、上下限恰好相等、舍入前后跨界和输入上下限颠倒。单独复核该课策略的专业适用性，避免把一个反向结论机械改成另一个绝对建议。

## M2　全体超限仍返回起始值 · P0

[引擎](https://github.com/SlowMorningBear/PMx_edu/blob/bdc95a9f7b3589b56fb9e777d9b8d57f89645394/web/src/engine/pkpd/frontierAndFih.ts#L713-L762) 把 `maxSafeCohortDose_mg` 初始化成第一项，仅在未超限时更新。[控件和绿色结果卡](https://github.com/SlowMorningBear/PMx_edu/blob/bdc95a9f7b3589b56fb9e777d9b8d57f89645394/web/src/components/simulators/FihFrontierSimulatorsPack.tsx#L328-L365) 允许复现。用标准翻倍、起点 20、β=1、半衰期及间隔均 24、上限 50 运行。第一项计算为 72，六项都超限，停止索引为 1，卡片仍显示 20 为「最大安全稳态队列剂量」。

采用带状态的结果，区分「没有符合项」「部分符合」「当前测试范围内均符合」。空集返回空值，隐藏绿色数字。超限信息应优先于亚比例趋势提示。另需写清 `sdAuc` 的积分时间窗。若它指单次全程 AUC，在线性时不应再乘蓄积比作为稳态单间隔 AUC。若指截断 AUC，需说明截断与间隔的关系。当前定义不足以验证这一步，列为待专业核对项。

## M3　吸收和消除速率相等时曲线清零 · P1

[长效释放积分](https://github.com/SlowMorningBear/PMx_edu/blob/bdc95a9f7b3589b56fb9e777d9b8d57f89645394/web/src/engine/pkpd/bridgingSpecialtyPkpd.ts#L249-L292) 把分母截断为至少 10⁻⁶，却仍然相减两个相同的指数。C21 其余预设不变，吸收半衰期为 10 天，消除半衰期依次设成 9、10、11 天，第 7 天的计算输出依次为 14538.5、**0**、15268.1 ng/mL。[输入范围](https://github.com/SlowMorningBear/PMx_edu/blob/bdc95a9f7b3589b56fb9e777d9b8d57f89645394/web/src/components/simulators/AdvancedSimulatorsPack.tsx#L116-L140) 允许精确相等。

对这个线性单次模型，令两速率同为 k，解析极限为 `(D/V) × k × t × exp(−k×t)`，换算后应约为 14933.87 ng/mL。建议在相等点取极限，邻域使用稳定的指数差求法。对相等点、两侧微小扰动、总量守恒和非负性做回归，同时检查 [Python 对照](https://github.com/SlowMorningBear/PMx_edu/blob/bdc95a9f7b3589b56fb9e777d9b8d57f89645394/scripts/verify_math_models.py#L200-L223) 是否也在相等点失效。

## M4　固定 168 天末段不总代表周期稳态 · P1

[二房室计算](https://github.com/SlowMorningBear/PMx_edu/blob/bdc95a9f7b3589b56fb9e777d9b8d57f89645394/web/src/engine/pkpd/coreOncologyDdi.ts#L524-L593) 取 168 天末尾一个给药间隔。在线性、仅中央室清除且以静脉输入的本模型里，到达周期稳态时，一个周期输入量应等于清除量，因此参考组 `Cavg,ss = D / (CL × τ)`。用代码同一体重校正的 CL 单独复算。

| 案例 | 参考/比较间隔，天 | 页面参考值 | 解析稳态值 | 相对差异 |
|---|---|---:|---:|---:|
| C05 | 21 / 42 | 43.13 | 43.29 | −0.37% |
| C22 | 30 / 84 | 77.69 | 81.01 | −4.10% |
| C36 | 28 / 84 | 60.77 | 62.04 | −2.05% |
| C90 | 28 / 84 | 69.63 | 79.77 | −12.71% |
| C106 | 14 / 28 | 71.06 | 71.43 | −0.52% |

固定 168 天还会让 C22 的 30 天参考周期与终点错位。[标题和图例](https://github.com/SlowMorningBear/PMx_edu/blob/bdc95a9f7b3589b56fb9e777d9b8d57f89645394/web/src/components/simulators/MabRegimenBridgeSimulator.tsx#L108-L141) 固定 Q3W/Q6W，五案里只有 C05 相符。建议分离「24 周内」和「理论稳态」两个输出，稳态按周期收敛或解析解求得，图例来自当前输入。对上述五案验证收敛容差与时间相位，报告未收敛状态。

## M5　PopPK 的基线、改善量和森林图 · P1

[引擎](https://github.com/SlowMorningBear/PMx_edu/blob/bdc95a9f7b3589b56fb9e777d9b8d57f89645394/web/src/engine/pkpd/pmxMastery.ts#L574-L613) 将基准 OFV 固定为 1995。注释所列默认四项组合本身算出 5115.2，所以页面展示 ΔOFV=+3120.2。四项切换后为 1063.8，页面给出 −931.2，按初始显示值相减约为 −4051.4。两者会改变学员对变化幅度的判断。

建议从同一组数据、同一目标函数和相同缺失处理计算基准，明确「相对基准」或「相对上一步」。基准对自身必须为零。目标函数不同或模型不具可比性时提示无法直接比较。C109 另有 90% 区间与 p 值混淆，见 [基础课表](01-learning.md)。条件数及森林图数值部分由规则或常量给定，应分别标明示意值与实算值。

## M6　MCP-Mod 的检验名称、阈值和课文不一致 · P0

[实现](https://github.com/SlowMorningBear/PMx_edu/blob/bdc95a9f7b3589b56fb9e777d9b8d57f89645394/web/src/engine/pkpd/frontierAndFih.ts#L47-L116) 由预设真均值计算统计量，使用固定 2.18，并按 `exp(0.85 × ΔT)` 加权。[结果文案](https://github.com/SlowMorningBear/PMx_edu/blob/bdc95a9f7b3589b56fb9e777d9b8d57f89645394/web/src/engine/pkpd/frontierAndFih.ts#L134-L138) 将越过临界值解释成「确立 PoC」。这里没有从样本观测做出该推断。建议先改称设计情景下的理论信号强度，注明权重为启发式算法。若要教授正式检验，应单列数据生成、拟合、误差控制和结果解释，报告实际采用的方法。

- [C65](https://github.com/SlowMorningBear/PMx_edu/blob/bdc95a9f7b3589b56fb9e777d9b8d57f89645394/library/cases/C65-pmx-mcp-mod-phase2-dose-finding.json#L145-L195) 预设 Emax=12、目标差异 9，成对统计量 2.32。按实验 1 写的 16 和 11 重新算，结果为 **3.10**，与声称低于 2.50 相反。课件讲 ΔAIC，实际权重依赖 ΔT。还需区分连续寻根与步长为 2 的网格搜索。
- [C116](https://github.com/SlowMorningBear/PMx_edu/blob/bdc95a9f7b3589b56fb9e777d9b8d57f89645394/library/cases/C116-ich-e20-adaptive-seamless-pkpd-ssr.json#L150-L173) 预设下 MED 返回 **100**，题面写约 55–65。实验要求读出重估把握度，返回结构没有此字段。建议先移除不可观察的目标，再单独建设该练习。

### 对 2.18 的独立压力测试

固定代码所列五组和四个中心化、单位范数对比。零假设下各组均值独立正态，组间等样本、同方差，各对比共享同一批组均数及同一个残差方差估计。NumPy 2.3.5，种子 202604，200 万次。考查把 2.18 用作最大单侧统计量临界值时的家族错误率（FWER）。

| 方差条件 | 超过 2.18 的概率 | 蒙特卡洛标准误 | 97.5% 分位数 |
|---|---:|---:|---:|
| 已知方差 | 3.917% | 0.014 个百分点 | 2.362 |
| 每组 25，自由度 120 | 4.155% | 0.014 个百分点 | 2.393 |
| 每组 45，自由度 220 | 4.035% | 0.014 个百分点 | 2.377 |
| 每组 120，自由度 595 | 3.954% | 0.014 个百分点 | 2.369 |

在这些明确假设下，结果高于代码注释的 2.5%。这是对临界值的独立统计检查，不能解释为产品实测误报率。网页本身使用确定性均值。也不要把 2.377 硬写成通用替代值。正式推断需按实际设计、协方差、自由度和预设对比作独立校准。

## M7　怎样解释 85 项通过

[检查矩阵](data/engines.csv) 将 40 个模拟器、关联案例、每个检查点和建议新增测试放在一起。9 个引擎各有 1 项，20 个各有 2 项，10 个各有 3 项，1 个有 6 项。它们提供了有价值的回归基线。当前通过仍会遗漏以下情况。

- [食物效应](https://github.com/SlowMorningBear/PMx_edu/blob/bdc95a9f7b3589b56fb9e777d9b8d57f89645394/scripts/verify_math_models.py#L963-L968) 只比较两项暴露比，并未验证低于下限的策略文字。[SAD/MAD](https://github.com/SlowMorningBear/PMx_edu/blob/bdc95a9f7b3589b56fb9e777d9b8d57f89645394/scripts/verify_math_models.py#L1083-L1087) 只查蓄积比和第 4 项数值。
- [ADA](https://github.com/SlowMorningBear/PMx_edu/blob/bdc95a9f7b3589b56fb9e777d9b8d57f89645394/scripts/verify_math_models.py#L939-L942) 是 TS 输出的阈值断言，[GOF](https://github.com/SlowMorningBear/PMx_edu/blob/bdc95a9f7b3589b56fb9e777d9b8d57f89645394/scripts/verify_math_models.py#L1027-L1029) 两项均比较 TS 自身结果。至少 3 项不宜计为独立 Python 数值实现。脚本也未调用模拟盘和工坊引擎。
- [第三幕统一徽章](https://github.com/SlowMorningBear/PMx_edu/blob/bdc95a9f7b3589b56fb9e777d9b8d57f89645394/web/src/pages/CaseStudioView.tsx#L762-L783) 声称所有方程双重校验。185 处公式本次均渲染成功，但目前没有方程到具体断言、输入和容差的逐条映射。

建议每个输出附方法说明、单位、适用域、基准来源和测试编号。区分解析对照、独立实现、性质检查、场景规则和展示示意五类。变更先锁定旧反例，再验证新结果，同时检查文案、图例与判定，防止一处修正掩盖另一处失配。
