import type { ReactNode } from 'react';

interface SectionCardProps {
  title: string;
  description?: string;
  children: ReactNode;
}

export function SectionCard({ title, description, children }: SectionCardProps) {
  return (
    <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:rounded-2xl sm:p-6 dark:border-slate-800 dark:bg-slate-900">
      <header className="mb-4 sm:mb-5">
        <h2 className="text-base font-semibold text-slate-900 sm:text-lg dark:text-slate-100">{title}</h2>
        {description && (
          <p className="mt-1 text-xs text-slate-500 sm:text-sm dark:text-slate-400">{description}</p>
        )}
      </header>
      {children}
    </section>
  );
}
