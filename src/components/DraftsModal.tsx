import type { ChangeEvent } from 'react';
import { Download, FileJson, FolderOpen, Trash2, Upload, X } from 'lucide-react';
import type { BitacoraData } from '../types/bitacora';
import { formatPeriodLabel } from '../utils/colombiaHolidays';
import { exportBitacoraJson } from '../utils/storage';
import { confirmAction } from '../utils/alerts';

interface DraftsModalProps {
  isOpen: boolean;
  onClose: () => void;
  drafts: BitacoraData[];
  currentData: BitacoraData;
  onSelectDraft: (draft: BitacoraData) => void;
  onDeleteDraft: (id: string) => void;
  onImportJson: (data: BitacoraData) => void;
}

export function DraftsModal({
  isOpen,
  onClose,
  drafts,
  currentData,
  onSelectDraft,
  onDeleteDraft,
  onImportJson,
}: DraftsModalProps) {
  if (!isOpen) return null;

  const handleImportFile = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as BitacoraData;
        if (parsed && parsed.apprentice && Array.isArray(parsed.activities)) {
          onImportJson(parsed);
          onClose();
        }
      } catch {
        // Ignore invalid JSON silently
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 p-0 backdrop-blur-xs sm:items-center sm:p-4 dark:bg-slate-950/75">
      <div className="max-h-[88dvh] w-full max-w-xl overflow-y-auto rounded-t-2xl bg-white shadow-xl sm:rounded-2xl dark:border dark:border-slate-800 dark:bg-slate-900">
        <div className="sticky top-0 flex items-center justify-between border-b border-slate-100 bg-white px-4 py-3.5 sm:px-5 sm:py-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-2">
            <FolderOpen className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Bitácoras guardadas
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 cursor-pointer dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-5">
          <div className="mb-4 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => exportBitacoraJson(currentData)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <Download className="h-3.5 w-3.5" />
              Descargar copia de seguridad
            </button>
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700">
              <Upload className="h-3.5 w-3.5" />
              Cargar copia de seguridad
              <input
                type="file"
                accept="application/json"
                onChange={handleImportFile}
                className="hidden"
              />
            </label>
          </div>

          {drafts.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 p-8 text-center dark:border-slate-700">
              <FileJson className="mx-auto h-8 w-8 text-slate-300 dark:text-slate-600" />
              <p className="mt-2 text-sm font-medium text-slate-600 dark:text-slate-300">
                No tienes borradores guardados todavía.
              </p>
              <p className="mt-1 text-xs text-slate-400 dark:text-slate-500">
                Usa el botón "Guardar" de la parte superior para conservar tus bitácoras.
              </p>
            </div>
          ) : (
            <div className="max-h-80 space-y-2 overflow-y-auto pr-1">
              {drafts.map((draft) => (
                <div
                  key={draft.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 p-3 hover:border-emerald-300 dark:border-slate-800 dark:bg-slate-800/40 dark:hover:border-emerald-600"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                      Bitácora N° {String(draft.bitacoraNumber).padStart(2, '0')} —{' '}
                      {draft.apprentice.fullName || 'Sin aprendiz'}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {formatPeriodLabel(draft.periodStart, draft.periodEnd)} ·{' '}
                      {draft.activities.length} actividad(es)
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        onSelectDraft(draft);
                        onClose();
                      }}
                      className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 cursor-pointer"
                    >
                      Cargar
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        const confirmed = await confirmAction({
                          title: '¿Eliminar este borrador?',
                          text: `Se borrará la Bitácora N° ${String(draft.bitacoraNumber).padStart(2, '0')} de tus guardadas.`,
                          confirmText: 'Sí, eliminar',
                          variant: 'danger',
                        });
                        if (confirmed) onDeleteDraft(draft.id);
                      }}
                      className="rounded-lg border border-rose-200 p-1.5 text-rose-600 hover:bg-rose-50 cursor-pointer dark:border-rose-900/60 dark:text-rose-400 dark:hover:bg-rose-950/60"
                      title="Eliminar borrador"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
