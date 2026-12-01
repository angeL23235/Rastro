import { Check } from 'lucide-react';
import type { StepDefinition } from '../types/ui';

interface StepIndicatorProps {
  steps: StepDefinition[];
  currentIndex: number;
  onSelect: (index: number) => void;
}

export function StepIndicator({ steps, currentIndex, onSelect }: StepIndicatorProps) {
  return (
    <nav aria-label="Pasos de la bitácora" className="mb-6">
      <ol className="flex items-center gap-1.5 sm:gap-2">
        {steps.map((step, index) => {
          const isCurrent = index === currentIndex;
          const isDone = index < currentIndex;
          return (
            <li key={step.id} className="min-w-0 flex-1">
              <button
                type="button"
                onClick={() => onSelect(index)}
                aria-current={isCurrent ? 'step' : undefined}
                className={`flex w-full min-w-0 items-center justify-center gap-2 rounded-xl px-2 py-2.5 text-sm font-medium transition cursor-pointer ${
                  isCurrent
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'bg-white text-slate-600 hover:bg-slate-100'
                }`}
              >
                <span
                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                    isCurrent
                      ? 'bg-white text-emerald-700'
                      : isDone
                        ? 'bg-emerald-100 text-emerald-700'
                        : 'bg-slate-100 text-slate-500'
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
