import type { SelectOption } from '../types/ui';
import { RISK_LEVEL_OPTIONS } from './defaults';

export const BITACORA_NUMBER_OPTIONS: SelectOption[] = Array.from({ length: 24 }, (_, index) => ({
  value: String(index + 1),
  label: `Bitácora N° ${String(index + 1).padStart(2, '0')}`,
}));

export const DOCUMENT_TYPE_OPTIONS: SelectOption[] = [
  { value: 'C.C', label: 'Cédula de ciudadanía (C.C)' },
  { value: 'T.I', label: 'Tarjeta de identidad (T.I)' },
  { value: 'C.E', label: 'Cédula de extranjería (C.E)' },
  { value: 'PPT', label: 'Permiso por protección temporal (PPT)' },
];

export const TRAINING_MODALITY_OPTIONS: SelectOption[] = [
  { value: 'PRESENCIAL', label: 'Presencial' },
  { value: 'VIRTUAL', label: 'Virtual' },
  { value: 'A DISTANCIA', label: 'A distancia' },
];

export const STAGE_MODALITY_OPTIONS: SelectOption[] = [
  { value: 'PRESENCIAL', label: 'Presencial' },
  { value: 'VIRTUAL', label: 'Virtual' },
  { value: 'MIXTA', label: 'Mixta' },
];

export const YES_NO_OPTIONS: SelectOption[] = [
  { value: 'SI', label: 'Sí' },
  { value: 'NO', label: 'No' },
];

export const EPP_OPTIONS: SelectOption[] = [
  { value: 'SI', label: 'Sí' },
  { value: 'NO', label: 'No' },
  { value: 'NA', label: 'No aplica' },
];

export const RISK_LEVEL_SELECT_OPTIONS: SelectOption[] = RISK_LEVEL_OPTIONS.map((level) => ({
  value: level,
  label: level,
}));
