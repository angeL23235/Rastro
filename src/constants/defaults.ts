import type { BitacoraData, ProductiveStageAlternative } from '../types/bitacora';

export const DEFAULT_COMPETENCIES: string[] = [
  'Controlar el flujo de los materiales y de la información, según los requerimientos del proceso productivo.',
  'Controlar la Calidad de los Procesos de acuerdo con la Normatividad Vigente.',
  'Definir las herramientas para Automatización y Control de Procesos de acuerdo con las Especificaciones del Producto.',
  'Elaborar el plan general de producción, según el plan de ventas, niveles de inventario y capacidad de producción.',
  'Implementar Herramientas de Optimización de Recursos para el Mejoramiento de Procesos Productivos.',
  'Organizar las Actividades de Producción de acuerdo con los Objetivos Empresariales.',
  'Orientar las actividades del personal a cargo, con base a las políticas de la Organización.',
  'Programar la producción según producto a fabricar y prioridades establecidas.',
];

export const ALTERNATIVE_OPTIONS: Array<{
  value: ProductiveStageAlternative;
  label: string;
}> = [
  { value: 'CONTRATO_APRENDIZAJE', label: 'Contrato de aprendizaje' },
  { value: 'CONTRATO_VINCULO_FORMATIVO', label: 'Contrato de vínculo formativo' },
  { value: 'MONITORIA', label: 'Monitoría' },
  { value: 'PROYECTO_PRODUCTIVO', label: 'Proyecto productivo' },
  { value: 'VINCULO_LABORAL', label: 'Vínculo laboral' },
];

export const RISK_LEVEL_OPTIONS: string[] = [
  'Nivel 1',
  'Nivel 2',
  'Nivel 3',
  'Nivel 4',
  'Nivel 5',
];

export const SUGGESTED_FIRST_PERSON_VERBS: string[] = [
  'Realicé',
  'Elaboré',
  'Estructuré',
  'Diligencié',
  'Procesé',
  'Consolidé',
  'Ejecuté',
  'Verifiqué',
  'Analicé',
  'Registré',
  'Generé',
  'Sistematicé',
  'Apoyé',
  'Tomé',
  'Actualicé',
  'Participé',
  'Gestioné',
  'Controlé',
  'Organicé',
];

export function createActivityId(): string {
  return `act-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function createEmptyBitacora(): BitacoraData {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = now.getDate();
  const isFirstHalf = day <= 15;
  const lastDay = new Date(year, now.getMonth() + 1, 0).getDate();

  return {
    id: `bitacora-${Date.now()}`,
    updatedAt: now.toISOString(),
    classification: 'PUBLICA',
    bitacoraNumber: 1,
    periodStart: isFirstHalf ? `${year}-${month}-01` : `${year}-${month}-16`,
    periodEnd: isFirstHalf
      ? `${year}-${month}-15`
      : `${year}-${month}-${String(lastDay).padStart(2, '0')}`,
    apprentice: {
      fullName: '',
      documentType: 'C.C',
      documentNumber: '',
      phone: '',
      institutionalEmail: '',
      personalEmail: '',
      address: '',
      groupNumber: '',
      trainingModality: 'PRESENCIAL',
      trainingProgram: '',
      stageModality: 'PRESENCIAL',
      isAbroad: 'NO',
      country: 'COLOMBIA',
    },
    company: {
      name: '',
      nit: '',
      address: '',
    },
    supervisor: {
      fullName: '',
      role: '',
      phone: '',
      email: '',
    },
    instructor: {
      fullName: '',
      email: '',
    },
    alternative: 'CONTRATO_APRENDIZAJE',
    competenciesCatalog: [...DEFAULT_COMPETENCIES],
    activities: [],
    arl: {
      isAffiliated: 'SI',
      riskLevel: 'Nivel 1',
      matchesActivities: 'SI',
      hasEpp: 'SI',
      eppJustification: '',
    },
    signatures: {
      deliveryDate: `${year}-${month}-${String(day).padStart(2, '0')}`,
      apprenticeName: '',
      instructorName: '',
      supervisorName: '',
    },
  };
}

/**
 * Pre-filled example based on the provided SENA bitácoras, already corrected
 * according to all feedback findings (uppercase, Calibri 9pt, ARL/EPP, dates, verbs).
 */
export function createExampleBitacora(): BitacoraData {
  return {
    id: `bitacora-example-${Date.now()}`,
    updatedAt: new Date().toISOString(),
    classification: 'PUBLICA',
    bitacoraNumber: 6,
    periodStart: '2026-10-16',
    periodEnd: '2026-10-31',
    apprentice: {
      fullName: 'DANIELA ANDREA GÓMEZ CARTAGENA',
      documentType: 'C.C',
      documentNumber: '1032012964',
      phone: '3242116308',
      institutionalEmail: 'Danielaa_gomez1@soy.sena.edu.co',
      personalEmail: 'dgomecartagena@gmail.com',
      address: 'Calle 34B 133-173',
      groupNumber: '3147215',
      trainingModality: 'PRESENCIAL',
      trainingProgram: 'TECNOLOGÍA EN GESTIÓN DE LA PRODUCCIÓN INDUSTRIAL',
      stageModality: 'PRESENCIAL',
      isAbroad: 'NO',
      country: 'COLOMBIA',
    },
    company: {
      name: 'CHAMELA S.A.S.',
      nit: '800072618-1',
      address: 'Cl. 29D #55-173, Guayabal, Medellín, Antioquia',
    },
    supervisor: {
      fullName: 'JULIANA PALACIOS RUIZ',
      role: 'Directora de Producción',
      phone: '3005965947',
      email: 'Juliana.palacios@chamela.co',
    },
    instructor: {
      fullName: 'EMERIO CORREA CORREA',
      email: 'ECORREA@SENA.EDU.CO',
    },
    alternative: 'CONTRATO_APRENDIZAJE',
    competenciesCatalog: [...DEFAULT_COMPETENCIES],
    activities: [
      {
        id: createActivityId(),
        description:
          'Estructuré e ingresé la información operativa en los tableros de control por hora del módulo para el cálculo de eficiencia.',
        competency: DEFAULT_COMPETENCIES[4],
        startDate: '2026-10-16',
        endDate: '2026-10-16',
        evidence: 'Tableros de control por hora del módulo y registro de eficiencias.',
        observations:
          'Realicé seguimiento a unidades acumuladas por hora y apoyé al módulo en labores de empaque.',
      },
      {
        id: createActivityId(),
        description:
          'Procesé e ingresé los informes diarios en la plataforma SIESA para la liquidación de minutos de operación del módulo.',
        competency: DEFAULT_COMPETENCIES[7],
        startDate: '2026-10-19',
        endDate: '2026-10-23',
        evidence: 'Reporte diario de liquidación descargado de SIESA y consolidado en Excel.',
        observations:
          'Ejecuté la consolidación semanal de minutos operativos durante los cinco días hábiles de la semana.',
      },
      {
        id: createActivityId(),
        description:
          'Realicé el cierre operativo de quincena en el módulo M6 verificando unidades empacadas y tiempos productivos.',
        competency: DEFAULT_COMPETENCIES[4],
        startDate: '2026-10-26',
        endDate: '2026-10-30',
        evidence: 'Reporte consolidado de empaque y planilla de producción quincenal.',
        observations:
          'Validé los indicadores de eficiencia individual y consolidé el cierre de la quincena sin novedades.',
      },
    ],
    arl: {
      isAffiliated: 'SI',
      riskLevel: 'Nivel 1',
      matchesActivities: 'SI',
      hasEpp: 'SI',
      eppJustification: '',
    },
    signatures: {
      deliveryDate: '2026-11-02',
      apprenticeName: 'DANIELA ANDREA GÓMEZ CARTAGENA',
      instructorName: 'EMERIO CORREA CORREA',
      supervisorName: 'JULIANA PALACIOS RUIZ',
    },
  };
}
