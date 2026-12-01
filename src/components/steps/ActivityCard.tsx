import { AlertTriangle, CheckCircle2, Copy, Trash2 } from 'lucide-react';
import { SUGGESTED_FIRST_PERSON_VERBS } from '../../constants/defaults';
import type { ActivityItem } from '../../types/bitacora';
import {
  formatDisplayDate,
  getColombianHolidayName,
  getDateRangeIso,
  getWeekendWorkDays,
} from '../../utils/colombiaHolidays';
import { capitalizeFirst } from '../../utils/text';
import { SelectField, TextAreaField, TextField } from '../FormField';

interface ActivityCardProps {
  index: number;
  activity: ActivityItem;
  competencies: string[];
  onChange: (patch: Partial<ActivityItem>) => void;
  onDuplicate: () => void;
  onDelete: () => void;
}

export function isActivityComplete(activity: ActivityItem): boolean {
  return Boolean(
    activity.description.trim() &&
      activity.evidence.trim() &&
      activity.competency &&
      activity.startDate &&
      activity.endDate
  );
}

function getDateWarnings(startDate: string, endDate: string): string[] {
  const range = getDateRangeIso(startDate, endDate);
  const warnings = range.flatMap((iso) => {
    const holidayName = getColombianHolidayName(iso);
    return holidayName ? [`${formatDisplayDate(iso)} es festivo (${holidayName})`] : [];
  });
  const weekendDays = getWeekendWorkDays(startDate, endDate);
  if (weekendDays.length > 0) {
    warnings.push(`Incluye fin de semana (${weekendDays.map(formatDisplayDate).join(', ')})`);
  }
  return warnings;
}

export function ActivityCard({
  index,
  activity,
  competencies,
  onChange,
  onDuplicate,
  onDelete,
}: ActivityCardProps) {
  const complete = isActivityComplete(activity);
  const dateWarnings = getDateWarnings(activity.startDate, activity.endDate);
  const verbExamples = SUGGESTED_FIRST_PERSON_VERBS.slice(0, 4).join(', ');

  const handleStartDateChange = (value: string) => {
    onChange({
      startDate: value,
      endDate: !activity.endDate || activity.endDate < value ? value : activity.endDate,
    });
  };

  return (
    <article className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:rounded-2xl sm:p-5 dark:border-slate-800 dark:bg-slate-900">
      <header className="mb-4 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Actividad {index + 1}
          </h3>
          {complete ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-medium text-emerald-800 dark:bg-emerald-950/80 dark:text-emerald-300">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Completa
            </span>
          ) : (
            <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-medium text-amber-800 dark:bg-amber-950/80 dark:text-amber-300">
              Faltan datos
            </span>
          )}
        </div>
        <div className="flex gap-1.5">
          <button
            type="button"
            onClick={onDuplicate}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 sm:border-0 sm:text-sm cursor-pointer dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <Copy className="h-4 w-4" />
            Duplicar
          </button>
          <button
            type="button"
            onClick={onDelete}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-rose-200 px-2.5 py-1.5 text-xs font-medium text-rose-600 hover:bg-rose-50 sm:border-0 sm:text-sm cursor-pointer dark:border-rose-900/60 dark:text-rose-400 dark:hover:bg-rose-950/60"
          >
            <Trash2 className="h-4 w-4" />
            Eliminar
          </button>
        </div>
      </header>

      <div className="grid gap-4 sm:grid-cols-2">
        <TextField
          type="date"
          label="Desde"
          value={activity.startDate}
          onChange={handleStartDateChange}
        />
        <TextField
          type="date"
          label="Hasta"
          value={activity.endDate}
          onChange={(value) => onChange({ endDate: value })}
        />
      </div>

      {dateWarnings.length > 0 && (
        <div className="mt-3 flex items-start gap-2 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800 dark:border dark:border-amber-900/60 dark:bg-amber-950/50 dark:text-amber-200">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{dateWarnings.join('. ')}. Revisa las fechas.</span>
        </div>
      )}

      <div className="mt-4 space-y-4">
        <TextAreaField
          label="¿Qué hiciste?"
          hint={`Empieza con un verbo en primera persona, por ejemplo: ${verbExamples}.`}
          placeholder="Ej.: Registré los tiempos de producción del módulo en el tablero diario."
          value={activity.description}
          onChange={(value) => onChange({ description: capitalizeFirst(value) })}
        />
        <TextAreaField
          label="¿Qué evidencia quedó?"
          hint="El documento o producto que demuestra lo que hiciste."
          placeholder="Ej.: Tablero de control de producción en Excel"
          rows={2}
          value={activity.evidence}
          onChange={(value) => onChange({ evidence: value })}
        />
      </div>

      <details className="group mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-800/50">
        <summary className="cursor-pointer text-sm font-medium text-slate-700 dark:text-slate-200">
          Más opciones (competencia y observaciones)
        </summary>
        <div className="mt-4 space-y-4">
          <SelectField
            label="Competencia del programa que aplicaste"
            value={activity.competency}
            options={competencies.map((competency) => ({ value: competency, label: competency }))}
            onChange={(value) => onChange({ competency: value })}
          />
          <TextAreaField
            label="Observaciones (opcional)"
            hint="Solo si hubo algo que aclarar, por ejemplo una inasistencia justificada."
            rows={2}
            value={activity.observations}
            onChange={(value) => onChange({ observations: capitalizeFirst(value) })}
          />
        </div>
      </details>
    </article>
  );
}
