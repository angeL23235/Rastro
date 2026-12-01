import { AlertCircle, AlertTriangle, CheckCircle2, FileSpreadsheet } from 'lucide-react';
import type { BitacoraData, ValidationIssue } from '../../types/bitacora';
import { formatDisplayDate, formatPeriodLabel } from '../../utils/colombiaHolidays';
import { SectionCard } from '../SectionCard';
import { isActivityComplete } from './ActivityCard';

interface ReviewStepProps {
  data: BitacoraData;
  issues: ValidationIssue[];
  isExporting: boolean;
  onDownload: () => void;
}

interface SummaryItemProps {
  label: string;
  value: string;
}

function SummaryItem({ label, value }: SummaryItemProps) {
  return (
    <div className="rounded-xl bg-slate-50 px-4 py-3 dark:bg-slate-800/60">
      <dt className="text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">
        {label}
      </dt>
      <dd className="mt-1 text-sm font-semibold text-slate-900 dark:text-slate-100">{value}</dd>
    </div>
  );
}

function groupIssuesBySection(issues: ValidationIssue[]): Array<[string, ValidationIssue[]]> {
  const groups = new Map<string, ValidationIssue[]>();
  for (const issue of issues) {
    const list = groups.get(issue.section) ?? [];
    list.push(issue);
    groups.set(issue.section, list);
  }
  return Array.from(groups.entries());
}

export function ReviewStep({ data, issues, isExporting, onDownload }: ReviewStepProps) {
  const errorCount = issues.filter((issue) => issue.severity === 'error').length;
  const completedCount = data.activities.filter(isActivityComplete).length;
  const bitacoraLabel = String(data.bitacoraNumber).padStart(2, '0');
  const groupedIssues = groupIssuesBySection(issues);

  return (
    <div className="space-y-6">
      <SectionCard title="Resumen de tu bitácora" description="Revisa que los datos principales sean correctos.">
        <dl className="grid gap-3 sm:grid-cols-2">
          <SummaryItem label="Bitácora" value={`N° ${bitacoraLabel}`} />
          <SummaryItem label="Período" value={formatPeriodLabel(data.periodStart, data.periodEnd) || 'Sin fechas'} />
          <SummaryItem label="Aprendiz" value={data.apprentice.fullName || 'Sin nombre'} />
          <SummaryItem label="Empresa" value={data.company.name || 'Sin empresa'} />
          <SummaryItem
            label="Actividades completas"
            value={`${completedCount} de ${data.activities.length}`}
          />
          <SummaryItem
            label="Fecha de entrega"
            value={formatDisplayDate(data.signatures.deliveryDate) || 'Sin fecha'}
          />
        </dl>
      </SectionCard>

      <SectionCard
        title="Pendientes antes de entregar"
        description={
          issues.length === 0
            ? 'No encontramos pendientes.'
            : `Encontramos ${errorCount} punto(s) importante(s) y ${issues.length - errorCount} recomendación(es).`
        }
      >
        {issues.length === 0 ? (
          <div className="flex items-center gap-3 rounded-xl bg-emerald-50 px-4 py-4 text-emerald-900 dark:border dark:border-emerald-900/70 dark:bg-emerald-950/40 dark:text-emerald-200">
            <CheckCircle2 className="h-6 w-6 shrink-0 text-emerald-600 dark:text-emerald-400" />
            <p className="text-sm font-medium">Todo está listo para descargar.</p>
          </div>
        ) : (
          <div className="space-y-5">
            {groupedIssues.map(([section, sectionIssues]) => (
              <div key={section}>
                <h3 className="mb-2 text-sm font-semibold text-slate-800 dark:text-slate-200">{section}</h3>
                <ul className="space-y-2">
                  {sectionIssues.map((issue) => {
                    const isError = issue.severity === 'error';
                    const Icon = isError ? AlertCircle : AlertTriangle;
                    return (
                      <li
                        key={issue.id}
                        className={`flex items-start gap-2.5 rounded-xl px-3.5 py-2.5 text-sm ${
                          isError
                            ? 'bg-rose-50 text-rose-900 dark:border dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-200'
                            : 'bg-amber-50 text-amber-900 dark:border dark:border-amber-900/60 dark:bg-amber-950/50 dark:text-amber-200'
                        }`}
                      >
                        <Icon
                          className={`mt-0.5 h-4 w-4 shrink-0 ${
                            isError
                              ? 'text-rose-600 dark:text-rose-400'
                              : 'text-amber-600 dark:text-amber-400'
                          }`}
                        />
                        <div>
                          <p>{issue.message}</p>
                          {issue.suggestion && (
                            <p className="mt-0.5 text-xs opacity-80">{issue.suggestion}</p>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
        )}
      </SectionCard>

      <div className="flex flex-col items-center gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-6 text-center dark:border-emerald-900/70 dark:bg-emerald-950/40">
        <p className="text-sm text-emerald-900 dark:text-emerald-200">
          {errorCount === 0
            ? 'Cuando estés listo, descarga tu bitácora.'
            : 'Te recomendamos corregir los pendientes antes de descargar.'}
        </p>
        <button
          type="button"
          onClick={onDownload}
          disabled={isExporting}
          className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-6 py-3 text-base font-semibold text-white shadow-sm transition hover:bg-emerald-700 disabled:opacity-60 cursor-pointer"
        >
          <FileSpreadsheet className="h-5 w-5" />
          {isExporting ? 'Preparando archivo…' : 'Descargar bitácora en Excel'}
        </button>
      </div>
    </div>
  );
}
