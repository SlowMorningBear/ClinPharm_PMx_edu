# PMx_edu — US Pharma Clinical Pharmacology & Pharmacometrics Interactive Studio

[![Verify & Deploy](https://img.shields.io/badge/QA-4--Layer%20Verified%20(152%20Audits)-10b981)](#四重严谨复核机制-4-layer-qa)
[![Curriculum](https://img.shields.io/badge/Dossiers-54%20Programs%20%C2%B7%20216%20Issues-006ec7)](#全生命周期项目档案工作台-54-programs--216-cascading-issues)
[![War Room](https://img.shields.io/badge/War%20Room%20v3-Compounding%20Causal%20Engine-f59e0b)](#开放式新药研发定量模拟盘-v3-campaign-war-room)
[![Simulators](https://img.shields.io/badge/Simulators-24%20Cross--Verified-6366f1)](#交互式定量引擎库-24-cross-verified-simulators)
[![License: MIT](https://img.shields.io/badge/License-MIT-slate.svg)](LICENSE)

一个面向美国制药企业**临床药理学家（Clinical Pharmacologist）**与**定量药理学家（Quantitative Pharmacologist / Pharmacometrician）**的网页版交互式授课、实战案例库与**全生命周期新药研发定量模拟盘（War Room v2）**系统。

- **在线零安装访问（GitHub Pages）**：`https://slowmorningbear.github.io/PMx_edu/`

> **An interactive US Pharma Clinical Pharmacology & Pharmacometrics training platform & quantitative drug-development campaign simulator** spanning Pre-IND/FIH through NDA/BLA Filing & Post-Approval Lifecycle Management across all 7 modern modalities, backed by **54 Principal-level 5-Act cases (8 tracks)**, **24 cross-verified PK/PD/MIDD/QSP simulators**, **44 FDA/ICH guidances**, **42 verified FDA precedents**, **6 cross-functional playbooks**, and **150 independent audit ledger entries**.

---

## 快速开始 (Quick Start)

### 方式一：在线直接使用（GitHub Pages）

直接打开 **[https://slowmorningbear.github.io/PMx_edu/](https://slowmorningbear.github.io/PMx_edu/)** 即可体验全部 **54 套旗舰案例、24 套交互定量模拟器与 9 原型 × 8 阶段定量模拟盘**，无需任何安装。

### 方式二：本地运行（仅需 Node.js ≥ 18）

```bash
git clone https://github.com/SlowMorningBear/PMx_edu.git
cd PMx_edu
npm install
npm run dev
```

### 全链路四重校验命令

```bash
# 运行全部校验：Zod Schema & 146 份知识库文件引用校验 + 44 项 Python/TS 数学交叉校验（覆盖全部 24/24 模拟器）+ 33 项 Vitest 单元与因果推理测试 + TypeScript + Vite 构建
npm run verify:all
```

---

## 开放式新药研发定量模拟盘 v3 (Campaign War Room)

全新升级的 **Campaign War Room v3（因果叠加定量引擎）** 支持 **9 大市场重磅药竞品原型 × 8 大全生命周期研发阶段**，全面打通 **Stage 1 → Stage 8 跨阶段数学因果叠加状态（`CampaignEvidenceState`）**，确保每一步证据缺口与决策都会在下游产生真实、可验证的定量后果：

- **全链路因果叠加与反盲辩校验（已通过 8 项 Vitest 因果推理定理测试）**：
  - **有符号暴露偏倚传导**：Stage 4 盲换低生物利用度商业片（$F_{\text{rel}}<1$）产生负偏倚直接拉低 Stage 5 真实 AUC 与疗效；高生物利用度偏倚则推高 3 级毒性。
  - **Phase 1 Backfill × Project Optimus 联动**：Stage 2 新增 **Phase 1 Backfill 与转化 PD 活检策略**；若跳过 Backfill 且 Stage 5 仍强推单臂 MTD，将叠加触发 **FDA EOP2 强制补做延迟（+7 月 / +$5.5M）**。
  - **ICH M15 模型可信度门控豁免**：仅当 Stage 1–4 采样、早研质控、双队列 PopPK 与 Actual Time 全面达标（`ICH_M15_HIGH`）时，Stage 6 才可获 FDA MIDD Paired Meeting 试验减负绿灯；上游模型存疑时，C-QTc/PopPK 肾损豁免将被 FDA OCP 当场否决并追加 PMR。
  - **Stage 7 48h FDA IR 反空手套白狼校验（Anti-Bluff）**：动态追踪上游全部 6 阶段缺口；若上游缺实证却强行用纯模型硬辩，将被 FDA 识破驳回并重罚 PMR/CRL；终审 Stage 8 完整呈现 **Stage 1→8 因果推理复盘链**。

- **9 大药物竞品原型**：
  1. `ORAL_KINASE` 口服激酶抑制剂（对标 Osimertinib / Sotorasib）
  2. `TOPO1_ADC` Topo-I 抗体偶联药物（对标 Enhertu / Trodelvy）
  3. `CD3_TCE` CD3 双特异性 T 细胞衔接器（对标 Epcoritamab / Teclistamab）
  4. `ORAL_PROTAC` 口服异双功能降解剂（对标 Vepdegestrant / bRo5）
  5. `ALPHA_RLT` Ac-225 靶向 α 核药（高 LET RBE=5 & 反冲子体肾毒）
  6. `AUTOIMMUNE_MAB` 自免单抗皮下高浓/rHuPH20 桥接
  7. `GALNAC_SIRNA` GalNAc-siRNA 长效肝脏 RISC 沉默（Q6M）
  8. `CNS_BBB_MAB` CNS 抗 Aβ 单抗（血脑屏障 + ARIA-E 风险窗）
  9. `ANTIMICROBIAL_PKPD` 重症抗感染药物（ICU 肾亢进 + 蒙特卡洛 PTA）
- **8 大动态阶段与单一真值物理引擎**：
  1. **Stage 1 · Pre-IND & FIH 转化**：由隐藏人体真值自洽反推多物种异速缩放 PK、GLP 4 周毒理 TK 与生物药剂学特性，决策 FIH 起始剂量与安全系数。
  2. **Stage 2 · SAD/MAD 剂量爬坡与 6 类早期突发冲击**：幂函数线性度诊断 + 真实世界爬坡期突发事件。
  3. **Stage 3 · 180 观测点 3-Cohort 交互式 PopPK + VPC 法医工作台**：实时检验 6 项协变量，含真实混淆因子与干扰项（无剧透提示标签），亲手定位隐藏真因并验证 $\Delta\text{OFV}$ 与 CWRES/VPC 收敛。
  4. **Stage 4 · 跨部门复合危机并发**：CMC 停产 FFP 剂型、ClinOps 放宽采血时间窗（Actual vs Nominal 偏倚与 $\eta$-Shrinkage）、Bioanalytical CRO 偏差等多重危机同步爆发。
  5. **Stage 5 · 4 方案虚拟 Phase 2b PTRS 优化**：在 Project Optimus / 暴露-效应曲线下权衡疗效、安全窗与商业给药便利性。
  6. **Stage 6 · 6 支柱 ClinPharm 申报包矩阵**：在预算/时间线约束下配置 DDI/PBPK、肝肾损、C-QTc、食物效应、免疫原性与儿科外推包。
  7. **Stage 7 · 3 轮动态 48 小时 FDA 审评问询（IR）**：依据你前序决策留下的真实证据短板动态生成针对性 FDA IR 实战攻防。
  8. **Stage 8 · FDA 终审裁决、模拟 USPI 标签框、峰年销售额（$B NPV）与底层真值揭晓**。

---

## 全生命周期项目档案工作台 (54 Programs · 216 Cascading Issues)

全部 **54 套旗舰项目（`C01`–`C54`）** 均已升级为深度**全生命周期项目档案工作台（Program Dossier Workbench）**，彻底打破单一固定题目局限，在每一幕全面还原美国药企临床药理与定量药理学家真实面临的连锁难题：

- **Act 1 · 全生命周期级联问题图谱**：除主职场危机外，每个项目均内嵌 **4 项上下游级联真实/高概率议题**（总计 **216 项**：涵盖 FIH PK 靶标、制剂转换与 CMC rBA/PPI/食物桥接、FDA 剂量质疑与 Phase 1 Backfill/协议修改、PopPK/PBPK/QSP 建模减免临床试验、ClinOps/生物分析/全球 MRCT 突发事件），并严格标注 **`真实已发生先例 (VERIFIED_REAL_WORLD_EVENT, 100 项)`** 与 **`高概率可能发生场景 (HIGH_PROBABILITY_DERIVED_SCENARIO, 116 项)`**，绝不混淆真实历史事实与合理推演！
- **Act 2 · 多议题盲审决策沙盘**：总计 **270 轮零剧透盲审拍板**（54 轮主危机 4 选 1 + 216 轮延伸级联议题 3 选 1），全部强制先锁定决策再揭晓评审；主决策最优解精确均衡于 **`A:14 / B:14 / C:13 / D:13`**，延伸微决策精确均衡于 **`A:72 / B:73 / C:71`**，全库 864 个选项 **0 剧透标签**。
- **Act 3 · 交互式模拟器 + 全周期 MIDD 建模战略矩阵**：总计 **174 条 PopPK / PBPK / QSP / E-R / CTS 战略条文**，清晰列出每类模型回答的监管问题、减免/简化的临床试验负担与 ICH M15 可信度风险。
- **Act 4 · 真实先例库 + 多机构监管攻防剧本**：总计 **162 组 FDA / EMA / PMDA / NMPA 高频质疑 Q&A**，拆解审评官潜在顾虑、硬核定量反驳策略与保底折中方案。
- **Act 5 · 可执行临床方案/Backfill 蓝图 + 跨部门话术与模板**：每个项目配备 **1 份可直接复制的临床研究/协议修订蓝图（54 份）**，详列队列、样本量、PK/PD 采血方案、生物分析、Go/No-Go 标准与关键路径周期。

---

## 完整课程体系 (54 Flagship Modules · 8 Tracks)

全部 54 套案例均采用 **5 幕实战结构（Act 1 跨部门冲突简报 → Act 2 Principal 级盲审决策 → Act 3 交互式定量模拟器 + NONMEM/mrgsolve/R/Python 代码 → Act 4 FDA 权威先例与谈判策略 → Act 5 跨部门沟通剧本与英文邮件/Briefing 模板）**，并整合为 **8 大核心专题路线**：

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

---

## 交互式定量引擎库 (24 Cross-Verified Simulators)

全部 **24 套 TypeScript 实时交互引擎**均可在 **定量沙盒（Sandbox Lab）** 独立探索或直接在对应案例的 Act 3 中联动操作，并经 Python 独立脚本进行 **27 项双语言数学交叉校验**与 **29 项 Vitest 单元测试**：

- **早研转化与前沿模态**：MABEL vs NOAEL & Step-Up IL-6 削峰 · CAR-T 扩增-收缩-记忆 · PROTAC 钩状与周转 · Ac-225 RBE=5 & 反冲子体 · 共价靶点占有率周转（`covalent_to_turnover`） · TMDD QSS 抗原沉没（`tmdd_qss_sink`）
- **肿瘤剂量优化与暴露桥接**：吸收饱和 E-R & CUI · 二房室 PopPK 改频护栏 · rHuPH20 SC/IV 非劣效 · 食物效应与 FFP→商业片 rBA · Claret/Bruno TGI-OS 联合模型（`tgi_os_joint`）
- **生物药剂学、DDI、QTc 与器官损伤**：ADC 三分析物 & ILD · Lu-177 物理-生物半衰期 · ICH M12 DDI & C-QTc 10 ms 红线 · Total vs Unbound $AUC_u$ 肝肾损调量 · Phase 3 ADA/NAb 药物耐受性盲区
- **抗感染、自免、CNS、儿科与方法学**：抗感染蒙特卡洛 PTA & ARC（`antimicrobial_pta`） · 长效注射剂 Flip-Flop 尾部（`lai_flipflop_tail`） · FcRn 拮抗剂 IgG QSP（`fcrn_igg_qsp`） · CNS 抗 Aβ ARIA-E · CNS BBB $K_{p,uu}$ & PET RO（`cns_bbb_pet_ro`） · GalNAc-siRNA 360 天血浆-肝脏解耦 · 15–90 kg 异速儿科外推 · 高 BLQ Beal M3 与时变 CL 偏倚（`blq_m3_tvc_bias`）

---

## 四重严谨复核机制 (4-Layer QA)

1. **一手权威溯源**：严格区分 `[VERIFIED_FDA_PRECEDENT]`（关联真实 NDA/BLA/USPI/ODAC 一手出处）与 `[ILLUSTRATIVE_COMPOSITE_SCENARIO]`（教学复合情景），沉淀 **44 份 FDA/ICH/EMA 指南**与 **42 份真实审评先例**。
2. **双语言数学交叉校验**：24 套前端 TypeScript 模拟器与模拟盘引擎经 `scripts/verify_math_models.py`（**27/27 项独立 Python 数学交叉校验**）与 `tests/*.test.ts`（**29/29 项 Vitest 单元测试**）双重验证。
3. **六轮独立对抗式监管盲审**：Waves 1–9 全部 **146 份知识库文件**均经独立只读事实核查官审查（修复了指南状态更新、USPI 适应症/周期措辞、NONMEM/mrgsolve 作用域与单位换算、R/Python 脚本可执行性等全部缺陷），完整记录于 `library/verification/verification_ledger.json`（**150 条透明审计台账**）。
4. **Schema & CI 自动化门禁**：每次提交均由 Zod 强类型校验、引用完整性校验及 GitHub Actions 自动构建验证并部署至 GitHub Pages。

> **Disclaimer / 免责声明**：本项目所有内容、案例与模拟盘仅供临床药理与定量药理专业教育与培训使用，不构成具体临床试验设计或监管递交的正式法律/医学意见。
