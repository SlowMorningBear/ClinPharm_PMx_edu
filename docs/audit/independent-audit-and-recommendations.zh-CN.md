# `ClinPharm_PMx_edu` 独立科学性、数学与中英双语核查及修改建议

[English](independent-audit-and-recommendations.md) · [文档目录](../README.zh-CN.md)

> **审核范围与声明：** 本文档为针对 `SlowMorningBear/ClinPharm_PMx_edu`（`main` 分支 commit `2a3ae6f`）及线上站点 `https://slowmorningbear.github.io/ClinPharm_PMx_edu/` 的独立临床药理、定量药理与中英双语深度评估报告。**本次提交仅记录详细问题分析与修改建议，未对任何业务代码、模型公式或题库内容进行直接修改**，供后续立项修补使用。

---

## 1. 总体结论与综合评分

`ClinPharm_PMx_edu` 的工程质量、验证覆盖面、文献真实性与 2026 年法规时效性已达到极高水准：
- **自动化验证全绿：** `validate:library`、`validate_english.ts`、**93/93** 项 Python↔TS 数值交叉验证、`check_display_sweeps.ts`（C05 `22,680` 方案、C06 `18,900` 曲线、C10 `1,452` 体重点）、**1,147/1,148** 项 Vitest 测试（1 项因缺 `scikit-learn` 跳过）、**6/6** 项 NONMEM/人群模型检验、**24/25** 段案例 Python 脚本全部通过。
- **引文与法规核验：** 全库 **191/191（100%）** 个唯一 PubMed PMID 经 NCBI E-utilities 实时核验为真实有效文献（0 伪造/失效、0 畸形 URL）；2026 年法规更新（ICH M15 2026-06 终稿、ICH E14/S7B Q&A R1 2026-10 终稿、FDA 肝损 2026-09 草案 `FDA-2026-D-8693`、食物效应与统计 BE 2026-05 终稿）全部准确。
- **线上实机表现：** Headless Chrome 实测线上 13 条 EN 路由 + 5 条 ZH 路由 **0 控制台/页面报错**，英文页面 **0 中文字符泄漏**（`21,835` 组案例词条全覆盖）。

但经第一性原理临床药理/定量药理逐行复算及中英术语配对审计，检出 **5 项 Major 级科学/建模缺陷**（因 UI 公式与代码同源，自动化算术校验未能捕获）、**6 项 Minor 级数值/界面边界缺陷**、**若干集中于 `programDossier` 的英文临床药理高危误译**，以及 **4 份证据版本指纹过时告警**（`C12/C23/C33/C112`）。

---

## 2. 科学、数学与定量药理核心问题及修改建议

### 2.1 Major 级缺陷（P0 优先修改）

#### [MAJOR-1] C12 器官功能不全模型：低提取率 / 口服药物的蛋白结合（`fu`）反馈机制倒置
- **精确位置：**
  - `web/src/engine/pkpd/biologicsSpecialPop.ts:512-516`（`evaluateOrganImpairmentLabeling`）
  - `web/src/components/simulators/OrganImpairmentSimulator.tsx:142`
- **根因分析：**
  代码在**不依赖 `fu`** 的前提下计算 `totalAucRatio = 1 / Math.max(feRenal * r + (1 - feRenal) * h, 0.1)`，再乘以 `fu_imp / fu_norm` 得到 `unboundAucRatio = totalAucRatio * sc.fuRatio`，并在 L515 注释写明 `For low-extraction drugs, CLu = CL / fu => AUCu_ratio = Total_AUC_ratio * (fu_imp / fu_norm)`。
- **第一性原理纠偏：**
  对**实测值**而言 $\text{AUC}_u = f_u \cdot \text{AUC}_{\text{total}}$ 恒成立；但在**前向机理模拟**中，对低提取率药物及全部口服药物（well-stirred 模型 $\text{CL}/F = f_u \cdot \text{CL}_{\text{int}}$），总清除率与 $f_u$ 成正比。当低白蛋白血症导致 $f_u$ 升高（`fuRatio > 1`）且固有清除下降（`clIntRetain < 1`）时：
  - 正确总暴露比：$\text{AUC}_{\text{total,ratio}} = \frac{1}{f_{u,\text{ratio}} \cdot \text{CL}_{\text{int,retain}}}$
  - 正确游离暴露比：$\text{AUC}_{u,\text{ratio}} = \frac{1}{\text{CL}_{\text{int,retain}}}$（不受孤立 `fu` 升高二次放大）
  - 保持 `CL_total` 不受 `fu` 影响仅适用于高提取率静注药（$\text{CL} \approx Q_H$）。
- **实测偏差：** 取 `fe = 0.2`、`fuNormal = 0.05`、`fuImpaired = 0.10`（2×）、Child-Pugh C（`clIntRetain = 0.39`）：现模型输出 `Total AUC = 2.56×`、**`Unbound AUC = 5.13×`**（二次放大低白蛋白血症）；真实低提取率口服药应为 **`Total AUC = 1.28×`**、**`Unbound AUC = 2.56×`**（正好体现 Benet & Hoener 2002 的经典临床陷阱：总暴露看似平稳而游离暴露已翻倍）。
- **修改建议：**
  1. 在 `evaluateOrganImpairmentLabeling` 中按低提取率/口服默认实现：`unboundAucRatio = 1 / clIntRetain`、`totalAucRatio = unboundAucRatio / fuRatio`（可选增加 `Low-ER Oral` vs `High-ER IV` 切换开关）。
  2. 同步更新 `OrganImpairmentSimulator.tsx`（`PlotMath`）、`scripts/verify_math_models.py` 与 `tests/pkpdEngine.test.ts`。

---

#### [MAJOR-2] C37 FIH 起始剂量换算器：人源 `EC20` 被重复惩罚、熔断条件自相矛盾且生物药 MABEL 低估 12.5 倍
- **精确位置：**
  - `web/src/engine/pkpd/frontierAndFih.ts:497-520`（`evaluateFihStartingDose`）
  - `web/src/components/simulators/FihFrontierSimulatorsPack.tsx:37, 108, 156`
- **根因分析：**
  1. **重复除种属比与逻辑冲突：** 滑块标注为人源体外 `EC20`（`humanEc20_nM`，默认 `2.0 nM`），但 L500 又除以 `humanVsToxAffinityRatio`（$r$，默认 `4.0`），人为将 MABEL 压低 4 倍。同时 `PlotMath`（L156）建议“若 EC20 已反映种属差异请设 `r = 1`”，可一旦设 `r = 1`，L510 肿瘤安全熔断 `if (input.humanVsToxAffinityRatio >= 3 && mabelDose_mg * 2.0 < ichS9Dose_mg)` 立即失效，形成内部矛盾。
  2. **静注生物药 MABEL 低估 12.5 倍：** L502 采用 `conc_mgL * predHumanCl_Lhr * 24`（24 h 稳态维持量）而非首剂中央室负荷量 $C^* \cdot V_1$（与 C01 `simulateTceMabel` 不一致）。对 150 kDa 单抗（`CL = 0.01 L/h`, `V1 = 3.0 L`, `EC20 = 0.1 nM`, `r = 1`），现公式算出 **`3.6 µg`**，而 EMA 标准 $C_{\max}$ 锚定值 $C^* \cdot V_1 =$ **`45.0 µg`**（低估 **12.5×**）。
- **修改建议：**
  1. 删除 `humanEc20_nM / humanVsToxAffinityRatio` 除法；`r` 仅用于提示动物 NOAEL 外推失效及触发肿瘤 MABEL 熔断。
  2. 为 `HIGH_RISK_BIOLOGIC` 增设中央室容积 `V1_L`（默认 `3.0 L`），按 `C_MABEL * V1 / F` 计算首剂 MABEL，与 C01 保持统一。

---

#### [MAJOR-3] 模拟盘 Stage 3 PopPK 工坊：用全时点常数倍缩放清除率（CL）混杂，选对协变量反而制造严重 CWRES 畸变
- **精确位置：**
  - `web/src/engine/campaignEngine.ts:897-898` vs `1718-1740`（`evaluateStage3PopPkLab`）
  - `web/src/components/CampaignMath.tsx:54-56`
- **根因分析：**
  生成观测值时，CL 混杂因子在房室方程 `evalConc(t, trueCl, trueV, fMult)` 中调整 `trueCl`（`t = 1 h` 由 `V` 主导，受 `CL` 影响极微，仅在后期时间点发散）。但 `evaluateStage3PopPkLab` 对全时点统一乘以常数 `predNew *= multB / multC`。
- **实测数值后果：**
  - `CD3_TCE` + Cohort C ADA（`mag = 0.60`）：勾选**正确**协变量后，`t = 1 h` `CWRES` 从 `-0.01` 恶化至 **`+2.36`**（超出 ±2 红线），单例 $\sum r^2$ 从 `10.14` 升至 **`13.32`**（15 例恶化 `+47.7`）；`ΔOFV` 下降仅因缩放 `predNew` 压低了比例误差对数方差项 $\ln((0.28\cdot\text{predNew})^2)$（`-61.4`）。
  - `TOPO1_ADC` + 代谢抑制（`mag = 1.55`）：勾选正确协变量后 `t = 1 h` `CWRES` 从 `+0.01` 变为 **`-1.26`**。
- **修改建议：**
  在 `evaluateStage3PopPkLab` 中仅对生物利用度/检测偏倚类混杂使用常数乘子；对 CL 类混杂重新代入 `evalConc(t, clAdjusted, vBase, fAdjusted)` 求解预测浓度，使选对协变量后全时点 `CWRES` 均收敛至 0 附近，并同步更新 `CampaignMath.tsx`。

---

#### [MAJOR-4] 模拟盘 Stage 3 `matchesCause`：勾选通用体重缩放可“静默解决”纯肾功能 / ICU ARC 混杂
- **精确位置：** `web/src/engine/campaignEngine.ts:1671-1672`
- **根因分析：** `WEIGHT_OR_RENAL_CL_SHIFT` 判定条件为 `spec.includeRenalOrWeightCl || spec.includeWtAllometry`。在 `ANTIMICROBIAL_PKPD` 战役中，Cohort B 体重正常（`60–88 kg`）但存在 ICU 肾功能亢进（`eGFR 146 mL/min`），仅勾选体重异速缩放即可错误地解决 ICU ARC 偏移。
- **修改建议：** 将体重偏移与肾功能/ARC 偏移拆分为独立判定，确保仅当勾选肾功能协变量时才解决肾清除偏移。

---

#### [MAJOR-5] C13 PROTAC 降解剂：`cooperativityAlpha` 滑块未接入计算，且 `√α` 缩放表述有误
- **精确位置：**
  - `web/src/engine/pkpd/biologicsSpecialPop.ts:592-596`
  - `web/src/components/simulators/ProtacDegraderSimulator.tsx:94-101, 198`
- **根因分析：**
  1. `input.cooperativityAlpha`（滑块 `1–20`）在引擎中完全未被读取，拖动滑块对曲线与 KPI 零影响。
  2. UI 与 `PlotMath` 称三元复合物原始信号按 **`√α`** 缩放，但根据非耗尽三元平衡 $[PDE] = \frac{\alpha [P][E] C}{(K_T + C)(K_E + C)}$（Douglass et al. 2013, *JACS*），三元体形成与 $\alpha$ 呈**线性正比**。
- **修改建议：** 将 `cooperativityAlpha` 接入催化降解速率项（如饱和形式 $k_{\max}\frac{\alpha \tilde{T}(C)}{K_{\text{ternary}} + \alpha \tilde{T}(C)}$），使正协同性真实拓宽钩状平台窗，并把 `√α` 更正为线性 `α` 关系。

---

### 2.2 Minor 级缺陷与边界问题（P2 优先级）

1. **`ALPHA_RLT` Stage 1 GLP 毒理表单位失配**（`campaignEngine.ts:747-783`）：Ac-225 核药（`MBq`）落入通用分支输出 `15/45 mg/kg` 与 `µg·h/mL`，建议增设核药专属 `MBq/kg` 与器官 `Gy(RBE)` 毒理表分支。
2. **PMx Clinic `QC-03` 与 `QC-04` 预设目标值与自身数据不符**（`pmxClinicEngine.ts:399-410, 446-457`）：`QC-03` 写 `expectedTHalf_hr: 14.5` 而末端三点实算 `18.0 h`（12→24 h `19.1 h`）；`QC-04` 写 `expectedClOverF_Lhr: 6.2` 而实测单指数真值 `CL ≈ 4.82 L/h`（NCA `5.17 L/h`，偏差约 28%）。建议统一预设值与数据。
3. **模拟盘 Stage 6 DDI 中等 `fm`（`0.10 ≤ fm < 0.45`）分支坠落隐患**（`campaignEngine.ts:2640-2678`）：该区间选 `PBPK_WAIVER_ONLY` 会坠入 `DEFER_TO_PMR`（`-16 regTrust`, 2 PMR），建议补齐显式中等 `fm` 分支。
4. **图表固定坐标轴裁剪合法滑块极值：** `DdiCqtcLabSimulator.tsx:316`（`domain={[-5, 20]}` 裁剪 `40.8 ms`）与 `ScRhuph20Simulator.tsx:117`（`domain={[0, 2.5]}` 裁剪 `5.0 / 5.6` GMR），建议改为动态上限。
5. **C21 共价靶点占有率非 96 约数间隔 API 边界**（`bridgingSpecialtyPkpd.ts:450-464`）：`dosingInterval_hr` 不能整除 `96` 时会返回初值 `100% / 0 nM`，建议在最后一个 `≤ 96 h` 的给药边界捕获谷值。
6. **英文排版漏空格**（`FihFrontierSimulatorsPack.tsx:444-445`）：`β = 1` 时渲染 `. AtQ24H`，建议在 `. At` 后补空格。

---

## 3. 中英文翻译准确性、专业术语与对齐修改建议

### 3.1 高危临床药理专业术语错误（P0 精确坐标）

#### A. `C92` 中英双侧同源误用：将生物分析“药物耐受性”误写为“耐药性 (`drug resistance`)”
- **文件：** `library/cases/C92-fih-soluble-target-total-vs-free-mab.json` 与 `library/english/cases/C92.json`
- **键：** `programDossier.lifecycleIssues.0.crossFunctionalAlignmentZh`
- **现状：** ZH `全浓度耐药性验证闭环` / EN `full-concentration drug resistance verification closed-loop`
- **修改建议：** ZH 改为 **`全浓度药物耐受性与靶点干扰验证`**；EN 改为 **`full-concentration drug-tolerance and target-interference validation`**。

#### B. 11 处将“器官/肝/肾功能不全”误译为 `organ/liver/kidney damage`（已排除 C14/C45/C81 真实毒理损伤）
统一改为 FDA 标准术语 **`organ / hepatic / renal impairment`**：
- `C02` · `programDossier.lifecycleIssues.3.quantitativeDesignSpecZh`
- `C06` · `act2Decision.stakeholders.1.blindSpotZh`
- `C06` · `programDossier.lifecycleIssues.2.modelingLeverage.questionAnsweredZh`
- `C08` · `programDossier.lifecycleIssues.2.modelingLeverage.clinicalBurdenSavedZh`（同步润色 `closed-loop` 与 `make-up organ damage test-retest study`）
- `C112` · `programDossier.lifecycleIssues.3.provenanceBasisZh`
- `C112` · `programDossier.middStrategyMatrix.2.dataInputsAndAssumptionsZh`
- `C44` · `programDossier.lifecycleIssues.0.miniDecision.options.2.rationaleZh`
- `C48` · `programDossier.lifecycleIssues.3.miniDecision.options.2.label`
- `C49` · `programDossier.lifecycleIssues.3.downstreamCascadeZh`
- `C72` · `programDossier.lifecycleIssues.3.quantitativeDesignSpecZh`
- `C72` · `programDossier.middStrategyMatrix.2.decisionQuestionZh`

#### C. 8 处将“中效抑制剂/诱导剂”误译为 `intermediate inhibitor/inducer`
按 FDA/ICH M12 标准统一改为 **`moderate inhibitor(s) / inducer(s)`**：
- `C03` · `programDossier.middStrategyMatrix.1.clinicalBurdenReducedZh`
- `C06` · `programDossier.lifecycleIssues.1.modelingLeverage.clinicalBurdenSavedZh`
- `C12` · `programDossier.lifecycleIssues.3.modelingLeverage.questionAnsweredZh`
- `C13` · `programDossier.middStrategyMatrix.1.clinicalBurdenReducedZh`
- `C16` · `programDossier.lifecycleIssues.2.crossFunctionalAlignmentZh`
- `C26` · `programDossier.lifecycleIssues.2.crossFunctionalAlignmentZh`
- `C41` · `programDossier.middStrategyMatrix.1.clinicalBurdenReducedZh`
- `C110` · `programDossier.middStrategyMatrix.0.decisionQuestionZh`

#### D. 14 处将“弱/慢/快代谢型”误译为 `weak / slow / fast metabolizer`
按 CPIC / FDA 药物基因组学标准统一改为 **`poor metabolizer (PM)` / `rapid or ultrarapid metabolizer (RM/UM)`**：
- `C18`（3 处）：`act2Decision.stakeholders.1.blindSpotZh`、`programDossier.lifecycleIssues.0.modelingLeverage.questionAnsweredZh`、`programDossier.lifecycleIssues.3.modelingLeverage.clinicalBurdenSavedZh`
- `C29`（4 处）：`programDossier.lifecycleIssues.2.modelingLeverage.questionAnsweredZh`、`.residualRiskZh`、`.quantitativeDesignSpecZh`、`regulatoryPushbackQA.2.rebuttalStrategyZh`
- `C61`（1 处）：`programDossier.lifecycleIssues.3.miniDecision.options.2.rationaleZh`
- `C70`（3 处）：`programDossier.lifecycleIssues.3.triggerContextZh`、`.downstreamCascadeZh`、`.miniDecision.options.1.rationaleZh`
- `C74`（1 处）：`programDossier.lifecycleIssues.2.triggerContextZh`
- `C107`（1 处）：`programDossier.regulatoryPushbackQA.0.reviewerConcernZh`
- `C108`（1 处）：`programDossier.lifecycleIssues.2.triggerContextZh`（`fast metabolizers` → `rapid / ultrarapid metabolizers`）

### 3.2 中优先级双语润色与结构对齐建议（P1）

1. **监管措辞规范化（133 处）：** 将 `programDossier` 中高频直译的 `exempt / exempted / exemption` 改为 FDA 标准用语 **`waive / waived / waiver`**（如 `TQT waiver`、`waive dedicated DDI studies`）。
2. **消除中式直译腔（15+ 处）：** 润色 `closed-loop`（`C08/C23/C24/C33/C52/C87/C92/C93/C98/C104`）、`make-up organ damage test-retest study`（`C08`）、`intraocular clearance speed`（`C36` → `intraocular clearance`）与 `toxic side effects`（`C44/C83` → `adverse events / toxicities`）。
3. **消除英文主选项 `+18.5%` 长度偏移：** 中文主决策选项长度完全均衡（`OPTIMAL 149.9` vs 干扰项 `159.1` 字），但英文 `OPTIMAL` 均值 **`411.5` 字符** vs 干扰项 **`347.3` 字符**，建议微调英文字数平衡以消除应试提示。
4. **同步局部中英文内容与语气漂移：** `C18` 英文 `walkthroughZh` 补回 `SN-38`；`C20` 英文 `stakeholders.1.blindSpotZh` 去除旧版绝对化措辞 `"100% pure simulation..."`；统一 `C17/C22/C25/C27/C101/C106/C107` 的 `lifecycleIssues.*.titleZh` 中英详略度。
5. **英文离线评阅表单国际化：** `docs/teaching/double-review.md`（L61, L68）与 `docs/teaching/foundations-assessment.md`（L28–30）引用了中文离线按钮（`导出草稿`、`导入草稿`、`首个未完成`、`待核`、`导出评阅表 CSV`、`否`），建议在 `scripts/offline_*.ts` 增加英文离线表单模板并同步两篇英文指南。
6. **中文审计台账可读性优化（可选）：** `verification_ledger.json` 的 238 条 `checksPerformed` 在中文页面仍展示英文（占渲染字符 96%），可按需提供中文摘要。

---

## 4. 循证治理与构建卫生建议

1. **刷新 4 份过时证据版本指纹（`Review pending: C12, C23, C33, C112`）：** `bf9f36f` 修订了这 4 个案例但未更新 `library/evidence/versions.json`，导致每次 `npm run validate:library` 均产生 4 条 Warning；复核内容后刷新对应哈希即可清零告警。
2. **历史指南 ID 年份后缀（Cosmetic）：** `G21`、`G27`、`G33` 内容已更新至 2025/2026 年，文件名/ID 为保持引用稳定保留了 `2022` 后缀，属于可接受的稳定性折中。

---

## 5. 推荐分阶段修补路线图

- **PR 1（P0 · 核心科学性修复）：** 修复 MAJOR-1（C12 低提取率 `fu`）、MAJOR-2（C37 FIH MABEL 重复惩罚与生物药 $V_1$）、MAJOR-3/4（模拟盘 Stage 3 CL 房室重算 + 拆分体重/肾损判定）、MAJOR-5（C13 PROTAC 激活 `α` 滑块并更正 `√α` → 线性 `α`），同步更新 `PlotMath`、`CampaignMath`、`verify_math_models.py` 与 Vitest。
- **PR 2（P0/P1 · 临床药理专业术语与双语对齐）：** 修复 `C92`（中英双侧 `drug tolerance`）、11 处 `impairment`、8 处 `moderate inhibitor/inducer`、14 处 `poor/ultrarapid metabolizer`、133 处 `waiver`、机翻腔润色、英文选项长度平衡、`C18/C20`/标题同步，并刷新 `library/evidence/versions.json`（消除 `C12/C23/C33/C112` 告警）。
- **PR 3（P2 · 边界缺陷与离线评阅英文版）：** 修复 MINOR-1 至 MINOR-6，并为离线评阅脚本提供英文界面及更新两篇英文教师指南。
