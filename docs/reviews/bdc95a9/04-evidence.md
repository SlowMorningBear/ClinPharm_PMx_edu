# 04　证据出处与复核可信度

[总览](README.md) · [PubMed 逐条核对](data/pubmed.csv) · [指南首链](data/guidances.csv) · [先例与申请号](data/applications.csv)

## 先把四个问题分开

能打开链接、书目信息吻合、原文支持本句、该结论适用于当前情境，是四层不同的证据。本次对前两层做了系统核对，并抽查后两层的标注方式。**未逐篇重审原文和监管决定**。当前 544 条结构化引文包含 306 个不同 URL，其中案例 378 条、先例 94 条、指南 72 条。下表各检查可能交叉，不可相加成全文核查覆盖率。

| 检查对象 | 覆盖量 | 结果 |
|---|---:|---|
| 结构化 PubMed 引文 | 224 条，181 个不同 PMID | NCBI 全部返回元数据，至少 7 条需更正，3 条需复核 |
| 指南卡第一条链接 | 56 张 | 55 张共 52 个 FDA URL 均返回 200，另 1 张是期刊评论。存在错链、目录页和版本问题 |
| 先例编号字段 | 58 项 | 52 项可提取 65 次六位申请号，共 61 个不同号，57 个在 openFDA 命中，另 4 个由 CBER 产品页核到 |
| 复核台账 | 250 条 | 238 个库对象各有一条，另有 12 条汇总或版本记录 |

## E1　书目差错与可追溯性 · P0

使用 [NCBI E-utilities](https://www.ncbi.nlm.nih.gov/books/NBK25500/) 的 PubMed ESummary，按 90、90、1 分三批读取。去除标点、大小写及兼容字符差异后比对题名包含关系、首作者和发表年，再读回异常条目。223 条与收录发表年相符，另 1 条与电子发表年相符。页码或文号为附加抽查，7 条是明确差异的下限。

| 引用 ID | 原始记录 | 确认的差异 |
|---|---|---|
| CIT-C115-3 | [39506370](https://pubmed.ncbi.nlm.nih.gov/39506370/) | 实际题名为 *Cross-validation of pharmacokinetic assays post-ICH M10 is not a pass/fail criterion.*，库内题名不同 |
| CIT-C115-4 | [40021612](https://pubmed.ncbi.nlm.nih.gov/40021612/) | 首作者为 Gu M，库内写 Tang Y，题名也不同 |
| CIT-C68-1、CIT-C104-2、CIT-P50-3 | [37081302](https://pubmed.ncbi.nlm.nih.gov/37081302/) | 首作者为 Drescher SK，三处均写 Hochhaus G，C68 与 P50 的页码也需改为 1177–1191 |
| CIT-C70-4 | [16554445](https://pubmed.ncbi.nlm.nih.gov/16554445/) | NCBI 页码 398–400，库内 435–445 |
| CIT-C118-4 | [37876968](https://pubmed.ncbi.nlm.nih.gov/37876968/) | 文号 1251672，库内 1254978 |

另请复核 CIT-C118-3 的作者信息、CIT-C46-3 的题名缩写、CIT-C78-2 的电子发表年。其余 214 条三项未见明显冲突。正文另有 5 个未纳入任何结构化引文的 PMID，涉及 C75、C78、C80、C94、C97，应并入同一引用索引。

[C115 台账](https://github.com/SlowMorningBear/PMx_edu/blob/bdc95a9f7b3589b56fb9e777d9b8d57f89645394/library/verification/verification_ledger.json#L4430-L4446) 明称题名、作者、年份百分之百吻合，与上表两条不一致。先保存原引用和更正理由，确认究竟是编号指错文章，还是文字录入错了。更正后由第二人对照原文，重新判断课堂断言是否成立，不能只替换标题使检查通过。

## E2　指南链接和版本 · P0 / P1

- [G37](https://github.com/SlowMorningBear/PMx_edu/blob/bdc95a9f7b3589b56fb9e777d9b8d57f89645394/library/guidances/G37-fda-biosimilar-sci-2015.json#L42-L54) 的两条题名分别是 2015 和 2016 两份文件，却指向同一个 [FDA 页面](https://www.fda.gov/regulatory-information/search-fda-guidance-documents/clinical-pharmacology-data-support-demonstration-biosimilarity-reference-product)。页面为 2016 年 12 月，案卷 FDA-2014-D-0234。首条点击会到另一份文件。应按文件分别存储 URL、版本和当前有效状态。
- [G55](https://github.com/SlowMorningBear/PMx_edu/blob/bdc95a9f7b3589b56fb9e777d9b8d57f89645394/library/guidances/G55-ema-fih-2017.json#L42-L59) 的第一条为 [期刊评论](https://pubmed.ncbi.nlm.nih.gov/29451320/)，被[资料库](https://github.com/SlowMorningBear/PMx_edu/blob/bdc95a9f7b3589b56fb9e777d9b8d57f89645394/web/src/pages/KnowledgeVaultView.tsx#L210-L219) 统一标为「官方原文」。保留二手解读，另附正式文件与段落定位。无法取得原文时显示「解读文献」。
- G16 指向 FDA 搜索首页，可先比对 [FDA 对应草案页](https://www.fda.gov/regulatory-information/search-fda-guidance-documents/pharmacokinetics-patients-impaired-hepatic-function-study-design-data-analysis-and-impact-dosing)。G35、G46、G49 为目录、机构或项目页。作为主题入口有价值，具体阈值需落到单份文件。
- 51 张可提取 FDA 页面年月的卡中有 8 张与库内日期不同，包含已确认错链的 G37。其余为 G06、G14、G21、G22、G30、G38、G47。**日期不同只触发复查**。可能是落款、公告、生效或修订月不同。G23 和 G47 的 URL 与案卷一致，卡片分别写 2018-09 和 2018-08，适合共享文档实体、保留不同教学视角。

资料库目前只链接指南首条引文，案例和先例的配套引用数组缺少同等入口。建议在数字、判断和模拟对话旁显示来源类型、原文定位、引用日期和适用范围，并允许从任一来源反查所有引用案例。优先复核 C113 使用的食物效应版本与 G21 的关联。

## E3　申请号核对与事件建模 · P1

在 `applicationNumber` 中提取 NDA、ANDA、BLA 加六位数字，保留前导零。按 9 个编号一组向 [openFDA Drugs@FDA](https://open.fda.gov/apis/drug/drugsfda/) 查询，共 7 批。附表按先例拆行，65 次编号加 6 条无结构化编号的记录共 71 行，其中「有同编号记录」61 行，去重后为 57 个号。另四个编号通过 FDA 产品页的 STN 核对。未命中单一接口不代表编号错误。

| 先例 | FDA 产品页 | STN |
|---|---|---|
| P10 | [KYMRIAH](https://www.fda.gov/vaccines-blood-biologics/cellular-gene-therapy-products/kymriah) | 125646 |
| P11 | [ROCTAVIAN](https://www.fda.gov/vaccines-blood-biologics/roctavian) | 125720 |
| P36 | [CASGEVY](https://www.fda.gov/vaccines-blood-biologics/casgevy) | 125787 |
| P54 | [ZOLGENSMA](https://www.fda.gov/vaccines-blood-biologics/zolgensma) | 125694 |

六条未提取出编号的记录是 P12、P42、P46、P51、P52、P53。原因包括终止项目、稽查、历史事件及只写类别。[先例结构](https://github.com/SlowMorningBear/PMx_edu/blob/bdc95a9f7b3589b56fb9e777d9b8d57f89645394/library/schema/schemas.ts#L146-L161) 要求所有记录为 `VERIFIED_FDA_PRECEDENT`，并强制 `approvalYear` 和 `approvedRegimen`。P51、P52 属于欧洲历史试验，P12 写明未获批，P42 是稽查教学案例，强行共用审批结构会让检索和阅读产生误解。

建议每个先例允许多个产品、多个事件，各自包含主管机构、事件类型、状态、事件日和原文。原申请、补充审批、撤回、稽查和研究事件分别存储。例如 P06 描述 2020 年变更，不能把 API 中 2014 年原申请日期直接覆盖到该事件。附表只列 `ORIG` 且 `AP` 的原申请日期，不对所有补充审批、适应证或现行标签背书。

## E4　虚构对话被呈现为真实提问 · P0

[C01 声明](https://github.com/SlowMorningBear/PMx_edu/blob/bdc95a9f7b3589b56fb9e777d9b8d57f89645394/library/cases/C01-tce-fih-mabel-sud.json#L31-L32) 表明 VTX-301 是教学合成情景。同一文件 [FDA 与 PMDA 对话](https://github.com/SlowMorningBear/PMx_edu/blob/bdc95a9f7b3589b56fb9e777d9b8d57f89645394/library/cases/C01-tce-fih-mabel-sud.json#L525-L546) 含这个虚构名称，却带 `VERIFIED_REAL_WORLD_EVENT`，界面显示[「真实已发生」](https://github.com/SlowMorningBear/PMx_edu/blob/bdc95a9f7b3589b56fb9e777d9b8d57f89645394/web/src/components/Badges.tsx#L13-L18)。可以有真实的监管背景，但不能让读者把合成对白当成原始问询。

354 条问答中 180 条带此标签，472 项议题中 233 项带此标签。[问答结构](https://github.com/SlowMorningBear/PMx_edu/blob/bdc95a9f7b3589b56fb9e777d9b8d57f89645394/library/schema/schemas.ts#L287-L300) 没有逐句引用和定位。上述数字定义的是复查队列，并非认定其余条目造假。建议将「背景有真实先例」与「这句话来自原文」拆成独立字段。用原文摘录、忠实转述、教学改写、纯假设四类显示。原文必须有文档、版本、页码或章节、原文核对记录。改写使用间接引述，显示改写理由。

## E5　台账与发布门槛 · P1

全库 238 份资料逐项有对应 ID，另有两条案例批次和十条 `MATH_ENGINE` 分类的批次或版本记录。250 条均标为已核查，不能由条数推导出 250 次独立人工复核。[policySummary](https://github.com/SlowMorningBear/PMx_edu/blob/bdc95a9f7b3589b56fb9e777d9b8d57f89645394/library/verification/verification_ledger.json#L1-L5) 仍写 54 案和 24 个模拟器，[较后批次](https://github.com/SlowMorningBear/PMx_edu/blob/bdc95a9f7b3589b56fb9e777d9b8d57f89645394/library/verification/verification_ledger.json#L4212-L4234) 报告 104 案和 191 条 PubMed 引用。历史报告可以保留，但首页当前声明应按当前版本的证据生成。

**负例验证。** 在单独临时副本中同时给 C01 添加第二个最优主选项、将首个来源换为不可用域名、写入无效 LaTeX，并把台账中 C01 的类型改成 GUIDANCE、状态改为 DRAFT。运行原版 `validate_library.ts`，退出码仍为 0。此为刻意构造的测试样本，原库中没有这组修改。[脚本](https://github.com/SlowMorningBear/PMx_edu/blob/bdc95a9f7b3589b56fb9e777d9b8d57f89645394/scripts/validate_library.ts#L65-L134) 检查了资料状态、部分引用和台账 ID，微决策另查最优项数量和部分提示词。URL 格式通过不代表内容可信。

**后续验收。** 每条结论记录稳定 ID、资料版本、内容摘要值、来源及定位、复核人或自动规则版本、复核日期、适用范围和争议。修改内容或来源后将依赖结论置为待复核。自动规则验证唯一性、类型、状态、覆盖、可定位性和格式。由专业复核者判断语义与适用性，保留异议、修订历史和替代出处。网络暂不可用时保留最后一次成功快照，标注待重试，不自动宣称通过或失效。
