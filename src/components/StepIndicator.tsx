import { Check } from 'lucide-react';
import type { StepDefinition } from '../types/ui';

interface StepIndicatorProps {
  steps: StepDefinition[];
  currentIndex: number;
  onSelect: (index: number) => void;
}

export function StepIndicator({ steps, currentIndex, onSelect }: StepIndicatorProps) {
  const currentStep = steps[currentIndex];
  const progressPercent = Math.round(((currentIndex + 1) / steps.length) * 100);

  return (
    <nav aria-label="Pasos de la bitácora" className="mb-5 sm:mb-6">
      {/* Mobile compact progress header */}
      <div className="mb-3 rounded-xl border border-slate-200 bg-white p-3 shadow-xs sm:hidden dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between gap-2 text-xs">
          <span className="font-semibold text-emerald-700 dark:text-emerald-400">
            Paso {currentIndex + 1} de {steps.length}
          </span>
          <span className="truncate font-semibold text-slate-800 dark:text-slate-100">{currentStep.label}</span>
        </div>
        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
          <div
            className="h-full rounded-full bg-emerald-600 transition-all duration-300 dark:bg-emerald-500"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
        <div className="mt-2.5 grid grid-cols-5 gap-1.5">
          {steps.map((step, index) => {
            const isCurrent = index === currentIndex;
            const isDone = index < currentIndex;
            return (
              <button
                key={step.id}
                type="button"
                onClick={() => onSelect(index)}
                aria-label={`Ir al paso ${index + 1}: ${step.label}`}
                aria-current={isCurrent ? 'step' : undefined}
                className={`flex h-9 items-center justify-center rounded-lg text-xs font-bold transition cursor-pointer ${
                  isCurrent
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : isDone
                      ? 'border border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                      : 'border border-slate-200 bg-slate-50 text-slate-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400'
                }`}
              >
                {isDone ? <Check className="h-3.5 w-3.5" /> : index + 1}
              </button>
            );
          })}
        </div>
      </div>

      {/* Tablet & Desktop full step bar */}
      <ol className="hidden items-center gap-2 sm:flex">
        {steps.map((step, index) => {
          const isCurrent = index === currentIndex;
          const isDone = index < currentIndex;
          return (
            <li key={step.id} className="min-w-0 flex-1">
              <button
                type="button"
                onClick={() => onSelect(index)}
                aria-current={isCurrent ? 'step' : undefined}
                className={`flex w-full min-w-0 items-center justify-center gap-2 rounded-xl px-2.5 py-2.5 text-sm font-medium transition cursor-pointer ${
                  isCurrent
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'bg-white text-slate-600 hover:bg-slate-100 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
                }`}
              >
                <span
                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                    isCurrent
                      ? 'bg-white text-emerald-700'
                      : isDone
                        ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                        : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
                  }`}
                >
                  {isDone ? <Check className="h-3.5 w-3.5" /> : index + 1}
                </span>
                <span className={`truncate ${isCurrent ? 'inline' : 'hidden lg:inline'}`}>
                  {step.label}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
