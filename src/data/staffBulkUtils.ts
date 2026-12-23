import type {StaffMember, StaffUnit} from './schoolData.ts';

export const UNIT_ORDER: StaffUnit[] = [
  'Pentadbir',
  'Sesi Pagi Perdana',
  'Sesi Pagi Pra',
  'Sesi Petang Perdana',
  '2 Alam',
  'Guru Prasekolah Petang',
  'Guru PPKI Sesi Pagi',
  'AKP Pejabat Am',
  'PPM Prasekolah',
  'PPM PPKI',
];

export const UNIT_LABELS_UPPER: Record<StaffUnit, string> = {
  Pentadbir: 'PENTADBIR',
  'Sesi Pagi Perdana': 'SESI PAGI PERDANA',
  'Sesi Pagi Pra': 'SESI PAGI PRA',
  'Sesi Petang Perdana': 'SESI PETANG PERDANA',
  '2 Alam': '2 ALAM',
  'Guru Prasekolah Petang': 'GURU PRASEKOLAH (SESI PETANG)',
  'Guru PPKI Sesi Pagi': 'GURU PPKI (SESI PAGI)',
  'AKP Pejabat Am': 'AKP PEJABAT AM',
  'PPM Prasekolah': 'PPM PRASEKOLAH',
  'PPM PPKI': 'PPM PPKI',
};

export const KATEGORI_OPTIONS = ['P&P', 'SOKONGAN 1', 'SOKONGAN II'];

export const GRED_SUMMARY_ORDER = [
  'DG6',
  'DG7',
  'DG8',
  'DG9',
  'DG10',
  'DG11',
  'DG12',
  'N1',
  'N2',
  'H1',
];

const AKP_UNITS = new Set<StaffUnit>([
  'AKP Pejabat Am',
  'PPM Prasekolah',
  'PPM PPKI',
]);

export function inferCategoryType(unit: StaffUnit, grade: string): 'Guru' | 'AKP & PPM' {
  if (AKP_UNITS.has(unit)) return 'AKP & PPM';
  const g = grade.toUpperCase();
  if (g.startsWith('N') || g.startsWith('H')) return 'AKP & PPM';
  return 'Guru';
}

export function normalizeKategori(raw: string): string {
  const cleaned = raw.replace(/\s+/g, ' ').trim().toUpperCase();
  if (!cleaned) return '';
  if (cleaned === 'P & P' || cleaned === 'P&P') return 'P&P';
  if (cleaned === 'SOKONGAN 11' || cleaned === 'SOKONGAN II' || cleaned === 'SOKONGAN 2') {
    return 'SOKONGAN II';
  }
  if (cleaned === 'SOKONGAN 1' || cleaned === 'SOKONGAN I') return 'SOKONGAN 1';
  return cleaned.slice(0, 40);
}

export function normalizeGender(raw: string): 'Lelaki' | 'Perempuan' {
  const g = raw.trim().toUpperCase();
  if (g === 'LELAKI' || g === 'L' || g === 'MALE') return 'Lelaki';
  return 'Perempuan';
}

export function normalizeGrade(raw: string): string {
  return raw.replace(/\s+/g, ' ').trim().toUpperCase().slice(0, 30);
}

export function normalizeUnitHeading(raw: string): StaffUnit | null {
  const u = raw.replace(/\s+/g, ' ').trim().toUpperCase();
  if (!u) return null;
  if (u === 'PENTADBIR') return 'Pentadbir';
  if (u === 'SESI PAGI PERDANA') return 'Sesi Pagi Perdana';
  if (u === 'SESI PAGI PRA' || u === 'PRASEKOLAH PAGI') return 'Sesi Pagi Pra';
  if (u === 'SESI PETANG PERDANA') return 'Sesi Petang Perdana';
  if (u === '2 ALAM') return '2 Alam';
  if (u.includes('PRASEKOLAH') && u.includes('PETANG')) return 'Guru Prasekolah Petang';
  if (u.includes('GURU PPKI')) return 'Guru PPKI Sesi Pagi';
  if (u.includes('AKP PEJABAT AM')) return 'AKP Pejabat Am';
  if (u === 'PPM PRASEKOLAH') return 'PPM Prasekolah';
  if (u === 'PPM PPKI') return 'PPM PPKI';
  return null;
}

export function extractGradeBucket(grade: string): string | null {
  const upper = grade.toUpperCase();
  const match = upper.match(/\b(DG12|DG11|DG10|DG9|DG8|DG7|DG6|N1|N2|H1)\b/);
  return match ? match[1] : null;
}

/**
 * Full 2026 Staff Roster extracted faithfully from the attached document:
 * SENARAI NAMA GURU DAN AKP SK BAHANG, TAHUN 2026
 */
type SeedTuple = [
  unit: StaffUnit,
  name: string,
  grade: string,
  category: string,
  gender: 'Lelaki' | 'Perempuan',
  role: string,
];

const SEED_2026_TUPLES: SeedTuple[] = [
  // PENTADBIR (6)
  ['Pentadbir', 'TN LAWRENCE BIN GEORGE', 'DG10', 'P&P', 'Lelaki', 'Guru Besar'],
  ['Pentadbir', 'PN EMILIA SOH @ EMILIA MAD ARIFFIN', 'DG10', 'P&P', 'Perempuan', 'PK Pentadbiran'],
  ['Pentadbir', 'PN ODETTE OH DEE LENG', 'DG8', 'SOKONGAN 1', 'Perempuan', 'PK Hal Ehwal Murid'],
  ['Pentadbir', 'EN. SOPIAN BIN MOHAMAD', 'DG10', 'SOKONGAN 1', 'Lelaki', 'PK Petang'],
  ['Pentadbir', 'PN ROHANI ABDUL KARIM', 'DG10', 'P&P', 'Perempuan', 'PK Pendidikan Khas (PPKI)'],
  ['Pentadbir', 'PN LAINI KARIHI', 'DG10', 'P&P', 'Lelaki', 'PK Kokurikulum'],

  // SESI PAGI PERDANA (21 named)
  ['Sesi Pagi Perdana', 'ALVIN WEBSTER GOM', 'DG10', 'P&P', 'Lelaki', 'Guru Akademik'],
  ['Sesi Pagi Perdana', 'FAZILAH BT BUYONG', 'DG10', 'P&P', 'Perempuan', 'Guru Akademik'],
  ['Sesi Pagi Perdana', 'GONESIAH BINTI SEPIDI', 'DG10', 'P&P', 'Perempuan', 'Guru Akademik'],
  ['Sesi Pagi Perdana', 'MOHAMMAD HANIF BIN HASHIM', 'DG9 (INTERIM)', 'P&P', 'Lelaki', 'Guru Akademik'],
  ['Sesi Pagi Perdana', 'JACELYN JOACHIM', 'DG10', 'P&P', 'Perempuan', 'Guru Akademik'],
  ['Sesi Pagi Perdana', 'FEZAINE ZAIN ANDREW', 'DG9 (INTERIM)', 'P&P', 'Perempuan', 'Guru Akademik'],
  ['Sesi Pagi Perdana', 'JULIANA MOHD ALI', 'DG10', 'P&P', 'Perempuan', 'Guru Akademik'],
  ['Sesi Pagi Perdana', 'LIZA BT AGUS', 'DG9', 'P&P', 'Perempuan', 'Guru Akademik'],
  ['Sesi Pagi Perdana', 'MARINAH BINTI MOKLIN', 'DG10', 'P&P', 'Perempuan', 'Guru Akademik'],
  ['Sesi Pagi Perdana', 'NEAMI @NOMI ANGAH', 'DG11', 'P&P', 'Perempuan', 'Guru Akademik'],
  ['Sesi Pagi Perdana', 'NURUL JANNAH BINTI BASRI', 'DG9', 'P&P', 'Perempuan', 'Guru Akademik'],
  ['Sesi Pagi Perdana', 'OLIVIA JOHN LOUTUN', 'DG10', 'P&P', 'Perempuan', 'Guru Akademik'],
  ['Sesi Pagi Perdana', 'PELIZIA JOHN', 'DG10', 'P&P', 'Perempuan', 'Guru Akademik'],
  ['Sesi Pagi Perdana', 'SITI AMINAH BINTI JUKIM', 'DG10', 'P&P', 'Perempuan', 'Guru Akademik'],
  ['Sesi Pagi Perdana', 'SITI AMINAH BINTI MOHD ALI', 'DG10', 'P&P', 'Perempuan', 'Guru Akademik'],
  ['Sesi Pagi Perdana', 'SYAZWANI BINTI ROSLE', 'DG9', 'P&P', 'Perempuan', 'Guru Akademik'],
  ['Sesi Pagi Perdana', 'MUHAMMAD LUQMAN BIN ABD SAID', 'DG9', 'P&P', 'Lelaki', 'Guru Akademik'],
  ['Sesi Pagi Perdana', 'WILLIMA OSHWIRA ENSIN', 'DG9', 'P&P', 'Perempuan', 'Guru Akademik'],
  ['Sesi Pagi Perdana', 'ANIDAH BINTI KAMSIN', 'DG10', 'P&P', 'Perempuan', 'Guru Akademik'],
  ['Sesi Pagi Perdana', 'NURNAJIAH BINT MD SULAIMAN', 'DG9', 'P&P', 'Perempuan', 'Guru Akademik'],
  ['Sesi Pagi Perdana', 'QUEENBEE TAN', 'DG9', 'P&P', 'Perempuan', 'Guru Akademik'],

  // SESI PAGI PRA (3)
  ['Sesi Pagi Pra', 'FRANCIS @ BRYAN MARALAG', 'DG10', 'P&P', 'Lelaki', 'Guru Prasekolah Pagi'],
  ['Sesi Pagi Pra', 'JOCELYEN DORA RINUA AK THOMAS', 'DG10', 'P&P', 'Perempuan', 'Guru Prasekolah Pagi'],
  ['Sesi Pagi Pra', 'NUR AZZAHRA ANAM', '', '', 'Perempuan', 'Guru Prasekolah Pagi'],

  // SESI PETANG PERDANA (22)
  ['Sesi Petang Perdana', 'CABRINI BENJAMIN JIUNGAN', 'DG6', 'SOKONGAN 1', 'Perempuan', 'Guru Akademik'],
  ['Sesi Petang Perdana', 'CORNELIUS BIN DUANIS', 'DG10', 'P&P', 'Lelaki', 'Guru Akademik'],
  ['Sesi Petang Perdana', 'ELAINE JOSEPH JOUIL', 'DG10', 'P&P', 'Perempuan', 'Guru Akademik'],
  ['Sesi Petang Perdana', 'HAZLINAH BINTI JANDIH', 'DG10', 'P&P', 'Perempuan', 'Guru Akademik'],
  ['Sesi Petang Perdana', 'SALMAH BINTI SINBAD', 'DG10', 'P&P', 'Perempuan', 'Guru Akademik'],
  ['Sesi Petang Perdana', 'JENNIFER BLASIUS ODOI', 'DG10', 'P&P', 'Perempuan', 'Guru Akademik'],
  ['Sesi Petang Perdana', 'LIEW LEE TSHIN', 'DG10', 'P&P', 'Perempuan', 'Guru Akademik'],
  ['Sesi Petang Perdana', 'LINDA TAN SIEW LAN', 'DG10', 'P&P', 'Perempuan', 'Guru Akademik'],
  ['Sesi Petang Perdana', 'MARY MOJILIP', 'DG11', 'P&P', 'Perempuan', 'Guru Akademik'],
  ['Sesi Petang Perdana', 'NOR ADILLA BINTI ABDUL HAJIS', 'DG9', 'P&P', 'Perempuan', 'Guru Akademik'],
  ['Sesi Petang Perdana', 'NURHAYATI BINTI SELAMAT', 'DG10', 'P&P', 'Perempuan', 'Guru Akademik'],
  ['Sesi Petang Perdana', 'PATRICIA GOMPIN', 'DG10', 'P&P', 'Perempuan', 'Guru Akademik'],
  ['Sesi Petang Perdana', 'ROHANI JAFAR', 'DG7', 'SOKONGAN 1', 'Perempuan', 'Guru Akademik'],
  ['Sesi Petang Perdana', 'SOLINIA SANON @ IRENE SANAN', 'DG11', 'P&P', 'Perempuan', 'Guru Akademik'],
  ['Sesi Petang Perdana', 'NURSYAHEERAH BINTI TAHIR', 'DG9', 'P&P', 'Perempuan', 'Guru Akademik'],
  ['Sesi Petang Perdana', 'ESTHER BINTI KALING', 'DG10', 'P&P', 'Perempuan', 'Guru Akademik'],
  ['Sesi Petang Perdana', 'CHRMILAH WIMIK', 'DG9', 'P&P', 'Perempuan', 'Guru Akademik'],
  ['Sesi Petang Perdana', 'SITI NOR AFIFA BINTI MALIKI', 'DG9', 'P&P', 'Perempuan', 'Guru Akademik'],
  ['Sesi Petang Perdana', 'NOORAZLIN BINTI NORDIN', 'DG9', 'P&P', 'Perempuan', 'Guru Akademik'],
  ['Sesi Petang Perdana', 'NURUL RADHIAH BINTI ZAKARIA', 'DG9', 'P&P', 'Perempuan', 'Guru Akademik'],
  ['Sesi Petang Perdana', 'JOFENLEY BIN JUSLEY', 'DG9', 'P&P', 'Lelaki', 'Guru Akademik'],
  ['Sesi Petang Perdana', 'WONG CHOI LAN', 'DG10', 'P&P', 'Perempuan', 'Guru Akademik'],

  // 2 ALAM (1)
  ['2 Alam', 'VOO JING SHYAN', 'DG10', 'P&P', 'Perempuan', 'Guru Bimbingan & Kaunseling (2 Alam)'],

  // GURU PRASEKOLAH (SESI PETANG) (1)
  ['Guru Prasekolah Petang', 'EMERALD MAY GERARD', 'DG9', 'P&P', 'Perempuan', 'Guru Prasekolah Petang'],

  // GURU PPKI (SESI PAGI) (10)
  ['Guru PPKI Sesi Pagi', 'AK MOHD AZMI BIN AK JIAR', 'DG10', 'P&P', 'Lelaki', 'Guru Pendidikan Khas'],
  ['Guru PPKI Sesi Pagi', 'ARLINE YAKUP', 'DG10', 'P&P', 'Perempuan', 'Guru Pendidikan Khas'],
  ['Guru PPKI Sesi Pagi', 'DAYANG EZZA SYAZWANI BINTI MOHD JUNAIDI', 'DG9', 'P&P', 'Perempuan', 'Guru Pendidikan Khas'],
  ['Guru PPKI Sesi Pagi', 'FARAH SYAZWANI BINTI MAT', 'DG9', 'P&P', 'Perempuan', 'Guru Pendidikan Khas'],
  ['Guru PPKI Sesi Pagi', 'GEORGIANA MAJORIE CHARLES SINIDOL', 'DG10', 'P&P', 'Perempuan', 'Guru Pendidikan Khas'],
  ['Guru PPKI Sesi Pagi', 'JENNY M MILLIN', 'DG10', 'P&P', 'Perempuan', 'Guru Pendidikan Khas'],
  ['Guru PPKI Sesi Pagi', 'JUSIAH UMIN', '', '', 'Perempuan', 'Guru Pendidikan Khas'],
  ['Guru PPKI Sesi Pagi', 'PRICHARD NELSON PATRICK', 'DG9', 'P&P', 'Lelaki', 'Guru Pendidikan Khas'],
  ['Guru PPKI Sesi Pagi', 'TERESA STANILAUS GAMIL', 'DG10', 'P&P', 'Perempuan', 'Guru Pendidikan Khas'],
  ['Guru PPKI Sesi Pagi', 'FARHANA BINTI ZAKARIA', 'DG8', 'P&P', 'Perempuan', 'Guru Pendidikan Khas'],

  // AKP PEJABAT AM (3)
  ['AKP Pejabat Am', 'SALINAH BINTI TAIP', 'N2', 'SOKONGAN II', 'Perempuan', 'AKP Pejabat Am'],
  ['AKP Pejabat Am', 'YAPNAH HASHIM', 'N2(KUP)', 'SOKONGAN II', 'Perempuan', 'AKP Pejabat Am'],
  ['AKP Pejabat Am', 'NOR RICKMAN BIN MASRIN', 'H1(KUP)', 'SOKONGAN II', 'Perempuan', 'AKP Pejabat Am'],

  // PPM PRASEKOLAH (4)
  ['PPM Prasekolah', 'MOHD NUR SHAPREE BIN AHMAD', 'N1', 'SOKONGAN II', 'Lelaki', 'PPM Prasekolah'],
  ['PPM Prasekolah', 'NURAZIDAH BINTI MASHAN', 'N1', 'SOKONGAN II', 'Perempuan', 'PPM Prasekolah'],
  ['PPM Prasekolah', 'DK NURHAYATI BINTI AWANGKU', 'N1', 'SOKONGAN II', 'Perempuan', 'PPM Prasekolah'],
  ['PPM Prasekolah', 'SHAFINIE BINTI ROSDI', 'N1', 'SOKONGAN II', 'Perempuan', 'PPM Prasekolah'],

  // PPM PPKI (5)
  ['PPM PPKI', 'NORLELA BUSU', 'N2(KUP)', 'SOKONGAN II', 'Perempuan', 'PPM PPKI'],
  ['PPM PPKI', 'LELIS BINTI POULIN', 'N2 (KUP)', 'SOKONGAN II', 'Perempuan', 'PPM PPKI'],
  ['PPM PPKI', 'ESTHER JAMES SIBIN', 'N2(KUP)', 'SOKONGAN II', 'Perempuan', 'PPM PPKI'],
  ['PPM PPKI', 'FATIN NOORASYIKIN BINTI MOHD YUSOF', 'N2(KUP)', 'SOKONGAN II', 'Perempuan', 'PPM PPKI'],
  ['PPM PPKI', 'NURHAFIZAH BINTI SALIM', 'N1', 'SOKONGAN II', 'Perempuan', 'PPM PPKI'],
];

export function buildOfficial2026StaffList(startId = 1): StaffMember[] {
  return SEED_2026_TUPLES.map(([unit, name, grade, category, gender, role], idx) => ({
    id: startId + idx,
    year: '2026',
    name,
    unit,
    role,
    grade,
    category,
    gender,
    categoryType: inferCategoryType(unit, grade),
  }));
}

function splitCsvLine(line: string, delimiter: string): string[] {
  if (delimiter === '\t') {
    return line.split('\t').map((c) => c.trim());
  }
  const result: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      result.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  result.push(cur.trim());
  return result;
}

export interface ParsedBulkResult {
  members: StaffMember[];
  skippedRows: number;
  detectedUnits: number;
}

/**
 * Parses:
 * 1. Word/Google Docs vertical "\n\t" table dumps,
 * 2. Tab-separated copy-paste directly from Excel, OR
 * 3. Exported CSV template (UNIT, BIL, NAMA GURU, GRED, KATEGORI, JANTINA).
 */
export function parseBulkStaffText(
  rawText: string,
  targetYear: '2025' | '2026' | '2027'
): ParsedBulkResult {
  const cleaned = rawText.replace(/^\uFEFF/, '');
  const rawLines = cleaned.split(/\r?\n/);

  const tabPrefixedLines = rawLines.filter((l) => l.startsWith('\t')).length;
  if (tabPrefixedLines >= 8) {
    return parseVerticalWordTable(rawLines, targetYear);
  }

  const lines = rawLines
    .map((l) => l.trimEnd())
    .filter((l) => l.trim().length > 0);

  if (lines.length === 0) {
    return {members: [], skippedRows: 0, detectedUnits: 0};
  }

  const sampleLines = lines.slice(0, Math.min(15, lines.length));
  const tabCount = sampleLines.reduce((acc, l) => acc + (l.match(/\t/g)?.length ?? 0), 0);
  const commaCount = sampleLines.reduce((acc, l) => acc + (l.match(/,/g)?.length ?? 0), 0);
  const delimiter = tabCount >= commaCount ? '\t' : ',';

  let currentUnit: StaffUnit = 'Sesi Pagi Perdana';
  let skippedRows = 0;
  const unitsSeen = new Set<StaffUnit>();
  const members: StaffMember[] = [];
  const baseId = Date.now();
  let hasUnitColumn = false;

  for (const line of lines) {
    if (members.length >= 500) break;
    const cells = splitCsvLine(line, delimiter);
    const nonEmpty = cells.filter((c) => c.length > 0);
    if (nonEmpty.length === 0) continue;

    const firstUpper = nonEmpty[0].toUpperCase();

    if (
      firstUpper.startsWith('JUMLAH STAFF') ||
      firstUpper.startsWith('JUMLAH STAF') ||
      firstUpper === 'STAF MUSLIM'
    ) {
      break;
    }

    if (
      (firstUpper === 'UNIT' || firstUpper === 'SEKSYEN') &&
      cells.some((c) => c.toUpperCase().includes('NAMA'))
    ) {
      hasUnitColumn = true;
      skippedRows++;
      continue;
    }

    if (
      firstUpper.startsWith('SENARAI NAMA GURU') ||
      firstUpper === 'BIL' ||
      firstUpper === 'NAMA GURU' ||
      cells.some((c) => c.toUpperCase() === 'BILANGAN GURU' || c.toUpperCase() === 'STAFF NON MUSLIM')
    ) {
      skippedRows++;
      continue;
    }

    if (nonEmpty.length === 1) {
      const unitHit = normalizeUnitHeading(nonEmpty[0]);
      if (unitHit) {
        currentUnit = unitHit;
        continue;
      }
      skippedRows++;
      continue;
    }

    if (hasUnitColumn) {
      const unitCandidate = normalizeUnitHeading(cells[0] ?? '') ?? currentUnit;
      const name = (cells[2] ?? '').trim().slice(0, 140);
      if (!name) {
        skippedRows++;
        continue;
      }
      const grade = normalizeGrade(cells[3] ?? '');
      const category = normalizeKategori(cells[4] ?? '');
      const gender = normalizeGender(cells[5] ?? '');

      unitsSeen.add(unitCandidate);
      members.push({
        id: baseId + members.length,
        year: targetYear,
        name,
        unit: unitCandidate,
        role:
          unitCandidate === 'Pentadbir'
            ? 'Pentadbir'
            : inferCategoryType(unitCandidate, grade) === 'AKP & PPM'
              ? unitCandidate
              : 'Guru Akademik',
        grade,
        category,
        gender,
        categoryType: inferCategoryType(unitCandidate, grade),
      });
      continue;
    }

    const startsWithNum = /^\d+\.?$/.test(cells[0] ?? '');
    const nameIdx = startsWithNum ? 1 : 0;
    const rawName = (cells[nameIdx] ?? '').trim().slice(0, 140);

    const maybeUnit = normalizeUnitHeading(rawName);
    if (maybeUnit && nonEmpty.length <= 2) {
      currentUnit = maybeUnit;
      continue;
    }

    if (!rawName || /^\*+$/.test(rawName) || /^(DG\d+|N\d+|H\d+)$/i.test(rawName)) {
      skippedRows++;
      continue;
    }

    const grade = normalizeGrade(cells[nameIdx + 1] ?? '');
    const category = normalizeKategori(cells[nameIdx + 2] ?? '');
    const gender = normalizeGender(cells[nameIdx + 3] ?? '');

    unitsSeen.add(currentUnit);
    members.push({
      id: baseId + members.length,
      year: targetYear,
      name: rawName,
      unit: currentUnit,
      role:
        currentUnit === 'Pentadbir'
          ? 'Pentadbir'
          : inferCategoryType(currentUnit, grade) === 'AKP & PPM'
            ? currentUnit
            : 'Guru Akademik',
      grade,
      category,
      gender,
      categoryType: inferCategoryType(currentUnit, grade),
    });
  }

  return {members, skippedRows, detectedUnits: unitsSeen.size};
}

function parseVerticalWordTable(
  rawLines: string[],
  targetYear: '2025' | '2026' | '2027'
): ParsedBulkResult {
  const tokens: string[] = [];
  for (const line of rawLines) {
    const trimmed = line.replace(/\r/g, '').trim();
    if (line.startsWith('\t') || trimmed.length > 0) {
      tokens.push(trimmed);
    }
  }

  let currentUnit: StaffUnit = 'Sesi Pagi Perdana';
  let skippedRows = 0;
  const unitsSeen = new Set<StaffUnit>();
  const members: StaffMember[] = [];
  const baseId = Date.now();

  let i = 0;
  while (i < tokens.length) {
    const tok = tokens[i].toUpperCase();
    if (normalizeUnitHeading(tok) || /^\d+$/.test(tok)) break;
    skippedRows++;
    i++;
  }

  while (i < tokens.length && members.length < 500) {
    const tok = tokens[i];
    const upper = tok.toUpperCase();

    if (
      upper === 'GRED' ||
      upper === 'BILANGAN GURU' ||
      upper.startsWith('JUMLAH STAFF') ||
      upper === 'STAF MUSLIM' ||
      (upper === 'BIL' && tokens[i + 1]?.toUpperCase() === 'GRED')
    ) {
      break;
    }

    const unitHit = normalizeUnitHeading(upper);
    if (unitHit) {
      currentUnit = unitHit;
      i++;
      continue;
    }

    if (/^\d+\.?$/.test(tok)) {
      const name = (tokens[i + 1] ?? '').trim().slice(0, 140);
      const c2 = (tokens[i + 2] ?? '').trim();
      const c3 = (tokens[i + 3] ?? '').trim();
      const c4 = (tokens[i + 4] ?? '').trim();

      if (!name || /^\d+\.?$/.test(name) || normalizeUnitHeading(name)) {
        skippedRows++;
        i += name ? 1 : 2;
        continue;
      }

      if (/^(DG\d+|N\d+|H\d+)$/i.test(name)) break;

      let cursor = i + 2;
      let grade = '';
      let category = '';
      let gender: 'Lelaki' | 'Perempuan' = 'Perempuan';

      if (cursor < tokens.length && !/^\d+\.?$/.test(c2) && !normalizeUnitHeading(c2)) {
        grade = normalizeGrade(c2);
        cursor++;
        if (cursor < tokens.length && !/^\d+\.?$/.test(c3) && !normalizeUnitHeading(c3)) {
          category = normalizeKategori(c3);
          cursor++;
          if (cursor < tokens.length && !/^\d+\.?$/.test(c4) && !normalizeUnitHeading(c4)) {
            gender = normalizeGender(c4);
            cursor++;
          }
        }
      }

      unitsSeen.add(currentUnit);
      members.push({
        id: baseId + members.length,
        year: targetYear,
        name,
        unit: currentUnit,
        role:
          currentUnit === 'Pentadbir'
            ? 'Pentadbir'
            : inferCategoryType(currentUnit, grade) === 'AKP & PPM'
              ? currentUnit
              : 'Guru Akademik',
        grade,
        category,
        gender,
        categoryType: inferCategoryType(currentUnit, grade),
      });
      i = cursor;
      continue;
    }

    skippedRows++;
    i++;
  }

  return {members, skippedRows, detectedUnits: unitsSeen.size};
}

function escapeCsvCell(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  if (safe.includes(',') || safe.includes('"') || safe.includes('\n')) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function buildCsvExport(staff: StaffMember[]): string {
  const bom = '\uFEFF';
  const rows: string[] = [['UNIT', 'BIL', 'NAMA GURU', 'GRED', 'KATEGORI', 'JANTINA'].join(',')];

  const ordered = sortStaffByUnit(staff);
  const unitCounter = new Map<StaffUnit, number>();

  for (const s of ordered) {
    const nextBil = (unitCounter.get(s.unit) ?? 0) + 1;
    unitCounter.set(s.unit, nextBil);
    rows.push(
      [
        UNIT_LABELS_UPPER[s.unit] ?? s.unit,
        String(nextBil),
        s.name,
        s.grade,
        s.category ?? '',
        s.gender.toUpperCase(),
      ]
        .map(escapeCsvCell)
        .join(',')
    );
  }

  return bom + rows.join('\r\n');
}

export function sortStaffByUnit(staff: StaffMember[]): StaffMember[] {
  const rank = new Map<StaffUnit, number>();
  UNIT_ORDER.forEach((u, i) => rank.set(u, i));
  return [...staff].sort((a, b) => {
    const ra = rank.get(a.unit) ?? 99;
    const rb = rank.get(b.unit) ?? 99;
    if (ra !== rb) return ra - rb;
    return a.id - b.id;
  });
}
