import type { BitacoraData } from '../../types/bitacora';

export type BitacoraUpdater = (updater: (prev: BitacoraData) => BitacoraData) => void;

export interface StepProps {
  data: BitacoraData;
  onChange: BitacoraUpdater;
}
