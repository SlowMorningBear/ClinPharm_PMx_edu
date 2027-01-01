# 课件代码与运行条件

[English](course-artifacts.md) · [课程指南](../README.zh-CN.md) · [模拟器使用指南](../models/README.zh-CN.md)

进入案例第三幕，展开课件代码，先核对所需软件、输入、单位和预期输出。脚本与网页模拟器可能讨论不同问题。比较数值前，请确认两边使用的数据、参数、时间网格和单位一致。

| 课件类型 | 课数 | 运行方法 |
| --- | ---: | --- |
| Python | 25 | 选择「浏览器在线运行 (WASM)」，或下载 `.py` 文件。 |
| R | 51 | 下载 `.R` 文件，安装卡片所列的包后在本地运行。 |
| 带 R 入口的 mrgsolve 模型 | 7 | 安装 mrgsolve 并配置 C++ 编译工具，在本地运行 `.R` 文件。 |
| mrgsolve 模型骨架 | 14 | 下载 `.cpp` 模型，或选择「下载 R 运行示例」获取完整的单位脉冲示例。 |
| NONMEM | 21 | 一并下载 `.ctl` 控制流和配套的合成 CSV，按下文核对。 |

## 在浏览器中运行 Python

以 [C52](https://slowmorningbear.github.io/ClinPharm_PMx_edu/#/case/C52/act3) 为例。首次运行时，浏览器会按需下载 Pyodide 0.26.4 及所需依赖。每次运行都使用独立的工作线程，下载和运行合计限时 90 秒。如果网络阻止加载或运行超时，可下载脚本在本地运行。只运行来源可靠的文件。

**检查同一受试者是否进入了不同数据集。** C52 为 150 名虚构受试者各生成两行数据。前 100 人按受试者分组做五折交叉验证，另外 50 人来自单独留出的研究。先对每名受试者的两次预测取平均，再计算误差。直接按行划分数据可能使同一人同时出现在训练集与验证集中。用合成数据得到的结果无法证明模型在患者中的表现。

## R 与 mrgsolve

请从空白 R 会话开始。对照数值时尽量保持包版本一致。R 课件已在 R 4.5.0 下运行，部分卡片建议使用 R 4.4。配置本地环境时可查阅[依赖包清单](../../.github/workflows/verify-r.yml)。

- [C06](https://slowmorningbear.github.io/ClinPharm_PMx_edu/#/case/C06/act3)　使用完整协方差矩阵，计算与安慰剂之差的双侧 90% Wald 置信区间。
- [C27](https://slowmorningbear.github.io/ClinPharm_PMx_edu/#/case/C27/act3)　似然比检验同时引入第二项暴露和交互项。仅凭这个自由度为 2 的检验显著，无法认定存在协同作用。
- [C75](https://slowmorningbear.github.io/ClinPharm_PMx_edu/#/case/C75/act3)　脚本默认打印诊断值。另行调用拟合函数时需要补充数据。
- [C01](https://slowmorningbear.github.io/ClinPharm_PMx_edu/#/case/C01/act3)　R 示例向第一个房室输入合成单位脉冲，便于观察模型响应。该输入不代表临床给药方案。

## NONMEM 控制流与合成数据

点击「下载合成 CSV」，保留原文件名，将其与控制流放在同一目录。按 `$INPUT` 核对列序，按 `$DATA` 核对文件名。「字段说明与空白表头」提供的模板只有列名，没有观测记录。请勿使用患者数据。

其中 20 份示例设置了 `MAXEVAL=0`，用于检查初值下的预测或似然贡献，不估计群体参数。[C58](../models/c58.zh-CN.md) 使用 450 名合成受试者的数据研究疾病进展。[C109 的完整拟合](../models/c109.zh-CN.md)另用 300 人的合成队列。网页下载的 C109 小样例仍用于初值练习。

浏览器仅展示控制流。开源复算可核对部分方程与估计方法。课件未经 NONMEM 编译或拟合。

## 在本地复算

使用 Node.js 24 和 Python 3.12 虚拟环境，从仓库根目录执行以下命令。控制流和配套数据会导出到临时目录。

```bash
npm ci
python3 -m pip install --only-binary=:all: -r scripts/requirements-c52.txt
out=$(mktemp -d)
python3 -B scripts/check_course_nonmem.py --export "$out"
```

打开临时目录中的 `summary.tsv` 和 `comparisons.csv`。运行 `npm run verify:population` 可对照 C58、C109 的拟合结果。配置好 R 和依赖包后，可用 `npm run verify:r` 运行 R 与 mrgsolve 示例。
