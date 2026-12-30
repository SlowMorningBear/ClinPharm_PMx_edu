import { describe, expect, it } from 'vitest';
import { assignments } from '../library/assignments/tasks';
import { assignmentCatalog, type Problem } from '../library/assignments/catalog';
import c01 from '../library/cases/C01-tce-fih-mabel-sud.json';
import c38 from '../library/cases/C38-biosimilar-351k-3arm-pkpd.json';

// Use only the authored tables and the calculation rules stated in the questions.
// Keep missing values and labels intact: coercing a nonnumeric cell to zero changes several answers.
const rows = (p: Problem) => p.table.slice(1);
function numeric(value: string | number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) throw new Error('Expected a measured value, got ' + value);
  return value;
}
const sum = (xs: number[]) => xs.reduce((total, x) => total + x, 0);
const mean = (xs: number[]) => sum(xs) / xs.length;
const round = (x: number, digits = 2) => Number(x.toFixed(digits));

// Check the numbers learners actually see, including intermediate quantities and signs.
// E1, E2 etc. are row identifiers. A minus followed by whitespace is a subtraction operator.
function quantities(answer: string, expected: number[]) {
  const tokens = answer.replace(/\b[A-Z]\d+\b/g, '').replaceAll('−', '-').match(/[-+]?\d+(?:\.\d+)?/g) ?? [];
  expect(tokens.map(Number), answer).toEqual(expected);
}

it('covers every topic with a separate main and transfer problem', () => {
  expect(Object.keys(assignments).sort()).toEqual(Object.keys(assignmentCatalog).sort());
  expect(Object.keys(assignments)).toHaveLength(13);
  for (const { main, transfer } of Object.values(assignments)) {
    expect(main.table).not.toEqual(transfer.table);
    for (const task of [main, transfer]) {
      expect(task.prompts).toHaveLength(4);
      expect(task.reference).toHaveLength(4);
      expect(task.table.every(row => row.length === task.table[0].length)).toBe(true);
    }
  }
});

describe('C105 observed intervals', () => {
  const { main, transfer } = assignments.C105;
  const linear = ([x0, y0]: number[], [x1, y1]: number[]) => (x1 - x0) * (y0 + y1) / 2;

  it('main: a zero prevents log interpolation and only one observation follows the maximum', () => {
    const [a, b, c] = rows(main).map(row => row.map(numeric));
    expect(a[1]).toBe(0);
    expect(b[1]).toBeGreaterThan(Math.max(a[1], c[1]));
    quantities(main.reference[0], [a[0], c[0], c[0]]);
    const up = linear(a, b), down = linear(b, c);
    const numerator = (c[0] - b[0]) * (b[1] - c[1]);
    const ratio = b[1] / c[1];
    const logDown = numerator / Math.log(ratio);
    quantities(main.reference[1], [up, down, up + down, numerator, ratio, round(logDown, 3), round(up + logDown, 3)]);
    expect(main.reference[1]).toContain('无量纲');
    expect(main.reference[2]).toMatch(/不能.*终末/);
    expect(main.reference[3]).toMatch(/暂不.*外推/);
  });

  it('transfer: separate the measured AUC from the artificial last trapezoid', () => {
    const data = rows(transfer);
    const [a, b, c] = data.slice(0, -1).map(row => row.map(numeric));
    const [time, missing] = data.at(-1)!;
    expect(missing).toBe('NA');
    const first = linear(a, b), second = linear(b, c);
    const extra = linear(c, [numeric(time), 0]);
    quantities(transfer.reference[1], [a[0], b[0], first, b[0], c[0], second, first + second]);
    quantities(transfer.reference[2], [numeric(time), extra, first + second + extra]);
    expect(transfer.reference[1]).toContain('mg·h/L');
    expect(transfer.reference[2]).toContain('插补');
    expect(transfer.reference[3]).toMatch(/不能.*实测积分/);
  });
});

describe('C70 units of clearance', () => {
  const { main, transfer } = assignments.C70;
  const litresPerHour = (mlPerMin: number) => mlPerMin * 60 / 1000;

  it('main: the mass-normalized and total rankings are opposite', () => {
    const data = rows(main);
    expect(main.table[0]).toEqual(['模型', '体重 kg', 'CL mL/min/kg']);
    const [a, b] = data.map(([, weight, rate]) => litresPerHour(numeric(rate) * numeric(weight)));
    quantities(main.reference[1], [a, b, round(b / a)]);
    expect(numeric(data[1][2])).toBeLessThan(numeric(data[0][2]));
    expect(b).toBeGreaterThan(a);
    expect(main.reference[2]).toMatch(/甲错误.*乙.*总量/);
    expect(main.reference[3]).toMatch(/不能检验.*误差/);
  });

  it('transfer: the matching total from a borrowed weight is hypothetical', () => {
    const [x, y] = rows(transfer);
    expect(x[2]).toBe('mL/min');
    expect(y.slice(2)).toEqual(['mL/min/kg', '缺失']);
    const prediction = Number(transfer.brief.match(/([\d.]+) L\/h/)![1]);
    const observed = litresPerHour(numeric(x[1]));
    quantities(transfer.reference[1], [numeric(x[1]), 60, 1000, observed, observed - prediction]);
    expect(litresPerHour(numeric(y[1]) * numeric(x[3]))).toBe(observed);
    expect(transfer.reference[2]).toMatch(/不能借用.*假设/);
    expect(transfer.reference[3]).toMatch(/单点.*不能/);
  });
});

describe('C01 bibliographic support versus fictional dialogue', () => {
  const { main, transfer } = assignments.C01;

  it('main: verify the year and scope against the cited entry and the lesson disclaimer', () => {
    const [a, b, c] = rows(main).map(row => String(row[1]));
    const cited = c01.citations.filter(item => a.includes(item.id));
    expect(cited).toHaveLength(1);
    expect(cited[0]).toMatchObject({ year: 2021, sourceType: 'FDA_GUIDANCE' });
    expect(cited[0].title).toContain('Bispecific Antibody');
    expect(a).toContain(String(cited[0].year));
    expect(b).toContain('VTX-301');
    expect(c01.scenarioDisclaimerZh).toMatch(/VTX-301.*虚构.*未摘录/);
    expect(c).toContain('猜测');
    quantities(main.reference[1], [cited.length, 0]);
    expect(main.reference[2]).toContain(cited[0].id);
    expect(main.reference[3]).toMatch(/模拟.*会议记录/);
  });

  it('transfer: deduplicate forwarded copies before counting sources', () => {
    const ids = rows(transfer).map(row => row[1]).filter(id => c01.citations.some(item => item.id === id));
    expect(ids).toHaveLength(2);
    expect(new Set(ids).size).toBe(1);
    expect(rows(transfer).at(-1)![1]).toContain('虚构');
    expect(transfer.reference[1]).toMatch(/一个独立书目.*零条/);
    expect(transfer.reference[2]).toMatch(/转发.*不构成.*缺/);
  });
});

describe('C90 finite sequence versus steady state', () => {
  const { main, transfer } = assignments.C90;
  const end = (amount: number, r: number, n: number) => amount * r * (1 - r ** n) / (1 - r);
  const limit = (amount: number, r: number) => amount * r / (1 - r);

  it('main: verify the recorder’s first three readings and disprove the proposed limit', () => {
    const r = Number(main.brief.match(/r=([\d.]+)/)![1]);
    const amount = Number(main.brief.match(/增加 (\d+)/)![1]);
    const observed = rows(main).slice(0, -1).map(([n, y]) => {
      const value = end(amount, r, numeric(n));
      expect(y).toBe(value);
      return value;
    });
    const steady = limit(amount, r), gap = steady - observed.at(-1)!;
    expect(r).toBeGreaterThan(0);
    expect(r).toBeLessThan(1);
    expect(rows(main).at(-1)![1]).toContain(String(observed.at(-1)));
    expect(gap).toBeGreaterThan(0);
    quantities(main.reference[1], [...observed, r, amount, steady, gap, 100 * gap / steady]);
    expect(main.reference[2]).toMatch(/最后一行.*极限/);
    expect(main.reference[3]).toMatch(/0\s*≤\s*r\s*<\s*1/);
    expect(Number.isFinite(limit(amount, 1))).toBe(false);
  });

  it('transfer: compare fractions of each sequence’s own limit', () => {
    const amount = Number(transfer.brief.match(/增加 (\d+)/)![1]);
    const rates = rows(transfer).map(row => numeric(row[1]));
    const fractions = rates.map(r => 100 * end(amount, r, 2) / limit(amount, r));
    quantities(transfer.reference[1], rates.flatMap(r => [end(amount, r, 2), limit(amount, r)]));
    quantities(transfer.reference[2], fractions);
    expect(fractions[0]).toBeGreaterThan(fractions[1]);
    expect(transfer.reference[2]).toContain('甲更接近');
    expect(transfer.reference[3]).toContain('r²');
  });
});

describe('C104 local exposure denominators', () => {
  const { main, transfer } = assignments.C104;
  it('main: equal conditional percentages coexist with unequal nominal percentages', () => {
    const [a, b] = rows(main).map(row => row.slice(1).map(numeric));
    const local = ([, arrived, measured]: number[]) => 100 * measured / arrived;
    const nominal = ([amount, , measured]: number[]) => 100 * measured / amount;
    expect(local(a)).toBe(local(b));
    expect(nominal(a)).not.toBe(nominal(b));
    quantities(main.reference[1], [local(a), nominal(a), nominal(b)]);
    expect(main.reference[2]).toMatch(/不能.*总递送/);
    expect(main.reference[3]).toMatch(/不能.*组织/);
  });

  it('transfer: identical plasma integrals admit different local ratios', () => {
    const [a, b] = rows(transfer);
    expect(b[2]).toBe('NA');
    quantities(transfer.reference[1], [numeric(b[1]) / numeric(a[1])]);
    expect(transfer.reference[1]).toMatch(/缺失/);
    const assumed = numeric(a[2]) / 2;
    quantities(transfer.reference[2], [assumed, assumed / numeric(a[2])]);
    expect(transfer.reference[3]).toMatch(/局部测量.*映射.*暂不判断/);
  });
});

describe('C02 aggregate counts and missing outcomes', () => {
  const { main, transfer } = assignments.C02;
  it('main: both extreme overlap counts are feasible at the same observed margins', () => {
    const [a, b] = rows(main).map(row => row.slice(1).map(numeric));
    const changes = (i: number) => {
      const x = 100 * a[i] / a[0], y = 100 * b[i] / b[0];
      return [x, y, y - x];
    };
    quantities(main.reference[1], [...changes(1), ...changes(2)]);
    expect(main.reference[1].match(/百分点/g)).toHaveLength(2);
    const [n, responses, events] = b;
    const min = Math.max(0, responses - events), max = Math.min(responses, n - events);
    quantities(main.reference[2], [events, min, max]);
    expect(min).toBeLessThan(max);
    expect(main.reference[3]).toMatch(/联合数据.*不能/);
  });

  it('transfer: changing only the missing outcomes can reverse the ranking', () => {
    const [x, y] = rows(transfer).map(row => row.slice(1).map(numeric));
    const complete = ([, known, yes]: number[]) => 100 * yes / known;
    const min = 100 * y[2] / y[0], max = 100 * (y[2] + y[0] - y[1]) / y[0];
    expect(x[0]).toBe(x[1]);
    quantities(transfer.reference[0], [y[0] - y[1]]);
    quantities(transfer.reference[1], [complete(x), complete(y), complete(x), min, max]);
    expect(min).toBeLessThan(complete(x));
    expect(max).toBeGreaterThan(complete(x));
    expect(transfer.reference[2]).toMatch(/低于 X.*高于 X/);
  });
});

describe('C113 inclusive window and display rounding', () => {
  const { main, transfer } = assignments.C113;
  const limits = (p: Problem) => p.brief.match(/\[([\d.]+), ([\d.]+)\]/)!.slice(1).map(Number);
  it('main: identify the direction and signed distance of the only outlier', () => {
    const [low, high] = limits(main);
    const values = rows(main).map(row => numeric(row[1]));
    expect(values.map(v => v < low ? 'below' : v > high ? 'above' : 'within')).toEqual(['within', 'within', 'below']);
    const last = values.at(-1)!;
    quantities(main.reference[1], [...values, last, low, round(last - low)]);
    expect(main.reference[2]).toMatch(/高脂.*方向为低/);
    expect(main.reference[3]).toMatch(/不能.*等效/);
  });

  it('transfer: retain both endpoints and compare R before rounding', () => {
    const [low, high] = limits(transfer);
    const data = rows(transfer);
    expect(data.slice(0, 2).map(row => row[1])).toEqual([low, high]);
    const within = data.filter(([, raw]) => numeric(raw) >= low && numeric(raw) <= high);
    expect(within.map(row => row[0])).toEqual(['P', 'Q']);
    for (const [, raw, shown] of data) expect(round(numeric(raw), 1)).toBe(shown);
    expect(data[1][2]).toBe(data[2][2]);
    quantities(transfer.reference[0], [low, high]);
    quantities(transfer.reference[1], [within.length, round(numeric(data[2][1]) - high)]);
    expect(transfer.reference[2]).toMatch(/判定相反.*误分 R/);
    expect(transfer.reference[3]).toMatch(/无法.*等效/);
  });
});

describe('C06 upper confidence limit', () => {
  const { main, transfer } = assignments.C06;
  it('main: compare both upper limits, even though both means fall below 10 ms', () => {
    const z = Number(main.brief.match(/([\d.]+) × SE/)![1]);
    const data = rows(main).map(row => row.slice(1).map(numeric));
    expect(data.every(([m, se]) => m < 10 && se === data[0][1])).toBe(true);
    const bounds = data.map(([m, se]) => [round(m - z * se), round(m + z * se)]);
    quantities(main.reference[1], [z * data[0][1], ...bounds.flat()]);
    expect(bounds.map(([, upper]) => upper < 10)).toEqual([true, false]);
    expect(main.reference[1]).toContain('仅 E1 符合');
    expect(main.reference[3]).toContain('不能决定豁免');
  });

  it('transfer: equality fails a strict test and SD alone supplies no SE', () => {
    const z = Number(transfer.brief.match(/乘数仍为 ([\d.]+)/)![1]);
    const [m, n] = rows(transfer);
    const upper = ([, value, type, error]: (number | string)[]) =>
      type === 'SE' ? numeric(value) + z * numeric(error) : undefined;
    expect(upper(m)).toBe(10);
    expect(upper(n)).toBeUndefined();
    quantities(transfer.reference[1], [upper(m)!]);
    expect(transfer.reference[1]).toContain('不成立');
    expect(transfer.reference[2]).toMatch(/样本量.*不能.*SE/);
  });
});

describe('C38 historical source versions', () => {
  const { main, transfer } = assignments.C38;
  const cited = (p: Problem) => rows(p).flatMap(([, id]) => c38.citations.filter(c => c.id === id));
  it('main: resolve both dates, distinct document identifiers, and the unverified discussion', () => {
    const docs = cited(main);
    expect(new Set(docs.map(d => d.identifier)).size).toBe(2);
    expect(docs.map(d => d.year)).toEqual(rows(main).slice(0, 2).map(row => row[2]));
    expect(docs[0].title).toContain('Scientific Considerations');
    expect(docs[1].title).toContain('Clinical Pharmacology');
    for (const doc of docs) {
      const date = doc.note!.match(/\d{4} 年 \d+ 月/)![0];
      expect(main.reference[0]).toContain(date);
      expect(main.reference[2]).toContain(doc.id);
    }
    expect(rows(main)[2][1]).toContain('BIO-501');
    expect(c38.scenarioDisclaimerZh).toMatch(/BIO-501.*合成.*不能.*逐字/);
    expect(main.reference[1]).toMatch(/两份独立文件.*零条/);
    expect(main.reference[3]).toContain('现行版本');
  });

  it('transfer: a print and export share one underlying historical source', () => {
    const docs = cited(transfer);
    expect(docs.map(doc => doc.id)).toEqual(['CIT-C38-3', 'CIT-C38-3']);
    expect(new Set(docs.map(d => d.url)).size).toBe(1);
    expect(rows(transfer)[2][2]).toBe('二手转述');
    expect(transfer.reference[1]).toMatch(/一份独立文件.*零条.*强制/);
    expect(transfer.reference[3]).toMatch(/撤回.*强制/);
  });
});

describe('C117 device records and self-report', () => {
  const { main, transfer } = assignments.C117;
  it('main: vary only the day missing both signals', () => {
    const data = rows(main);
    const opened = data.filter(([, time]) => time !== 'NA');
    const selfReported = data.filter(([, , report]) => report === '服');
    const unknown = data.filter(([, time, report]) => time === 'NA' && report === 'NA');
    expect(unknown.map(row => row[0])).toEqual(['四']);
    expect(opened.filter(row => row[2] === '未服').map(row => row[0])).toEqual(['三']);
    expect(selfReported.filter(row => row[1] === 'NA').map(row => row[0])).toEqual(['二']);
    const n = data.length;
    quantities(main.reference[1], [n, selfReported.length + unknown.length, n, selfReported.length, n, opened.length, n]);
    expect(main.reference[1]).toContain('有开盒记录的天数比例');
    expect(main.reference[2]).toMatch(/周三.*反驳.*周二/);
    expect(main.reference[3]).toMatch(/自报.*不能.*界限/);
  });

  it('transfer: count dates, not device events', () => {
    const data = rows(transfer);
    const days = new Set(data.map(row => row[0]));
    const events = data.flatMap(([day, ...devices]) => devices.filter(time => time !== 'NA').map(() => day));
    expect(events).toEqual(['甲', '甲', '乙']);
    expect(transfer.reference[1]).toMatch(/三条.*两天/);
    quantities(transfer.reference[1], [new Set(events).size, days.size]);
    quantities(transfer.reference[2], [100 * events.length / days.size]);
    expect(transfer.reference[3]).toMatch(/实际.*未知/);
  });
});

describe('C47 reporting counts and person-time', () => {
  const { main, transfer } = assignments.C47;
  it('main: raw reports double while deduplicated reports rise less', () => {
    const data = rows(main);
    const [a, b] = data.map(([, received, duplicate]) => numeric(received) - numeric(duplicate));
    quantities(main.reference[1], [a, b, b - a, 100 * (b - a) / a]);
    expect(numeric(data[1][1])).toBe(2 * numeric(data[0][1]));
    expect(main.reference[0]).toMatch(/缺.*人时/);
    expect(main.reference[2]).toMatch(/制度.*不能.*发生率/);
  });

  it('transfer: the crude rate ordering reverses the count ordering', () => {
    const data = rows(transfer);
    const [a, b] = data.map(([, count, years]) => 1000 * numeric(count) / numeric(years));
    quantities(transfer.reference[1], [a, b, b / a]);
    expect(numeric(data[1][1])).toBeGreaterThan(numeric(data[0][1]));
    expect(b).toBeLessThan(a);
    expect(transfer.reference[1]).toContain('每千人年');
    expect(transfer.reference[3]).toMatch(/不能.*因果/);
  });
});

describe('C52 split integrity and weighting', () => {
  const { main, transfer } = assignments.C52;
  it('main: assess new people separately from new records', () => {
    const data = rows(main);
    const train = new Set(data.filter(row => row[1] === '训练').map(row => row[0]));
    const test = data.filter(row => row[1] === '测试');
    const errors = test.map(row => numeric(row[2]));
    const unseen = test.filter(row => !train.has(row[0]));
    expect(test.filter(row => train.has(row[0])).map(row => row[0])).toEqual(['甲']);
    expect(unseen.map(row => row[0])).toEqual(['丙']);
    quantities(main.reference[1], [...errors, errors.length, mean(errors), mean(unseen.map(row => numeric(row[2])))]);
    expect(main.reference[2]).toMatch(/不能.*外部.*泄漏/);
    expect(main.reference[3]).toMatch(/先按个体.*仅用训练组/);
  });

  it('transfer: distinguish weighting each visit from weighting each subject', () => {
    const data = rows(transfer);
    const errors = data.map(row => numeric(row[2]));
    const people = [...new Set(data.map(row => row[0]))];
    const byPerson = people.map(id => mean(data.filter(row => row[0] === id).map(row => numeric(row[2]))));
    quantities(transfer.reference[1], [sum(errors), errors.length, mean(errors), ...byPerson, people.length, mean(byPerson)]);
    const visitsX = data.filter(row => row[0] === 'X').length;
    quantities(transfer.reference[2], [1, people.length, visitsX, data.length]);
    expect(mean(errors)).toBeLessThan(mean(byPerson));
    expect(transfer.reference[3]).toMatch(/新访视.*新个体/);
  });
});

describe('C61 residual diagnostics', () => {
  const { main, transfer } = assignments.C61;
  it('main: count BLQ among planned observations, only compute paired numeric residuals', () => {
    const data = rows(main);
    const observed = data.filter(row => row[2] === 'O');
    const quantifiable = observed.filter(row => typeof row[3] === 'number');
    const below = observed.filter(row => row[3] === 'BLQ');
    const ids = (group: typeof data) => group.map(row => row[0]).join('、');
    expect(ids(data.filter(row => row[2] === 'E'))).toBe('a');
    expect(main.reference[0]).toContain('事件 a');
    expect(main.reference[0]).toContain('计划观测 ' + ids(observed));
    expect(main.reference[0]).toContain('可定量为 ' + ids(quantifiable));
    const errors = quantifiable.map(row => numeric(row[3]) - numeric(row[4]));
    quantities(main.reference[1], [below.length, observed.length, ...errors, mean(errors), mean(errors.map(Math.abs))]);
    expect(main.reference[2]).toMatch(/相消.*未知.*不能/);
  });

  it('transfer: use the same paired set for both MAEs', () => {
    const data = rows(transfer);
    const common = data.filter(row => row.slice(1).every(value => typeof value === 'number'));
    expect(common.map(row => row[0])).toEqual(['p', 'r']);
    expect(data.find(row => row[0] === 'q')![3]).toBe('NA');
    const errors = (group: typeof data, col: number) => group.map(row => Math.abs(numeric(row[1]) - numeric(row[col])));
    const a = errors(common, 2), b = errors(common, 3);
    quantities(transfer.reference[1], [...a, a.length, mean(a), ...b, b.length, mean(b)]);
    quantities(transfer.reference[2], [sum(errors(data, 2)), data.length]);
    expect(mean(a)).toBeLessThan(mean(b));
    expect(transfer.reference[3]).toMatch(/A 较低.*不能.*整体/);
  });
});
