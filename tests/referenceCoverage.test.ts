import { readdirSync, readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

// The reviewed metadata lives outside the web bundle. No external service is
// needed in CI. A source change requires checking the corresponding row again.
const dir = 'tests/fixtures/evidence/';
function rows(file: string): Record<string, string>[] {
  const [head, ...lines] = readFileSync(dir + file + '.tsv', 'utf8').trimEnd().split(/\r?\n/);
  const keys = head.split('\t');
  return lines.map(line => {
    const fields = line.split('\t');
    expect(fields, file + ' ' + fields[0]).toHaveLength(keys.length);
    return Object.fromEntries(keys.map((key, i) => [key, fields[i]]));
  });
}

interface Source {
  id: string;
  title: string;
  year: number;
  identifier?: string;
  url: string;
}
interface Item {
  id: string;
  titleZh: string;
  act3Quantitative?: { simulatorType: string; codeSnippets: { language: string }[] };
  citations: Source[];
}
function read(folder: string): Item[] {
  const path = 'library/' + folder + '/';
  return readdirSync(path).filter(n => n.endsWith('.json')).map(n => JSON.parse(readFileSync(path + n, 'utf8')));
}
const lessons = read('cases');
const items = [...lessons, ...read('guidances'), ...read('precedents')];
const sources = items.flatMap(item => item.citations);
const byId = new Map(sources.map(c => [c.id, c]));
const papers = rows('pubmed');
const regulatory = rows('regulatory');
const norm = (s: string) => s.normalize('NFKD').toLowerCase().replace(/[^\p{Letter}\p{Number}]/gu, '');

// Medline often shortens ending pages. Allow complete ranges as well as
// indexed abbreviations, supplements and electronic article numbers.
function pagesMatch(title: string, pages: string) {
  const first = pages.split(/[,;]/)[0];
  if (!first) return false;
  const full = first.replace(/^([A-Z]?)(\d+)-(\d+)/, (_, prefix, start, end) =>
    prefix + start + '-' + prefix + start.slice(0, Math.max(0, start.length - end.length)) + end);
  return [first, full].some(p => norm(title).endsWith(norm(p)));
}

it('covers every active citation ID once across both reviewed tables', () => {
  const pinned = [...papers, ...regulatory].flatMap(r => r.citations.split(' '));
  expect(pinned.sort()).toEqual(sources.map(c => c.id).sort());
  expect(byId.size).toEqual(sources.length);
  expect(new Set(papers.map(x => x.pmid)).size).toBe(191);
  expect(new Set(regulatory.map(x => x.url)).size).toBe(143);
  for (const { citations, ...body } of items) {
    const local = citations.map(c => c.identifier);
    for (const match of JSON.stringify(body).matchAll(/PMID[ :：#]*(\d{6,9})/gi)) {
      expect(local, body.id).toContain('PMID ' + match[1]);
    }
  }
});

it('checks PubMed identity, listed authors in order, journal, dates, volume and pagination', () => {
  for (const p of papers) {
    for (const id of p.citations.split(' ')) {
      const c = byId.get(id)!;
      expect(c.url, id).toEqual('https://pubmed.ncbi.nlm.nih.gov/' + p.pmid + '/');
      expect(c.identifier, id).toEqual('PMID ' + p.pmid);
      const authors = c.title.split('. ')[0].replace(/ Jr\b/g, '').replace(/ et al$/, '');
      expect(norm(authors).length, id).toBeGreaterThan(0);
      expect(norm(p.authors).startsWith(norm(authors)), id).toBe(true);
      expect(norm(c.title), id).toContain(norm(p.title));
      expect(norm(c.title), id).toContain(norm(p.journal));
      expect([p.year, p.electronicYear], id).toContain(String(c.year));
      expect(norm(c.title), id).toContain(norm(c.year + p.volume + p.issue));
      expect(pagesMatch(c.title, p.pagesOrPii), id + ' ' + p.pagesOrPii).toBe(true);
      const doi = c.title.match(/\b10\.\d{4,9}\/\S+/i)?.[0];
      if (doi) expect(norm(doi), id).toEqual(norm(p.doi));
    }
  }
});

it('checks regulator source URLs, application numbers, label editions and guidance dockets', () => {
  for (const r of regulatory) {
    expect(r.url).toMatch(/^https:\/\/(?:www\.fda\.gov|www\.accessdata\.fda\.gov|www\.ema\.europa\.eu)\//);
    if (r.kind === 'application') expect(r.url).toContain('ApplNo=' + r.application);
    if (r.kind === 'guidance') expect(r.guidancePdf).toMatch(/^https:\/\/www\.fda\.gov\//);
    if (r.guidancePdf || r.kind === 'pdf') expect(r.pdfSha256).toMatch(/^[a-f0-9]{64}$/);
    for (const id of r.citations.split(' ')) {
      const c = byId.get(id)!;
      expect(c.url, id).toBe(r.url);
      if (r.application) {
        expect(c.title + ' ' + c.identifier, id).toContain(r.application);
        const numbers = [...(c.title + ' ' + c.identifier).matchAll(/\b(?:BLA|NDA|ANDA)\s*(\d{6})/g)].map(m => m[1]);
        expect(numbers.every(n => n === r.application), id).toBe(true);
      }
      if (/lbl\.pdf$/i.test(r.url)) {
        expect(String(c.year), id).toBe(r.sourceDate.slice(-4));
        expect(c.title, id).not.toMatch(/Multi-Discipline Review|Clinical Pharmacology Review/i);
      }
      const docket = c.identifier?.match(/FDA-\d{4}-[A-Z]-\d+/)?.[0];
      if (docket) expect(r.docket.split(' '), id).toContain(docket);
    }
  }
});

it('maps the individual science notes to the correct lesson, simulator and local citations', () => {
  const cases = rows('cases');
  expect(cases.map(r => r.case).sort()).toEqual(lessons.map(x => x.id).sort());
  for (const item of lessons) {
    const row = cases.find(r => r.case === item.id)!;
    expect(row.title, item.id).toBe(item.titleZh);
    expect(row.simulator, item.id).toBe(item.act3Quantitative!.simulatorType);
    expect(row.citations.split(' '), item.id).toEqual(item.citations.map(x => x.id));
    expect(row.finding.trim().length, item.id).toBeGreaterThan(0);
  }
  for (const name of ['README.md', 'README.zh-CN.md']) {
    const table = readFileSync('docs/models/' + name, 'utf8');
    const models = [...table.matchAll(/^\| \d+ \| \x60(\w+)\x60<br>([^|]+)\|/gm)];
    expect(models.map(m => m[1]).sort()).toEqual([...new Set(cases.map(x => x.simulator))].sort());
    for (const [, type, ids] of models) {
      expect(ids.trim().split(/\s+/).sort(), name + ' ' + type)
        .toEqual(cases.filter(row => row.simulator === type).map(row => row.case).sort());
    }
  }
});

it('pairs one bounded scientific claim per case with a citation from that same lesson', () => {
  const ledger = rows('claims');
  expect(ledger.map(r => r.case)).toEqual(lessons.map(c => c.id).sort((a, b) => +a.slice(1) - +b.slice(1)));
  for (const entry of ledger) {
    const item = lessons.find(c => c.id === entry.case)!;
    const source = item.citations.find(c => c.id === entry.citation);
    expect(source?.url, entry.case).toBe(entry.url);
    expect(entry.scope.trim().length, entry.case).toBeGreaterThan(0);
    expect(entry.limit.trim().length, entry.case).toBeGreaterThan(0);
    expect(entry.scope, entry.case).not.toEqual(entry.limit);
  }
});

it('links every lesson, downloaded language and source list to the correct simulator review', () => {
  const notes = rows('lessons');
  const simulations = rows('simulators');
  expect(notes.map(n => n.case).sort()).toEqual(lessons.map(l => l.id).sort());
  expect(simulations.map(m => m.simulator).sort()).toEqual([...new Set(notes.map(n => n.simulator))].sort());
  for (const row of notes) {
    const lesson = lessons.find(l => l.id === row.case)!;
    const act = lesson.act3Quantitative!;
    expect(row.simulator).toBe(act.simulatorType);
    expect(row.language).toBe(act.codeSnippets[0].language);
    expect(row.citations.split(' ')).toEqual(lesson.citations.map(c => c.id));
    expect(row.reviewedPoint.trim(), row.case).toBeTruthy();
  }
  for (const model of simulations) {
    expect(model.cases.split(' ')).toEqual(notes.filter(n => n.simulator === model.simulator).map(n => n.case));
    expect(model.coverage.trim() && model.finding.trim(), model.simulator).toBeTruthy();
  }
});
