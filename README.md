# PMx_edu — US Pharma Clinical Pharmacology & Pharmacometrics Interactive Studio

[![Verify & Deploy](https://img.shields.io/badge/QA-4--Layer%20Verified%20(174%20Audits)-10b981)](#四重严谨复核机制-4-layer-qa)
[![Curriculum](https://img.shields.io/badge/Dossiers-64%20Programs%20%C2%B7%20256%20Issues-006ec7)](#全生命周期项目档案工作台-64-programs--256-cascading-issues)
[![War Room](https://img.shields.io/badge/War%20Room%20v4.0-Causal%20%2B%20PMx%20%2B%20USPI-f59e0b)](#开放式新药研发定量模拟盘-v40-campaign-war-room)
[![Simulators](https://img.shields.io/badge/Simulators-32%20Cross--Verified-6366f1)](#交互式定量引擎库-32-cross-verified-simulators)
[![License: MIT](https://img.shields.io/badge/License-MIT-slate.svg)](LICENSE)

一个面向美国制药企业**临床药理学家（Clinical Pharmacologist）**与**定量药理学家（Quantitative Pharmacologist / Pharmacometrician）**的网页版交互式授课、实战案例库与**全生命周期新药研发定量模拟盘（War Room v4.0）**系统。

- **在线零安装访问（GitHub Pages）**：`https://slowmorningbear.github.io/PMx_edu/`

> **An interactive US Pharma Clinical Pharmacology & Pharmacometrics training platform & quantitative drug-development campaign simulator** spanning Pre-IND/FIH through NDA/BLA Filing & Post-Approval Lifecycle Management across all 7 modern modalities, backed by **64 Principal-level 5-Act cases (9 tracks including 10-case Core PMx Mastery)**, **32 cross-verified PK/PD/MIDD/QSP/PBPK/FIM/RTTE/Joint-OS/VBE simulators**, **48 FDA/ICH guidances**, **48 verified FDA precedents**, **6 cross-functional playbooks**, **lazy-loaded per-case chunks**, **in-browser Pyodide WASM Python runner**, and **174 independent audit ledger entries**.

---

## 快速开始 (Quick Start)

### 方式一：在线直接使用（GitHub Pages）

直接打开 **[https://slowmorningbear.github.io/PMx_edu/](https://slowmorningbear.github.io/PMx_edu/)** 即可体验全部 **64 套旗舰案例、32 套交互定量模拟器与 9 原型 × 8 阶段定量模拟盘（War Room v4.0）**，采用按需懒加载架构极速打开，无需任何安装。

### 方式二：本地运行（仅需 Node.js ≥ 18）

```bash
git clone https://github.com/SlowMorningBear/PMx_edu.git
cd PMx_edu
npm install
npm run dev
```

### 全链路四重校验命令

```bash
# 运行全部校验：Zod Schema & 166 份知识库文件引用与懒加载分块编译 + 64 项 Python/TS 数学交叉校验（覆盖全部 32/32 模拟器）+ 45 项 Vitest 单元与因果推理测试 + TypeScript + Vite 构建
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

## 全生命周期项目档案工作台 (64 Programs · 256 Cascading Issues)

全部 **64 套旗舰项目（`C01`–`C64`）** 均采用深度**全生命周期项目档案工作台（Program Dossier Workbench）**与**按需懒加载架构**：

- **Act 1 · 全生命周期级联问题图谱**：每个项目内嵌 **4 项上下游级联议题（总计 256 项）**，严格区分 `VERIFIED_REAL_WORLD_EVENT` 与 `HIGH_PROBABILITY_DERIVED_SCENARIO`。
- **Act 2 · 零剧透盲审决策沙盘**：总计 **320 轮盲审拍板**（64 主决策最优解精确 **`A:16 / B:16 / C:16 / D:16`**；256 微决策 **`A:85 / B:85 / C:86`**）。
- **Act 3 · 交互式模拟器 + 代码下载 + 浏览器 Pyodide WASM 运行**：支持全部 64 段 NONMEM / mrgsolve / R / Python 代码一键下载（`.ctl / .R / .py`），Python 代码支持按需加载 **Pyodide WebAssembly** 直接在浏览器内实时运行输出数值，并配 **77 个零错误 KaTeX 数学公式**。
- **Act 4 & Act 5 · 多机构监管攻防（192 组 Q&A）+ 可执行临床方案蓝图（64 份）+ 跨部门英文模板**。

---

## 完整课程体系 (64 Flagship Modules · 9 Tracks)

| 专题路线 (Track) | 案例数 | 覆盖案例 ID | 核心实战议题 |
| :--- | :---: | :--- | :--- |
| **Track 1 · FIH 与前沿机制** | 6 | `C01, C09, C13, C14, C26, C28` | TCE MABEL/SUD、CAR-T/AAV LTFU、PROTAC 钩状与 MIST、Ac-225 α-TAT、共价 BTK、TMDD 抗原沉没 |
| **Track 2 · 肿瘤剂量与联合** | 6 | `C02, C16, C25, C27, C29, C30` | Project Optimus 吸收饱和双剂量、PI3K/Mobocertinib ODAC、TGI-OS 联合建模、联合贡献拆分、ADC 旁观者、间歇假期 |
| **Track 3 · 制剂、食物与桥接** | 7 | `C15, C17, C24, C34, C35, C36, C48` | rHuPH20 SC 桥接、FFP→商业片 rBA & 食物效应、GLP-1 胃排空、高变异 RSABE、IVIVC、眼科/吸入、SNAC 环肽 |
| **Track 4 · DDI、QTc 与器官损** | 8 | `C03, C04, C06, C12, C20, C31, C32, C33` | ADC 多分析物、Lu-177 剂量学、ICH M12 + C-QTc、游离肝肾损、Paxlovid、TDI/自诱导、CP-I OATP1B、OCT2 假性肌酐 |
| **Track 5 · 自免、生物药与罕见病** | 8 | `C05, C11, C37, C38, C39, C40, C41, C42` | ICH M15 单抗改频、Phase 3 高滴度 NAb、FcRn IgG QSP、351(k) 生物类似药、IBD 粪便漏药、ERT、TYK2、自免 CAR-T |
| **Track 6 · 抗感染与特殊人群** | 5 | `C10, C19, C21, C22, C23` | ICH E11A 儿科分段外推、ICU 肾亢进 PTA、长效 HIV Flip-Flop 长尾、婴幼儿 YTE 单抗、妊娠/哺乳期 PLLR PBPK |
| **Track 7 · CNS、核酸与基因编辑** | 7 | `C07, C08, C43, C44, C45, C46, C47` | 抗 Aβ ARIA-E、GalNAc-siRNA、鞘内 ASO/NfL、体内 CRISPR LNP、mRNA 抗 PEG ABC、BBB $K_{p,uu}$ PET RO、Mavacamten REMS |
| **Track 8 · Principal PMx 与全球治理** | 7 | `C18, C49, C50, C51, C52, C53, C54` | ICH E17 MRCT & UGT1A1、Beal M3 BLQ、时变 CL 反向因果、RWE 外部对照、AI/SciML、美欧日中统筹、Form 483 挽救 |
| **Track 9 · 核心 PMx 建模大师课** | 10 | `C55–C64` | MBMA PoS、Friberg 骨髓抑制、D-Optimal FIM、延迟启动疾病进展、RTTE/Markov AE、CTS/QSP-VPop/PBBM-VBE、**PopPK GOF/$MIX/FFEM 排错、动态肝肠 TDI/自诱导 PBPK、纵横联合 M-蛋白→OS（永生时间偏倚）、局部皮肤 IVPT/Dermal PBPK VBE** |

---

## 交互式定量引擎库 (32 Cross-Verified Simulators)

全部 **32 套 TypeScript 实时交互引擎**均经独立 Python 脚本完成 **64/64 项双语言数学交叉校验（覆盖 32/32 引擎 100%）**与 **45/45 项 Vitest 单元与因果推理测试**，覆盖早研转化、肿瘤剂量优化、生物药剂学/局部 VBE、DDI/TDI-PBPK/QTc、自免/CNS/抗感染以及 PopPK GOF 排错、MBMA、Friberg、D-Optimal FIM、延迟启动、RTTE 与纵横联合 OS 全谱。

---

## 四重严谨复核机制 (4-Layer QA)

1. **一手权威溯源与零死链校验**：沉淀 **48 份 FDA/ICH/EMA 指南**与 **48 份真实审评先例**，全库所有引用链接均经实时 HTTP 可达性核查（**0 HTTP 404**）。
2. **100% 双语言数学交叉校验**：32 套模拟器与 War Room v4.0 引擎经 `scripts/verify_math_models.py`（**64/64 项独立 Python 数学交叉校验**）与 `tests/*.test.ts`（**45/45 项 Vitest 测试**）双重验证。
3. **全库代码、公式与对抗式监管审计**：**77 个 KaTeX 数学公式（0 错误）**、64 段可下载/可运行模型代码与 166 份知识库文件完整记录于 `library/verification/verification_ledger.json`（**174 条透明审计台账**）。
4. **按需懒加载与 CI 自动化门禁**：每次提交均由 Zod 强类型校验、引用完整性校验、分块编译与 GitHub Actions 自动验证部署至 GitHub Pages。

> **Disclaimer / 免责声明**：本项目所有内容、案例与模拟盘仅供临床药理与定量药理专业教育与培训使用，不构成具体临床试验设计或监管递交的正式法律/医学意见。
