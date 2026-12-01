export type InformationClassification =
  | 'PUBLICA'
  | 'PUBLICA_CLASIFICADA'
  | 'PUBLICA_RESERVADA';

export type ProductiveStageAlternative =
  | 'CONTRATO_APRENDIZAJE'
  | 'CONTRATO_VINCULO_FORMATIVO'
  | 'MONITORIA'
  | 'PROYECTO_PRODUCTIVO'
  | 'VINCULO_LABORAL';

export type YesNoOption = 'SI' | 'NO';
export type EppOption = 'SI' | 'NO' | 'NA';

export interface ApprenticeInfo {
  fullName: string;
  documentType: string;
  documentNumber: string;
  phone: string;
  institutionalEmail: string;
  personalEmail: string;
  address: string;
  groupNumber: string;
  trainingModality: string;
  trainingProgram: string;
  stageModality: string;
  isAbroad: YesNoOption;
  country: string;
}

export interface CompanyInfo {
  name: string;
  nit: string;
  address: string;
}

export interface SupervisorInfo {
  fullName: string;
  role: string;
  phone: string;
  email: string;
}

export interface InstructorInfo {
  fullName: string;
  email: string;
}

export interface ActivityItem {
  id: string;
  description: string;
  competency: string;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  evidence: string;
  observations: string;
}

export interface ArlInfo {
  isAffiliated: YesNoOption;
  riskLevel: string;
  matchesActivities: YesNoOption;
  hasEpp: EppOption;
  eppJustification: string;
}

export interface SignaturesInfo {
  deliveryDate: string; // YYYY-MM-DD
  apprenticeName: string;
  instructorName: string;
  supervisorName: string;
  apprenticeSignatureDataUrl?: string;
  instructorSignatureDataUrl?: string;
  supervisorSignatureDataUrl?: string;
}

export interface BitacoraData {
  id: string;
  updatedAt: string;
  classification: InformationClassification;
  bitacoraNumber: number;
  periodStart: string; // YYYY-MM-DD
  periodEnd: string; // YYYY-MM-DD
  apprentice: ApprenticeInfo;
  company: CompanyInfo;
  supervisor: SupervisorInfo;
  instructor: InstructorInfo;
  alternative: ProductiveStageAlternative;
  competenciesCatalog: string[];
  activities: ActivityItem[];
  arl: ArlInfo;
  signatures: SignaturesInfo;
}

export type ValidationSeverity = 'error' | 'warning';

export interface ValidationIssue {
  id: string;
  severity: ValidationSeverity;
  section: string;
  field?: string;
  message: string;
  suggestion?: string;
}
