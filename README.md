# PMx_edu — US Pharma Clinical Pharmacology & Pharmacometrics Interactive Studio

[![Verify & Deploy](https://img.shields.io/badge/QA-4--Layer%20Verified-10b981)](#四重严谨复核机制-4-layer-qa)
[![Curriculum](https://img.shields.io/badge/Cases-18%20Categorized%20Modules-006ec7)](#完整课程目录-18-flagship-modules-4-tracks)
[![War Room](https://img.shields.io/badge/Campaign-Quantitative%20War%20Room-f59e0b)](#开放式新药研发定量模拟盘-campaign-war-room)
[![Simulators](https://img.shields.io/badge/Simulators-16%20Cross--Verified-6366f1)](#完整课程目录-18-flagship-modules-4-tracks)
[![License: MIT](https://img.shields.io/badge/License-MIT-slate.svg)](LICENSE)

一个面向美国制药企业**临床药理学家（Clinical Pharmacologist）**与**定量药理学家（Quantitative Pharmacologist / Pharmacometrician）**的网页版交互式授课、实战案例库与**新药研发定量模拟盘（War Room）**系统。

- **在线零安装访问（GitHub Pages）**：`https://slowmorningbear.github.io/PMx_edu/`

> **An interactive US Pharma Clinical Pharmacology & Pharmacometrics training platform & quantitative drug-development campaign simulator** spanning Pre-IND/FIH through NDA/BLA Filing across all 7 modern modalities, backed by 18 categorized flagship cases, 16 cross-verified PK/PD/MIDD simulators, 26 FDA/ICH guidances, 18 verified FDA precedents, 6 cross-functional playbooks, and 70 independent audit records.

---

## 快速开始 (Quick Start)

### 方式一：在线直接使用（GitHub Pages）

直接打开 **[https://slowmorningbear.github.io/PMx_edu/](https://slowmorningbear.github.io/PMx_edu/)** 即可体验全部 18 套分类案例、16 套定量模拟器与定量模拟盘，无需任何安装。

### 方式二：本地运行（仅需 Node.js ≥ 18）

```bash
git clone https://github.com/SlowMorningBear/PMx_edu.git
cd PMx_edu
npm install
npm run dev
```

### 全链路四重校验命令

```bash
# 运行全部校验：Zod Schema & 引用校验 + 22 项 Python/TS 数学交叉校验 + 21 项 Vitest 单元测试 + TypeScript + Vite 构建
npm run verify:all
```

---

## 开放式新药研发定量模拟盘 (Campaign War Room)

全新上线的**定量模拟盘**让你以临床药理/定量药理负责人身份主导一款市场重磅药下一代竞品的研发全流程（支持 **口服激酶抑制剂 / Topo-I ADC / CD3 双抗 TCE** 三大原型，可从 FIH 全流程推演或直接空降 Stage 2 / Stage 3）：

- **单一真值物理引擎（Mutually Cross-Consistent Physics）**：每次随机生成种子（Seed），由同一组隐藏人体真值参数严格推导出相互自洽的**多物种临床前 PK（异速缩放）↔ GLP 4 周毒理 TK 表 ↔ CMC 制剂溶出/rBA/食物效应 ↔ 虚拟临床患者队列**（含真实 IIV、测定残差与 BLQ）。
- **三大真实世界动态跨部门危机**：
  1. **新入组 Cohort B 数据严重失配现有 PopPK 模型**：实时渲染 **DV vs PRED** 与 **CWRES vs Time** 散点诊断图，结合法医元数据线索排查隐藏真因（商业剂型 $F_{\text{rel}}$ 漂移 / 餐后食物效应 / CYP3A-UGT1A1-ADA 清除偏移 / CRO 实验室测定漂移），实时检验 $\Delta\text{OFV}$ 暴跌与残差收敛！
  2. **CMC 突停 Phase 1 FFP 剂型**：库存仅剩 ~10 周，权衡暴露等效换商业片 + 精简 rBA + PopPK 剂型协变量池化 vs 盲换偏倚 vs 停摆重产。
  3. **ClinOps 要求放宽采血时间窗与减点**：基于蒙特卡洛时间抖动仿真对比 **Actual Time（真实时间记录）vs Nominal Time（计划时间填表）** 对 $C_{\max}$ 偏倚与 CL $\eta$-Shrinkage 的毁灭性差异。
- **FDA 多学科终审裁决与隐藏真值揭晓**：输出首轮洁净获批 / 带 PMR 获批 / CRL / Clinical Hold 裁决、四维定量评分卡、四大学科审评意见及底层隐藏真值对比！

---

## 完整课程目录 (18 Flagship Modules · 4 Tracks)

主页采用清爽总览设计，全部 18 课统一整合至 **「分类案例库」**（支持按 **4 大专题路线 / 6 研发阶段 / 7 药物模态 / 治疗领域** 自由分组与检索）：

### Track 1 · FIH 转化、早研破冰与前沿新模态
| ID | 实战案例主题 | 研发阶段 | Modality | 内置交互模拟器 |
| :--- | :--- | :--- | :--- | :--- |
| **C01** | 双抗 TCE 的 FIH MABEL 起始剂量争议与 Step-Up Dosing 削峰 | Pre-IND / FIH · Ph1 | BsAb / TCE | MABEL vs NOAEL & IL-6 削峰 |
| **C09** | CAR-T 活细胞动力学（托珠单抗）与 AAV 预存抗体/脱落/15 年 LTFU | Pre-IND → Filing | Cell & Gene Therapy | CAR-T 扩增-收缩-记忆持久 |
| **C13** | PROTAC 蛋白降解剂：bRo5 食物效应、钩状效应、催化解耦与 MIST | Pre-IND → Ph1b/2 | Small Molecule | PROTAC 三元钩状与周转 PK/PD |
| **C14** | 靶向 α 核药（Ac-225）：高 LET RBE=5 与反冲子体肾脏剂量学 | Pre-IND → Ph1b/2 | Radiopharmaceutical | Ac-225 RBE & 反冲子体剂量学 |

### Track 2 · Project Optimus 剂量优化、制剂 rBA 与生物药皮下桥接
| ID | 实战案例主题 | 研发阶段 | Modality | 内置交互模拟器 |
| :--- | :--- | :--- | :--- | :--- |
| **C02** | Project Optimus 时代小分子吸收饱和与无缝随机双剂量优化 | Ph1b/2 · Ph2b/3 | Small Molecule | 吸收饱和 E-R & CUI 权衡 |
| **C05** | 基于 MIDD 的单抗 Q3W→Q6W 桥接（免 III 期）与 ICH M15 策略 | Ph2b/3 · Filing · LCM | mAb | 二房室 PopPK 暴露匹配护栏 |
| **C15** | 肿瘤单抗 rHuPH20 大体积皮下桥接：Ctrough/Cavg 非劣效与跨全瘤种 | Ph2b/3 · Filing · LCM | mAb | rHuPH20 SC/IV 非劣效 (≥0.80) |
| **C16** | ODAC 剂量危机与撤市警示：PI3K 16–0 与 Mobocertinib 教训 | Ph1b/2 · Ph2b/3 · LCM | Small Molecule | 吸收饱和与迟发毒性 E-R 权衡 |
| **C17** | 食物效应与 FFP→商业片 rBA 危机（Zytiga 空腹 vs Venclexta 随餐） | Ph1b/2 → Filing | Small Molecule | 食物效应与 FFP→商业片 rBA 窗 |

### Track 3 · 多模态安全窗、DDI、QTc、CNS 与免疫原性危机
| ID | 实战案例主题 | 研发阶段 | Modality | 内置交互模拟器 |
| :--- | :--- | :--- | :--- | :--- |
| **C03** | ADC 多分析物生物分析、游离载荷 DDI 与 ILD/中度肾损安全窗 | Ph1 · Ph1b/2 · Ph2b/3 | ADC | 3 分析物耦合 PK & ILD 安全窗 |
| **C04** | Lu-177 核药有效半衰期、SPECT/CT 器官剂量学与中度肾损博弈 | Ph1 · Ph1b/2 · Filing | Radiopharmaceutical | 物理-生物半衰期 & 器官 Gy |
| **C06** | NDA 核心包：ICH M12 DDI、弱碱 PPI 缓解与 C-QTc 豁免 TQT | Ph1 · Ph2b/3 · Filing | Small Molecule | ICH M12 & C-QTc 10 ms 红线 |
| **C07** | CNS 抗 Aβ 单抗 `Cmax` 驱动 ARIA-E 与 IV→SC 自动注射器桥接 | Ph2b/3 · Filing · LCM | mAb | IV vs SC & APOE ε4 ARIA-E |
| **C08** | GalNAc-siRNA 血浆-肝脏解耦、Q6M 耐久性与 2024 寡核苷酸指南 | Ph1 → Filing | Oligonucleotide | 360 天血浆脉冲 vs 肝脏 RISC |
| **C11** | Phase 3 高免疫原性（ADA/NAb）危机：药物耐受性排查与 Sec 12.6 | Ph2b/3 · Filing | mAb | 52 周清除加速 & 假阴性盲区 |

### Track 4 · ICH E11A 儿科外推、全球 MRCT/PGx 与 NDA 审评作战
| ID | 实战案例主题 | 研发阶段 | Modality | 内置交互模拟器 |
| :--- | :--- | :--- | :--- | :--- |
| **C10** | ICH E11A 儿科外推与零新增预充笔规格的体重分段暴露匹配 | Ph2b/3 · Filing · LCM | mAb | 15–90 kg 异速缩放暴露匹配 |
| **C12** | NDA 申报作战室：48 小时 FDA IR、游离肝肾损暴露与 USPI 谈判 | NDA / BLA Filing | Small Molecule | Total vs Unbound AUCu 调量引擎 |
| **C18** | ICH E17 全球 MRCT 与 UGT1A1*28/*6 药物基因组学分层安全标签 | Ph2b/3 · Filing | ADC | ADC 游离载荷 PGx 清除仿真 |

---

## 四重严谨复核机制 (4-Layer QA)

1. **一手权威溯源**：严格区分 `[VERIFIED_FDA_PRECEDENT]`（关联真实 NDA/BLA/USPI/ODAC 一手出处）与 `[ILLUSTRATIVE_COMPOSITE_SCENARIO]`（教学情景）。
2. **双语言数学交叉校验**：16 套前端 TypeScript 模拟器与模拟盘引擎经 `scripts/verify_math_models.py`（22 项独立 Python 数学交叉校验）与 `tests/*.test.ts`（21 项 Vitest 单元测试）双重验证。
3. **三轮独立对抗式监管盲审**：全部 26 份 FDA/ICH 指南、18 份真实审评先例、18 套旗舰案例与 6 份跨部门剧本均经独立只读事实核查官审查并修复所有发现，完整记录于 `library/verification/verification_ledger.json`（70 条透明审计台账）。
4. **Schema & CI 门禁**：每次推送均由 Zod 强校验与 GitHub Actions 自动验证编译、数学校验、单元测试并自动部署至 GitHub Pages。

> **Disclaimer / 免责声明**：本项目所有内容、案例与模拟盘仅供临床药理与定量药理专业教育与培训使用，不构成具体临床试验设计或监管递交的正式法律/医学意见。
