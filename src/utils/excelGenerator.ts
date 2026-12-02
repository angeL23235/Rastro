import ExcelJS from 'exceljs';
import type { BitacoraData } from '../types/bitacora';
import { formatPeriodLabel, parseIsoDate } from './colombiaHolidays';

const FONT_DATA: Partial<ExcelJS.Font> = {
  name: 'Calibri',
  size: 9,
  color: { argb: 'FF000000' },
};

const FONT_LABEL: Partial<ExcelJS.Font> = {
  name: 'Calibri',
  size: 9,
  bold: true,
  color: { argb: 'FF1F2937' },
};

const FONT_BANNER: Partial<ExcelJS.Font> = {
  name: 'Calibri',
  size: 10,
  bold: true,
  color: { argb: 'FFFFFFFF' },
};

const FONT_TITLE: Partial<ExcelJS.Font> = {
  name: 'Calibri',
  size: 10,
  bold: true,
  color: { argb: 'FF000000' },
};

const THIN_BORDER_SIDE: ExcelJS.Border = {
  style: 'thin',
  color: { argb: 'FF4B5563' },
};

const FULL_THIN_BORDER: Partial<ExcelJS.Borders> = {
  top: THIN_BORDER_SIDE,
  left: THIN_BORDER_SIDE,
  bottom: THIN_BORDER_SIDE,
  right: THIN_BORDER_SIDE,
};

const FILL_DARK_HEADER: ExcelJS.Fill = {
  type: 'pattern',
  pattern: 'solid',
  fgColor: { argb: 'FF1F2937' },
};

const FILL_SECTION_BANNER: ExcelJS.Fill = {
  type: 'pattern',
  pattern: 'solid',
  fgColor: { argb: 'FF595959' },
};

const FILL_SUBLABEL: ExcelJS.Fill = {
  type: 'pattern',
  pattern: 'solid',
  fgColor: { argb: 'FFF3F4F6' },
};

const FILL_WHITE: ExcelJS.Fill = {
  type: 'pattern',
  pattern: 'solid',
  fgColor: { argb: 'FFFFFFFF' },
};

function applyRangeBorder(
  sheet: ExcelJS.Worksheet,
  startRow: number,
  endRow: number,
  startCol: number,
  endCol: number
): void {
  for (let r = startRow; r <= endRow; r += 1) {
    for (let c = startCol; c <= endCol; c += 1) {
      sheet.getCell(r, c).border = FULL_THIN_BORDER;
    }
  }
}

function styleBannerRow(sheet: ExcelJS.Worksheet, rowNumber: number, text: string, fill = FILL_SECTION_BANNER): void {
  sheet.mergeCells(`B${rowNumber}:I${rowNumber}`);
  const cell = sheet.getCell(`B${rowNumber}`);
  cell.value = text;
  cell.font = FONT_BANNER;
  cell.fill = fill;
  cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
  sheet.getRow(rowNumber).height = 20;
  applyRangeBorder(sheet, rowNumber, rowNumber, 2, 9);
}

function styleMergedCell(
  sheet: ExcelJS.Worksheet,
  range: string,
  value: ExcelJS.CellValue,
  options: {
    font?: Partial<ExcelJS.Font>;
    fill?: ExcelJS.Fill;
    horizontal?: ExcelJS.Alignment['horizontal'];
    vertical?: ExcelJS.Alignment['vertical'];
    numFmt?: string;
    border?: boolean;
  } = {}
): ExcelJS.Cell {
  if (range.includes(':')) {
    sheet.mergeCells(range);
  }
  const topLeft = range.split(':')[0];
  const cell = sheet.getCell(topLeft);
  cell.value = value;
  cell.font = options.font ?? FONT_DATA;
  if (options.fill) cell.fill = options.fill;
  cell.alignment = {
    horizontal: options.horizontal ?? 'left',
    vertical: options.vertical ?? 'middle',
    wrapText: true,
  };
  if (options.numFmt) cell.numFmt = options.numFmt;

  if (options.border !== false) {
    const [startRef, endRef] = range.includes(':') ? range.split(':') : [range, range];
    const startCell = sheet.getCell(startRef);
    const endCell = sheet.getCell(endRef);
    applyRangeBorder(
      sheet,
      Number(startCell.row),
      Number(endCell.row),
      Number(startCell.col),
      Number(endCell.col)
    );
  }
  return cell;
}

function estimateRowHeight(texts: string[], minHeight = 24, charsPerLine = 42): number {
  let maxLines = 1;
  for (const text of texts) {
    if (!text) continue;
    const paragraphs = text.split('\n');
    let lines = 0;
    for (const p of paragraphs) {
      lines += Math.max(1, Math.ceil(p.length / charsPerLine));
    }
    if (lines > maxLines) maxLines = lines;
  }
  return Math.max(minHeight, maxLines * 14 + 8);
}

function toExcelDate(isoDate: string): Date | string {
  const parsed = parseIsoDate(isoDate);
  if (!parsed) return '';
  return new Date(Date.UTC(parsed.getFullYear(), parsed.getMonth(), parsed.getDate()));
}

async function fetchPublicImageBase64(path: string): Promise<string | null> {
  try {
    const response = await fetch(path);
    if (!response.ok) return null;
    const blob = await response.blob();
    return await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(String(reader.result));
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

function getImageExtensionFromDataUrl(dataUrl: string): 'png' | 'jpeg' {
  if (dataUrl.startsWith('data:image/jpeg') || dataUrl.startsWith('data:image/jpg')) {
    return 'jpeg';
  }
  return 'png';
}

type SignatureBoxSide = 'left' | 'right';

/**
 * Places a signature image centered and enlarged inside the left (B:E) or right (H:I) signature box.
 */
function placeCenteredSignatureImage(
  workbook: ExcelJS.Workbook,
  sheet: ExcelJS.Worksheet,
  dataUrl: string,
  excelRowNumber: number,
  side: SignatureBoxSide
): void {
  const imageId = workbook.addImage({
    base64: dataUrl,
    extension: getImageExtensionFromDataUrl(dataUrl),
  });

  // 0-indexed floating anchors. Left box = B:E, right box = H:I.
  const colStart = side === 'left' ? 1.55 : 7.25;
  const rowStart = excelRowNumber - 1 + 0.1;

  sheet.addImage(imageId, {
    tl: { col: colStart, row: rowStart },
    ext: { width: side === 'left' ? 280 : 250, height: 72 },
  });
}

export async function generateBitacoraExcel(data: BitacoraData): Promise<void> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'Generador de Bitácoras SENA';
  workbook.created = new Date();

  const paddedNum = String(data.bitacoraNumber).padStart(2, '0');
  const sheet = workbook.addWorksheet(`B${paddedNum}`, {
    views: [{ showGridLines: true }],
    pageSetup: {
      paperSize: 9, // A4
      orientation: 'landscape',
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
    },
  });

  // Exact column widths matching official SENA GFPI-F-147 template
  sheet.columns = [
    { key: 'A', width: 2.5 },
    { key: 'B', width: 27.5 },
    { key: 'C', width: 17.5 },
    { key: 'D', width: 21.5 },
    { key: 'E', width: 20 },
    { key: 'F', width: 16 },
    { key: 'G', width: 16 },
    { key: 'H', width: 32 },
    { key: 'I', width: 34 },
  ];

  // === TOP HEADER (Rows 1-2): SENA Logo + Code & Version ===
  sheet.getRow(1).height = 28;
  sheet.getRow(2).height = 22;
  sheet.mergeCells('B1:H2');
  applyRangeBorder(sheet, 1, 2, 2, 8);
  styleMergedCell(sheet, 'I1', 'Código:\nGFPI-F-147', {
    font: FONT_LABEL,
    horizontal: 'center',
  });
  styleMergedCell(sheet, 'I2', 'Versión: 05', {
    font: FONT_LABEL,
    horizontal: 'center',
  });

  const senaLogoBase64 = await fetchPublicImageBase64('/sena-logo.png');
  if (senaLogoBase64) {
    const logoId = workbook.addImage({
      base64: senaLogoBase64,
      extension: 'png',
    });
    sheet.addImage(logoId, {
      tl: { col: 4.55, row: 0.12 },
      ext: { width: 58, height: 54 },
    });
  }

  // === FORMAT TITLE BLOCK (Rows 3-8) ===
  styleBannerRow(sheet, 3, 'PROCESO', FILL_DARK_HEADER);
  styleMergedCell(sheet, 'B4:I4', 'GESTIÓN DE FORMACIÓN PROFESIONAL INTEGRAL', {
    font: FONT_TITLE,
    fill: FILL_WHITE,
    horizontal: 'center',
  });
  sheet.getRow(4).height = 20;

  styleBannerRow(sheet, 5, 'NOMBRE DEL FORMATO', FILL_DARK_HEADER);
  styleMergedCell(sheet, 'B6:I6', 'FORMATO BITÁCORA DE SEGUIMIENTO ETAPA PRODUCTIVA', {
    font: FONT_TITLE,
    fill: FILL_WHITE,
    horizontal: 'center',
  });
  sheet.getRow(6).height = 20;

  styleBannerRow(sheet, 7, 'CLASIFICACIÓN DE LA INFORMACIÓN', FILL_DARK_HEADER);
  const pubMark = data.classification === 'PUBLICA' ? '☑ Pública' : '☐ Pública';
  const clasMark =
    data.classification === 'PUBLICA_CLASIFICADA'
      ? '☑ Pública Clasificada'
      : '☐ Pública Clasificada';
  const resMark =
    data.classification === 'PUBLICA_RESERVADA'
      ? '☑ Pública Reservada'
      : '☐ Pública Reservada';
  styleMergedCell(sheet, 'B8:D8', pubMark, { font: FONT_DATA, horizontal: 'center' });
  styleMergedCell(sheet, 'E8:G8', clasMark, { font: FONT_DATA, horizontal: 'center' });
  styleMergedCell(sheet, 'H8:I8', resMark, { font: FONT_DATA, horizontal: 'center' });
  sheet.getRow(8).height = 20;
  sheet.getRow(9).height = 8;

  // === BITACORA NUMBER & PERIOD (Rows 10-11) ===
  styleMergedCell(sheet, 'B10:D10', 'Bitácora N°', {
    font: FONT_LABEL,
    fill: FILL_SUBLABEL,
    horizontal: 'center',
  });
  styleMergedCell(sheet, 'E10:I10', 'Período a reportar', {
    font: FONT_LABEL,
    fill: FILL_SUBLABEL,
    horizontal: 'center',
  });
  sheet.getRow(10).height = 18;

  styleMergedCell(sheet, 'B11:D11', data.bitacoraNumber, {
    font: { ...FONT_DATA, bold: true },
    horizontal: 'center',
  });
  styleMergedCell(sheet, 'E11:I11', formatPeriodLabel(data.periodStart, data.periodEnd), {
    font: FONT_DATA,
    horizontal: 'center',
  });
  sheet.getRow(11).height = 20;
  sheet.getRow(12).height = 8;

  // === APPRENTICE DATA (Rows 13-21) ===
  styleBannerRow(sheet, 13, 'Datos del aprendiz');

  styleMergedCell(sheet, 'B14:D14', 'Nombre completo del aprendiz', { font: FONT_LABEL, fill: FILL_SUBLABEL });
  styleMergedCell(sheet, 'E14', 'Tipo de documento', { font: FONT_LABEL, fill: FILL_SUBLABEL, horizontal: 'center' });
  styleMergedCell(sheet, 'F14:G14', 'Número de identificación', { font: FONT_LABEL, fill: FILL_SUBLABEL, horizontal: 'center' });
  styleMergedCell(sheet, 'H14:I14', 'Contacto telefónico', { font: FONT_LABEL, fill: FILL_SUBLABEL, horizontal: 'center' });
  sheet.getRow(14).height = 18;

  styleMergedCell(sheet, 'B15:D15', data.apprentice.fullName, { font: FONT_DATA });
  styleMergedCell(sheet, 'E15', data.apprentice.documentType, { font: FONT_DATA, horizontal: 'center' });
  styleMergedCell(sheet, 'F15:G15', data.apprentice.documentNumber, { font: FONT_DATA, horizontal: 'center' });
  styleMergedCell(sheet, 'H15:I15', data.apprentice.phone, { font: FONT_DATA, horizontal: 'center' });
  sheet.getRow(15).height = 20;

  styleMergedCell(sheet, 'B16:D16', 'Correo electrónico institucional', { font: FONT_LABEL, fill: FILL_SUBLABEL });
  styleMergedCell(sheet, 'E16:G16', 'Correo electrónico personal', { font: FONT_LABEL, fill: FILL_SUBLABEL });
  styleMergedCell(sheet, 'H16:I16', 'Dirección de residencia', { font: FONT_LABEL, fill: FILL_SUBLABEL });
  sheet.getRow(16).height = 18;

  styleMergedCell(sheet, 'B17:D17', data.apprentice.institutionalEmail, { font: FONT_DATA });
  styleMergedCell(sheet, 'E17:G17', data.apprentice.personalEmail, { font: FONT_DATA });
  styleMergedCell(sheet, 'H17:I17', data.apprentice.address, { font: FONT_DATA });
  sheet.getRow(17).height = 20;

  styleMergedCell(sheet, 'B18:D18', 'Número de grupo', { font: FONT_LABEL, fill: FILL_SUBLABEL });
  styleMergedCell(sheet, 'E18:G18', 'Modalidad de formación', { font: FONT_LABEL, fill: FILL_SUBLABEL, horizontal: 'center' });
  styleMergedCell(sheet, 'H18:I18', 'Programa de formación', { font: FONT_LABEL, fill: FILL_SUBLABEL });
  sheet.getRow(18).height = 18;

  styleMergedCell(sheet, 'B19:D19', data.apprentice.groupNumber, { font: FONT_DATA });
  styleMergedCell(sheet, 'E19:G19', data.apprentice.trainingModality, { font: FONT_DATA, horizontal: 'center' });
  styleMergedCell(sheet, 'H19:I19', data.apprentice.trainingProgram, { font: FONT_DATA });
  sheet.getRow(19).height = 22;

  styleMergedCell(sheet, 'B20:D20', 'Modalidad de ejecución de la etapa productiva (presencial o virtual)', { font: FONT_LABEL, fill: FILL_SUBLABEL });
  styleMergedCell(sheet, 'E20:G20', '¿Realiza la etapa productiva con una entidad u organización en el exterior? (si o no)', { font: FONT_LABEL, fill: FILL_SUBLABEL, horizontal: 'center' });
  styleMergedCell(sheet, 'H20:I20', 'País donde realiza la etapa productiva', { font: FONT_LABEL, fill: FILL_SUBLABEL, horizontal: 'center' });
  sheet.getRow(20).height = 26;

  styleMergedCell(sheet, 'B21:D21', data.apprentice.stageModality, { font: FONT_DATA, horizontal: 'center' });
  styleMergedCell(sheet, 'E21:G21', data.apprentice.isAbroad, { font: FONT_DATA, horizontal: 'center' });
  styleMergedCell(sheet, 'H21:I21', data.apprentice.country, { font: FONT_DATA, horizontal: 'center' });
  sheet.getRow(21).height = 20;
  sheet.getRow(22).height = 8;

  // === COMPANY DATA (Rows 23-25) ===
  styleBannerRow(sheet, 23, 'Datos del ente co-formador');
  styleMergedCell(sheet, 'B24:E24', 'Nombre de la entidad, empresa, institución u organización donde está realizando la etapa productiva', { font: FONT_LABEL, fill: FILL_SUBLABEL });
  styleMergedCell(sheet, 'F24:G24', 'NIT', { font: FONT_LABEL, fill: FILL_SUBLABEL, horizontal: 'center' });
  styleMergedCell(sheet, 'H24:I24', 'Dirección de la entidad, empresa, institución u organización', { font: FONT_LABEL, fill: FILL_SUBLABEL });
  sheet.getRow(24).height = 24;

  styleMergedCell(sheet, 'B25:E25', data.company.name, { font: FONT_DATA });
  styleMergedCell(sheet, 'F25:G25', data.company.nit, { font: FONT_DATA, horizontal: 'center' });
  styleMergedCell(sheet, 'H25:I25', data.company.address, { font: FONT_DATA });
  sheet.getRow(25).height = 22;
  sheet.getRow(26).height = 8;

  // === SUPERVISOR DATA (Rows 27-29) ===
  styleBannerRow(sheet, 27, 'Datos de la persona encargada del proceso formativo del aprendiz en la entidad co-formadora');
  styleMergedCell(sheet, 'B28:D28', 'Nombre completo del ente co-formador (Jefe inmediato/Supervisor)', { font: FONT_LABEL, fill: FILL_SUBLABEL });
  styleMergedCell(sheet, 'E28:F28', 'Cargo del ente co-formador', { font: FONT_LABEL, fill: FILL_SUBLABEL });
  styleMergedCell(sheet, 'G28', 'Contacto telefónico del ente co-formador', { font: FONT_LABEL, fill: FILL_SUBLABEL, horizontal: 'center' });
  styleMergedCell(sheet, 'H28:I28', 'Correo electrónico del ente co-formador', { font: FONT_LABEL, fill: FILL_SUBLABEL });
  sheet.getRow(28).height = 24;

  styleMergedCell(sheet, 'B29:D29', data.supervisor.fullName, { font: FONT_DATA });
  styleMergedCell(sheet, 'E29:F29', data.supervisor.role, { font: FONT_DATA });
  styleMergedCell(sheet, 'G29', data.supervisor.phone, { font: FONT_DATA, horizontal: 'center' });
  styleMergedCell(sheet, 'H29:I29', data.supervisor.email, { font: FONT_DATA });
  sheet.getRow(29).height = 20;
  sheet.getRow(30).height = 8;

  // === INSTRUCTOR DATA (Rows 31-33) ===
  styleBannerRow(sheet, 31, 'Datos del instructor de seguimiento');
  styleMergedCell(sheet, 'B32:F32', 'Nombre completo del instructor de seguimiento', { font: FONT_LABEL, fill: FILL_SUBLABEL });
  styleMergedCell(sheet, 'G32:I32', 'Correo electrónico del instructor de seguimiento', { font: FONT_LABEL, fill: FILL_SUBLABEL });
  sheet.getRow(32).height = 18;

  styleMergedCell(sheet, 'B33:F33', data.instructor.fullName, { font: FONT_DATA });
  styleMergedCell(sheet, 'G33:I33', data.instructor.email, { font: FONT_DATA });
  sheet.getRow(33).height = 20;
  sheet.getRow(34).height = 8;

  // === PRODUCTIVE STAGE ALTERNATIVE (Rows 35-39) ===
  styleBannerRow(sheet, 35, 'Seleccione con una "X" la alternativa de etapa productiva que está realizando');
  styleMergedCell(sheet, 'B36:C36', 'Alternativa de etapa productiva', { font: FONT_LABEL, fill: FILL_SUBLABEL, horizontal: 'center' });
  styleMergedCell(sheet, 'D36:E36', 'Marque con una X', { font: FONT_LABEL, fill: FILL_SUBLABEL, horizontal: 'center' });
  styleMergedCell(sheet, 'F36:G36', 'Alternativa de etapa productiva', { font: FONT_LABEL, fill: FILL_SUBLABEL, horizontal: 'center' });
  styleMergedCell(sheet, 'H36:I36', 'Marque con una X', { font: FONT_LABEL, fill: FILL_SUBLABEL, horizontal: 'center' });
  sheet.getRow(36).height = 18;

  styleMergedCell(sheet, 'B37:C37', 'Contrato de aprendizaje', { font: FONT_DATA });
  styleMergedCell(sheet, 'D37:E37', data.alternative === 'CONTRATO_APRENDIZAJE' ? 'X' : '', { font: { ...FONT_DATA, bold: true }, horizontal: 'center' });
  styleMergedCell(sheet, 'F37:G37', 'Monitoría', { font: FONT_DATA });
  styleMergedCell(sheet, 'H37:I37', data.alternative === 'MONITORIA' ? 'X' : '', { font: { ...FONT_DATA, bold: true }, horizontal: 'center' });
  sheet.getRow(37).height = 20;

  styleMergedCell(sheet, 'B38:C38', 'Contrato de vínculo formativo', { font: FONT_DATA });
  styleMergedCell(sheet, 'D38:E38', data.alternative === 'CONTRATO_VINCULO_FORMATIVO' ? 'X' : '', { font: { ...FONT_DATA, bold: true }, horizontal: 'center' });
  styleMergedCell(sheet, 'F38:G38', 'Proyecto productivo', { font: FONT_DATA });
  styleMergedCell(sheet, 'H38:I38', data.alternative === 'PROYECTO_PRODUCTIVO' ? 'X' : '', { font: { ...FONT_DATA, bold: true }, horizontal: 'center' });
  sheet.getRow(38).height = 20;

  styleMergedCell(sheet, 'B39:E39', '', { font: FONT_DATA });
  styleMergedCell(sheet, 'F39:G39', 'Vínculo laboral', { font: FONT_DATA });
  styleMergedCell(sheet, 'H39:I39', data.alternative === 'VINCULO_LABORAL' ? 'X' : '', { font: { ...FONT_DATA, bold: true }, horizontal: 'center' });
  sheet.getRow(39).height = 20;
  sheet.getRow(40).height = 8;

  // === ACTIVITIES TABLE (Starts Row 41) ===
  styleBannerRow(sheet, 41, 'Descripción de las actividades realizadas');
  styleMergedCell(sheet, 'B42:C43', 'Descripción de la actividad\n(Ingrese cuantas filas sean necesarias)', {
    font: FONT_BANNER,
    fill: FILL_SECTION_BANNER,
    horizontal: 'center',
  });
  styleMergedCell(sheet, 'D42:E43', 'Competencias del programa de formación aplicadas en el desarrollo de la actividad', {
    font: FONT_BANNER,
    fill: FILL_SECTION_BANNER,
    horizontal: 'center',
  });
  styleMergedCell(sheet, 'F42:F43', 'Fecha de inicio\n(dd/mm/aaaa)', {
    font: FONT_BANNER,
    fill: FILL_SECTION_BANNER,
    horizontal: 'center',
  });
  styleMergedCell(sheet, 'G42:G43', 'Fecha de fin\n(dd/mm/aaaa)', {
    font: FONT_BANNER,
    fill: FILL_SECTION_BANNER,
    horizontal: 'center',
  });
  styleMergedCell(sheet, 'H42:H43', 'Evidencia de cumplimiento\n(Indique si corresponde a un documento, proceso, producto, entregable u otro)', {
    font: FONT_BANNER,
    fill: FILL_SECTION_BANNER,
    horizontal: 'center',
  });
  styleMergedCell(sheet, 'I42:I43', 'Observaciones, inasistencias, dificultades presentadas, y/o comentarios realizados por el aprendiz y/o jefe inmediato', {
    font: FONT_BANNER,
    fill: FILL_SECTION_BANNER,
    horizontal: 'center',
  });
  sheet.getRow(42).height = 22;
  sheet.getRow(43).height = 24;

  let currentRow = 44;
  const activitiesToWrite = data.activities.length > 0 ? data.activities : [
    {
      id: 'empty',
      description: '',
      competency: '',
      startDate: '',
      endDate: '',
      evidence: '',
      observations: '',
    },
  ];

  for (const act of activitiesToWrite) {
    styleMergedCell(sheet, `B${currentRow}:C${currentRow}`, act.description, {
      font: FONT_DATA,
      horizontal: 'left',
    });
    styleMergedCell(sheet, `D${currentRow}:E${currentRow}`, act.competency, {
      font: FONT_DATA,
      horizontal: 'left',
    });
    styleMergedCell(sheet, `F${currentRow}`, toExcelDate(act.startDate), {
      font: FONT_DATA,
      horizontal: 'center',
      numFmt: 'dd/mm/yyyy',
    });
    styleMergedCell(sheet, `G${currentRow}`, toExcelDate(act.endDate), {
      font: FONT_DATA,
      horizontal: 'center',
      numFmt: 'dd/mm/yyyy',
    });
    styleMergedCell(sheet, `H${currentRow}`, act.evidence, {
      font: FONT_DATA,
      horizontal: 'left',
    });
    styleMergedCell(sheet, `I${currentRow}`, act.observations, {
      font: FONT_DATA,
      horizontal: 'left',
    });
    sheet.getRow(currentRow).height = estimateRowHeight(
      [act.description, act.competency, act.evidence, act.observations],
      30,
      36
    );
    currentRow += 1;
  }

  // Blank spacer row
  sheet.getRow(currentRow).height = 10;
  currentRow += 1;

  // === ARL SECTION (Decreto 055 de 2015) ===
  styleBannerRow(sheet, currentRow, 'Información afiliación a la ARL');
  currentRow += 1;

  styleMergedCell(
    sheet,
    `B${currentRow}:I${currentRow}`,
    'Decreto 055 de 2015, por el cual se reglamenta la afiliación de estudiantes al Sistema General de Riesgos Laborales y se dictan otras disposiciones.',
    { font: { ...FONT_DATA, italic: true }, fill: FILL_SUBLABEL, horizontal: 'center' }
  );
  sheet.getRow(currentRow).height = 20;
  currentRow += 1;

  styleMergedCell(
    sheet,
    `B${currentRow}:I${currentRow}`,
    'Este espacio debe ser siempre diligenciado. Artículo 11. Obligaciones de la institución de educación: 1. Revisar periódicamente que el estudiante en práctica desarrolle labores relacionadas exclusivamente con su programa de formación. 2. Verificar que el espacio de práctica cuente con los elementos de protección personal apropiados según el riesgo ocupacional.',
    { font: { name: 'Calibri', size: 8, color: { argb: 'FF374151' } }, horizontal: 'left' }
  );
  sheet.getRow(currentRow).height = 34;
  currentRow += 1;

  const arlHeaderRow = currentRow;
  styleMergedCell(sheet, `B${arlHeaderRow}`, '¿El aprendiz se encuentra afiliado a la ARL?', {
    font: FONT_LABEL,
    fill: FILL_SUBLABEL,
    horizontal: 'center',
  });
  styleMergedCell(sheet, `C${arlHeaderRow}:D${arlHeaderRow}`, 'Indique el nivel de riesgo actual', {
    font: FONT_LABEL,
    fill: FILL_SUBLABEL,
    horizontal: 'center',
  });
  styleMergedCell(
    sheet,
    `E${arlHeaderRow}:G${arlHeaderRow}`,
    '¿El nivel de riesgo de la ARL corresponde a las actividades que desarrolla el aprendiz en la empresa? (SI / NO)',
    { font: FONT_LABEL, fill: FILL_SUBLABEL, horizontal: 'center' }
  );
  styleMergedCell(
    sheet,
    `H${arlHeaderRow}:I${arlHeaderRow}`,
    '¿El aprendiz cuenta con los elementos de protección personal (EPP), requeridos para desarrollar su etapa productiva? (SI / NO / NA)',
    { font: FONT_LABEL, fill: FILL_SUBLABEL, horizontal: 'center' }
  );
  sheet.getRow(arlHeaderRow).height = 32;
  currentRow += 1;

  const arlValueRow = currentRow;
  const eppCellText =
    data.arl.hasEpp === 'SI'
      ? 'SI'
      : data.arl.eppJustification.trim()
        ? `${data.arl.hasEpp} - ${data.arl.eppJustification.trim()}`
        : data.arl.hasEpp;

  styleMergedCell(sheet, `B${arlValueRow}`, data.arl.isAffiliated, {
    font: FONT_DATA,
    horizontal: 'center',
  });
  styleMergedCell(sheet, `C${arlValueRow}:D${arlValueRow}`, data.arl.riskLevel, {
    font: FONT_DATA,
    horizontal: 'center',
  });
  styleMergedCell(sheet, `E${arlValueRow}:G${arlValueRow}`, data.arl.matchesActivities, {
    font: FONT_DATA,
    horizontal: 'center',
  });
  styleMergedCell(sheet, `H${arlValueRow}:I${arlValueRow}`, eppCellText, {
    font: FONT_DATA,
    horizontal: 'center',
  });
  sheet.getRow(arlValueRow).height = estimateRowHeight([eppCellText], 24, 45);
  currentRow += 1;

  sheet.getRow(currentRow).height = 10;
  currentRow += 1;

  // === REMINDER & SIGNATURES ===
  styleMergedCell(
    sheet,
    `B${currentRow}:I${currentRow}`,
    'Aprendiz: recuerde diligenciar completamente el formato de bitácora y entregarlo o cargarlo al espacio asignado para este.',
    { font: { ...FONT_LABEL, italic: true }, fill: FILL_SUBLABEL, horizontal: 'center' }
  );
  sheet.getRow(currentRow).height = 20;
  currentRow += 1;

  // Signature Row 1: Apprentice Signature + Delivery Date
  // If a signature image exists, hide the plain-text name and only show the image.
  const hasApprenticeSignature = Boolean(data.signatures.apprenticeSignatureDataUrl);
  const sigRow1 = currentRow;
  sheet.getRow(currentRow).height = hasApprenticeSignature ? 78 : 38;
  styleMergedCell(
    sheet,
    `B${currentRow}:E${currentRow}`,
    hasApprenticeSignature ? '' : data.signatures.apprenticeName,
    {
      font: FONT_DATA,
      horizontal: 'center',
      vertical: 'middle',
    }
  );
  styleMergedCell(sheet, `F${currentRow}:G${currentRow}`, '', { font: FONT_DATA, border: false });
  styleMergedCell(sheet, `H${currentRow}:I${currentRow}`, toExcelDate(data.signatures.deliveryDate), {
    font: FONT_DATA,
    horizontal: 'center',
    vertical: 'middle',
    numFmt: 'dd/mm/yyyy',
  });

  if (data.signatures.apprenticeSignatureDataUrl) {
    placeCenteredSignatureImage(
      workbook,
      sheet,
      data.signatures.apprenticeSignatureDataUrl,
      sigRow1,
      'left'
    );
  }
  currentRow += 1;

  styleMergedCell(sheet, `B${currentRow}:E${currentRow}`, 'Firma del aprendiz', {
    font: FONT_LABEL,
    fill: FILL_SUBLABEL,
    horizontal: 'center',
  });
  styleMergedCell(sheet, `H${currentRow}:I${currentRow}`, 'Fecha entrega bitácora', {
    font: FONT_LABEL,
    fill: FILL_SUBLABEL,
    horizontal: 'center',
  });
  sheet.getRow(currentRow).height = 18;
  currentRow += 1;

  sheet.getRow(currentRow).height = 8;
  currentRow += 1;

  // Signature Row 2: Instructor Signature + Co-formador Signature
  const hasInstructorSignature = Boolean(data.signatures.instructorSignatureDataUrl);
  const hasSupervisorSignature = Boolean(data.signatures.supervisorSignatureDataUrl);
  const sigRow2 = currentRow;
  sheet.getRow(currentRow).height =
    hasInstructorSignature || hasSupervisorSignature ? 78 : 38;
  styleMergedCell(
    sheet,
    `B${currentRow}:E${currentRow}`,
    hasInstructorSignature ? '' : data.signatures.instructorName,
    {
      font: FONT_DATA,
      horizontal: 'center',
      vertical: 'middle',
    }
  );
  styleMergedCell(
    sheet,
    `H${currentRow}:I${currentRow}`,
    hasSupervisorSignature ? '' : data.signatures.supervisorName,
    {
      font: FONT_DATA,
      horizontal: 'center',
      vertical: 'middle',
    }
  );

  if (data.signatures.instructorSignatureDataUrl) {
    placeCenteredSignatureImage(
      workbook,
      sheet,
      data.signatures.instructorSignatureDataUrl,
      sigRow2,
      'left'
    );
  }
  if (data.signatures.supervisorSignatureDataUrl) {
    placeCenteredSignatureImage(
      workbook,
      sheet,
      data.signatures.supervisorSignatureDataUrl,
      sigRow2,
      'right'
    );
  }
  currentRow += 1;

  styleMergedCell(sheet, `B${currentRow}:E${currentRow}`, 'Firma del instructor de seguimiento', {
    font: FONT_LABEL,
    fill: FILL_SUBLABEL,
    horizontal: 'center',
  });
  styleMergedCell(sheet, `H${currentRow}:I${currentRow}`, 'Firma del ente co-formador', {
    font: FONT_LABEL,
    fill: FILL_SUBLABEL,
    horizontal: 'center',
  });
  sheet.getRow(currentRow).height = 18;
  currentRow += 1;

  sheet.getRow(currentRow).height = 10;
  currentRow += 1;

  // === DATA PRIVACY NOTE & ANNEX ===
  styleMergedCell(
    sheet,
    `B${currentRow}:I${currentRow}`,
    'Nota: Con el diligenciamiento de este formato autorizo al SENA para la recolección y tratamiento de mis datos personales, conforme a la política de datos personales de la entidad GOR-POL-006. Entiendo que los datos serán objeto de recolección, almacenamiento, uso, circulación, supresión, transferencia, transmisión, cesión y todo el tratamiento, realizados por el SENA.',
    { font: { name: 'Calibri', size: 8, color: { argb: 'FF374151' } }, horizontal: 'left' }
  );
  sheet.getRow(currentRow).height = 30;
  currentRow += 2;

  styleMergedCell(
    sheet,
    `B${currentRow}:I${currentRow}`,
    'Anexo: Es opcional relacionar evidencia fotográfica de las actividades desarrolladas (No aplica documentos de la empresa u otros aspectos sensibles).',
    { font: { name: 'Calibri', size: 8, italic: true, color: { argb: 'FF4B5563' } }, horizontal: 'center' }
  );
  sheet.getRow(currentRow).height = 20;

  // Trigger download in browser
  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const safeName = data.apprentice.fullName
    ? `_${data.apprentice.fullName.replace(/[^A-Z0-9]+/gi, '_').slice(0, 28)}`
    : '';
  link.href = url;
  link.download = `BITACORA-${paddedNum}${safeName}.xlsx`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
