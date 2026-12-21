import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { TAX_YEARS } from '../tax/years';
import { limitsFor } from '../retirement/years';
import { applyYear } from './applyYear';
import { applyRetirementYear } from './retirementYear';

const USER_AGENT = 'ledger-tax-fetch';
const REPOSITORY = fileURLToPath(new URL('../..', import.meta.url));

async function download(url: string): Promise<Response> {
  const response = await fetch(url, { headers: { 'User-Agent': USER_AGENT }, redirect: 'follow' });
  if (!response.ok) throw new Error(`${url} answered ${response.status}.`);
  return response;
}

/** "2026-66" is the file n-26-66.pdf in the same folder. */
const noticeUrl = (notice: string) => revProcUrl(notice).replace('/rp-', '/n-');

/** "2026-35" is the file rp-26-35.pdf in the IRS drop folder. */
const revProcUrl = (revProc: string) => {
  const [year, number] = revProc.split('-');
  return `https://www.irs.gov/pub/irs-drop/rp-${year.slice(-2)}-${number}.pdf`;
};

function pdfText(bytes: ArrayBuffer): string {
  const file = join(mkdtempSync(join(tmpdir(), 'ledger-tax-')), 'document.pdf');
  writeFileSync(file, Buffer.from(bytes));
  return execFileSync('pdftotext', ['-layout', file, '-'], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
}

/** The Federal Register serves a notice as one column of plain text, which the SSA's own site does not allow a script to fetch. */
async function federalRegisterText(document: string): Promise<{ text: string; url: string }> {
  const metadata = (await (
    await download(
      `https://www.federalregister.gov/api/v1/documents/${document}.json?fields[]=raw_text_url&fields[]=html_url`,
    )
  ).json()) as { raw_text_url: string; html_url: string };
  return { text: await (await download(metadata.raw_text_url)).text(), url: metadata.html_url };
}

function option(flag: string): string | undefined {
  const index = process.argv.indexOf(flag);
  return index === -1 ? undefined : process.argv[index + 1];
}

/** The retirement limits come from a second document, so they are fetched only when both flags are given. */
async function fetchRetirement(year: number): Promise<string[]> {
  const notice = option('--notice');
  const bulletin = option('--bulletin');
  if (!notice && !bulletin) return [];
  if (!notice || !bulletin) throw new Error('--notice and --bulletin go together.');
  const url = noticeUrl(notice);
  const noticeText = pdfText(await (await download(url)).arrayBuffer());
  return applyRetirementYear(REPOSITORY, { year, notice, noticeUrl: url, noticeText, bulletin }, limitsFor(year - 1));
}

async function main() {
  const year = Number(process.argv[2]);
  const revProc = option('--rev-proc');
  const ssaDocument = option('--ssa-doc');
  if (!Number.isInteger(year) || !revProc || !ssaDocument) {
    console.error(
      'Usage: npm run fetch-year -- <year> --rev-proc <number, e.g. 2026-35> --ssa-doc <Federal Register number, e.g. 2026-21796> [--notice <number, e.g. 2026-66> --bulletin <issue, e.g. 2026-48>]',
    );
    process.exitCode = 2;
    return;
  }
  const prior = TAX_YEARS[year - 1];
  if (!prior) throw new Error(`There are no tables for ${year - 1} to check ${year} against.`);

  const revProcDocumentUrl = revProcUrl(revProc);
  const ssa = await federalRegisterText(ssaDocument);
  const written = applyYear(
    REPOSITORY,
    {
      year,
      revProc,
      revProcUrl: revProcDocumentUrl,
      revProcText: pdfText(await (await download(revProcDocumentUrl)).arrayBuffer()),
      ssaDocument,
      ssaUrl: ssa.url,
      ssaText: ssa.text,
    },
    prior,
  );
  const retirementWritten = await fetchRetirement(year);
  console.log(`${[...written, ...retirementWritten].map((path) => `wrote ${path}`).join('\n')}

Still to do by hand: read evidence/${year}.md against both documents, add a perYear row to src/tax/calculate.test.ts,
confirm that no new law moved the statutory figures, and decide whether ${year} becomes DEFAULT_TAX_YEAR.`);
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
