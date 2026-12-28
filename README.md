# PMx_edu — US Pharma Clinical Pharmacology & Pharmacometrics Interactive Studio

[![Verify & Deploy](https://img.shields.io/badge/QA-4--Layer%20Verified%20(236%20Audits)-10b981)](#四重严谨复核机制-4-layer-qa)
[![Curriculum](https://img.shields.io/badge/Dossiers-104%20Programs%20%C2%B7%2043%20FIH-1a73e8)](#全生命周期项目档案工作台-104-programs--416-cascading-issues)
[![War Room](https://img.shields.io/badge/War%20Room%20v4.0-Causal%20%2B%20PMx%20%2B%20USPI-007b83)](#开放式新药研发定量模拟盘-v40-campaign-war-room)
[![Simulators](https://img.shields.io/badge/Simulators-40%20Cross--Verified-7627bb)](#交互式定量引擎库-40-cross-verified-simulators)
[![License: MIT](https://img.shields.io/badge/License-MIT-slate.svg)](LICENSE)

一个面向美国制药企业**临床药理学家（Clinical Pharmacologist）**与**定量药理学家（Quantitative Pharmacologist / Pharmacometrician）**的网页版交互式授课、实战案例库与**全生命周期新药研发定量模拟盘（War Room v4.0）**系统。

- **在线零安装访问（GitHub Pages）**：`https://slowmorningbear.github.io/PMx_edu/`

> **An interactive US Pharma Clinical Pharmacology & Pharmacometrics training platform & quantitative drug-development campaign simulator** spanning Pre-IND/FIH through NDA/BLA Filing & Post-Approval Lifecycle Management across all 7 modern modalities, built with a **Google Material Design 3 Light/Dark theme**, **104 Principal-level 5-Act cases across 12 curated tracks (including 43 Pre-IND/FIH cases & 11 Core PMx Mastery cases)**, **40 cross-verified PK/PD/MIDD/QSP/PBPK/FIH/MCP-Mod/Ontogeny/CoP/OIP-PBBM/VBE simulators**, **56 FDA/ICH/EMA guidances**, **58 verified FDA/clinical precedents**, **6 cross-functional playbooks**, **lazy-loaded per-case chunks (<45 KB gzip entry)**, **in-browser Pyodide WASM Python runner**, and **236 independent audit ledger entries (191/191 PubMed author+title+year verified, 61/61 OpenFDA verified, 0 HTTP 404s)**.

---

## 界面美学与主题设计 (Google Material Design 3 Theme)

- **去「AI 原生感」的 Google 极简权威视觉语言**：全面遵循 **Google Material Design 3（Material You / Google Cloud / DeepMind Editorial）** 色彩阶梯与空间留白体系，采用 `#F8F9FA` 画布、`#F0F4F9` 低对比度色调容器、`#1A73E8` Google Blue 主色与 1px `#DADCE0` 发丝边框，配以 `Plus Jakarta Sans + Inter + Noto Sans SC + JetBrains Mono` 字体层次。
- **一键切换 Material Light / Material Dark 主题**：顶部 Google App Bar 内置亮/暗主题切换按钮（本地持久化），自动适配全部卡片、图表容器、KaTeX 公式与滑块控件。

---

## 快速开始 (Quick Start)

### 方式一：在线直接使用（GitHub Pages）

直接打开 **[https://slowmorningbear.github.io/PMx_edu/](https://slowmorningbear.github.io/PMx_edu/)** 即可体验全部 **104 套旗舰案例（含 43 课 Pre-IND / FIH 专题）、40 套交互定量模拟器与 9 原型 × 8 阶段定量模拟盘（War Room v4.0）**，采用按需懒加载架构极速打开，无需任何安装。

### 方式二：本地运行（仅需 Node.js ≥ 18）

```bash
git clone https://github.com/SlowMorningBear/PMx_edu.git
cd PMx_edu
npm install
npm run dev
```

### 全链路四重校验命令

```bash
# 运行全部校验：Zod Schema & 224 份知识库文件引用与懒加载分块编译 + 85 项 Python/TS 数学交叉校验（覆盖全部 40/40 模拟器）+ 53 项 Vitest 单元与因果推理测试 + TypeScript + Vite 构建
npm run verify:all
```

---

## 开放式新药研发定量模拟盘 v4.0 (Campaign War Room)

**Campaign War Room v4.0（因果叠加 · PMx 诊断 · USPI 红线标审 · 双管线组合博弈）** 支持 **9 大市场重磅药竞品原型 × 8 大全生命周期研发阶段**：

- **Stage 3 PopPK 建模工坊**：实时计算 **条件数 $\kappa$**、**CL $\eta$-Shrinkage & $\varepsilon$-Shrinkage**、**NPDE** 与 **pcVPC 90% 覆盖率**，支持 `FOCE-I (M1)` vs `SAEM+IMP (Beal M3)` 切换。
- **Stage 4B VP 双管线组合资源博弈模式**：模拟兄弟管线同时爆发 Bioanalytical / ClinOps 产能拥堵的组合净现值博弈。
- **Stage 5 虚拟 Phase 3 CTS 与贝叶斯确信度**：同表对比 Conditional Power 与传播上游不确定度 $\omega$ 后的 Bayesian Assurance 及推荐样本量。
- **Stage 7B 交互式 USPI 红线挑错审校 & Stage 8 JSON 战报导出导入**：依据分子真实参数动态生成 USPI Section 2.1 / 7.1 / 8.6-8.7 草案供逐条标红审校。

---

## 全生命周期项目档案工作台 (104 Programs · 416 Cascading Issues)

全部 **104 套旗舰项目（`C01`–`C104`）** 均采用深度**全生命周期项目档案工作台**与**按需懒加载架构**：

- **全阶段均衡覆盖**：**Pre-IND / FIH（43 课）** · **Phase 1（57 课）** · **Phase 1b / 2（47 课）** · **Phase 2b / 3（58 课）** · **NDA / BLA Filing（53 课）** · **Post-Marketing（13 课）**。
- **Act 1 · 全生命周期级联问题图谱**：总计 **416 项上下游级联议题**，严格区分 `VERIFIED_REAL_WORLD_EVENT` 与 `HIGH_PROBABILITY_DERIVED_SCENARIO`。
- **Act 2 · 零剧透盲审决策沙盘**：总计 **520 轮盲审拍板**（104 主决策最优解精确 **`A:26 / B:26 / C:26 / D:26`**；416 微决策 **`A:139 / B:138 / C:139`**）。
- **Act 3 · 交互式模拟器 + 代码下载 + 浏览器 Pyodide WASM**：104 段 NONMEM / mrgsolve / R / Python 代码支持一键下载与浏览器内实时运行，配 **157 个零错误 KaTeX 数学公式**。
- **Act 4 & Act 5 · 多机构监管攻防（312 组 Q&A）+ 可执行临床方案蓝图（104 份）+ 跨部门英文模板**。

---

## 完整课程体系 (104 Flagship Modules · 12 Curated Tracks)

| 专题路线 (Track) | 案例数 | 覆盖案例 ID | 核心实战议题 |
| :--- | :---: | :--- | :--- |
| **Track 1 · FIH 小分子与 DMPK 转化** | 13 | `C13, C69–C80` | FDA 2005/MABEL 三角定标、Mahmood 垂直异速缩放、AO 醛氧化酶 IVIVE、种属 $f_u$ 漂移、BCS II 亚比例 SDD、超比例暴露封顶（BIA 10-2474）、hERG/MIST、哨兵伞形方案、MAD 蓄积、前药酯酶、Fialuridine 毒理种属 |
| **Track 2 · FIH 肿瘤与前沿模态爬坡** | 10 | `C01, C14, C26, C28, C81–C86` | ICH S9 1/10 STD10 vs 1/6 HNSTD、3+3 升级 ATD+BOIN、TCE/Probody 掩蔽双抗 MABEL、ADC 载荷 HNSTD、Ac-225 & 微剂量诊疗核药、共价/TMDD 及早期 Backfill 捕获 MBED |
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

全部 **40 套 TypeScript 实时交互引擎**均经独立 Python 脚本完成 **85/85 项双语言数学交叉校验（覆盖 40/40 引擎 100%）**与 **53/53 项 Vitest 单元与因果推理测试**，覆盖 Pre-IND/FIH 起始剂量三角互证、多物种异速缩放/IVIVE-AO、SAD/MAD 暴露封顶、hERG/MIST 核查以及肿瘤剂量优化、生物药剂学/局部 VBE、新生儿发育成熟度、疫苗 CoP、DDI/TDI-PBPK/QTc、MCP-Mod、PopPK GOF、MBMA、Friberg、FIM 与纵横联合 OS 全谱。

---

## 四重严谨复核机制 (4-Layer QA)

1. **一手权威溯源与零死链校验**：沉淀 **56 份 FDA/ICH/EMA 指南**与 **58 项真实审评/临床先例**，全库 **274 条独立引用链接（155 篇 NCBI PubMed 校验 PMID + 119 条官方 FDA/监管链接，覆盖 224 份文件）** 均经实时核查（**0 HTTP 404 / 0 无效 PMID**）。
2. **100% 双语言数学交叉校验**：40 套模拟器与 War Room v4.0 引擎经 `scripts/verify_math_models.py`（**85/85 项独立 Python 数学交叉校验**）与 `tests/*.test.ts`（**53/53 项 Vitest 测试**）双重验证。
3. **全库代码、公式与对抗式监管审计**：**157 个 KaTeX 数学公式（0 错误）**、104 段可下载/可运行模型代码、**0 处原始 Markdown 泄漏**、**0 处选项剧透**，全数记录于 `library/verification/verification_ledger.json`（**236 条透明审计台账**）。
4. **按需懒加载与 CI 自动化门禁**：每次提交均由 Zod 强类型校验、引用完整性校验、分块编译与 GitHub Actions 自动验证部署至 GitHub Pages。

> **Disclaimer / 免责声明**：本项目所有内容、案例与模拟盘仅供临床药理与定量药理专业教育与培训使用，不构成具体临床试验设计或监管递交的正式法律/医学意见。
