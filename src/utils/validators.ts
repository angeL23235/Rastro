import type { BitacoraData, ValidationIssue } from '../types/bitacora';
import { capitalizeFirst } from './text';
import {
  formatDisplayDate,
  getBusinessDaysInRange,
  getColombianHolidayName,
  getDateRangeIso,
  getWeekendWorkDays,
  parseIsoDate,
} from './colombiaHolidays';

const EMAIL_PATTERN = /^[a-z0-9._%+-]+@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/i;
const NIT_PATTERN = /^\d{6,10}(-\d)?$/;
const PERSON_NAME_PATTERN = /^[\p{L}\s'-]+$/u;
// Markup/script characters and control chars: never valid in a bitácora text field.
const UNSAFE_MARKUP_PATTERN = /[\u0000-\u001F<>{}\\]|javascript:/i;
// Leading =, +, -, @ are read as formulas when the value is exported to Excel.
const SPREADSHEET_FORMULA_PREFIX_PATTERN = /^[=+\-@]/;
const REPEATED_CHAR_PATTERN = /(.)\1{4,}/u;
const CONSONANT_RUN_PATTERN = /[bcdfghjklmnpqrstvwxyzñ]{6,}/i;

const NOUN_OPENING_PATTERNS = [
  /^(inducci[oó]n|aprendizaje|elaboraci[oó]n|observaci[oó]n|realizaci[oó]n|seguimiento|apoyo|cierre|final|diligenciamiento|procesamiento|consolidaci[oó]n|actualizaci[oó]n|registro|revisi[oó]n|generaci[oó]n|toma|manejo)\b/i,
];

const IRREGULAR_FIRST_PERSON_STARTERS = new Set([
  'fui',
  'hice',
  'tuve',
  'estuve',
  'pude',
  'puse',
  'di',
  'vi',
  'traje',
  'dije',
  'supe',
  'vine',
  'anduve',
  'conduje',
  'produje',
  'traduje',
  'reduje',
]);

function isAllUppercase(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return true;
  return trimmed === trimmed.toLocaleUpperCase('es-CO');
}

function startsWithUppercase(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return true;
  const firstChar = trimmed[0];
  return (
    firstChar === firstChar.toLocaleUpperCase('es-CO') &&
    firstChar !== firstChar.toLocaleLowerCase('es-CO')
  );
}

function looksLikeFirstPersonAction(description: string): boolean {
  const trimmed = description.trim();
  if (!trimmed) return true;

  for (const pattern of NOUN_OPENING_PATTERNS) {
    if (pattern.test(trimmed)) return false;
  }

  // Handle negative first person like "No asistí..."
  const words = trimmed
    .replace(/[.,;:()¿?¡!]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return false;

  const firstWord = words[0].toLocaleLowerCase('es-CO');
  const candidate =
    firstWord === 'no' && words.length > 1
      ? words[1].toLocaleLowerCase('es-CO')
      : firstWord;

  if (IRREGULAR_FIRST_PERSON_STARTERS.has(candidate)) return true;

  // Regular Spanish preterite 1st person singular ends in -é or -í (e.g., realicé, aprendí, ejecuté)
  return /[éí]$/.test(candidate) && candidate.length >= 3;
}

/* ---------- Field-level answer validators (used by the chatbot and reusable by forms) ---------- */

export function containsUnsafeContent(value: string): boolean {
  const trimmed = value.trim();
  return UNSAFE_MARKUP_PATTERN.test(trimmed) || SPREADSHEET_FORMULA_PREFIX_PATTERN.test(trimmed);
}

export function looksLikeGibberish(value: string): boolean {
  return REPEATED_CHAR_PATTERN.test(value) || CONSONANT_RUN_PATTERN.test(value);
}

export function isValidEmail(value: string): boolean {
  return EMAIL_PATTERN.test(value.trim());
}

export function isEmailInDomain(value: string, domains: string[]): boolean {
  const domain = value.trim().split('@')[1]?.toLowerCase() ?? '';
  return domains.some((allowed) => domain === allowed || domain.endsWith(`.${allowed}`));
}

export function isValidColombianPhone(value: string): boolean {
  return /^(\+?57)?\d{7,10}$/.test(value.replace(/[\s-]/g, ''));
}

export function isValidNit(value: string): boolean {
  return NIT_PATTERN.test(value.replace(/[\s.]/g, ''));
}

export function isValidPersonFullName(value: string): boolean {
  const trimmed = value.trim();
  return PERSON_NAME_PATTERN.test(trimmed) && trimmed.split(/\s+/).length >= 2;
}

export function isIsoDateInRange(value: string, startIso: string, endIso: string): boolean {
  return parseIsoDate(value) !== null && value >= startIso && value <= endIso;
}

export function getTextError(
  value: string,
  rules: { label: string; min: number; max: number }
): string | null {
  const trimmed = value.trim();
  if (trimmed.length < rules.min) {
    return `${rules.label} debe tener al menos ${rules.min} caracteres.`;
  }
  if (trimmed.length > rules.max) {
    return `${rules.label} no puede superar ${rules.max} caracteres.`;
  }
  if (!/\p{L}/u.test(trimmed)) {
    return `${rules.label} debe contener letras.`;
  }
  if (containsUnsafeContent(trimmed)) {
    return `${rules.label} contiene caracteres no permitidos (< > { } \\) o empieza con = + - @.`;
  }
  if (looksLikeGibberish(trimmed)) {
    return `${rules.label} no parece un texto válido. Escríbelo con palabras reales.`;
  }
  return null;
}

export function getPersonNameError(value: string, label: string): string | null {
  if (!isValidPersonFullName(value)) {
    return `${label} debe tener al menos dos palabras y solo letras (ej.: Juliana Palacios Ruiz).`;
  }
  if (looksLikeGibberish(value)) {
    return `${label} no parece un nombre válido.`;
  }
  return null;
}

export function getEmailError(value: string, label: string, allowedDomains?: string[]): string | null {
  if (!isValidEmail(value)) {
    return `${label} no es un correo válido (ej.: nombre@dominio.com).`;
  }
  if (allowedDomains && !isEmailInDomain(value, allowedDomains)) {
    return `${label} debe terminar en ${allowedDomains.map((domain) => `@${domain}`).join(' o ')}.`;
  }
  return null;
}

export function getPhoneError(value: string, label: string): string | null {
  return isValidColombianPhone(value)
    ? null
    : `${label} debe tener entre 7 y 10 dígitos, sin letras (ej.: 3001234567).`;
}

export function getNumericIdError(value: string, label: string, minDigits: number, maxDigits: number): string | null {
  const digits = value.replace(/[\s.]/g, '');
  const isValid = /^\d+$/.test(digits) && digits.length >= minDigits && digits.length <= maxDigits;
  return isValid ? null : `${label} debe tener entre ${minDigits} y ${maxDigits} números, sin letras.`;
}

export function getNitError(value: string, label: string): string | null {
  return isValidNit(value)
    ? null
    : `${label} debe tener solo números, con el dígito de verificación opcional (ej.: 800072618-1).`;
}

export function getFirstPersonVerbError(value: string): string | null {
  return looksLikeFirstPersonAction(value)
    ? null
    : 'La descripción debe empezar con un verbo en primera persona (ej.: "Realicé...", "Elaboré...").';
}

export function validateBitacora(data: BitacoraData): ValidationIssue[] {
  const issues: ValidationIssue[] = [];

  // 1. Period validation
  const periodStart = parseIsoDate(data.periodStart);
  const periodEnd = parseIsoDate(data.periodEnd);
  if (!periodStart || !periodEnd) {
    issues.push({
      id: 'period-missing',
      severity: 'error',
      section: 'Período',
      message: 'Debes definir fecha de inicio y fecha de fin del período a reportar.',
    });
  } else if (periodStart > periodEnd) {
    issues.push({
      id: 'period-inverted',
      severity: 'error',
      section: 'Período',
      message: 'La fecha de inicio del período no puede ser posterior a la fecha de fin.',
    });
  }

  // 2. Required fields & uppercase enforcement (from feedback B01–B05)
  const uppercaseFields: Array<{
    value: string;
    label: string;
    section: string;
    required?: boolean;
  }> = [
    {
      value: data.apprentice.fullName,
      label: 'Nombre completo del aprendiz',
      section: 'Aprendiz',
      required: true,
    },
    {
      value: data.apprentice.trainingProgram,
      label: 'Programa de formación',
      section: 'Aprendiz',
      required: true,
    },
    {
      value: data.apprentice.trainingModality,
      label: 'Modalidad de formación',
      section: 'Aprendiz',
    },
    {
      value: data.apprentice.stageModality,
      label: 'Modalidad de etapa productiva',
      section: 'Aprendiz',
    },
    {
      value: data.apprentice.country,
      label: 'País',
      section: 'Aprendiz',
    },
    {
      value: data.company.name,
      label: 'Nombre de la empresa / razón social',
      section: 'Empresa',
      required: true,
    },
    {
      value: data.supervisor.fullName,
      label: 'Nombre completo del jefe o supervisor',
      section: 'Co-formador',
      required: true,
    },
    {
      value: data.instructor.fullName,
      label: 'Nombre completo del instructor',
      section: 'Instructor',
      required: true,
    },
  ];

  for (const field of uppercaseFields) {
    const trimmed = field.value.trim();
    if (field.required && !trimmed) {
      issues.push({
        id: `req-${field.label}`,
        severity: 'error',
        section: field.section,
        message: `Falta diligenciar: ${field.label}.`,
      });
    } else if (trimmed && !isAllUppercase(trimmed)) {
      issues.push({
        id: `upper-${field.label}`,
        severity: 'error',
        section: field.section,
        message: `${field.label} debe escribirse en MAYÚSCULAS SOSTENIDAS.`,
        suggestion: `Se corregirá automáticamente a "${trimmed.toLocaleUpperCase('es-CO')}".`,
      });
    }
  }

  // Co-formador should have full name including two last names (feedback B01: B29)
  const supervisorWords = data.supervisor.fullName.trim().split(/\s+/).filter(Boolean);
  if (supervisorWords.length > 0 && supervisorWords.length < 3) {
    issues.push({
      id: 'supervisor-fullname-short',
      severity: 'warning',
      section: 'Co-formador',
      message: 'El nombre del co-formador parece incompleto (verifica que incluya ambos apellidos).',
      suggestion: 'Ejemplo: JULIANA PALACIOS RUIZ.',
    });
  }

  if (!data.apprentice.documentNumber.trim()) {
    issues.push({
      id: 'req-doc-number',
      severity: 'error',
      section: 'Aprendiz',
      message: 'Falta el número de identificación del aprendiz.',
    });
  }
  if (!data.company.nit.trim()) {
    issues.push({
      id: 'req-company-nit',
      severity: 'warning',
      section: 'Empresa',
      message: 'Falta el NIT de la empresa.',
    });
  }

  // 3. Activities validation
  if (data.activities.length === 0) {
    issues.push({
      id: 'activities-empty',
      severity: 'error',
      section: 'Actividades',
      message: 'Debes registrar al menos una actividad para el período.',
      suggestion: 'Usa "Generar días hábiles del período" para crear las filas automáticamente.',
    });
  }

  const coveredDates = new Set<string>();
  const weekendDates = new Set<string>();
  const normalizedDescriptions = new Map<string, number[]>();

  data.activities.forEach((act, index) => {
    const rowLabel = `Actividad #${index + 1}`;
    const desc = act.description.trim();
    const obs = act.observations.trim();
    const ev = act.evidence.trim();

    if (!desc) {
      issues.push({
        id: `act-desc-empty-${act.id}`,
        severity: 'error',
        section: 'Actividades',
        message: `${rowLabel}: la descripción está vacía.`,
      });
    } else {
      if (!startsWithUppercase(desc)) {
        issues.push({
          id: `act-desc-case-${act.id}`,
          severity: 'error',
          section: 'Actividades',
          message: `${rowLabel}: la descripción inicia en minúscula o carácter inválido.`,
          suggestion: 'Inicia con mayúscula y verbo en primera persona (ej.: "Realicé...").',
        });
      } else if (!looksLikeFirstPersonAction(desc)) {
        issues.push({
          id: `act-desc-verb-${act.id}`,
          severity: 'warning',
          section: 'Actividades',
          message: `${rowLabel}: parece iniciar con sustantivo/título en lugar de verbo de acción en primera persona.`,
          suggestion: 'Usa verbos como "Realicé...", "Elaboré...", "Estructuré...", "Procesé...".',
        });
      }

      const key = desc.toLocaleLowerCase('es-CO').replace(/\s+/g, ' ');
      const list = normalizedDescriptions.get(key) ?? [];
      list.push(index + 1);
      normalizedDescriptions.set(key, list);
    }

    if (!act.competency.trim()) {
      issues.push({
        id: `act-comp-empty-${act.id}`,
        severity: 'error',
        section: 'Actividades',
        message: `${rowLabel}: debes seleccionar una competencia del programa.`,
      });
    }

    if (!ev) {
      issues.push({
        id: `act-ev-empty-${act.id}`,
        severity: 'error',
        section: 'Actividades',
        message: `${rowLabel}: falta la evidencia de cumplimiento.`,
        suggestion: 'Indica un entregable concreto (ej.: "Reporte consolidado de SIESA en Excel").',
      });
    }

    if (obs && !startsWithUppercase(obs)) {
      issues.push({
        id: `act-obs-case-${act.id}`,
        severity: 'warning',
        section: 'Actividades',
        message: `${rowLabel}: la observación inicia en minúscula o parece cortada.`,
        suggestion: 'Inicia la oración con mayúscula (ej.: "Realicé el manejo de...").',
      });
    }

    // Dates inside activity
    const sDate = parseIsoDate(act.startDate);
    const eDate = parseIsoDate(act.endDate);
    if (!sDate || !eDate) {
      issues.push({
        id: `act-date-missing-${act.id}`,
        severity: 'error',
        section: 'Actividades',
        message: `${rowLabel}: faltan fechas de inicio o fin.`,
      });
    } else if (sDate > eDate) {
      issues.push({
        id: `act-date-inv-${act.id}`,
        severity: 'error',
        section: 'Actividades',
        message: `${rowLabel}: la fecha de inicio es mayor que la fecha de fin.`,
      });
    } else {
      if (periodStart && periodEnd && (sDate < periodStart || eDate > periodEnd)) {
        issues.push({
          id: `act-date-out-${act.id}`,
          severity: 'warning',
          section: 'Actividades',
          message: `${rowLabel}: el rango (${formatDisplayDate(act.startDate)} - ${formatDisplayDate(act.endDate)}) se sale del período reportado.`,
        });
      }

      const rangeDates = getDateRangeIso(act.startDate, act.endDate);
      for (const iso of rangeDates) {
        coveredDates.add(iso);
        const holidayName = getColombianHolidayName(iso);
        if (holidayName) {
          issues.push({
            id: `act-holiday-${act.id}-${iso}`,
            severity: 'error',
            section: 'Fechas y Festivos',
            message: `${rowLabel}: incluye el día festivo oficial en Colombia ${formatDisplayDate(iso)} (${holidayName}).`,
            suggestion: 'Ajusta la fecha de inicio/fin para excluir días festivos.',
          });
        }
      }
      for (const iso of getWeekendWorkDays(act.startDate, act.endDate)) {
        weekendDates.add(iso);
      }
    }
  });

  // Weekend work is allowed but must be confirmed: one non-blocking warning per bitácora
  if (weekendDates.size > 0) {
    const weekendList = Array.from(weekendDates).sort().map(formatDisplayDate).join(', ');
    issues.push({
      id: 'weekend-work',
      severity: 'warning',
      section: 'Fechas y Festivos',
      message: `Hay actividades en fin de semana: ${weekendList}.`,
      suggestion:
        'Confirma que ese trabajo fue acordado con tu empresa. No afecta la cobertura de días hábiles.',
    });
  }

  // Duplicate descriptions check (feedback B01: B59, B63, B64)
  for (const [, rowNumbers] of normalizedDescriptions.entries()) {
    if (rowNumbers.length > 1) {
      issues.push({
        id: `act-dup-${rowNumbers.join('-')}`,
        severity: 'warning',
        section: 'Actividades',
        message: `Las actividades #${rowNumbers.join(', #')} tienen exactamente la misma descripción.`,
        suggestion:
          'Diversifica la redacción o agrúpalas en un solo rango de fechas explicando en observaciones.',
      });
    }
  }

  // Full business-day coverage check (feedback B01: missing 31/07/2026)
  if (periodStart && periodEnd && periodStart <= periodEnd && data.activities.length > 0) {
    const { businessDays } = getBusinessDaysInRange(data.periodStart, data.periodEnd);
    const missingDays = businessDays.filter((day) => !coveredDates.has(day));
    if (missingDays.length > 0) {
      const formattedMissing = missingDays.slice(0, 6).map(formatDisplayDate).join(', ');
      const extra = missingDays.length > 6 ? ` (+${missingDays.length - 6} más)` : '';
      issues.push({
        id: 'missing-business-days',
        severity: 'warning',
        section: 'Cobertura de Días',
        message: `Hay ${missingDays.length} día(s) hábil(es) del período sin cubrir: ${formattedMissing}${extra}.`,
        suggestion:
          'Si hiciste la misma actividad varios días, puedes ampliar su fecha de fin para cubrir ese rango, o agregar nuevas actividades si corresponde.',
      });
    }
  }

  // 4. ARL & EPP validation (feedback B01–B05: row 74/76)
  if (!data.arl.riskLevel.trim() || /nivel\s*1\s*al\s*5/i.test(data.arl.riskLevel)) {
    issues.push({
      id: 'arl-risk-invalid',
      severity: 'error',
      section: 'ARL y EPP',
      message: 'Debes especificar el nivel de riesgo real de la ARL (ej.: Nivel 1, Nivel 2).',
    });
  }
  if (data.arl.isAffiliated !== 'SI') {
    issues.push({
      id: 'arl-not-affiliated',
      severity: 'warning',
      section: 'ARL y EPP',
      message: 'La afiliación a ARL está marcada como "NO". Verifica si realmente corresponde antes de exportar.',
    });
  }
  if (data.arl.hasEpp !== 'SI' && !data.arl.eppJustification.trim()) {
    issues.push({
      id: 'arl-epp-justification',
      severity: 'error',
      section: 'ARL y EPP',
      message: `Si el campo EPP es "${data.arl.hasEpp}", debes incluir una explicación/justificación.`,
      suggestion: 'Cambia a "SI" o explica por qué no aplica en la labor desempeñada.',
    });
  }

  // 5. Delivery date & signatures validation (feedback B01: rows 79 and 83)
  if (!parseIsoDate(data.signatures.deliveryDate)) {
    issues.push({
      id: 'sig-delivery-date',
      severity: 'error',
      section: 'Firmas',
      message: 'Falta la fecha de entrega de la bitácora.',
    });
  }
  if (!data.signatures.apprenticeName.trim()) {
    issues.push({
      id: 'sig-apprentice-empty',
      severity: 'error',
      section: 'Firmas',
      message: 'Falta el nombre/firma del aprendiz.',
    });
  }
  if (
    data.signatures.apprenticeName.trim() &&
    data.instructor.fullName.trim() &&
    data.signatures.apprenticeName.trim().toLocaleUpperCase('es-CO') ===
      data.instructor.fullName.trim().toLocaleUpperCase('es-CO')
  ) {
    issues.push({
      id: 'sig-apprentice-is-instructor',
      severity: 'error',
      section: 'Firmas',
      message: 'En el campo "Firma del aprendiz" aparece el nombre del instructor.',
      suggestion: 'Corrige el campo para que tenga el nombre del aprendiz.',
    });
  }
  if (!data.signatures.instructorName.trim()) {
    issues.push({
      id: 'sig-instructor-empty',
      severity: 'warning',
      section: 'Firmas',
      message: 'Falta el nombre del instructor de seguimiento en el bloque de firmas.',
    });
  }
  if (!data.signatures.supervisorName.trim()) {
    issues.push({
      id: 'sig-supervisor-empty',
      severity: 'warning',
      section: 'Firmas',
      message: 'Falta el nombre del ente co-formador en el bloque de firmas.',
    });
  }

  return issues;
}

/**
 * Automatically normalizes uppercase-required fields, trims whitespace,
 * capitalizes sentence starts, and syncs signature names.
 */
export function normalizeBitacoraData(data: BitacoraData): BitacoraData {
  const upper = (value: string) => value.trim().replace(/\s+/g, ' ').toLocaleUpperCase('es-CO');

  const normalizedApprenticeName = upper(data.apprentice.fullName);
  const normalizedSupervisorName = upper(data.supervisor.fullName);
  const normalizedInstructorName = upper(data.instructor.fullName);

  return {
    ...data,
    updatedAt: new Date().toISOString(),
    apprentice: {
      ...data.apprentice,
      fullName: normalizedApprenticeName,
      documentType: upper(data.apprentice.documentType || 'C.C'),
      documentNumber: data.apprentice.documentNumber.trim(),
      phone: data.apprentice.phone.trim(),
      institutionalEmail: data.apprentice.institutionalEmail.trim(),
      personalEmail: data.apprentice.personalEmail.trim(),
      address: data.apprentice.address.trim(),
      groupNumber: data.apprentice.groupNumber.trim(),
      trainingModality: upper(data.apprentice.trainingModality || 'PRESENCIAL'),
      trainingProgram: upper(data.apprentice.trainingProgram),
      stageModality: upper(data.apprentice.stageModality || 'PRESENCIAL'),
      country: upper(data.apprentice.country || 'COLOMBIA'),
    },
    company: {
      ...data.company,
      name: upper(data.company.name),
      nit: data.company.nit.trim(),
      address: data.company.address.trim(),
    },
    supervisor: {
      ...data.supervisor,
      fullName: normalizedSupervisorName,
      role: data.supervisor.role.trim(),
      phone: data.supervisor.phone.trim(),
      email: data.supervisor.email.trim(),
    },
    instructor: {
      ...data.instructor,
      fullName: normalizedInstructorName,
      email: data.instructor.email.trim(),
    },
    activities: data.activities.map((act) => ({
      ...act,
      description: capitalizeFirst(act.description.trim()),
      evidence: capitalizeFirst(act.evidence.trim()),
      observations: capitalizeFirst(act.observations.trim()),
    })),
    signatures: {
      ...data.signatures,
      apprenticeName: normalizedApprenticeName || upper(data.signatures.apprenticeName),
      instructorName: normalizedInstructorName || upper(data.signatures.instructorName),
      supervisorName: normalizedSupervisorName || upper(data.signatures.supervisorName),
    },
  };
}
