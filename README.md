# PMx_edu — US Pharma Clinical Pharmacology & Pharmacometrics Interactive Studio

[![QA Verified](https://img.shields.io/badge/QA-4--Layer%20Verified%20(250%20Audits)-137333)](#四重严谨复核机制-4-layer-qa)
[![Curriculum](https://img.shields.io/badge/Dossiers-118%20Programs%20%C2%B7%2013%20Tracks-1a73e8)](#全生命周期项目档案工作台-118-programs--472-cascading-issues)
[![War Room](https://img.shields.io/badge/War%20Room-Causal%20%2B%20PMx%20%2B%20USPI-007b83)](#开放式新药研发定量模拟盘-campaign-war-room)
[![Simulators](https://img.shields.io/badge/Engines-40%20Simulators%20%2B%2012%20PMx%20Labs-7627bb)](#交互式定量引擎与-pmx-排错工坊)
[![License: MIT](https://img.shields.io/badge/License-MIT-slate.svg)](LICENSE)

一个面向美国制药企业**临床药理学家（Clinical Pharmacologist）**与**定量药理学家（Quantitative Pharmacologist / Pharmacometrician）**的网页版交互式授课、实战案例库、**PMx 脏数据与 NONMEM 排错工坊**以及**全生命周期新药研发定量模拟盘（Campaign War Room）**平台。

- **在线零安装访问（GitHub Pages）**：`https://slowmorningbear.github.io/PMx_edu/`

> **An interactive US Pharma Clinical Pharmacology & Pharmacometrics training platform and quantitative drug-development campaign simulator** spanning foundational NCA/PopPK through Pre-IND/FIH, NDA/BLA Filing, and Post-Marketing Lifecycle Management across all 7 modern modalities. Built with a **Google Material Design 3 Light/Dark interface**, **Hash deep-linking (`#/case/C69/act3`)**, a **6-dimension personal competency radar & wrong-answer review notebook**, **118 structured 5-Act dossiers across 13 curated tracks (each with calibrated case-specific simulator presets)**, **40 Python-verified PK/PD/PBPK/QSP/MIDD simulators**, **12 hands-on NM-TRAN dirty-data QC & NONMEM `.lst` troubleshooting labs**, **56 FDA/ICH/EMA guidances**, **58 verified regulatory and clinical precedents**, **6 cross-functional playbooks**, **an in-browser Pyodide WebAssembly Python runner**, and **250 independent audit ledger entries**.

---

## 界面架构、学习闭环与深度链接

- **Google Material Design 3 亮/深双主题工作台**：采用 `#F8F9FA` 画布、`#F0F4F9` 低对比度色调容器、`#1A73E8` 主色与 1px `#DADCE0` 发丝边框，内置 Material Light 与 Material Dark 实时切换与本地偏好持久化。
- **六维个人能力雷达与盲审错题档案**：本地自动持久化全部 **590 轮盲审决策**的首次最优率、错题待复盘列表与模拟盘战绩，实时绘制六维能力图谱并推荐薄弱路线，支持学习档案 JSON 跨设备导出与导入。
- **全站 Hash 深度链接分享**：支持直达任意案例幕次（`#/case/C105/act3`）、定量引擎（`#/sandbox/mcp_mod_dose_finding`）与模拟盘指定原型和随机种子（`#/campaign?archetype=CD3_TCE&seed=202604`），刷新页面或使用浏览器前进/后退不丢失上下文。

---

## 快速开始 (Quick Start)

### 方式一：在线直接使用（GitHub Pages）

直接打开 **[https://slowmorningbear.github.io/PMx_edu/](https://slowmorningbear.github.io/PMx_edu/)** 即可体验全部 **118 套实战案例（13 大专题）、40 套交互定量模拟器、12 套 PMx 脏数据/NONMEM 排错工坊与 9 原型 × 8 阶段定量模拟盘**，采用按需分块懒加载架构，无需本地安装。

### 方式二：本地运行（需 Node.js ≥ 18）

```bash
git clone https://github.com/SlowMorningBear/PMx_edu.git
cd PMx_edu
npm install
npm run dev
```

### 全链路自动化校验与真实浏览器冒烟测试

```bash
# Zod Schema & 238 份知识库引用完整性与分块编译 + 85 项 Python/TS 数学交叉校验（40/40 引擎）+ 58 项 Vitest 测试 + TypeScript 检查 + Vite 构建
npm run verify:all

# Headless Chrome 真实浏览器 E2E 冒烟测试（路由、预设、排错工坊、模拟盘、主题切换与 0 控制台报错）
npm run test:e2e
```

---

## 开放式新药研发定量模拟盘 (Campaign War Room)

**Campaign War Room（因果叠加 · 模态原生危机 · PMx 诊断 · USPI 红线审校 · 双管线博弈）** 涵盖 **9 大市场重磅药竞品原型 × 8 大全生命周期研发阶段**，由底层隐藏物理动力学与随机种子实时运算驱动：

- **Stage 1–2 · FIH 转化与 SAD/MAD 爬坡冲击**：整合多物种 PK、GLP 毒理 TK、起始剂量策略、BOIN/ATD 递增与早期 Backfill 决策。
- **Stage 3 · PopPK 诊断工坊**：实时输出 **条件数 $\kappa$**、**CL $\eta$-Shrinkage & $\varepsilon$-Shrinkage**、**NPDE** 与 **pcVPC 90% 覆盖率**，支持在 `FOCE-I (M1)` 与 `SAEM+IMP (Beal M3)` 估计算法间切换并排查双隐藏混杂因子。
- **Stage 4 · 模态原生跨部门危机与双管线博弈**：依据分子模态动态呈现原生 CMC/工艺桥接（口服 FFP→商业片 rBA、单抗 Process 2/预充针桥接、ADC 放大三分析物桥接、核酸自动注射笔、核药无载体同位素剂量学、静注预混袋），叠加 ClinOps 采血容差（Actual vs Nominal）及可选的双管线产能拥堵博弈。
- **Stage 5–6 · 虚拟 Phase 3 CTS 与动态最优六大临药支柱**：同表对比 Conditional Power 与传播上游不确定度 $\omega$ 后的 Bayesian Assurance 及推荐 III 期样本量；DDI/QTc/肝肾损/儿科/MRCT 最优解随隐藏物理参数（$f_m$、hERG 安全窗、模态与 ICH M15 可信度）动态翻转，杜绝机械背板。
- **Stage 7–8 · 48 小时 FDA IR 攻防、交互式 USPI 红线审校与战报回放**：依据分子真实物理参数动态生成 USPI Section 2.1 / 7.1 / 8.6-8.7 草案供逐条核准或标红修订，并支持完整战报 JSON 导出与导入复盘。

---

## 全生命周期项目档案工作台 (118 Programs · 472 Cascading Issues)

全部 **118 套旗舰案例（`C01`–`C118`）** 均构建为五幕式项目档案工作台（Program Dossier Workbench），按需懒加载：

- **全阶段与全难度均衡覆盖**：**Intermediate 入门阶梯（12 课）** · **Advanced（22 课）** · **Principal（84 课）**；生命周期覆盖 **Pre-IND / FIH（45 课）** · **Phase 1（65 课）** · **Phase 1b / 2（53 课）** · **Phase 2b / 3（67 课）** · **NDA / BLA Filing（60 课）** · **Post-Marketing（14 课）**。
- **Act 1 · 真实职场触发与级联问题图谱**：每套项目内置 **4 项上下游级联议题（共 472 项）**，严格区分 `VERIFIED_REAL_WORLD_EVENT` 与 `HIGH_PROBABILITY_DERIVED_SCENARIO`。
- **Act 2 · 零剧透盲审决策沙盘**：共 **590 轮盲审拍板**，选项分布均衡（118 主决策最优解 **`A:30 / B:30 / C:29 / D:29`**；472 级联微决策 **`A:157 / B:158 / C:157`**）。
- **Act 3 · 本案专属参数模拟器 + 代码下载 + 浏览器内 Python 运行**：全部 **118 课均绑定专属 `simulatorPreset` 参数锚点**（一键载入本案实测参数/恢复通用默认），内置零错误 KaTeX 数学公式与 **118 段可下载 NONMEM / mrgsolve / R / Python 代码**（Python 脚本支持浏览器内 Pyodide WebAssembly 实时执行）。
- **Act 4 & Act 5 · 多机构监管攻防（354 组 FDA/EMA/PMDA/NMPA Q&A）+ 可执行临床方案蓝图（118 份）+ 跨部门英文沟通模板**。

---

## 完整课程体系 (118 Flagship Modules · 13 Curated Tracks)

| 专题路线 (Track) | 案例数 | 覆盖案例 ID | 核心实战议题 |
| :--- | :---: | :--- | :--- |
| **Track 0 · 入门与中级阶梯 (Foundations)** | 8 | `C105–C112` | NCA 梯形法与外推陷阱、一/二房室与有效半衰期 $R_{ac}$、幂模型剂量比例性、基础 Logistic E-R、PopPK SCM 协变量筛选、ICH M12 静态 DDI 手算、90% CI 食物/BE 与肝肾损基础定标 |
| **Track 1 · FIH 小分子与 DMPK 转化** | 13 | `C13, C69–C80` | FDA 2005/MABEL 三角定标、Mahmood 垂直异速缩放、醛氧化酶 IVIVE、种属 $f_u$ 漂移、BCS II 亚比例 SDD、超比例暴露封顶（BIA 10-2474）、Redfern hERG/MIST、哨兵伞形方案、MAD 时变蓄积、前药酯酶、毒理种属相关性 |
| **Track 2 · FIH 肿瘤与前沿模态爬坡** | 10 | `C01, C14, C26, C28, C81–C86` | ICH S9 1/10 STD10 vs 1/6 HNSTD、3+3 对比 ATD+BOIN、TCE/Probody 掩蔽双抗 MABEL、ADC 载荷 HNSTD、Ac-225 & 微剂量诊疗核药、共价/TMDD 及早期 Backfill 捕获 MBED |
| **Track 3 · FIH 大分子、CNS 与抗感染** | 13 | `C46, C87–C98` | TGN1412 固相 CRA、TMDD 抗原黑洞、无交叉反应替代抗体、YTE 超长洗脱、FIH-SC 淋巴吸收、可溶性总/游离靶点、CNS PET RO、TfR1 脑穿梭、抗感染 HFIM、共价转化、口服肽滴定、罕见病 First-in-Patient |
| **Track 4 · FIH 核酸、CGT 与局部缩放** | 9 | `C09, C42, C44, C99–C104` | GalNAc-siRNA 肝内 RISC 缩放、鞘内 ASO 脑脊液容积缩放与 DRG 监控、AAV9 首剂与 NAb 阈值（Zolgensma）、CAR-T 细胞动力学与错峰、体内 CRISPR、mRNA-LNP CARPA 及肺重/玻璃体局部缩放 |
| **Track 5 · 肿瘤剂量优化与联合** | 7 | `C02, C16, C25, C27, C29, C30, C118` | Project Optimus 吸收饱和双剂量、PI3K/Mobocertinib ODAC、TGI-OS 联合建模、联合贡献拆分、ADC 旁观者、间歇假期、FDA Project FrontRunner & Pragmatica 一线实用设计 |
| **Track 6 · 制剂、食物与桥接** | 9 | `C15, C17, C24, C34, C35, C36, C48, C68, C113` | rHuPH20 SC 桥接、FFP→商业片 rBA、正向与 BCS III 转运体负向食物效应（OATP2B1）、GLP-1 胃排空、RSABE、IVIVC、眼科/吸入、SNAC 环肽、经口吸入 OIP 肺部 PBBM & Charcoal-Block |
| **Track 7 · DDI、AME、QTc 与器官损** | 9 | `C03, C04, C06, C12, C20, C31, C32, C33, C114` | ADC 多分析物、Lu-177 剂量学、ICH M12 + C-QTc、游离肝肾损、Paxlovid、TDI/自诱导、CP-I OATP1B、OCT2 假性肌酐、人 `[14C]` AME 物质平衡与 IV 微示踪绝对生物利用度 |
| **Track 8 · 自免、生物药与罕见病** | 7 | `C05, C11, C37, C38, C39, C40, C41` | ICH M15 单抗改频、Phase 3 高滴度 NAb、FcRn IgG QSP、351(k) 生物类似药、IBD 粪便漏药、ERT、TYK2 |
| **Track 9 · 抗感染、疫苗与特殊人群** | 8 | `C10, C19, C21, C22, C23, C66, C67, C117` | ICH E11A 儿科、ICU 肾亢进 PTA、长效 HIV 长尾、婴幼儿 YTE、妊娠 PLLR、新生儿 Rhodin 成熟度定标、疫苗双指数 CoP 加强针、真实世界 MEMS 依从性与漏服宽容度（Forgiveness PK） |
| **Track 10 · CNS、核酸与 REMS** | 5 | `C07, C08, C43, C45, C47` | 抗 Aβ ARIA-E、GalNAc-siRNA 长效解耦、鞘内 ASO/NfL、mRNA 抗 PEG ABC、Mavacamten CYP2C19 REMS |
| **Track 11 · Principal PMx 与全球治理** | 8 | `C18, C49, C50, C51, C52, C53, C54, C115` | ICH E17 MRCT & UGT1A1、Beal M3 BLQ、时变 CL 反向因果、RWE 外部对照、AI/SciML、美欧日中统筹、Form 483 挽救、ICH M10 生物分析 LBA/LC-MS 交叉验证与 ISR 失败危机 |
| **Track 12 · 核心 PMx 建模大师课** | 12 | `C55–C65, C116` | FDA FFP MCP-Mod、ICH E20 自适应无缝样本量重估（SSR）、MBMA PoS、Friberg 骨髓抑制、D-Optimal FIM、延迟启动疾病进展、RTTE/Markov AE、CTS/QSP-VPop/PBBM-VBE、PopPK GOF/$MIX/FFEM 排错、动态肝肠 TDI-PBPK、纵横联合 OS、局部皮肤 IVPT-VBE |

---

## 交互式定量引擎与 PMx 排错工坊

- **40 套按需懒加载定量模拟器**：全部经独立 Python 脚本完成 **85/85 项双语言数学交叉校验（覆盖 40/40 引擎 100%）** 与极端边界压力测试，覆盖 FIH 起始剂量三角互证、异速缩放/IVIVE-AO、SAD/MAD 封顶、hERG/MIST、肿瘤剂量优化、生物药剂学/皮肤与吸入 PBBM-VBE、新生儿发育成熟度、疫苗 CoP、DDI/TDI-PBPK/QTc、MCP-Mod、PopPK GOF、MBMA、Friberg、D-Optimal FIM、延迟启动与纵横联合 OS。
- **12 套 PMx 一线动手排错工坊（NM-TRAN 脏数据质检 + NONMEM `.lst` 报错诊所）**：
  - **6 套 NM-TRAN 脏数据质检实验**：在真实格式 NM-TRAN 数据表中定位区域 CRO 单位混用（`µg/mL` vs `ng/mL`）、终末 BLQ 未标 `MDV=1`、稳态漏录 `ADDL/II`、静注同侧采血臂污染、AM/PM 时钟倒挂与 IV 剂型误编 `CMT=1`，实时对比清洗前后的 PK 曲线与 NCA 指标（$C_{\max}$、$AUC_{0-t}$、$t_{1/2}$、$CL/F$）。
  - **6 套 NONMEM `.lst` 报错诊所**：涵盖 `ERROR=134` 零梯度 `ALAG1`、`$COV` R-Matrix 奇异与共线性 $\kappa=4820$、`OMEGA` 撞边界与 68% $\eta$-Shrinkage、28% BLQ 切换 Beal M3、`ADVAN13` 刚性 TMDD 崩溃切 QSS 近似及 LTBS `LOG(0)` 浮点防护。

---

## 四重严谨复核机制 (4-Layer QA)

1. **一手文献与官方数据库取证校验**：沉淀 **56 份 FDA/ICH/EMA 指南**与 **58 项真实审评/临床先例**；全部 PubMed 引用经 NCBI E-utilities 逐篇核验作者、标题与年份（零错配），全部 CDER NDA/BLA/ANDA 编号经美国 FDA OpenFDA API 核验（`0` 错配、`0` HTTP 404）。
2. **100% 双语言数学交叉校验**：40 套模拟器、PMx 排错工坊与 War Room 因果推理引擎经 `scripts/verify_math_models.py`（**85/85 项独立 Python 校验**）与 `tests/*.test.ts`（**58/58 项 Vitest 测试**）双重验证。
3. **全库代码、公式与盲审质量门禁**：全量 KaTeX 数学公式（`0` 错误）、118 段 NONMEM / mrgsolve / R / Python 代码、**`0` 原始 Markdown 泄漏**与 **`0` 选项剧透**，全数记录于 `library/verification/verification_ledger.json`（**250 条独立审计台账**）。
4. **自动化构建、真实浏览器 E2E 与静态部署**：每次推送经 Zod 强类型校验、分块懒加载编译、数学校验、单元测试与生产构建后通过 GitHub Actions 自动部署至 GitHub Pages，并配齐 Headless Chrome 真实浏览器 E2E 冒烟脚本（`npm run test:e2e`）。

> **Disclaimer / 免责声明**：本项目所有内容、案例与模拟盘仅供临床药理与定量药理专业教育与培训使用，不构成具体临床试验设计或监管递交的正式法律/医学意见。
