# PMx_edu — US Pharma Clinical Pharmacology & Pharmacometrics Interactive Studio

[![Verify & Deploy](https://img.shields.io/badge/QA-4--Layer%20Verified-10b981)](#四重严谨复核机制-4-layer-qa)
[![Curriculum](https://img.shields.io/badge/Cases-12%20Flagship%20Modules-006ec7)](#完整课程目录-12-flagship-modules)
[![Modalities](https://img.shields.io/badge/Modalities-All%207%20Covered-6366f1)](#完整课程目录-12-flagship-modules)
[![License: MIT](https://img.shields.io/badge/License-MIT-slate.svg)](LICENSE)

一个面向美国制药企业**临床药理学家（Clinical Pharmacologist）**与**定量药理学家（Quantitative Pharmacologist / Pharmacometrician）**的网页版交互式授课与实战培训系统。

> **An interactive, case-based US Pharma Clinical Pharmacology & Pharmacometrics training platform** spanning Pre-IND/FIH through NDA/BLA Filing across all 7 modern therapeutic modalities, grounded in a verified local knowledge library of 2024–2026 FDA/ICH guidances, real-world FDA regulatory precedents, 12 cross-verified PK/PD/MIDD simulators, and cross-functional collaboration playbooks.

---

## 快速开始 (Quick Start)

### 方式一：本地运行（仅需 Node.js ≥ 18）

```bash
# 1. 克隆仓库
git clone https://github.com/SlowMorningBear/PMx_edu.git
cd PMx_edu

# 2. 安装依赖
npm install

# 3. 启动本地交互式 Web 教学平台（自动校验并编译知识库，打开 http://localhost:5173）
npm run dev
```

### 方式二：GitHub Pages 在线访问（零安装分享给团队）

本仓库已内置 [.github/workflows/deploy.yml](.github/workflows/deploy.yml) 与相对路径构建配置（`vite.config.ts`）：
1. 推送至 GitHub `main` 分支后，进入仓库 **Settings → Pages**；
2. 将 **Build and deployment → Source** 设为 **GitHub Actions**；
3. Action 会自动运行知识库校验、18 项 Python/TS 数学交叉检验、13 项 Vitest 单元测试并部署至 `https://slowmorningbear.github.io/PMx_edu/`，团队成员打开浏览器即可直接使用！

### 全链路校验命令

```bash
# 运行全部 4 层校验（Zod Schema & 引用校验 + Python/TS 数学交叉校验 + Vitest + TypeScript + Vite 生产构建）
npm run verify:all
```

---

## 核心教学特色

1. **5-Act 美企实战交互流**：每个模块均以真实美企触发场景开场（内部高管邮件 / 48 小时 FDA IR / EOP1 预审反馈 / GDT 会议幻灯片）→ **跨部门听证室与战略决策** → **可调参定量模拟沙盒 + KaTeX 公式 + NONMEM/mrgsolve/R 代码** → **FDA 真实博弈先例与指南解构** → **可一键复制的跨部门沟通话术与英文工作模板**。
2. **双维度覆盖**：
   - **科学、定量与监管层**：PopPK、PBPK、QSP、E-R、C-QTc、Dosimetry、MABEL、TMDD、Cellular Kinetics、ICH M12（2024）、ICH E11A（2024）、Project Optimus（2024）、FDA ADC/Oligo/CAR-T（2024）、FDA RPT 草案（2025）、ICH M15（2026）、FDA 肝损草案（2026）。
   - **跨部门实战协作层**：内置 6 大职能部门协作手册（Biostatistics、Clinical Operations、Clinical Development/MD、Preclinical/DMPK/Tox、CMC/Biopharmaceutics、Regulatory Affairs/FDA）。

---

## 完整课程目录 (12 Flagship Modules)

| ID | 实战案例主题 | 研发阶段 | Modality | 疾病领域 | 内置交互模拟器 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **C01** | 双抗 TCE 的 FIH MABEL 起始剂量争议与 Step-Up Dosing 削峰 | Pre-IND / FIH · Ph1 | BsAb / TCE | Oncology | MABEL vs NOAEL & IL-6 削峰 |
| **C02** | Project Optimus 时代小分子吸收饱和与无缝随机双剂量优化 | Ph1b/2 · Ph2b/3 | Small Molecule | Oncology | 吸收饱和 E-R & CUI 权衡 |
| **C03** | ADC 多分析物生物分析、游离载荷 DDI 与 ILD/中度肾损安全窗 | Ph1 · Ph1b/2 · Ph2b/3 | ADC | Oncology | 3 分析物耦合 PK & ILD 安全窗 |
| **C04** | Lu-177 核药有效半衰期、SPECT/CT 器官剂量学与中度肾损博弈 | Ph1 · Ph1b/2 · Filing | Radiopharmaceutical | Oncology | 物理-生物半衰期 & 器官 Gy |
| **C05** | 基于 MIDD 的单抗 Q3W→Q6W 桥接（免 III 期）与 ICH M15 策略 | Ph2b/3 · Filing · LCM | mAb | Oncology | 二房室 PopPK 暴露匹配护栏 |
| **C06** | NDA 核心包：ICH M12 DDI、弱碱 PPI 缓解与 C-QTc 豁免 TQT | Ph1 · Ph2b/3 · Filing | Small Molecule | Immunology | ICH M12 & C-QTc 10 ms 红线 |
| **C07** | CNS 抗 Aβ 单抗 `Cmax` 驱动 ARIA-E 与 IV→SC 自动注射器桥接 | Ph2b/3 · Filing · LCM | mAb | CNS | IV vs SC & APOE ε4 ARIA-E |
| **C08** | GalNAc-siRNA 血浆-肝脏解耦、Q6M 耐久性与 2024 寡核苷酸指南 | Ph1 → Filing | Oligonucleotide | Cardiometabolic | 360 天血浆脉冲 vs 肝脏 RISC |
| **C09** | CAR-T 活细胞动力学（托珠单抗）与 AAV 预存抗体/脱落/15 年 LTFU | Pre-IND → Filing | Cell & Gene Therapy | Oncology / Rare | CAR-T 扩增-收缩-记忆持久 |
| **C10** | ICH E11A 儿科外推与零新增预充笔规格的体重分段暴露匹配 | Ph2b/3 · Filing · LCM | mAb | Immunology | 15–90 kg 异速缩放暴露匹配 |
| **C11** | Phase 3 高免疫原性（ADA/NAb）危机：药物耐受性排查与 Sec 12.6 | Ph2b/3 · Filing | mAb | Immunology | 52 周清除加速 & 假阴性盲区 |
| **C12** | NDA 申报作战室：48 小时 FDA IR、游离肝肾损暴露与 USPI 谈判 | NDA / BLA Filing | Small Molecule | Cardiometabolic | Total vs Unbound AUCu 调量引擎 |

---

## 四重严谨复核机制 (4-Layer QA)

1. **一手权威溯源**：严格区分 `[VERIFIED_FDA_PRECEDENT]`（全部关联真实 NDA/BLA/USPI/PubMed 一手出处）与 `[ILLUSTRATIVE_COMPOSITE_SCENARIO]`（教学情景）。
2. **双语言数学交叉校验**：12 套前端 TypeScript 模拟器经 `scripts/verify_math_models.py`（18 项独立 Python 解析/数值校验）与 `tests/pkpdEngine.test.ts`（13 项 Vitest 单元测试）双重验证。
3. **独立对抗式监管盲审**：所有 50 项知识库条目（20 份指南 + 12 份先例 + 12 套案例 + 6 份跨部门剧本）均经独立盲审复核并记录于 `library/verification/verification_ledger.json`（51 条透明审计记录）。
4. **Schema & CI 门禁**：每次提交均由 Zod 强校验与 GitHub Actions 自动验证编译、测试和引用完整性。

---

## 项目结构

```text
PMx_edu/
├── .github/workflows/deploy.yml    # GitHub Actions 自动校验 + GitHub Pages 部署
├── library/                        # 本地权威知识库 (Single Source of Truth)
│   ├── schema/                     # Zod 数据规范
│   ├── guidances/                  # 20 份 FDA / ICH 指南卡片
│   ├── precedents/                 # 12 份真实 FDA / 临床审评先例
│   ├── cases/                      # 12 套 5-Act 交互式实战案例 (C01–C12)
│   ├── playbooks/                  # 6 大跨部门协作手册
│   └── verification/               # verification_ledger.json (51 条复核审计台账)
├── scripts/                        # validate_library.ts & verify_math_models.py
├── tests/                          # Vitest 定量引擎单元测试
└── web/                            # React + TypeScript + Tailwind + Recharts + KaTeX
```

> **Disclaimer / 免责声明**：本项目所有内容与模拟器仅供临床药理与定量药理专业教育与培训使用，不构成具体临床试验设计或监管递交的正式法律/医学意见。
