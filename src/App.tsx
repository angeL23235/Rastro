import { useEffect, useMemo, useRef, useState } from 'react';
import type { ChangeEvent } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  FilePlus2,
  FileUp,
  FolderOpen,
  Moon,
  Save,
  Sparkles,
  Sun,
} from 'lucide-react';
import { ChatAssistant } from './components/ChatAssistant';
import { DraftsModal } from './components/DraftsModal';
import { StepIndicator } from './components/StepIndicator';
import { ActivitiesStep } from './components/steps/ActivitiesStep';
import { ArlSignaturesStep } from './components/steps/ArlSignaturesStep';
import { CompanyStep } from './components/steps/CompanyStep';
import { PersonalStep } from './components/steps/PersonalStep';
import { ReviewStep } from './components/steps/ReviewStep';
import { createEmptyBitacora } from './constants/defaults';
import type { BitacoraData } from './types/bitacora';
import type { StepDefinition } from './types/ui';
import { generateBitacoraExcel } from './utils/excelGenerator';
import { importBitacoraFromExcel } from './utils/excelImporter';
import {
  loadCurrentBitacora,
  loadSavedDrafts,
  saveCurrentBitacora,
  saveDraft,
  deleteDraft,
} from './utils/storage';
import { normalizeBitacoraData, validateBitacora } from './utils/validators';
import { chooseExcelImportMode, confirmAction } from './utils/alerts';
import { applyTheme, getInitialTheme, type ThemeMode } from './utils/theme';

const STEPS: StepDefinition[] = [
  { id: 'personal', label: 'Tus datos' },
  { id: 'company', label: 'Empresa' },
  { id: 'activities', label: 'Actividades' },
  { id: 'arl', label: 'ARL y firmas' },
  { id: 'review', label: 'Revisar y descargar' },
];

export function App() {
  const [data, setData] = useState<BitacoraData>(
    () => loadCurrentBitacora() ?? createEmptyBitacora()
  );
  const [drafts, setDrafts] = useState<BitacoraData[]>(() => loadSavedDrafts());
  const [stepIndex, setStepIndex] = useState(0);
  const [isDraftsOpen, setIsDraftsOpen] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [isImportingExcel, setIsImportingExcel] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [theme, setTheme] = useState<ThemeMode>(() => getInitialTheme());
  const excelInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    saveCurrentBitacora(data);
  }, [data]);

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  const issues = useMemo(() => validateBitacora(data), [data]);
  const bitacoraLabel = String(data.bitacoraNumber).padStart(2, '0');
  const currentStep = STEPS[stepIndex];
  const isLastStep = stepIndex === STEPS.length - 1;

  const showToast = (message: string) => {
    setToast(message);
    window.setTimeout(() => setToast(null), 3500);
  };

  const goToStep = (index: number) => {
    setStepIndex(Math.min(Math.max(index, 0), STEPS.length - 1));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSaveDraft = () => {
    const normalized = normalizeBitacoraData(data);
    setData(normalized);
    setDrafts(saveDraft(normalized));
    showToast(`Bitácora N° ${bitacoraLabel} guardada. La encuentras en "Guardadas".`);
  };

  const handleDownload = async () => {
    setIsExporting(true);
    try {
      const normalized = normalizeBitacoraData(data);
      setData(normalized);
      await generateBitacoraExcel(normalized);
      showToast('Tu bitácora se descargó en Excel.');
    } catch (error) {
      console.error('Excel generation failed:', error);
      showToast('No se pudo crear el Excel. Intenta de nuevo.');
    } finally {
      setIsExporting(false);
    }
  };

  const handleNewBlank = async () => {
    const confirmed = await confirmAction({
      title: '¿Empezar una bitácora nueva?',
      text: 'Lo que tienes escrito se borrará si no lo guardaste antes.',
      confirmText: 'Sí, empezar nueva',
      variant: 'danger',
    });
    if (!confirmed) return;
    setData(createEmptyBitacora());
    goToStep(0);
    showToast('Bitácora nueva lista.');
  };

  const handleImportExcelFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    const choice = await chooseExcelImportMode(file.name);
    if (choice === 'cancel') return;

    setIsImportingExcel(true);
    try {
      const advanceToNextQuincena = choice === 'next_quincena';
      const result = await importBitacoraFromExcel(file, { advanceToNextQuincena });
      setData(result.bitacora);
      if (advanceToNextQuincena) {
        goToStep(2); // Jump straight to Activities step!
        showToast(
          `Datos copiados desde Bitácora N° ${String(result.sourceNumber).padStart(2, '0')}. Lista la N° ${String(result.bitacora.bitacoraNumber).padStart(2, '0')} para llenar actividades.`
        );
      } else {
        goToStep(0);
        showToast(
          `Bitácora N° ${String(result.sourceNumber).padStart(2, '0')} cargada con ${result.importedActivitiesCount} actividad(es).`
        );
      }
    } catch (error) {
      console.error('Excel import failed:', error);
      showToast('No se pudo leer ese Excel. Verifica que sea un archivo .xlsx de bitácora SENA.');
    } finally {
      setIsImportingExcel(false);
    }
  };

  const renderCurrentStep = () => {
    switch (currentStep.id) {
      case 'personal':
        return <PersonalStep data={data} onChange={setData} />;
      case 'company':
        return <CompanyStep data={data} onChange={setData} />;
      case 'activities':
        return <ActivitiesStep data={data} onChange={setData} />;
      case 'arl':
        return <ArlSignaturesStep data={data} onChange={setData} />;
      default:
        return (
          <ReviewStep
            data={data}
            issues={issues}
            isExporting={isExporting}
            onDownload={handleDownload}
          />
        );
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 transition-colors dark:bg-slate-950">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-xs dark:border-slate-800 dark:bg-slate-900/95">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-2 px-3.5 py-3 sm:px-6 sm:py-4">
          <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
            <img
              src="/sena-logo.png"
              alt="Logo SENA"
              className="h-8 w-8 shrink-0 object-contain sm:h-10 sm:w-10"
            />
            <div className="min-w-0">
              <h1 className="truncate text-base font-bold text-slate-900 sm:text-lg dark:text-slate-100">
                Mis bitácoras SENA
              </h1>
              <p className="text-xs text-slate-500 sm:text-sm dark:text-slate-400">
                Bitácora N° {bitacoraLabel}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
              title={theme === 'dark' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
              className="inline-flex h-[40px] w-[40px] items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 cursor-pointer dark:border-slate-700 dark:bg-slate-800 dark:text-amber-300 dark:hover:bg-slate-700"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={handleNewBlank}
              title="Empezar una bitácora nueva"
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 sm:px-3 sm:text-sm cursor-pointer dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <FilePlus2 className="h-4 w-4 shrink-0" />
              <span className="hidden sm:inline">Nueva</span>
            </button>
            <button
              type="button"
              onClick={() => setIsDraftsOpen(true)}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 sm:px-3 sm:text-sm cursor-pointer dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <FolderOpen className="h-4 w-4 shrink-0" />
              <span className="hidden xs:inline sm:inline">Guardadas</span>
              <span className="rounded-full bg-slate-100 px-1.5 py-0.5 text-[11px] font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                {drafts.length}
              </span>
            </button>
            <button
              type="button"
              onClick={handleSaveDraft}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 sm:text-sm cursor-pointer dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
            >
              <Save className="h-4 w-4 shrink-0" />
              Guardar
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-3.5 py-4 pb-28 sm:px-6 sm:py-8 sm:pb-10">
        {/* Quick import from existing Excel bitácora */}
        <div className="mb-4 flex flex-col gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5 sm:mb-6 sm:flex-row sm:items-center sm:justify-between sm:px-4 dark:border-emerald-900/70 dark:bg-emerald-950/40">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-emerald-950 dark:text-emerald-200">
              ¿Ya tienes una bitácora anterior en Excel?
            </p>
            <p className="text-xs text-emerald-800 dark:text-emerald-300/80">
              Súbela para copiar tus datos repetitivos y llenar solo las actividades nuevas.
            </p>
          </div>
          <input
            ref={excelInputRef}
            type="file"
            accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            onChange={handleImportExcelFile}
            className="hidden"
          />
          <button
            type="button"
            disabled={isImportingExcel}
            onClick={() => excelInputRef.current?.click()}
            className="inline-flex min-h-[42px] w-full shrink-0 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-emerald-700 disabled:opacity-60 sm:w-auto cursor-pointer"
          >
            <FileUp className="h-4 w-4 shrink-0" />
            {isImportingExcel ? 'Leyendo Excel…' : 'Cargar Excel anterior'}
          </button>
        </div>

        <StepIndicator steps={STEPS} currentIndex={stepIndex} onSelect={goToStep} />

        {renderCurrentStep()}

        {/* Sticky bottom navigation on mobile, normal footer on desktop */}
        <footer className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 px-3.5 py-3 shadow-[0_-4px_12px_rgba(15,23,42,0.06)] backdrop-blur-xs sm:static sm:mt-6 sm:border-t sm:bg-transparent sm:px-0 sm:pt-5 sm:pb-0 sm:shadow-none dark:border-slate-800 dark:bg-slate-900/95 sm:dark:bg-transparent">
          <div className="mx-auto flex max-w-4xl items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => goToStep(stepIndex - 1)}
              disabled={stepIndex === 0}
              className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:hover:bg-white sm:flex-none cursor-pointer disabled:cursor-not-allowed dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 dark:disabled:hover:bg-slate-800"
            >
              <ArrowLeft className="h-4 w-4" />
              Anterior
            </button>

            {!isLastStep ? (
              <button
                type="button"
                onClick={() => goToStep(stepIndex + 1)}
                className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-slate-800 sm:flex-none cursor-pointer dark:bg-emerald-600 dark:hover:bg-emerald-500"
              >
                Siguiente
                <ArrowRight className="h-4 w-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={handleDownload}
                disabled={isExporting}
                className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-emerald-700 disabled:opacity-60 sm:hidden cursor-pointer"
              >
                {isExporting ? 'Preparando…' : 'Descargar Excel'}
              </button>
            )}
          </div>
        </footer>
      </main>

      <ChatAssistant
        data={data}
        issues={issues}
        isExporting={isExporting}
        onChange={setData}
        onDownload={handleDownload}
        onSwitchToForm={() => goToStep(STEPS.length - 1)}
      />

      {toast && (
        <div className="fixed right-24 bottom-20 left-3.5 z-50 flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-3 text-sm font-medium text-white shadow-lg sm:right-auto sm:bottom-6 sm:left-6 sm:max-w-sm dark:border dark:border-slate-700 dark:bg-slate-800">
          <Sparkles className="h-4 w-4 shrink-0 text-emerald-400" />
          <span>{toast}</span>
        </div>
      )}

      <DraftsModal
        isOpen={isDraftsOpen}
        onClose={() => setIsDraftsOpen(false)}
        drafts={drafts}
        currentData={data}
        onSelectDraft={(draft) => {
          setData(draft);
          goToStep(0);
          showToast(`Bitácora N° ${String(draft.bitacoraNumber).padStart(2, '0')} cargada.`);
        }}
        onDeleteDraft={(id) => {
          setDrafts(deleteDraft(id));
          showToast('Borrador eliminado.');
        }}
        onImportJson={(imported) => {
          setData(imported);
          goToStep(0);
          showToast('Copia de seguridad cargada correctamente.');
        }}
      />
    </div>
  );
}
