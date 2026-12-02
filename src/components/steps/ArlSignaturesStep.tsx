import type { ChangeEvent } from 'react';
import { Trash2, Upload } from 'lucide-react';
import { EPP_OPTIONS, RISK_LEVEL_SELECT_OPTIONS, YES_NO_OPTIONS } from '../../constants/options';
import type {
  ArlInfo,
  EppOption,
  SignaturesInfo,
  YesNoOption,
} from '../../types/bitacora';
import { SelectField, TextField } from '../FormField';
import { SectionCard } from '../SectionCard';
import type { StepProps } from './types';

const ACCEPTED_IMAGE_TYPES = ['image/png', 'image/jpeg'];

interface SignatureFieldProps {
  title: string;
  name: string;
  imageUrl?: string;
  onNameChange: (value: string) => void;
  onImageChange: (dataUrl: string | undefined) => void;
}

function SignatureField({
  title,
  name,
  imageUrl,
  onNameChange,
  onImageChange,
}: SignatureFieldProps) {
  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file || !ACCEPTED_IMAGE_TYPES.includes(file.type)) return;
    const reader = new FileReader();
    reader.onload = () => onImageChange(String(reader.result));
    reader.readAsDataURL(file);
  };

  return (
    <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-800 dark:bg-slate-800/30">
      <TextField
        label={title}
        placeholder="NOMBRE COMPLETO"
        value={name}
        uppercase
        onChange={onNameChange}
      />
      <div className="mt-3">
        {imageUrl ? (
          <div className="relative flex h-20 items-center justify-center rounded-lg border border-slate-200 bg-white p-2 dark:border-slate-700">
            <img src={imageUrl} alt={`Firma: ${title}`} className="max-h-full max-w-full object-contain" />
            <button
              type="button"
              onClick={() => onImageChange(undefined)}
              className="absolute top-1 right-1 inline-flex items-center gap-1 rounded-md bg-rose-50 px-2 py-1 text-xs text-rose-600 hover:bg-rose-100 cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Quitar
            </button>
          </div>
        ) : (
          <label className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-slate-300 px-3 py-3 text-sm text-slate-600 hover:border-emerald-400 hover:text-emerald-700 dark:border-slate-700 dark:text-slate-300 dark:hover:border-emerald-500 dark:hover:text-emerald-400">
            <Upload className="h-4 w-4" />
            Subir firma (opcional)
            <input type="file" accept="image/png,image/jpeg" className="hidden" onChange={handleFileChange} />
          </label>
        )}
      </div>
    </div>
  );
}

export function ArlSignaturesStep({ data, onChange }: StepProps) {
  const updateArl = (patch: Partial<ArlInfo>) =>
    onChange((prev) => ({ ...prev, arl: { ...prev.arl, ...patch } }));

  const updateSignatures = (patch: Partial<SignaturesInfo>) =>
    onChange((prev) => ({ ...prev, signatures: { ...prev.signatures, ...patch } }));

  const needsEppExplanation = data.arl.hasEpp !== 'SI';

  return (
    <div className="space-y-6">
      <SectionCard
        title="Seguridad social (ARL)"
        description="Es el seguro de riesgos laborales de tu práctica. Si no estás seguro de una respuesta, pregunta a tu instructor."
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <SelectField
            label="¿Estás afiliado a la ARL?"
            value={data.arl.isAffiliated}
            options={YES_NO_OPTIONS}
            onChange={(value) => updateArl({ isAffiliated: value as YesNoOption })}
          />
          <SelectField
            label="Nivel de riesgo"
            value={data.arl.riskLevel}
            options={RISK_LEVEL_SELECT_OPTIONS}
            onChange={(value) => updateArl({ riskLevel: value })}
          />
          <SelectField
            label="¿El nivel de riesgo corresponde a tus actividades?"
            value={data.arl.matchesActivities}
            options={YES_NO_OPTIONS}
            onChange={(value) => updateArl({ matchesActivities: value as YesNoOption })}
          />
          <SelectField
            label="¿Tienes los elementos de protección personal (EPP)?"
            value={data.arl.hasEpp}
            options={EPP_OPTIONS}
            onChange={(value) => updateArl({ hasEpp: value as EppOption })}
          />
        </div>

        {needsEppExplanation && (
          <div className="mt-4">
            <TextField
              label="Explica por qué"
              hint="Es obligatorio si no tienes EPP o si no aplica."
              placeholder="Ej.: Mis actividades son de oficina y no requieren EPP."
              value={data.arl.eppJustification}
              onChange={(value) => updateArl({ eppJustification: value })}
            />
          </div>
        )}
      </SectionCard>

      <SectionCard
        title="Fecha de entrega y firmas"
        description="Si subes una imagen de firma, esa imagen reemplaza el nombre en texto dentro del Excel."
      >
        <TextField
          type="date"
          label="Fecha en que entregas la bitácora"
          className="max-w-xs"
          value={data.signatures.deliveryDate}
          onChange={(value) => updateSignatures({ deliveryDate: value })}
        />

        <div className="mt-6 grid gap-4 md:grid-cols-3">
          <SignatureField
            title="Tu nombre (aprendiz)"
            name={data.signatures.apprenticeName}
            imageUrl={data.signatures.apprenticeSignatureDataUrl}
            onNameChange={(value) => updateSignatures({ apprenticeName: value })}
            onImageChange={(url) => updateSignatures({ apprenticeSignatureDataUrl: url })}
          />
          <SignatureField
            title="Instructor del SENA"
            name={data.signatures.instructorName}
            imageUrl={data.signatures.instructorSignatureDataUrl}
            onNameChange={(value) => updateSignatures({ instructorName: value })}
            onImageChange={(url) => updateSignatures({ instructorSignatureDataUrl: url })}
          />
          <SignatureField
            title="Jefe o supervisor en la empresa"
            name={data.signatures.supervisorName}
            imageUrl={data.signatures.supervisorSignatureDataUrl}
            onNameChange={(value) => updateSignatures({ supervisorName: value })}
            onImageChange={(url) => updateSignatures({ supervisorSignatureDataUrl: url })}
          />
        </div>
      </SectionCard>
    </div>
  );
}
