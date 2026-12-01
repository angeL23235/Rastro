import { CalendarPlus, Plus } from 'lucide-react';
import { createActivityId } from '../../constants/defaults';
import type { ActivityItem } from '../../types/bitacora';
import { getBusinessDaysInRange } from '../../utils/colombiaHolidays';
import { confirmAction } from '../../utils/alerts';
import { SectionCard } from '../SectionCard';
import { ActivityCard, isActivityComplete } from './ActivityCard';
import type { StepProps } from './types';

function createActivity(competency: string, date: string): ActivityItem {
  return {
    id: createActivityId(),
    description: '',
    competency,
    startDate: date,
    endDate: date,
    evidence: '',
    observations: '',
  };
}

export function ActivitiesStep({ data, onChange }: StepProps) {
  const { businessDays } = getBusinessDaysInRange(data.periodStart, data.periodEnd);
  const defaultCompetency = data.competenciesCatalog[0] ?? '';
  const completedCount = data.activities.filter(isActivityComplete).length;

  const updateActivity = (id: string, patch: Partial<ActivityItem>) =>
    onChange((prev) => ({
      ...prev,
      activities: prev.activities.map((act) => (act.id === id ? { ...act, ...patch } : act)),
    }));

  const addActivity = () => {
    const lastDate = data.activities[data.activities.length - 1]?.endDate || data.periodStart;
    onChange((prev) => ({
      ...prev,
      activities: [...prev.activities, createActivity(defaultCompetency, lastDate)],
    }));
  };

  const duplicateActivity = (activity: ActivityItem) =>
    onChange((prev) => {
      const index = prev.activities.findIndex((act) => act.id === activity.id);
      const next = [...prev.activities];
      next.splice(index + 1, 0, { ...activity, id: createActivityId() });
      return { ...prev, activities: next };
    });

  const deleteActivity = async (id: string) => {
    const confirmed = await confirmAction({
      title: '¿Eliminar esta actividad?',
      text: 'Esta acción quitará la tarjeta de tu bitácora.',
      confirmText: 'Sí, eliminar',
      variant: 'danger',
    });
    if (!confirmed) return;
    onChange((prev) => ({
      ...prev,
      activities: prev.activities.filter((act) => act.id !== id),
    }));
  };

  const createRowsForWorkDays = async () => {
    if (data.activities.length > 0) {
      const confirmed = await confirmAction({
        title: '¿Crear una fila por cada día de trabajo?',
        text: 'Las actividades que ya tienen una de esas fechas se conservarán y las demás se eliminarán.',
        confirmText: 'Sí, crear filas',
      });
      if (!confirmed) return;
    }

    const existingByStart = new Map<string, ActivityItem>();
    for (const act of data.activities) {
      if (act.startDate && !existingByStart.has(act.startDate)) {
        existingByStart.set(act.startDate, act);
      }
    }

    const generated = businessDays.map((dayIso) => {
      const existing = existingByStart.get(dayIso);
      return existing
        ? { ...existing, startDate: dayIso, endDate: dayIso }
        : createActivity(defaultCompetency, dayIso);
    });

    onChange((prev) => ({ ...prev, activities: generated }));
  };

  return (
    <div className="space-y-6">
      <SectionCard
        title="Tus actividades"
        description="Cada tarjeta es un día (o un rango de días) de trabajo. Describe qué hiciste y qué evidencia quedó."
      >
        <div className="flex flex-col gap-3 rounded-xl bg-slate-50 p-3.5 sm:flex-row sm:items-center sm:justify-between sm:p-4 dark:bg-slate-800/60">
          <p className="text-sm text-slate-700 dark:text-slate-200">
            <strong>{completedCount} de {data.activities.length}</strong> actividades completas
          </p>
          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
            <button
              type="button"
              onClick={createRowsForWorkDays}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-sm font-semibold text-white shadow-sm hover:bg-emerald-700 sm:w-auto cursor-pointer"
            >
              <CalendarPlus className="h-4 w-4 shrink-0" />
              Crear por días de trabajo ({businessDays.length})
            </button>
            <button
              type="button"
              onClick={addActivity}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 sm:w-auto cursor-pointer dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <Plus className="h-4 w-4 shrink-0" />
              Agregar actividad
            </button>
          </div>
        </div>
      </SectionCard>

      {data.activities.length === 0 ? (
        <div className="rounded-2xl border-2 border-dashed border-slate-300 bg-white p-10 text-center dark:border-slate-700 dark:bg-slate-900">
          <p className="text-base font-medium text-slate-800 dark:text-slate-100">
            Aún no tienes actividades
          </p>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Presiona <strong>"Crear una fila por cada día de trabajo"</strong> para empezar. Luego solo completa lo que hiciste cada día.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {data.activities.map((activity, index) => (
            <ActivityCard
              key={activity.id}
              index={index}
              activity={activity}
              competencies={data.competenciesCatalog}
              onChange={(patch) => updateActivity(activity.id, patch)}
              onDuplicate={() => duplicateActivity(activity)}
              onDelete={() => deleteActivity(activity.id)}
            />
          ))}
        </div>
      )}
    </div>
  );
}
