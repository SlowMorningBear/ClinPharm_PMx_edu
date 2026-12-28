# PMx_edu — US Pharma Clinical Pharmacology & Pharmacometrics Interactive Studio

[![QA Verified](https://img.shields.io/badge/QA-4--Layer%20Verified%20(236%20Audits)-137333)](#四重严谨复核机制-4-layer-qa)
[![Curriculum](https://img.shields.io/badge/Dossiers-104%20Programs%20%C2%B7%2043%20FIH-1a73e8)](#全生命周期项目档案工作台-104-programs--416-cascading-issues)
[![War Room](https://img.shields.io/badge/War%20Room-Causal%20%2B%20PMx%20%2B%20USPI-007b83)](#开放式新药研发定量模拟盘-campaign-war-room)
[![Simulators](https://img.shields.io/badge/Simulators-40%20Cross--Verified-7627bb)](#交互式定量引擎库-40-cross-verified-simulators)
[![License: MIT](https://img.shields.io/badge/License-MIT-slate.svg)](LICENSE)

一个面向美国制药企业**临床药理学家（Clinical Pharmacologist）**与**定量药理学家（Quantitative Pharmacologist / Pharmacometrician）**的网页版交互式授课、实战案例库与**全生命周期新药研发定量模拟盘（Campaign War Room）**平台。

- **在线零安装访问（GitHub Pages）**：`https://slowmorningbear.github.io/PMx_edu/`

> **An interactive US Pharma Clinical Pharmacology & Pharmacometrics training platform and quantitative drug-development campaign simulator** spanning Pre-IND/FIH through NDA/BLA Filing and Post-Marketing Lifecycle Management across all 7 modern modalities. Built with a **Google Material Design 3 Light/Dark interface**, **104 Principal-level 5-Act dossiers across 12 curated tracks (including 43 Pre-IND/FIH dossiers and 11 Core PMx Mastery dossiers)**, **40 Python-verified PK/PD/PBPK/QSP/MIDD simulators**, **56 FDA/ICH/EMA guidances**, **58 verified regulatory and clinical precedents**, **6 cross-functional playbooks**, **lazy-loaded per-case chunks**, **an in-browser Pyodide WebAssembly Python runner**, and **236 independent audit ledger entries**.

---

## 界面设计与主题架构 (Material Design 3)

- **简洁克制的科学工作台视觉体系**：遵循 **Google Material Design 3** 色彩阶梯与留白规范，采用 `#F8F9FA` 画布、`#F0F4F9` 低对比度色调容器、`#1A73E8` 主色与 1px `#DADCE0` 发丝边框，搭配 `Plus Jakarta Sans + Inter + Noto Sans SC + JetBrains Mono` 字体层次，突出定量图表、数学公式与决策信息密度。
- **亮色 / 深色双主题自由切换**：顶部导航栏内置 Material Light 与 Material Dark 切换开关（偏好本地持久化），全站卡片、图表容器、KaTeX 公式与交互滑块统一适配。

---

## 快速开始 (Quick Start)

### 方式一：在线直接使用（GitHub Pages）

直接打开 **[https://slowmorningbear.github.io/PMx_edu/](https://slowmorningbear.github.io/PMx_edu/)** 即可体验全部 **104 套实战案例（含 43 套 Pre-IND / FIH 专题）、40 套交互定量模拟器与 9 原型 × 8 阶段定量模拟盘**，采用按需分块加载架构，无需本地安装。

### 方式二：本地运行（需 Node.js ≥ 18）

```bash
git clone https://github.com/SlowMorningBear/PMx_edu.git
cd PMx_edu
npm install
npm run dev
```

### 全链路自动化校验

```bash
# 执行全套校验：Zod Schema & 224 份知识库引用完整性与分块编译 + 85 项 Python/TS 数学交叉校验（40/40 引擎）+ 53 项 Vitest 测试 + TypeScript 类型检查 + Vite 静态构建
npm run verify:all
```

---

## 开放式新药研发定量模拟盘 (Campaign War Room)

**Campaign War Room（因果叠加 · PMx 诊断 · USPI 红线审校 · 双管线组合博弈）** 涵盖 **9 大市场重磅药竞品原型 × 8 大全生命周期研发阶段**，由底层隐藏物理动力学与随机种子实时运算驱动：

- **Stage 1–2 · FIH 转化与 SAD/MAD 爬坡冲击**：整合多物种 PK、GLP 毒理 TK、起始剂量策略、BOIN/ATD 递增与早期 Backfill 决策。
- **Stage 3 · PopPK 诊断工坊**：实时输出 **条件数 $\kappa$**、**CL $\eta$-Shrinkage & $\varepsilon$-Shrinkage**、**NPDE** 与 **pcVPC 90% 覆盖率**，支持在 `FOCE-I (M1)` 与 `SAEM+IMP (Beal M3)` 估计算法间自由切换并排查双隐藏混杂因子。
- **Stage 4 · 跨部门危机与双管线组合博弈**：模拟 CMC 停产切商业片（rBA 桥接）、ClinOps 放宽采血窗（Actual vs Nominal 时间偏倚）及可选的 VP 双管线产能拥堵资源博弈。
- **Stage 5–6 · 虚拟 Phase 3 CTS 与六大临药支柱**：同表对比 Conditional Power 与传播上游不确定度 $\omega$ 后的 Bayesian Assurance 及推荐 III 期样本量，基于 ICH M15 模型可信度门控 DDI/QTc/肝肾损/儿科/MRCT 豁免策略。
- **Stage 7–8 · 48 小时 FDA IR 攻防、交互式 USPI 红线审校与战报回放**：依据分子真实物理参数动态生成 USPI Section 2.1 / 7.1 / 8.6-8.7 草案供逐条核准或标红修订，并支持完整战报 JSON 导出与导入复盘。

---

## 全生命周期项目档案工作台 (104 Programs · 416 Cascading Issues)

全部 **104 套旗舰案例（`C01`–`C104`）** 均构建为深度五幕式项目档案工作台（Program Dossier Workbench），按需懒加载：

- **全研发阶段均衡覆盖**：**Pre-IND / FIH（43 课）** · **Phase 1（57 课）** · **Phase 1b / 2（47 课）** · **Phase 2b / 3（58 课）** · **NDA / BLA Filing（53 课）** · **Post-Marketing（13 课）**。
- **Act 1 · 真实职场触发与级联问题图谱**：每套项目内置 **4 项上下游级联议题（共 416 项）**，严格区分 `VERIFIED_REAL_WORLD_EVENT` 与 `HIGH_PROBABILITY_DERIVED_SCENARIO`。
- **Act 2 · 零剧透盲审决策沙盘**：共 **520 轮盲审拍板**，选项分布严格均衡（104 主决策最优解精确 **`A:26 / B:26 / C:26 / D:26`**；416 级联微决策 **`A:139 / B:138 / C:139`**）。
- **Act 3 · 交互式模拟器 + 代码下载 + 浏览器内 Python 运行**：内置 **157 个零错误 KaTeX 数学公式** 与 **104 段可下载 NONMEM / mrgsolve / R / Python 代码**（Python 代码支持浏览器内按需加载 Pyodide WebAssembly 实时执行）。
- **Act 4 & Act 5 · 多机构监管攻防（312 组 FDA/EMA/PMDA/NMPA Q&A）+ 可执行临床方案蓝图（104 份）+ 跨部门英文沟通模板**。

---

## 完整课程体系 (104 Flagship Modules · 12 Curated Tracks)

| 专题路线 (Track) | 案例数 | 覆盖案例 ID | 核心实战议题 |
| :--- | :---: | :--- | :--- |
| **Track 1 · FIH 小分子与 DMPK 转化** | 13 | `C13, C69–C80` | FDA 2005/MABEL 三角定标、Mahmood 垂直异速缩放、醛氧化酶 IVIVE、种属 $f_u$ 漂移、BCS II 亚比例 SDD、超比例暴露封顶（BIA 10-2474）、Redfern hERG/MIST、哨兵伞形方案、MAD 时变蓄积、前药酯酶、Fialuridine 毒理种属 |
| **Track 2 · FIH 肿瘤与前沿模态爬坡** | 10 | `C01, C14, C26, C28, C81–C86` | ICH S9 1/10 STD10 vs 1/6 HNSTD、3+3 对比 ATD+BOIN、TCE/Probody 掩蔽双抗 MABEL、ADC 载荷 HNSTD、Ac-225 & 微剂量诊疗核药、共价/TMDD 及早期 Backfill 捕获 MBED |
| **Track 3 · FIH 大分子、CNS 与抗感染** | 13 | `C46, C87–C98` | TGN1412 固相 CRA、TMDD 抗原黑洞、无交叉反应替代抗体、YTE 超长洗脱、FIH-SC 淋巴吸收、可溶性总/游离靶点、CNS PET RO、TfR1 脑穿梭、抗感染 HFIM、共价转化、口服肽滴定、罕见病 First-in-Patient |
| **Track 4 · FIH 核酸、CGT 与局部缩放** | 9 | `C09, C42, C44, C99–C104` | GalNAc-siRNA 肝内 RISC 缩放、鞘内 ASO 脑脊液容积缩放与 DRG 监控、AAV9 首剂与 NAb 阈值（Zolgensma）、CAR-T 细胞动力学与错峰、体内 CRISPR、mRNA-LNP CARPA（Onpattro）及肺重/玻璃体局部缩放 |
| **Track 5 · 肿瘤剂量优化与联合** | 6 | `C02, C16, C25, C27, C29, C30` | Project Optimus 吸收饱和双剂量、PI3K/Mobocertinib ODAC、TGI-OS 联合建模、联合贡献拆分、ADC 旁观者、间歇假期 |
| **Track 6 · 制剂、食物与桥接** | 8 | `C15, C17, C24, C34, C35, C36, C48, C68` | rHuPH20 SC 桥接、FFP→商业片 rBA、GLP-1 胃排空、RSABE、IVIVC、眼科/吸入、SNAC 环肽、经口吸入 OIP 肺部 PBBM & Charcoal-Block |
| **Track 7 · DDI、QTc 与器官损** | 8 | `C03, C04, C06, C12, C20, C31, C32, C33` | ADC 多分析物、Lu-177 剂量学、ICH M12 + C-QTc、游离肝肾损、Paxlovid、TDI/自诱导、CP-I OATP1B、OCT2 假性肌酐 |
| **Track 8 · 自免、生物药与罕见病** | 7 | `C05, C11, C37, C38, C39, C40, C41` | ICH M15 单抗改频、Phase 3 高滴度 NAb、FcRn IgG QSP、351(k) 生物类似药、IBD 粪便漏药、ERT、TYK2 |
| **Track 9 · 抗感染、疫苗与特殊人群** | 7 | `C10, C19, C21, C22, C23, C66, C67` | ICH E11A 儿科、ICU 肾亢进 PTA、长效 HIV 长尾、婴幼儿 YTE、妊娠 PLLR、新生儿 Rhodin 成熟度定标、疫苗双指数 CoP 加强针 |
| **Track 10 · CNS、核酸与 REMS** | 5 | `C07, C08, C43, C45, C47` | 抗 Aβ ARIA-E、GalNAc-siRNA 长效解耦、鞘内 ASO/NfL、mRNA 抗 PEG ABC、Mavacamten CYP2C19 REMS |
| **Track 11 · Principal PMx 与全球治理** | 7 | `C18, C49, C50, C51, C52, C53, C54` | ICH E17 MRCT & UGT1A1、Beal M3 BLQ、时变 CL 反向因果、RWE 外部对照、AI/SciML、美欧日中统筹、Form 483 挽救 |
| **Track 12 · 核心 PMx 建模大师课** | 11 | `C55–C65` | FDA FFP MCP-Mod、MBMA PoS、Friberg 骨髓抑制、D-Optimal FIM、延迟启动疾病进展、RTTE/Markov AE、CTS/QSP-VPop/PBBM-VBE、PopPK GOF/$MIX/FFEM 排错、动态肝肠 TDI-PBPK、纵横联合 OS、局部皮肤 IVPT-VBE |

---

## 交互式定量引擎库 (40 Cross-Verified Simulators)

全部 **40 套 TypeScript 实时交互引擎**均经独立 Python 脚本完成 **85/85 项双语言数学交叉校验（覆盖 40/40 引擎 100%）** 与 **53/53 项 Vitest 单元与因果推理测试**，覆盖 Pre-IND/FIH 起始剂量三角互证、多物种异速缩放/IVIVE-AO、SAD/MAD 暴露封顶、hERG/MIST 核查，以及肿瘤剂量优化、生物药剂学/皮肤与吸入 PBBM-VBE、新生儿发育成熟度、疫苗 CoP、DDI/TDI-PBPK/QTc、MCP-Mod、PopPK GOF、MBMA、Friberg、D-Optimal FIM、延迟启动与纵横联合 OS 全谱。

---

## 四重严谨复核机制 (4-Layer QA)

1. **一手文献与官方数据库取证校验**：沉淀 **56 份 FDA/ICH/EMA 指南**与 **58 项真实审评/临床先例**；全部 **191 条 PubMed 引用**经 NCBI E-utilities 逐篇核验作者、标题与年份（`191/191` 匹配），全部 **61 项 CDER NDA/BLA/ANDA 编号**经美国 FDA OpenFDA API 逐一核验药名与申请号（`0` 错配、`0` HTTP 404）。
2. **100% 双语言数学交叉校验**：40 套模拟器与 War Room 因果推理引擎经 `scripts/verify_math_models.py`（**85/85 项独立 Python 校验**）与 `tests/*.test.ts`（**53/53 项 Vitest 测试**）双重验证，并在极端边界输入下零 `NaN` / 零溢出。
3. **全库代码、公式与选项盲审校验**：**157 个 KaTeX 数学公式（`0` 错误）**、104 段 NONMEM / mrgsolve / R / Python 代码、**`0` 原始 Markdown 泄漏**与 **`0` 选项剧透**，全数记录于 `library/verification/verification_ledger.json`（**236 条独立审计台账**）。
4. **CI 自动化门禁与静态部署**：每次推送均经 Zod 强类型校验、引用完整性校验、数学校验、单元测试与生产构建后通过 GitHub Actions 自动部署至 GitHub Pages。

> **Disclaimer / 免责声明**：本项目所有内容、案例与模拟盘仅供临床药理与定量药理专业教育与培训使用，不构成具体临床试验设计或监管递交的正式法律/医学意见。
