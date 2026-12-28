# PMx_edu — US Pharma Clinical Pharmacology & Pharmacometrics Interactive Studio

[![Verify & Deploy](https://img.shields.io/badge/QA-4--Layer%20Verified%20(164%20Audits)-10b981)](#四重严谨复核机制-4-layer-qa)
[![Curriculum](https://img.shields.io/badge/Dossiers-60%20Programs%20%C2%B7%20240%20Issues-006ec7)](#全生命周期项目档案工作台-60-programs--240-cascading-issues)
[![War Room](https://img.shields.io/badge/War%20Room%20v3.5-Causal%20%2B%20PMx%20Diagnostics-f59e0b)](#开放式新药研发定量模拟盘-v35-campaign-war-room)
[![Simulators](https://img.shields.io/badge/Simulators-28%20Cross--Verified-6366f1)](#交互式定量引擎库-28-cross-verified-simulators)
[![License: MIT](https://img.shields.io/badge/License-MIT-slate.svg)](LICENSE)

一个面向美国制药企业**临床药理学家（Clinical Pharmacologist）**与**定量药理学家（Quantitative Pharmacologist / Pharmacometrician）**的网页版交互式授课、实战案例库与**全生命周期新药研发定量模拟盘（War Room v3.5）**系统。

- **在线零安装访问（GitHub Pages）**：`https://slowmorningbear.github.io/PMx_edu/`

> **An interactive US Pharma Clinical Pharmacology & Pharmacometrics training platform & quantitative drug-development campaign simulator** spanning Pre-IND/FIH through NDA/BLA Filing & Post-Approval Lifecycle Management across all 7 modern modalities, backed by **60 Principal-level 5-Act cases (9 tracks including Core PMx Mastery)**, **28 cross-verified PK/PD/MIDD/QSP/FIM/RTTE simulators**, **46 FDA/ICH guidances**, **45 verified FDA precedents**, **6 cross-functional playbooks**, and **164 independent audit ledger entries**.

---

## 快速开始 (Quick Start)

### 方式一：在线直接使用（GitHub Pages）

直接打开 **[https://slowmorningbear.github.io/PMx_edu/](https://slowmorningbear.github.io/PMx_edu/)** 即可体验全部 **60 套旗舰案例、28 套交互定量模拟器与 9 原型 × 8 阶段定量模拟盘（War Room v3.5）**，无需任何安装。

### 方式二：本地运行（仅需 Node.js ≥ 18）

```bash
git clone https://github.com/SlowMorningBear/PMx_edu.git
cd PMx_edu
npm install
npm run dev
```

### 全链路四重校验命令

```bash
# 运行全部校验：Zod Schema & 157 份知识库文件引用校验 + 54 项 Python/TS 数学交叉校验（覆盖全部 28/28 模拟器）+ 39 项 Vitest 单元与因果推理测试 + TypeScript + Vite 构建
npm run verify:all
```

---

## 开放式新药研发定量模拟盘 v3.5 (Campaign War Room)

全新升级的 **Campaign War Room v3.5（因果叠加定量 + PMx 诊断/CTS 引擎）** 支持 **9 大市场重磅药竞品原型 × 8 大全生命周期研发阶段**，全面打通 **Stage 1 → Stage 8 跨阶段数学因果叠加状态（`CampaignEvidenceState`）**，并在 Stage 3 与 Stage 5 深度融入核心定量药理工作流：

- **Stage 3 PopPK 建模工坊 · 硬核 PMx 诊断矩阵**：
  - 实时计算并展示 **条件数 $\kappa$**（过度参数化即飙破 `>1,000` 红线）、**CL $\eta$-Shrinkage & $\varepsilon$-Shrinkage**、**NPDE 均值/标准差** 与 **pcVPC 90% 预测区间覆盖率**。
  - 新增 **NONMEM 估计算法切换（`FOCE-I M1 丢弃法` vs `SAEM+IMP Beal M3 似然法`）**：在尾相 BLQ ≥15% 的原型（如 TMDD、GalNAc-siRNA、PROTAC、抗感染）中切换至 Beal M3 可实质消除尾相半衰期高估、改善 $\Delta\text{OFV}$ 并赢得额外模型可信度加成。
- **Stage 5 虚拟 Phase 3 CTS（临床试验仿真）与贝叶斯确信度**：
  - 并列对比传统固定点估计 **Conditional Power（Ph3 Power@N=400）** 与传播上游 PMx 综合不确定度 $\omega$ 后的真实 **Bayesian Assurance（CTS 确信度）** 及 **推荐 III 期总样本量 N**，直观量化高质量 PMx 建模如何为公司省下 100–200 例患者与 `$15M+`。
- **全链路因果叠加与反盲辩校验（已通过 10 项 Vitest 因果推理与 PMx 诊断测试）**：
  - **有符号暴露偏倚传导**：Stage 4 盲换低生物利用度商业片（$F_{\text{rel}}<1$）产生负偏倚直接拉低 Stage 5 真实 AUC 与疗效；高生物利用度偏倚则推高 3 级毒性。
  - **Phase 1 Backfill × Project Optimus 联动**：Stage 2 跳过 Backfill 且 Stage 5 强推单臂 MTD 将叠加触发 **FDA EOP2 强制补做延迟（+7 月 / +$5.5M）**。
  - **ICH M15 模型可信度门控豁免**：仅当 Stage 1–4 全面达标（`ICH_M15_HIGH`）时，Stage 6 才可获 FDA MIDD Paired Meeting 试验减负绿灯；上游模型存疑时，豁免将被 FDA OCP 当场否决并追加 PMR。
  - **Stage 7 48h FDA IR 反空手套白狼校验（Anti-Bluff）**：上游缺实证却强行用纯模型硬辩将被 FDA 识破重罚；终审 Stage 8 完整呈现 **Stage 1→8 因果推理复盘链**。

- **9 大药物竞品原型**：`ORAL_KINASE` · `TOPO1_ADC` · `CD3_TCE` · `ORAL_PROTAC` · `ALPHA_RLT` · `AUTOIMMUNE_MAB` · `GALNAC_SIRNA` · `CNS_BBB_MAB` · `ANTIMICROBIAL_PKPD`。

---

## 全生命周期项目档案工作台 (60 Programs · 240 Cascading Issues)

全部 **60 套旗舰项目（`C01`–`C60`）** 均已升级为深度**全生命周期项目档案工作台（Program Dossier Workbench）**，彻底打破单一固定题目局限，在每一幕全面还原美国药企临床药理与定量药理学家真实面临的连锁难题：

- **Act 1 · 全生命周期级联问题图谱**：每个项目均内嵌 **4 项上下游级联真实/高概率议题**（总计 **240 项**），严格区分 **`真实已发生先例 (VERIFIED_REAL_WORLD_EVENT)`** 与 **`高概率可能发生场景 (HIGH_PROBABILITY_DERIVED_SCENARIO)`**，绝不混淆真实历史事实与科学推演。
- **Act 2 · 多议题盲审决策沙盘**：总计 **300 轮零剧透盲审拍板**（60 轮主危机 4 选 1 + 240 轮延伸级联议题 3 选 1），全部强制先锁定决策再揭晓评审；主决策最优解精确均衡于 **`A:15 / B:15 / C:15 / D:15`（精确 25.0% 各占）**，延伸微决策精确均衡于 **`A:80 / B:80 / C:80`（精确 33.3% 各占）**。
- **Act 3 · 交互式模拟器 + 全周期 MIDD 建模战略矩阵**：总计 **192 条 PopPK / PBPK / QSP / MBMA / RTTE / FIM / CTS 战略条文**，配完整可运行 NONMEM / mrgsolve / R / Python 代码与 **69 个零错误 KaTeX 数学公式**。
- **Act 4 · 真实先例库 + 多机构监管攻防剧本**：总计 **180 组 FDA / EMA / PMDA / NMPA 高频质疑 Q&A**，拆解审评官顾虑、定量反驳与保底折中方案。
- **Act 5 · 可执行临床方案/Backfill 蓝图 + 跨部门话术与模板**：每个项目配备 **1 份可直接复制的临床研究/协议修订蓝图（60 份）**。

---

## 完整课程体系 (60 Flagship Modules · 9 Tracks)

| 专题路线 (Track) | 案例数 | 覆盖案例 ID | 核心实战议题 |
| :--- | :---: | :--- | :--- |
| **Track 1 · FIH 与前沿机制** | 6 | `C01, C09, C13, C14, C26, C28` | TCE MABEL/SUD、CAR-T/AAV LTFU、PROTAC 钩状与 MIST、Ac-225 α-TAT、共价 BTK 靶点占有率解耦、TMDD 抗原沉没 |
| **Track 2 · 肿瘤剂量与联合** | 6 | `C02, C16, C25, C27, C29, C30` | Project Optimus 吸收饱和双剂量、PI3K/Mobocertinib ODAC 教训、Claret/Bruno TGI-OS 联合建模、肿瘤联合贡献拆分、ADC 旁观者、间歇给药假期 |
| **Track 3 · 制剂、食物与桥接** | 7 | `C15, C17, C24, C34, C35, C36, C48` | rHuPH20 大体积 SC 桥接、FFP→商业片 rBA & 食物效应、GLP-1 胃排空延迟、高变异药 RSABE、Level A IVIVC 安全空间、眼科/吸入局部、SNAC 口服环肽 |
| **Track 4 · DDI、QTc 与器官损** | 8 | `C03, C04, C06, C12, C20, C31, C32, C33` | ADC 多分析物 & ILD、Lu-177 器官剂量学、ICH M12 + C-QTc 豁免、游离肝肾损标签、Paxlovid 强抑、TDI/自诱导 PBPK、CP-I OATP1B 标志物、OCT2 假性肌酐升高 |
| **Track 5 · 自免、生物药与罕见病** | 8 | `C05, C11, C37, C38, C39, C40, C41, C42` | ICH M15 单抗 Q3W→Q6W、Phase 3 高滴度 NAb 危机、FcRn 拮抗剂 IgG QSP、351(k) 生物类似药 3 臂桥接、IBD 粪便漏药、罕见病 ERT、TYK2 选择窗、自免 CAR-T |
| **Track 6 · 抗感染与特殊人群** | 5 | `C10, C19, C21, C22, C23` | ICH E11A 儿科分段外推、ICU 肾亢进抗感染 PTA、长效 HIV 注射剂 Flip-Flop 耐药长尾、婴幼儿 YTE 单抗全季保护、妊娠/哺乳期 PLLR PBPK |
| **Track 7 · CNS、核酸与基因编辑** | 7 | `C07, C08, C43, C44, C45, C46, C47` | 抗 Aβ 单抗 ARIA-E、GalNAc-siRNA 长效解耦、鞘内 ASO 与 NfL 替代终点、体内 CRISPR LNP 基因编辑、mRNA-LNP 抗 PEG ABC、BBB $K_{p,uu}$ PET RO、Mavacamten REMS |
| **Track 8 · Principal PMx 与全球治理** | 7 | `C18, C49, C50, C51, C52, C53, C54` | ICH E17 MRCT & UGT1A1 PGx、高 BLQ Beal M3 似然法、免疫治疗时变 CL 反向因果、RWE 外部对照 & E-value、AI/SciML 可信度、美欧日中统筹、Bioanalytical Form 483 挽救 |
| **Track 9 · 核心 PMx 建模大师课** | 6 | `C55, C56, C57, C58, C59, C60` | MBMA 竞品对标与 Phase 3 PoS、Friberg 五隔室骨髓抑制给药间期（Ibrance）、D-Optimal 3×3 FIM 儿科稀疏设计（PopED）、纵向疾病进展与延迟启动（Kisunla）、RTTE 出血风险跳过 II 期（Hemlibra）& mCTMM 马尔可夫 AE、1,000 次 CTS 贝叶斯确信度 / QSP VPop 患病率加权 / PBBM 虚拟 BE |

---

## 交互式定量引擎库 (28 Cross-Verified Simulators)

全部 **28 套 TypeScript 实时交互引擎**均可在 **定量沙盒（Sandbox Lab）** 独立探索或直接在对应案例的 Act 3 中联动操作，并经独立 Python 脚本完成 **54/54 项双语言数学交叉校验（覆盖 28/28 引擎 100%）**与 **39/39 项 Vitest 单元与因果推理测试**：

- **早研转化与前沿模态（6 套）**：MABEL vs NOAEL & Step-Up IL-6 削峰 · CAR-T 扩增-收缩-记忆 · PROTAC 钩状与周转 · Ac-225 RBE=5 & 反冲子体 · 共价靶点占有率周转 · TMDD QSS 抗原沉没
- **肿瘤剂量优化与暴露桥接（5 套）**：吸收饱和 E-R & CUI · 二房室 PopPK 改频护栏 · rHuPH20 SC/IV 非劣效 · 食物效应与 FFP→商业片 rBA · Claret/Bruno TGI-OS 联合模型
- **生物药剂学、DDI、QTc 与器官损伤（5 套）**：ADC 三分析物 & ILD · Lu-177 物理-生物半衰期 · ICH M12 DDI & C-QTc 10 ms 红线 · Total vs Unbound $AUC_u$ 肝肾损调量 · Phase 3 ADA/NAb 药物耐受性盲区
- **抗感染、自免、CNS、儿科与方法学（8 套）**：抗感染蒙特卡洛 PTA & ARC · 长效注射剂 Flip-Flop 尾部 · FcRn 拮抗剂 IgG QSP · CNS 抗 Aβ ARIA-E · CNS BBB $K_{p,uu}$ & PET RO · GalNAc-siRNA 360 天血浆-肝脏解耦 · 15–90 kg 异速儿科外推 · 高 BLQ Beal M3 与时变 CL 偏倚
- **核心 PMx 建模大师课专属引擎（4 套）**：MBMA 竞品对标与 Phase 3 PoS（`mbma_benchmark_pos`） · Friberg 5 隔室骨髓抑制 RK4 ODE（`friberg_myelosuppression`） · D-Optimal 3×3 Fisher 信息矩阵（`doptimal_fim_design`） · 纵向疾病进展延迟启动 & RTTE 风险（`disease_prog_rtte`）

---

## 四重严谨复核机制 (4-Layer QA)

1. **一手权威溯源与零死链校验**：严格区分真实历史先例与高概率教学推演，沉淀 **46 份 FDA/ICH/EMA 指南**与 **45 份真实审评先例**，全库所有引用链接均通过实时 HTTP 可达性核查（**0 HTTP 404**）。
2. **100% 双语言数学交叉校验**：28 套前端 TypeScript 模拟器与 War Room v3.5 引擎经 `scripts/verify_math_models.py`（**54/54 项独立 Python 数学交叉校验，覆盖 28/28 引擎**）与 `tests/*.test.ts`（**39/39 项 Vitest 单元与因果推理测试**）双重验证。
3. **全库代码、公式与对抗式监管审计**：69 个 KaTeX 数学公式（0 解析错误）、全部 60 段 NONMEM/mrgsolve/R/Python 模型代码与 157 份知识库文件完整记录于 `library/verification/verification_ledger.json`（**164 条透明审计台账**）。
4. **Schema & CI 自动化门禁**：每次提交均由 Zod 强类型校验、引用完整性校验及 GitHub Actions 自动构建验证并部署至 GitHub Pages。

> **Disclaimer / 免责声明**：本项目所有内容、案例与模拟盘仅供临床药理与定量药理专业教育与培训使用，不构成具体临床试验设计或监管递交的正式法律/医学意见。
