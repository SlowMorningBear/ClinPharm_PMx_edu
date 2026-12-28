# PMx_edu — US Pharma Clinical Pharmacology & Pharmacometrics Interactive Studio

[![Verify & Deploy](https://img.shields.io/badge/QA-4--Layer%20Verified%20(184%20Audits)-10b981)](#四重严谨复核机制-4-layer-qa)
[![Curriculum](https://img.shields.io/badge/Dossiers-68%20Programs%20%C2%B7%20272%20Issues-006ec7)](#全生命周期项目档案工作台-68-programs--272-cascading-issues)
[![War Room](https://img.shields.io/badge/War%20Room%20v4.0-Causal%20%2B%20PMx%20%2B%20USPI-f59e0b)](#开放式新药研发定量模拟盘-v40-campaign-war-room)
[![Simulators](https://img.shields.io/badge/Simulators-36%20Cross--Verified-6366f1)](#交互式定量引擎库-36-cross-verified-simulators)
[![License: MIT](https://img.shields.io/badge/License-MIT-slate.svg)](LICENSE)

一个面向美国制药企业**临床药理学家（Clinical Pharmacologist）**与**定量药理学家（Quantitative Pharmacologist / Pharmacometrician）**的网页版交互式授课、实战案例库与**全生命周期新药研发定量模拟盘（War Room v4.0）**系统。

- **在线零安装访问（GitHub Pages）**：`https://slowmorningbear.github.io/PMx_edu/`

> **An interactive US Pharma Clinical Pharmacology & Pharmacometrics training platform & quantitative drug-development campaign simulator** spanning Pre-IND/FIH through NDA/BLA Filing & Post-Approval Lifecycle Management across all 7 modern modalities, built with a **Google Material Design 3 Light/Dark theme**, **68 Principal-level 5-Act cases (9 tracks including 11-case Core PMx Mastery)**, **36 cross-verified PK/PD/MIDD/QSP/PBPK/MCP-Mod/Ontogeny/CoP/OIP-PBBM/VBE simulators**, **50 FDA/ICH guidances**, **50 verified FDA precedents**, **6 cross-functional playbooks**, **lazy-loaded per-case chunks (<40 KB gzip entry)**, **in-browser Pyodide WASM Python runner**, and **184 independent audit ledger entries (0 HTTP 404s across 100% of library URLs)**.

---

## 界面美学与主题设计 (Google Material Design 3 Theme)

- **去「AI 原生感」的 Google 极简权威视觉语言**：全面遵循 **Google Material Design 3（Material You / Google Cloud / DeepMind Editorial）** 色彩阶梯与留白体系，摒弃沉重暗色渐变与高饱和霓虹徽章，采用 `#F8F9FA` 画布、`#F0F4F9` 低对比度色调容器、`#1A73E8` Google Blue 主色与 1px `#DADCE0` 发丝边框，配以 `Plus Jakarta Sans + Inter + Noto Sans SC + JetBrains Mono` 字体层次。
- **一键切换 Material Light / Material Dark 主题**：顶部 Google App Bar 内置亮/暗主题切换按钮（持久化至本地偏好），自动适配全部卡片、交互图表容器、公式与滑块控件。

---

## 快速开始 (Quick Start)

### 方式一：在线直接使用（GitHub Pages）

直接打开 **[https://slowmorningbear.github.io/PMx_edu/](https://slowmorningbear.github.io/PMx_edu/)** 即可体验全部 **68 套旗舰案例、36 套交互定量模拟器与 9 原型 × 8 阶段定量模拟盘（War Room v4.0）**，采用按需懒加载架构极速打开，无需任何安装。

### 方式二：本地运行（仅需 Node.js ≥ 18）

```bash
git clone https://github.com/SlowMorningBear/PMx_edu.git
cd PMx_edu
npm install
npm run dev
```

### 全链路四重校验命令

```bash
# 运行全部校验：Zod Schema & 174 份知识库文件引用与懒加载分块编译 + 75 项 Python/TS 数学交叉校验（覆盖全部 36/36 模拟器）+ 49 项 Vitest 单元与因果推理测试 + TypeScript + Vite 构建
npm run verify:all
```

---

## 开放式新药研发定量模拟盘 v4.0 (Campaign War Room)

全新升级的 **Campaign War Room v4.0（因果叠加 · PMx 诊断 · USPI 红线标审 · 双管线组合博弈）** 支持 **9 大市场重磅药竞品原型 × 8 大全生命周期研发阶段**：

- **Stage 3 PopPK 建模工坊 · 硬核 PMx 诊断矩阵**：
  - 实时计算 **条件数 $\kappa$**（过度参数化自动飙破 `>1,000` 红线）、**CL $\eta$-Shrinkage & $\varepsilon$-Shrinkage**、**NPDE 均值/SD** 与 **pcVPC 90% 覆盖率**。
  - 支持 **NONMEM 估计算法切换（`FOCE-I M1 丢弃法` vs `SAEM+IMP Beal M3 似然法`）**，在尾相 BLQ ≥15% 原型中可实质消除尾相偏倚并赢得模型可信度加成。
- **Stage 4B VP 双管线组合资源博弈模式（Portfolio Contention Mode）**：
  - 可在建档页一键开启：模拟兄弟管线同时爆发 Bioanalytical / ClinOps 产能拥堵，演练用 D-Optimal 稀疏采样实现双管线零延误双赢 vs 本位主义抢资源的组合净现值博弈。
- **Stage 5 虚拟 Phase 3 CTS 与贝叶斯确信度**：
  - 同表对比固定点估计 **Conditional Power (@N=400)** 与传播上游 PMx 综合不确定度 $\omega$ 后的真实 **Bayesian Assurance** 及 **推荐 III 期样本量 N**。
- **Stage 7B 交互式美国药品说明书（USPI）红线挑错审校**：
  - 依据分子真实物理参数（`fm`, `fe`, `fu`, 高脂餐倍数），动态生成 3 条 USPI 草案（Section 2.1 / 7.1 / 8.6-8.7，随机埋藏定量错误与洁净条款），逐条裁定**核准**或**标红纠错**并直接影响终审评分与 PMR 数量！
- **Stage 8 战报 JSON 一键导出与历史回放导入**：支持完整保存、分享与重新载入任意一局战役的因果推理链与终审成绩单。

---

## 全生命周期项目档案工作台 (68 Programs · 272 Cascading Issues)

全部 **68 套旗舰项目（`C01`–`C68`）** 均采用深度**全生命周期项目档案工作台（Program Dossier Workbench）**与**按需懒加载架构**：

- **Act 1 · 全生命周期级联问题图谱**：每个项目内嵌 **4 项上下游级联议题（总计 272 项）**，严格区分 `VERIFIED_REAL_WORLD_EVENT` 与 `HIGH_PROBABILITY_DERIVED_SCENARIO`。
- **Act 2 · 零剧透盲审决策沙盘**：总计 **340 轮盲审拍板**（68 主决策最优解精确 **`A:17 / B:17 / C:17 / D:17`**；272 微决策 **`A:91 / B:90 / C:91`**）。
- **Act 3 · 交互式模拟器 + 代码下载 + 浏览器 Pyodide WASM 运行**：支持全部 68 段 NONMEM / mrgsolve / R / Python 代码一键下载（`.ctl / .R / .py`），Python 代码支持按需加载 **Pyodide WebAssembly** 直接在浏览器内实时运行输出数值，并配 **85 个零错误 KaTeX 数学公式**。
- **Act 4 & Act 5 · 多机构监管攻防（204 组 Q&A）+ 可执行临床方案蓝图（68 份）+ 跨部门英文模板**。

---

## 完整课程体系 (68 Flagship Modules · 9 Tracks)

| 专题路线 (Track) | 案例数 | 覆盖案例 ID | 核心实战议题 |
| :--- | :---: | :--- | :--- |
| **Track 1 · FIH 与前沿机制** | 6 | `C01, C09, C13, C14, C26, C28` | TCE MABEL/SUD、CAR-T/AAV LTFU、PROTAC 钩状与 MIST、Ac-225 α-TAT、共价 BTK、TMDD 抗原沉没 |
| **Track 2 · 肿瘤剂量与联合** | 6 | `C02, C16, C25, C27, C29, C30` | Project Optimus 吸收饱和双剂量、PI3K/Mobocertinib ODAC、TGI-OS 联合建模、联合贡献拆分、ADC 旁观者、间歇假期 |
| **Track 3 · 制剂、食物与桥接** | 8 | `C15, C17, C24, C34, C35, C36, C48, C68` | rHuPH20 SC 桥接、FFP→商业片 rBA、GLP-1 胃排空、RSABE、IVIVC、眼科/吸入、SNAC 环肽、**经口吸入 OIP 肺部 PBBM & Charcoal-Block** |
| **Track 4 · DDI、QTc 与器官损** | 8 | `C03, C04, C06, C12, C20, C31, C32, C33` | ADC 多分析物、Lu-177 剂量学、ICH M12 + C-QTc、游离肝肾损、Paxlovid、TDI/自诱导、CP-I OATP1B、OCT2 假性肌酐 |
| **Track 5 · 自免、生物药与罕见病** | 8 | `C05, C11, C37, C38, C39, C40, C41, C42` | ICH M15 单抗改频、Phase 3 高滴度 NAb、FcRn IgG QSP、351(k) 生物类似药、IBD 粪便漏药、ERT、TYK2、自免 CAR-T |
| **Track 6 · 抗感染、疫苗与特殊人群** | 7 | `C10, C19, C21, C22, C23, C66, C67` | ICH E11A 儿科、ICU 肾亢进 PTA、长效 HIV 长尾、婴幼儿 YTE、妊娠 PLLR、**新生儿 Rhodin 成熟度定标**、**疫苗双指数 CoP 加强针** |
| **Track 7 · CNS、核酸与基因编辑** | 7 | `C07, C08, C43, C44, C45, C46, C47` | 抗 Aβ ARIA-E、GalNAc-siRNA、鞘内 ASO/NfL、体内 CRISPR LNP、mRNA 抗 PEG ABC、BBB $K_{p,uu}$ PET RO、Mavacamten REMS |
| **Track 8 · Principal PMx 与全球治理** | 7 | `C18, C49, C50, C51, C52, C53, C54` | ICH E17 MRCT & UGT1A1、Beal M3 BLQ、时变 CL 反向因果、RWE 外部对照、AI/SciML、美欧日中统筹、Form 483 挽救 |
| **Track 9 · 核心 PMx 建模大师课** | 11 | `C55–C65` | **FDA FFP MCP-Mod**、MBMA PoS、Friberg 骨髓抑制、D-Optimal FIM、延迟启动疾病进展、RTTE/Markov AE、CTS/QSP-VPop/PBBM-VBE、PopPK GOF/$MIX/FFEM 排错、动态肝肠 TDI/自诱导 PBPK、纵横联合 M-蛋白→OS、局部皮肤 IVPT/Dermal PBPK VBE |

---

## 交互式定量引擎库 (36 Cross-Verified Simulators)

全部 **36 套 TypeScript 实时交互引擎**均经独立 Python 脚本完成 **75/75 项双语言数学交叉校验（覆盖 36/36 引擎 100%）**与 **49/49 项 Vitest 单元与因果推理测试**，覆盖早研转化、肿瘤剂量优化、生物药剂学/局部皮肤 & 经口吸入肺部 PBBM-VBE、新生儿发育成熟度、疫苗 CoP 衰减、DDI/TDI-PBPK/QTc、自免/CNS/抗感染以及 MCP-Mod、PopPK GOF 排错、MBMA、Friberg、D-Optimal FIM、延迟启动、RTTE 与纵横联合 OS 全谱。

---

## 四重严谨复核机制 (4-Layer QA)

1. **一手权威溯源与零死链校验**：沉淀 **50 份 FDA/ICH/EMA 指南**与 **50 份真实审评先例**，全库 **151 条独立引用链接（覆盖 174 份文件）** 均经实时 HTTP 可达性核查（**0 HTTP 404**）。
2. **100% 双语言数学交叉校验**：36 套模拟器与 War Room v4.0 引擎经 `scripts/verify_math_models.py`（**75/75 项独立 Python 数学交叉校验**）与 `tests/*.test.ts`（**49/49 项 Vitest 测试**）双重验证。
3. **全库代码、公式与对抗式监管审计**：**85 个 KaTeX 数学公式（0 错误）**、68 段可下载/可运行模型代码、**0 处原始 Markdown 泄漏**，全数记录于 `library/verification/verification_ledger.json`（**184 条透明审计台账**）。
4. **按需懒加载与 CI 自动化门禁**：每次提交均由 Zod 强类型校验、引用完整性校验、分块编译与 GitHub Actions 自动验证部署至 GitHub Pages。

> **Disclaimer / 免责声明**：本项目所有内容、案例与模拟盘仅供临床药理与定量药理专业教育与培训使用，不构成具体临床试验设计或监管递交的正式法律/医学意见。
