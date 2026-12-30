# PMx_edu — US Pharma Clinical Pharmacology & Pharmacometrics Interactive Studio

[![QA checks](https://img.shields.io/badge/QA-checks%20and%20scope-137333)](#校验与覆盖范围)
[![Curriculum](https://img.shields.io/badge/Dossiers-118%20Programs%20%C2%B7%2013%20Tracks-1a73e8)](#全生命周期项目档案工作台-118-programs--472-cascading-issues)
[![War Room](https://img.shields.io/badge/War%20Room-Causal%20%2B%20PMx%20%2B%20USPI-007b83)](#开放式新药研发定量模拟盘-campaign-war-room)
[![Simulators](https://img.shields.io/badge/Engines-40%20Simulators%20%2B%2012%20PMx%20Labs-7627bb)](#交互式定量引擎与-pmx-排错工坊)
[![License: MIT](https://img.shields.io/badge/License-MIT-slate.svg)](LICENSE)

一个面向美国制药企业**临床药理学家（Clinical Pharmacologist）**与**定量药理学家（Quantitative Pharmacologist / Pharmacometrician）**的网页版交互式授课、实战案例库、**PMx 脏数据与 NONMEM 排错工坊**以及**全生命周期新药研发定量模拟盘（Campaign War Room）**平台。

- **在线零安装访问（GitHub Pages）**：`https://slowmorningbear.github.io/PMx_edu/`

> **An interactive US Pharma Clinical Pharmacology & Pharmacometrics training platform and quantitative drug-development campaign simulator** spanning foundational NCA/PopPK through Pre-IND/FIH, NDA/BLA Filing, and Post-Marketing Lifecycle Management across all 7 modern modalities. Built with a **Google Material Design 3 Light/Dark interface**, **Hash deep-linking (`#/case/C69/act3`)**, a **6-dimension personal competency radar & wrong-answer review notebook**, **118 structured 5-Act dossiers across 13 curated tracks (with case-specific simulator presets)**, **40 interactive PK/PD/PBPK/QSP/MIDD simulators**, **12 hands-on NM-TRAN dirty-data QC & NONMEM `.lst` troubleshooting labs**, **56 FDA/ICH/EMA guidances**, **58 regulatory and historical cases**, **6 cross-functional playbooks**, **an in-browser Pyodide WebAssembly Python runner**, and **250 review ledger entries**.

---

## 界面架构、学习闭环与深度链接

- **Google Material Design 3 亮/深双主题工作台**：采用 `#F8F9FA` 画布、`#F0F4F9` 低对比度色调容器、`#1A73E8` 主色与 1px `#DADCE0` 发丝边框，内置 Material Light 与 Material Dark 实时切换与本地偏好持久化。
- **六维练习记录和错题回顾**按本地档案显示。无作答的维度显示暂无数据。六个维度都有记录后可展开雷达图。可定位每一道错题，保留首答和最近一次结果，导入前预览差异并备份。
- **全站 Hash 深度链接分享**：支持直达任意案例幕次（`#/case/C105/act3`）、定量引擎（`#/sandbox/mcp_mod_dose_finding`）与模拟盘指定原型和随机种子（`#/campaign?archetype=CD3_TCE&seed=202604`），刷新页面或使用浏览器前进/后退不丢失上下文。

---

## 快速开始 (Quick Start)

### 方式一：在线直接使用（GitHub Pages）

[GitHub Pages](https://slowmorningbear.github.io/PMx_edu/) 展示已部署版本。开发分支改动需在本地构建或查看对应 PR 的检查记录。课程使用虚构项目和教学近似，不能据此作出临床或监管决定。

从首页“开始第一课”进入 C105。先读材料、做判断，再到第三幕试调参数。“查看练习”和“回到模拟器”可在同一幕内往返。首页“专题独立作业”直达第五幕。本标签页会记住最近的课和幕，回答只保留在当前作业页面。中途离开前用“保存或恢复草稿”下载草稿，回来后在原题型选择文件并确认恢复。交作业时请锁定并下载正式作品，按老师指定的方式交回。

### 方式二 · 本地运行

建议使用与 CI 一致的 Node.js 24 和 Python 3.12。浏览器测试还需要 Chrome 或 Chromium，可用 `CHROME_PATH` 指定可执行文件。

```bash
git clone https://github.com/SlowMorningBear/PMx_edu.git
cd PMx_edu
npm ci
npm run dev
```

### 全链路自动化校验与真实浏览器冒烟测试

```bash
# 校验资料库并生成分块，再执行数学检查、单元测试、类型检查与生产构建
npm run verify:all

# 在本地生产构建上核验站内资源、关键教学结果、交互和主题持久化
npm run test:e2e
```

[页面引导与视觉复测](docs/engineering/visual-review.md)包含手机截图对照、完整检查命令、测试范围及仍需人工复核的项目。

---

## 开放式新药研发定量模拟盘 (Campaign War Room)

**Campaign War Room（因果叠加 · 模态原生危机 · PMx 诊断 · USPI 红线审校 · 双管线博弈）** 涵盖 **9 大市场重磅药竞品原型 × 8 大全生命周期研发阶段**，由底层隐藏物理动力学与随机种子实时运算驱动：

- **Stage 1–2 · FIH 转化与 SAD/MAD 爬坡冲击**：整合多物种 PK、GLP 毒理 TK、起始剂量策略、BOIN/ATD 递增与早期 Backfill 决策。
- **Stage 3 · PopPK 教学诊断**展示模拟数据的 BLQ 比例、模型反馈和诊断指标。课堂规则演示 M1 与 M3 的取舍，不执行 NONMEM 拟合。
- **Stage 4 · 模态原生跨部门危机与双管线博弈**：依据分子模态动态呈现原生 CMC/工艺桥接（口服 FFP→商业片 rBA、单抗 Process 2/预充针桥接、ADC 放大三分析物桥接、核酸自动注射笔、核药无载体同位素剂量学、静注预混袋），叠加 ClinOps 采血容差（Actual vs Nominal）及可选的双管线产能拥堵博弈。
- **Stage 5–6 · 虚拟 Phase 3 CTS 与动态最优六大临药支柱**：同表对比 Conditional Power 与传播上游不确定度 $\omega$ 后的 Bayesian Assurance 及推荐 III 期样本量；DDI/QTc/肝肾损/儿科/MRCT 最优解随隐藏物理参数（$f_m$、hERG 安全窗、模态与 ICH M15 可信度）动态翻转，杜绝机械背板。
- **Stage 7–8 · 模拟审评与战报**使用虚构数据校读说明书草案。V5 战报按锁定动作顺序重新计算结果。V4 战报可只读查看。

---

## 全生命周期项目档案工作台 (118 Programs · 472 Cascading Issues)

全部 **118 套旗舰案例（`C01`–`C118`）** 均构建为五幕式项目档案工作台（Program Dossier Workbench），按需懒加载：

- **全阶段与全难度均衡覆盖**：**Intermediate 入门阶梯（12 课）** · **Advanced（22 课）** · **Principal（84 课）**；生命周期覆盖 **Pre-IND / FIH（45 课）** · **Phase 1（65 课）** · **Phase 1b / 2（53 课）** · **Phase 2b / 3（67 课）** · **NDA / BLA Filing（60 课）** · **Post-Marketing（14 课）**。
- **Act 1 · 项目背景与级联议题**包含 472 项练习。文献背景、教学改写和假设情景的适用范围见[出处说明](docs/teaching/source-review.md)。
- **Act 2 · 590 道练习。** 显示顺序随机化，按选项 ID 记录。基础路线已修订 40 题，详见[题版与评估边界](docs/teaching/foundations-assessment.md)。
- **Act 3 · 模拟与练习**覆盖 118 个预设和 236 项练习。236 项均提供分步操作和自评标准，共有 810 个数值核对项。读数按明确的单位与容差核对，论证部分按量表自评。118 份课件分为浏览器运行 25 份、需本地环境 58 份、教学骨架 35 份。详见[环境、输入与复测](docs/teaching/course-artifacts.md)。
- **Act 4 与 Act 5**包括 354 组模拟监管问答、118 份课堂方案和跨部门沟通模板。可在第四幕查看引用范围，在资料库反查来源。
- **专题独立作业**可从概览进入第五幕。13 个专题各提供一份主作业和一份迁移题，可下载数据，在本页提交后导出作品并自评。见[入口、评分和双评试点方案](docs/teaching/assignments.md)。真实学员的延迟迁移表现尚待验证。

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

- **40 套按需加载的定量模拟器。** 数值参考、边界和教学判定按具体输入逐项检查。涵盖 FIH、药物相互作用、生物药、暴露反应、剂量探索和群体模型等主题。
- **12 套 PMx 一线动手排错工坊（NM-TRAN 脏数据质检 + NONMEM `.lst` 报错诊所）**：
  - 6 道数据质检题覆盖 18 种处置。可比较事件、观测和暴露积分。缺少终末斜率时，页面不报告推算的半衰期。
  - 6 道日志题提供静态 NONMEM 日志、备选解释和复核步骤。

---

## 校验与覆盖范围

1. [合并 PR #23 后的复核与修订](docs/reviews/ac8f37f/README.md)列出可复现的问题、修复与验证边界。[评估基线](docs/reviews/bdc95a9/README.md)记录首轮检查范围与已知问题。文献元数据、全文对结论的支持程度和教学情景的真实性分别核对。历史台账含条目和批次记录。
2. `npm run verify:math` 执行 Python 与 TypeScript 数值对照及性质检查。各项输入与容差见 [验证脚本](scripts/verify_math_models.py)。模拟盘与工坊的回归用例见 [tests](tests)。
3. 先运行 `npm run validate:library` 生成资料分块和目录，再运行 `npm test`。构建清单包含 118 个案例、40 套模拟器、12 道排错题、85 项数值对照和 553 条引文记录。检查数仅反映脚本的对照范围，当前测试通过情况见对应提交的 CI。
4. PR 使用只读工作流校验。除生产构建和浏览器冒烟测试外，逐一检查沙盒无障碍、专题作品下载、离线题回收以及全部案例练习与复原。只有受信任的 main 推送或手动运行发布工作流才部署 Pages。页面使用本机字体，首次打开无需向外部字体服务发送请求。冒烟测试遇到额外的站外资源请求、资源错误、运行时或控制台错误时会失败。设置 `PMX_E2E_ARTIFACTS` 可保存失败截图。

[离线分卷与双评](docs/teaching/double-review.md) · [无障碍复测](docs/engineering/accessibility.md) · [参数和练习检查](docs/engineering/presets.md)

[首页与第三、四幕性能实测](docs/teaching/route-performance.md) · [资料追溯与复核](docs/teaching/source-review.md)

[依赖升级与复核方法](docs/engineering/dependencies.md) · [开发任务及依赖](https://github.com/SlowMorningBear/PMx_edu/issues?q=is%3Aissue+sort%3Acreated-asc)

> **Disclaimer / 免责声明**：本项目所有内容、案例与模拟盘仅供临床药理与定量药理专业教育与培训使用，不构成具体临床试验设计或监管递交的正式法律/医学意见。
