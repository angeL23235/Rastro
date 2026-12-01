import { ALTERNATIVE_OPTIONS } from '../../constants/defaults';
import type { BitacoraData, ProductiveStageAlternative } from '../../types/bitacora';
import { TextField } from '../FormField';
import { SectionCard } from '../SectionCard';
import type { StepProps } from './types';

export function CompanyStep({ data, onChange }: StepProps) {
  const updateCompany = (patch: Partial<BitacoraData['company']>) =>
    onChange((prev) => ({ ...prev, company: { ...prev.company, ...patch } }));

  const updateSupervisor = (patch: Partial<BitacoraData['supervisor']>) =>
    onChange((prev) => ({ ...prev, supervisor: { ...prev.supervisor, ...patch } }));

  const updateInstructor = (patch: Partial<BitacoraData['instructor']>) =>
    onChange((prev) => ({ ...prev, instructor: { ...prev.instructor, ...patch } }));

  return (
    <div className="space-y-6">
      <SectionCard
        title="La empresa donde haces tu práctica"
        description="Usa el nombre tal como aparece en el RUT de la empresa."
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField
            className="sm:col-span-2"
            label="Nombre de la empresa"
            placeholder="Ej.: CHAMELA S.A.S."
            value={data.company.name}
            uppercase
            onChange={(value) => updateCompany({ name: value })}
          />
          <TextField
            label="NIT"
            placeholder="Ej.: 800072618-1"
            value={data.company.nit}
            onChange={(value) => updateCompany({ nit: value })}
          />
          <TextField
            label="Dirección de la empresa"
            value={data.company.address}
            onChange={(value) => updateCompany({ address: value })}
          />
        </div>
      </SectionCard>

      <SectionCard
        title="Tu jefe o supervisor en la empresa"
        description="La persona de la empresa que te acompaña y firma la bitácora."
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField
            className="sm:col-span-2"
            label="Nombre completo (con sus dos apellidos)"
            placeholder="Ej.: JULIANA PALACIOS RUIZ"
            value={data.supervisor.fullName}
            uppercase
            onChange={(value) => updateSupervisor({ fullName: value })}
          />
          <TextField
            label="Cargo"
            placeholder="Ej.: Directora de producción"
            value={data.supervisor.role}
            onChange={(value) => updateSupervisor({ role: value })}
          />
          <TextField
            type="tel"
            label="Teléfono"
            value={data.supervisor.phone}
            onChange={(value) => updateSupervisor({ phone: value })}
          />
          <TextField
            className="sm:col-span-2"
            type="email"
            label="Correo electrónico"
            value={data.supervisor.email}
            onChange={(value) => updateSupervisor({ email: value })}
          />
        </div>
      </SectionCard>

      <SectionCard title="Tu instructor del SENA" description="El instructor que hace seguimiento a tu práctica.">
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField
            label="Nombre completo"
            placeholder="Ej.: EMERIO CORREA CORREA"
            value={data.instructor.fullName}
            uppercase
            onChange={(value) => updateInstructor({ fullName: value })}
          />
          <TextField
            type="email"
            label="Correo electrónico"
            value={data.instructor.email}
            onChange={(value) => updateInstructor({ email: value })}
          />
        </div>
      </SectionCard>

      <SectionCard
        title="Tipo de práctica"
        description="Elige la opción que corresponde a tu etapa productiva."
      >
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {ALTERNATIVE_OPTIONS.map((option) => {
            const isSelected = data.alternative === option.value;
            return (
              <button
                key={option.value}
                type="button"
                aria-pressed={isSelected}
                onClick={() =>
                  onChange((prev) => ({
                    ...prev,
                    alternative: option.value as ProductiveStageAlternative,
                  }))
                }
                className={`rounded-xl border px-4 py-3 text-left text-sm font-medium transition cursor-pointer ${
                  isSelected
                    ? 'border-emerald-500 bg-emerald-50 text-emerald-900 ring-2 ring-emerald-500/20 dark:border-emerald-500 dark:bg-emerald-950/50 dark:text-emerald-200 dark:ring-emerald-400/20'
                    : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-200 dark:hover:border-slate-600 dark:hover:bg-slate-800'
                }`}
              >
                {option.label}
              </button>
            );
          })}
        </div>
      </SectionCard>
    </div>
  );
}
