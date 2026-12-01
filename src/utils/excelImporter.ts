import ExcelJS from 'exceljs';
import { createActivityId, createEmptyBitacora, DEFAULT_COMPETENCIES } from '../constants/defaults';
import type {
  ActivityItem,
  BitacoraData,
  EppOption,
  ProductiveStageAlternative,
  YesNoOption,
} from '../types/bitacora';
import { getNextQuincenaPeriod, toIsoDate } from './colombiaHolidays';
import { capitalizeFirst, toUpperSpanish } from './text';

function cellToString(cell: ExcelJS.Cell | undefined): string {
  if (!cell || cell.value === null || cell.value === undefined) return '';
  const val = cell.value;
  if (typeof val === 'string') return val.trim();
  if (typeof val === 'number') return String(val).trim();
  if (val instanceof Date) return toIsoDate(val);
  if (typeof val === 'object') {
    if ('richText' in val && Array.isArray(val.richText)) {
      return val.richText.map((part) => part.text).join('').trim();
    }
    if ('text' in val && typeof val.text === 'string') {
      return val.text.trim();
    }
    if ('result' in val && val.result !== undefined && val.result !== null) {
      return String(val.result).trim();
    }
  }
  return '';
}

function cellToIsoDate(cell: ExcelJS.Cell | undefined): string {
  if (!cell || cell.value === null || cell.value === undefined) return '';
  const val = cell.value;
  if (val instanceof Date) {
    // ExcelJS dates are often UTC midnight
    const d = new Date(val.getUTCFullYear(), val.getUTCMonth(), val.getUTCDate());
    return toIsoDate(d);
  }
  if (typeof val === 'number' && val > 20000 && val < 80000) {
    // Excel serial date (epoch 1899-12-30)
    const epoch = Date.UTC(1899, 11, 30);
    const d = new Date(epoch + Math.round(val) * 86400000);
    return toIsoDate(new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  }
  if (typeof val === 'string') {
    const match = val.trim().match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})$/);
    if (match) {
      const day = Number(match[1]);
      const month = Number(match[2]);
      let year = Number(match[3]);
      if (year < 100) year += 2000;
      return toIsoDate(new Date(year, month - 1, day));
    }
    if (/^\d{4}-\d{2}-\d{2}$/.test(val.trim())) return val.trim();
  }
  return '';
}

function parsePeriodRange(label: string): { start: string; end: string } | null {
  const matches = Array.from(label.matchAll(/(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})/g));
  if (matches.length < 2) return null;
  const toIso = (m: RegExpMatchArray) => {
    const day = Number(m[1]);
    const month = Number(m[2]);
    let year = Number(m[3]);
    if (year < 100) year += 2000;
    return toIsoDate(new Date(year, month - 1, day));
  };
  return { start: toIso(matches[0]), end: toIso(matches[1]) };
}

function detectAlternative(sheet: ExcelJS.Worksheet): ProductiveStageAlternative {
  const isMarked = (ref: string) => /^x$/i.test(cellToString(sheet.getCell(ref)));

  // Official SENA template positions + our generated template positions
  if (isMarked('C37') || isMarked('D37')) return 'CONTRATO_APRENDIZAJE';
  if (isMarked('C41') || isMarked('D38')) return 'CONTRATO_VINCULO_FORMATIVO';
  if (isMarked('H37')) return 'MONITORIA';
  if (isMarked('H39') || isMarked('H38')) return 'PROYECTO_PRODUCTIVO';
  if (isMarked('H41') || isMarked('H39')) return 'VINCULO_LABORAL';
  return 'CONTRATO_APRENDIZAJE';
}

function parseYesNo(raw: string, fallback: YesNoOption = 'SI'): YesNoOption {
  const upper = raw.trim().toLocaleUpperCase('es-CO');
  if (upper.startsWith('NO')) return 'NO';
  if (upper.startsWith('SI') || upper.startsWith('SÍ')) return 'SI';
  return fallback;
}

function parseEpp(raw: string): { hasEpp: EppOption; justification: string } {
  const trimmed = raw.trim();
  const upper = trimmed.toLocaleUpperCase('es-CO');
  if (upper.startsWith('SI') || upper.startsWith('SÍ')) {
    return { hasEpp: 'SI', justification: '' };
  }
  if (upper.startsWith('NA') || upper.startsWith('N/A') || upper.includes('NO APLICA')) {
    const extra = trimmed.replace(/^(NA|N\/A|NO APLICA)\s*[-:–]?\s*/i, '').trim();
    return { hasEpp: 'NA', justification: extra };
  }
  if (upper.startsWith('NO')) {
    const extra = trimmed.replace(/^NO\s*[-:–]?\s*/i, '').trim();
    return { hasEpp: 'NO', justification: extra };
  }
  return { hasEpp: 'SI', justification: '' };
}

export interface ImportedBitacoraResult {
  bitacora: BitacoraData;
  sourceNumber: number;
  importedActivitiesCount: number;
}

/**
 * Reads an existing SENA GFPI-F-147 Excel bitácora and extracts all reusable profile fields
 * (apprentice, company, supervisor, instructor, alternative, ARL, competencies, and optionally activities).
 */
export async function importBitacoraFromExcel(
  file: File,
  options: { advanceToNextQuincena: boolean }
): Promise<ImportedBitacoraResult> {
  const arrayBuffer = await file.arrayBuffer();
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(arrayBuffer);

  const sheet = workbook.worksheets[0];
  if (!sheet) {
    throw new Error('El archivo Excel no contiene hojas válidas.');
  }

  const base = createEmptyBitacora();
  const rawNumber = parseInt(cellToString(sheet.getCell('B11')), 10);
  const sourceNumber = Number.isFinite(rawNumber) && rawNumber > 0 ? rawNumber : 1;

  const periodText = cellToString(sheet.getCell('E11'));
  const parsedPeriod = parsePeriodRange(periodText);

  let periodStart = parsedPeriod?.start || base.periodStart;
  let periodEnd = parsedPeriod?.end || base.periodEnd;
  let bitacoraNumber = sourceNumber;

  if (options.advanceToNextQuincena) {
    bitacoraNumber = Math.min(24, sourceNumber + 1);
    if (parsedPeriod?.end) {
      const next = getNextQuincenaPeriod(parsedPeriod.end);
      periodStart = next.periodStart;
      periodEnd = next.periodEnd;
    }
  }

  const apprenticeName = toUpperSpanish(cellToString(sheet.getCell('B15')));
  const companyName = toUpperSpanish(cellToString(sheet.getCell('B25')));
  const supervisorName = toUpperSpanish(cellToString(sheet.getCell('B29')));
  const instructorName = toUpperSpanish(cellToString(sheet.getCell('B33')));

  // Find ARL header row and activities region dynamically
  let activitiesStartRow = 0;
  let arlSectionRow = 0;
  let arlQuestionRow = 0;

  sheet.eachRow({ includeEmpty: false }, (row, rowNumber) => {
    const bVal = cellToString(row.getCell(2)).toLocaleLowerCase('es-CO');
    if (!activitiesStartRow && bVal.includes('descripción de la actividad')) {
      activitiesStartRow = rowNumber + 2;
    }
    if (!arlSectionRow && bVal.includes('información afiliación a la arl')) {
      arlSectionRow = rowNumber;
    }
    if (!arlQuestionRow && bVal.includes('afiliado a la arl')) {
      arlQuestionRow = rowNumber;
    }
  });

  // Extract competencies from hidden reference rows if present + default catalog
  const competenciesSet = new Set<string>(DEFAULT_COMPETENCIES);
  const importedActivities: ActivityItem[] = [];

  if (activitiesStartRow > 0) {
    const endScanRow = arlSectionRow > activitiesStartRow ? arlSectionRow - 1 : sheet.rowCount;
    for (let r = activitiesStartRow; r <= endScanRow; r += 1) {
      const row = sheet.getRow(r);
      const desc = cellToString(row.getCell(2));
      const comp = cellToString(row.getCell(4));
      const startIso = cellToIsoDate(row.getCell(6));
      const endIso = cellToIsoDate(row.getCell(7));
      const evidence = cellToString(row.getCell(8));
      const obs = cellToString(row.getCell(9));

      // Skip hidden competencies reference rows (rows 47-55 in original SENA template)
      if (row.hidden) {
        if (desc && !desc.toLocaleUpperCase('es-CO').startsWith('COMPETENCIAS')) {
          competenciesSet.add(desc);
        }
        continue;
      }

      if (comp) competenciesSet.add(comp);

      if (!options.advanceToNextQuincena && (desc || startIso || evidence)) {
        importedActivities.push({
          id: createActivityId(),
          description: capitalizeFirst(desc),
          competency: comp || DEFAULT_COMPETENCIES[0],
          startDate: startIso || periodStart,
          endDate: endIso || startIso || periodStart,
          evidence: capitalizeFirst(evidence),
          observations: capitalizeFirst(obs),
        });
      }
    }
  }

  // Extract ARL info from the row right below the ARL question row
  let arl = { ...base.arl };
  if (arlQuestionRow > 0) {
    const valRow = sheet.getRow(arlQuestionRow + 1);
    const affiliatedRaw = cellToString(valRow.getCell(2));
    const riskRaw = cellToString(valRow.getCell(3));
    const matchesRaw =
      cellToString(valRow.getCell(5)) || cellToString(valRow.getCell(7));
    const eppRaw =
      cellToString(valRow.getCell(8)) || cellToString(valRow.getCell(9));

    const cleanRisk =
      riskRaw && !/nivel\s*1\s*al\s*5/i.test(riskRaw) ? riskRaw : 'Nivel 1';
    const eppParsed = parseEpp(eppRaw);

    arl = {
      isAffiliated: parseYesNo(affiliatedRaw, 'SI'),
      riskLevel: cleanRisk,
      matchesActivities: parseYesNo(matchesRaw, 'SI'),
      hasEpp: eppParsed.hasEpp,
      eppJustification: eppParsed.justification,
    };
  }

  const bitacora: BitacoraData = {
    ...base,
    bitacoraNumber,
    periodStart,
    periodEnd,
    apprentice: {
      fullName: apprenticeName,
      documentType: toUpperSpanish(cellToString(sheet.getCell('E15')) || 'C.C'),
      documentNumber: cellToString(sheet.getCell('F15')),
      phone: cellToString(sheet.getCell('H15')),
      institutionalEmail: cellToString(sheet.getCell('B17')),
      personalEmail: cellToString(sheet.getCell('E17')),
      address: cellToString(sheet.getCell('H17')),
      groupNumber: cellToString(sheet.getCell('B19')),
      trainingModality: toUpperSpanish(cellToString(sheet.getCell('E19')) || 'PRESENCIAL'),
      trainingProgram: toUpperSpanish(cellToString(sheet.getCell('H19'))),
      stageModality: toUpperSpanish(cellToString(sheet.getCell('B21')) || 'PRESENCIAL'),
      isAbroad: parseYesNo(cellToString(sheet.getCell('E21')), 'NO'),
      country: toUpperSpanish(cellToString(sheet.getCell('H21')) || 'COLOMBIA'),
    },
    company: {
      name: companyName,
      nit: cellToString(sheet.getCell('F25')),
      address: cellToString(sheet.getCell('H25')),
    },
    supervisor: {
      fullName: supervisorName,
      role: cellToString(sheet.getCell('E29')),
      phone: cellToString(sheet.getCell('G29')),
      email: cellToString(sheet.getCell('H29')),
    },
    instructor: {
      fullName: instructorName,
      email: cellToString(sheet.getCell('G33')),
    },
    alternative: detectAlternative(sheet),
    competenciesCatalog: Array.from(competenciesSet),
    activities: importedActivities,
    arl,
    signatures: {
      deliveryDate: base.signatures.deliveryDate,
      apprenticeName,
      instructorName,
      supervisorName,
    },
  };

  return {
    bitacora,
    sourceNumber,
    importedActivitiesCount: importedActivities.length,
  };
}
