import {
  BITACORA_NUMBER_OPTIONS,
  DOCUMENT_TYPE_OPTIONS,
  STAGE_MODALITY_OPTIONS,
  TRAINING_MODALITY_OPTIONS,
  YES_NO_OPTIONS,
} from '../../constants/options';
import type { ApprenticeInfo, BitacoraData, YesNoOption } from '../../types/bitacora';
import { getBusinessDaysInRange, getNextQuincenaPeriod } from '../../utils/colombiaHolidays';
import { SelectField, TextField } from '../FormField';
import { SectionCard } from '../SectionCard';
import type { StepProps } from './types';

const MAX_BITACORA_NUMBER = 24;

export function PersonalStep({ data, onChange }: StepProps) {
  const { businessDays } = getBusinessDaysInRange(data.periodStart, data.periodEnd);

  const updatePeriod = (
    patch: Partial<Pick<BitacoraData, 'bitacoraNumber' | 'periodStart' | 'periodEnd'>>
  ) => onChange((prev) => ({ ...prev, ...patch }));

  const updateApprentice = (patch: Partial<ApprenticeInfo>) =>
    onChange((prev) => ({ ...prev, apprentice: { ...prev.apprentice, ...patch } }));

  const goToNextQuincena = () => {
    const next = getNextQuincenaPeriod(data.periodEnd);
    updatePeriod({
      bitacoraNumber: Math.min(MAX_BITACORA_NUMBER, data.bitacoraNumber + 1),
      periodStart: next.periodStart,
      periodEnd: next.periodEnd,
    });
  };

  return (
    <div className="space-y-6">
      <SectionCard
        title="¿Qué período vas a reportar?"
        description="Elige el número de bitácora y las fechas de la quincena."
      >
        <div className="grid gap-4 sm:grid-cols-3">
          <SelectField
            label="Número de bitácora"
            value={String(data.bitacoraNumber)}
            options={BITACORA_NUMBER_OPTIONS}
            onChange={(value) => updatePeriod({ bitacoraNumber: Number(value) })}
          />
          <TextField
            type="date"
            label="Desde"
            value={data.periodStart}
            onChange={(value) => updatePeriod({ periodStart: value })}
          />
          <TextField
            type="date"
            label="Hasta"
            value={data.periodEnd}
            onChange={(value) => updatePeriod({ periodEnd: value })}
          />
        </div>

        <div className="mt-4 flex flex-col gap-3 rounded-xl bg-emerald-50 px-3.5 py-3 text-sm text-emerald-900 sm:mt-5 sm:flex-row sm:items-center sm:justify-between sm:px-4 dark:border dark:border-emerald-900/70 dark:bg-emerald-950/40 dark:text-emerald-200">
          <p>
            Días de trabajo en este período: <strong>{businessDays.length}</strong>{' '}
            <span className="text-emerald-700 dark:text-emerald-400">
              (sin fines de semana ni festivos)
            </span>
          </p>
          <button
            type="button"
            onClick={goToNextQuincena}
            className="min-h-[42px] w-full rounded-xl border border-emerald-300 bg-white px-3.5 py-2 text-sm font-medium text-emerald-800 hover:bg-emerald-100 sm:w-auto cursor-pointer dark:border-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-200 dark:hover:bg-emerald-900/70"
          >
            Pasar a la siguiente quincena
          </button>
        </div>
      </SectionCard>

      <SectionCard
        title="Tus datos personales"
        description="Escríbelos tal como aparecen en tu documento. Los nombres se escriben en mayúsculas automáticamente."
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField
            className="sm:col-span-2"
            label="Nombre completo"
            placeholder="Ej.: DANIELA ANDREA GÓMEZ CARTAGENA"
            value={data.apprentice.fullName}
            uppercase
            onChange={(value) => updateApprentice({ fullName: value })}
          />
          <SelectField
            label="Tipo de documento"
            value={data.apprentice.documentType}
            options={DOCUMENT_TYPE_OPTIONS}
            onChange={(value) => updateApprentice({ documentType: value })}
          />
          <TextField
            label="Número de documento"
            value={data.apprentice.documentNumber}
            onChange={(value) => updateApprentice({ documentNumber: value })}
          />
          <TextField
            type="tel"
            label="Teléfono de contacto"
            value={data.apprentice.phone}
            onChange={(value) => updateApprentice({ phone: value })}
          />
          <TextField
            type="email"
            label="Correo institucional del SENA"
            value={data.apprentice.institutionalEmail}
            onChange={(value) => updateApprentice({ institutionalEmail: value })}
          />
          <TextField
            type="email"
            label="Correo personal"
            value={data.apprentice.personalEmail}
            onChange={(value) => updateApprentice({ personalEmail: value })}
          />
          <TextField
            label="Dirección de residencia"
            value={data.apprentice.address}
            onChange={(value) => updateApprentice({ address: value })}
          />
          <TextField
            label="Número de ficha"
            value={data.apprentice.groupNumber}
            onChange={(value) => updateApprentice({ groupNumber: value })}
          />
          <SelectField
            label="Modalidad de tu formación"
            value={data.apprentice.trainingModality}
            options={TRAINING_MODALITY_OPTIONS}
            onChange={(value) => updateApprentice({ trainingModality: value })}
          />
          <TextField
            className="sm:col-span-2"
            label="Programa de formación"
            placeholder="Ej.: TECNOLOGÍA EN GESTIÓN DE LA PRODUCCIÓN INDUSTRIAL"
            value={data.apprentice.trainingProgram}
            uppercase
            onChange={(value) => updateApprentice({ trainingProgram: value })}
          />
          <SelectField
            label="Modalidad de tu práctica"
            value={data.apprentice.stageModality}
            options={STAGE_MODALITY_OPTIONS}
            onChange={(value) => updateApprentice({ stageModality: value })}
          />
          <SelectField
            label="¿Haces la práctica en otro país?"
            value={data.apprentice.isAbroad}
            options={YES_NO_OPTIONS}
            onChange={(value) => updateApprentice({ isAbroad: value as YesNoOption })}
          />
          {data.apprentice.isAbroad === 'SI' && (
            <TextField
              label="¿En qué país?"
              value={data.apprentice.country}
              uppercase
              onChange={(value) => updateApprentice({ country: value })}
            />
          )}
        </div>
      </SectionCard>
    </div>
  );
}
