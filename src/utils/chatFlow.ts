import {
  ALTERNATIVE_OPTIONS,
  createActivityId,
  SUGGESTED_FIRST_PERSON_VERBS,
} from '../constants/defaults';
import {
  DOCUMENT_TYPE_OPTIONS,
  EPP_OPTIONS,
  RISK_LEVEL_SELECT_OPTIONS,
  STAGE_MODALITY_OPTIONS,
  TRAINING_MODALITY_OPTIONS,
  YES_NO_OPTIONS,
} from '../constants/options';
import type {
  ActivityItem,
  BitacoraData,
  EppOption,
  ProductiveStageAlternative,
  YesNoOption,
} from '../types/bitacora';
import type { SelectOption } from '../types/ui';
import {
  formatDisplayDate,
  getBusinessDaysInRange,
  getColombianHolidayName,
  getDateRangeIso,
} from './colombiaHolidays';
import { capitalizeFirst, toUpperSpanish } from './text';

export type ChatInputKind = 'text' | 'date' | 'email' | 'tel' | 'choice' | 'done';

export interface ChatQuestion {
  id: string;
  prompt: string;
  hint?: string;
  inputKind: ChatInputKind;
  options?: SelectOption[];
  placeholder?: string;
  optional?: boolean;
  currentValue?: (data: BitacoraData) => string;
  applyAnswer: (data: BitacoraData, answer: string) => BitacoraData;
  shouldSkip?: (data: BitacoraData) => boolean;
}

export const STATIC_CHAT_QUESTIONS: ChatQuestion[] = [
  {
    id: 'bitacoraNumber',
    prompt: '¡Hola! Soy Angel ML. Vamos a llenar tu bitácora paso a paso. ¿Qué número de bitácora es esta?',
    hint: 'Por ejemplo: 1, 2, 6…',
    inputKind: 'text',
    placeholder: 'Ej.: 6',
    currentValue: (d) => String(d.bitacoraNumber),
    applyAnswer: (d, ans) => ({
      ...d,
      bitacoraNumber: Math.max(1, Math.min(24, parseInt(ans, 10) || d.bitacoraNumber)),
    }),
  },
  {
    id: 'periodStart',
    prompt: '¿Desde qué fecha empieza el período que vas a reportar?',
    inputKind: 'date',
    currentValue: (d) => d.periodStart,
    applyAnswer: (d, ans) => ({ ...d, periodStart: ans }),
  },
  {
    id: 'periodEnd',
    prompt: '¿Y hasta qué fecha va este período?',
    inputKind: 'date',
    currentValue: (d) => d.periodEnd,
    applyAnswer: (d, ans) => ({ ...d, periodEnd: ans }),
  },
  {
    id: 'apprenticeName',
    prompt: '¿Cuál es tu nombre completo?',
    hint: 'Lo pondré automáticamente en mayúsculas como pide el SENA.',
    inputKind: 'text',
    placeholder: 'Ej.: Daniela Andrea Gómez Cartagena',
    currentValue: (d) => d.apprentice.fullName,
    applyAnswer: (d, ans) => {
      const upper = toUpperSpanish(ans.trim());
      return {
        ...d,
        apprentice: { ...d.apprentice, fullName: upper },
        signatures: { ...d.signatures, apprenticeName: upper },
      };
    },
  },
  {
    id: 'documentType',
    prompt: '¿Cuál es tu tipo de documento?',
    inputKind: 'choice',
    options: DOCUMENT_TYPE_OPTIONS,
    currentValue: (d) => d.apprentice.documentType,
    applyAnswer: (d, ans) => ({
      ...d,
      apprentice: { ...d.apprentice, documentType: ans },
    }),
  },
  {
    id: 'documentNumber',
    prompt: '¿Cuál es tu número de documento?',
    inputKind: 'text',
    placeholder: 'Ej.: 1032012964',
    currentValue: (d) => d.apprentice.documentNumber,
    applyAnswer: (d, ans) => ({
      ...d,
      apprentice: { ...d.apprentice, documentNumber: ans.trim() },
    }),
  },
  {
    id: 'phone',
    prompt: '¿Cuál es tu número de teléfono de contacto?',
    inputKind: 'tel',
    placeholder: 'Ej.: 3242116308',
    currentValue: (d) => d.apprentice.phone,
    applyAnswer: (d, ans) => ({
      ...d,
      apprentice: { ...d.apprentice, phone: ans.trim() },
    }),
  },
  {
    id: 'institutionalEmail',
    prompt: '¿Cuál es tu correo institucional del SENA?',
    inputKind: 'email',
    placeholder: 'nombre@soy.sena.edu.co',
    currentValue: (d) => d.apprentice.institutionalEmail,
    applyAnswer: (d, ans) => ({
      ...d,
      apprentice: { ...d.apprentice, institutionalEmail: ans.trim() },
    }),
  },
  {
    id: 'personalEmail',
    prompt: '¿Cuál es tu correo personal?',
    inputKind: 'email',
    placeholder: 'nombre@gmail.com',
    currentValue: (d) => d.apprentice.personalEmail,
    applyAnswer: (d, ans) => ({
      ...d,
      apprentice: { ...d.apprentice, personalEmail: ans.trim() },
    }),
  },
  {
    id: 'address',
    prompt: '¿Cuál es tu dirección de residencia?',
    inputKind: 'text',
    placeholder: 'Ej.: Calle 34B 133-173',
    currentValue: (d) => d.apprentice.address,
    applyAnswer: (d, ans) => ({
      ...d,
      apprentice: { ...d.apprentice, address: ans.trim() },
    }),
  },
  {
    id: 'groupNumber',
    prompt: '¿Cuál es tu número de ficha o grupo?',
    inputKind: 'text',
    placeholder: 'Ej.: 3147215',
    currentValue: (d) => d.apprentice.groupNumber,
    applyAnswer: (d, ans) => ({
      ...d,
      apprentice: { ...d.apprentice, groupNumber: ans.trim() },
    }),
  },
  {
    id: 'trainingProgram',
    prompt: '¿Cómo se llama tu programa de formación?',
    inputKind: 'text',
    placeholder: 'Ej.: Tecnología en Gestión de la Producción Industrial',
    currentValue: (d) => d.apprentice.trainingProgram,
    applyAnswer: (d, ans) => ({
      ...d,
      apprentice: { ...d.apprentice, trainingProgram: toUpperSpanish(ans.trim()) },
    }),
  },
  {
    id: 'trainingModality',
    prompt: '¿Cuál es la modalidad de tu formación?',
    inputKind: 'choice',
    options: TRAINING_MODALITY_OPTIONS,
    currentValue: (d) => d.apprentice.trainingModality,
    applyAnswer: (d, ans) => ({
      ...d,
      apprentice: { ...d.apprentice, trainingModality: ans },
    }),
  },
  {
    id: 'stageModality',
    prompt: '¿En qué modalidad realizas tu práctica (etapa productiva)?',
    inputKind: 'choice',
    options: STAGE_MODALITY_OPTIONS,
    currentValue: (d) => d.apprentice.stageModality,
    applyAnswer: (d, ans) => ({
      ...d,
      apprentice: { ...d.apprentice, stageModality: ans },
    }),
  },
  {
    id: 'companyName',
    prompt: 'Ahora hablemos de la empresa. ¿Cuál es el nombre (razón social) de la empresa?',
    hint: 'Escríbelo como aparece en el RUT; lo pasaré a mayúsculas.',
    inputKind: 'text',
    placeholder: 'Ej.: Chamela S.A.S.',
    currentValue: (d) => d.company.name,
    applyAnswer: (d, ans) => ({
      ...d,
      company: { ...d.company, name: toUpperSpanish(ans.trim()) },
    }),
  },
  {
    id: 'companyNit',
    prompt: '¿Cuál es el NIT de la empresa?',
    inputKind: 'text',
    placeholder: 'Ej.: 800072618-1',
    currentValue: (d) => d.company.nit,
    applyAnswer: (d, ans) => ({
      ...d,
      company: { ...d.company, nit: ans.trim() },
    }),
  },
  {
    id: 'companyAddress',
    prompt: '¿Cuál es la dirección de la empresa?',
    inputKind: 'text',
    placeholder: 'Ej.: Cl. 29D #55-173, Medellín',
    currentValue: (d) => d.company.address,
    applyAnswer: (d, ans) => ({
      ...d,
      company: { ...d.company, address: ans.trim() },
    }),
  },
  {
    id: 'supervisorName',
    prompt: '¿Cuál es el nombre completo de tu jefe o supervisor en la empresa?',
    hint: 'Incluye sus dos apellidos para evitar observaciones.',
    inputKind: 'text',
    placeholder: 'Ej.: Juliana Palacios Ruiz',
    currentValue: (d) => d.supervisor.fullName,
    applyAnswer: (d, ans) => {
      const upper = toUpperSpanish(ans.trim());
      return {
        ...d,
        supervisor: { ...d.supervisor, fullName: upper },
        signatures: { ...d.signatures, supervisorName: upper },
      };
    },
  },
  {
    id: 'supervisorRole',
    prompt: '¿Qué cargo tiene tu jefe o supervisor?',
    inputKind: 'text',
    placeholder: 'Ej.: Directora de producción',
    currentValue: (d) => d.supervisor.role,
    applyAnswer: (d, ans) => ({
      ...d,
      supervisor: { ...d.supervisor, role: ans.trim() },
    }),
  },
  {
    id: 'supervisorPhone',
    prompt: '¿Cuál es el teléfono de tu jefe o supervisor?',
    inputKind: 'tel',
    placeholder: 'Ej.: 3005965947',
    currentValue: (d) => d.supervisor.phone,
    applyAnswer: (d, ans) => ({
      ...d,
      supervisor: { ...d.supervisor, phone: ans.trim() },
    }),
  },
  {
    id: 'supervisorEmail',
    prompt: '¿Cuál es el correo electrónico de tu jefe o supervisor?',
    inputKind: 'email',
    placeholder: 'jefe@empresa.com',
    currentValue: (d) => d.supervisor.email,
    applyAnswer: (d, ans) => ({
      ...d,
      supervisor: { ...d.supervisor, email: ans.trim() },
    }),
  },
  {
    id: 'instructorName',
    prompt: '¿Cuál es el nombre completo de tu instructor de seguimiento del SENA?',
    inputKind: 'text',
    placeholder: 'Ej.: Emerio Correa Correa',
    currentValue: (d) => d.instructor.fullName,
    applyAnswer: (d, ans) => {
      const upper = toUpperSpanish(ans.trim());
      return {
        ...d,
        instructor: { ...d.instructor, fullName: upper },
        signatures: { ...d.signatures, instructorName: upper },
      };
    },
  },
  {
    id: 'instructorEmail',
    prompt: '¿Cuál es el correo electrónico de tu instructor?',
    inputKind: 'email',
    placeholder: 'instructor@sena.edu.co',
    currentValue: (d) => d.instructor.email,
    applyAnswer: (d, ans) => ({
      ...d,
      instructor: { ...d.instructor, email: ans.trim() },
    }),
  },
  {
    id: 'alternative',
    prompt: '¿Qué tipo de práctica estás realizando?',
    inputKind: 'choice',
    options: ALTERNATIVE_OPTIONS.map((o) => ({ value: o.value, label: o.label })),
    currentValue: (d) => d.alternative,
    applyAnswer: (d, ans) => ({
      ...d,
      alternative: ans as ProductiveStageAlternative,
    }),
  },
];

export const ARL_AND_CLOSING_QUESTIONS: ChatQuestion[] = [
  {
    id: 'arlAffiliated',
    prompt: 'Ya casi terminamos. Sobre la seguridad social: ¿estás afiliado a la ARL?',
    inputKind: 'choice',
    options: YES_NO_OPTIONS,
    currentValue: (d) => d.arl.isAffiliated,
    applyAnswer: (d, ans) => ({
      ...d,
      arl: { ...d.arl, isAffiliated: ans as YesNoOption },
    }),
  },
  {
    id: 'arlRiskLevel',
    prompt: '¿Cuál es tu nivel de riesgo en la ARL?',
    inputKind: 'choice',
    options: RISK_LEVEL_SELECT_OPTIONS,
    currentValue: (d) => d.arl.riskLevel,
    applyAnswer: (d, ans) => ({
      ...d,
      arl: { ...d.arl, riskLevel: ans },
    }),
  },
  {
    id: 'arlMatches',
    prompt: '¿El nivel de riesgo de la ARL corresponde a las actividades que realizas?',
    inputKind: 'choice',
    options: YES_NO_OPTIONS,
    currentValue: (d) => d.arl.matchesActivities,
    applyAnswer: (d, ans) => ({
      ...d,
      arl: { ...d.arl, matchesActivities: ans as YesNoOption },
    }),
  },
  {
    id: 'arlEpp',
    prompt: '¿Cuentas con los elementos de protección personal (EPP) requeridos?',
    inputKind: 'choice',
    options: EPP_OPTIONS,
    currentValue: (d) => d.arl.hasEpp,
    applyAnswer: (d, ans) => ({
      ...d,
      arl: { ...d.arl, hasEpp: ans as EppOption },
    }),
  },
  {
    id: 'arlEppJustification',
    prompt: 'Como elegiste que no cuentas con EPP o que no aplica, ¿puedes explicar brevemente por qué?',
    hint: 'El instructor exige una explicación cuando la respuesta no es "Sí".',
    inputKind: 'text',
    placeholder: 'Ej.: Realizo labores administrativas en oficina sin riesgo mecánico.',
    currentValue: (d) => d.arl.eppJustification,
    shouldSkip: (d) => d.arl.hasEpp === 'SI',
    applyAnswer: (d, ans) => ({
      ...d,
      arl: { ...d.arl, eppJustification: capitalizeFirst(ans.trim()) },
    }),
  },
  {
    id: 'deliveryDate',
    prompt: 'Por último, ¿en qué fecha vas a entregar esta bitácora?',
    inputKind: 'date',
    currentValue: (d) => d.signatures.deliveryDate,
    applyAnswer: (d, ans) => ({
      ...d,
      signatures: {
        ...d.signatures,
        deliveryDate: ans,
        apprenticeName: d.signatures.apprenticeName || d.apprentice.fullName,
        instructorName: d.signatures.instructorName || d.instructor.fullName,
        supervisorName: d.signatures.supervisorName || d.supervisor.fullName,
      },
    }),
  },
];

export function buildHolidayFeedback(startDate: string, endDate: string): string | null {
  const range = getDateRangeIso(startDate, endDate);
  const holidays = range
    .map((iso) => {
      const name = getColombianHolidayName(iso);
      return name ? `${formatDisplayDate(iso)} (${name})` : null;
    })
    .filter(Boolean);
  if (holidays.length === 0) return null;
  return `Ojo: ese rango incluye festivo en Colombia (${holidays.join(', ')}). Recuerda ajustarlo si no trabajaste ese día.`;
}

export function createDraftActivityFromChat(
  startDate: string,
  endDate: string,
  description: string,
  evidence: string,
  competency: string,
  observations: string
): ActivityItem {
  return {
    id: createActivityId(),
    startDate,
    endDate,
    description: capitalizeFirst(description.trim()),
    evidence: capitalizeFirst(evidence.trim()),
    competency,
    observations: capitalizeFirst(observations.trim()),
  };
}

export function getSuggestedNextBusinessDay(data: BitacoraData): string {
  const { businessDays } = getBusinessDaysInRange(data.periodStart, data.periodEnd);
  if (businessDays.length === 0) return data.periodStart;

  const covered = new Set<string>();
  for (const act of data.activities) {
    for (const iso of getDateRangeIso(act.startDate, act.endDate)) {
      covered.add(iso);
    }
  }
  const firstUncovered = businessDays.find((day) => !covered.has(day));
  return firstUncovered ?? businessDays[businessDays.length - 1];
}

export function getFirstPersonVerbHint(): string {
  return `Empieza con un verbo en primera persona: ${SUGGESTED_FIRST_PERSON_VERBS.slice(0, 5).join(', ')}…`;
}
