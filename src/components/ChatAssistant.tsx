import { useEffect, useMemo, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import {
  AlertCircle,
  Bot,
  CheckCircle2,
  FileSpreadsheet,
  Pencil,
  RotateCcw,
  Send,
  SlidersHorizontal,
  Undo2,
  User,
} from 'lucide-react';
import type { BitacoraData, ValidationIssue } from '../types/bitacora';
import type { SelectOption } from '../types/ui';
import {
  ARL_AND_CLOSING_QUESTIONS,
  buildHolidayFeedback,
  createDraftActivityFromChat,
  getFirstPersonVerbHint,
  getSuggestedNextBusinessDay,
  STATIC_CHAT_QUESTIONS,
  type ChatInputKind,
} from '../utils/chatFlow';
import { formatDisplayDate, getBusinessDaysInRange } from '../utils/colombiaHolidays';
import { confirmAction } from '../utils/alerts';

interface ChatMessage {
  id: string;
  sender: 'bot' | 'user';
  text: string;
  hint?: string;
}

interface ChatSnapshot {
  phase: ChatPhase;
  messages: ChatMessage[];
  data: BitacoraData;
  previousAnswer: string;
}

type ChatPhase =
  | { type: 'static'; index: number }
  | { type: 'activity_gate' }
  | { type: 'activity_start' }
  | { type: 'activity_end'; startDate: string }
  | { type: 'activity_desc'; startDate: string; endDate: string }
  | { type: 'activity_evidence'; startDate: string; endDate: string; description: string }
  | {
      type: 'activity_competency';
      startDate: string;
      endDate: string;
      description: string;
      evidence: string;
    }
  | {
      type: 'activity_observations';
      startDate: string;
      endDate: string;
      description: string;
      evidence: string;
      competency: string;
    }
  | { type: 'arl'; index: number }
  | { type: 'done' };

interface ChatAssistantProps {
  data: BitacoraData;
  issues: ValidationIssue[];
  isExporting: boolean;
  onChange: (updater: (prev: BitacoraData) => BitacoraData) => void;
  onDownload: () => void;
  onSwitchToForm: () => void;
}

function createMessageId(): string {
  return `msg-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function getPromptForPhase(phase: ChatPhase, data: BitacoraData): {
  prompt: string;
  hint?: string;
  inputKind: ChatInputKind;
  options?: SelectOption[];
  placeholder?: string;
  suggestedValue?: string;
  optional?: boolean;
} {
  if (phase.type === 'static') {
    const q = STATIC_CHAT_QUESTIONS[phase.index];
    return {
      prompt: q.prompt,
      hint: q.hint,
      inputKind: q.inputKind,
      options: q.options,
      placeholder: q.placeholder,
      suggestedValue: q.currentValue?.(data) ?? '',
      optional: q.optional,
    };
  }

  if (phase.type === 'activity_gate') {
    const { businessDays } = getBusinessDaysInRange(data.periodStart, data.periodEnd);
    const count = data.activities.length;
    const prompt =
      count === 0
        ? `Ahora vamos con tus actividades. En este período hay ${businessDays.length} días de trabajo. ¿Quieres agregar tu primera actividad?`
        : `Llevas ${count} actividad(es) registrada(s). ¿Quieres agregar otra actividad o continuamos con ARL y firmas?`;
    return {
      prompt,
      inputKind: 'choice',
      options: [
        {
          value: 'ADD',
          label: count === 0 ? 'Sí, agregar primera actividad' : 'Sí, agregar otra actividad',
        },
        { value: 'CONTINUE', label: 'Continuar a ARL y firmas' },
      ],
    };
  }

  if (phase.type === 'activity_start') {
    const suggested = getSuggestedNextBusinessDay(data);
    return {
      prompt: `¿En qué fecha inició la actividad #${data.activities.length + 1}?`,
      hint: `Te sugiero el siguiente día de trabajo libre: ${formatDisplayDate(suggested)}.`,
      inputKind: 'date',
      suggestedValue: suggested,
    };
  }

  if (phase.type === 'activity_end') {
    return {
      prompt: '¿En qué fecha terminó esta actividad?',
      hint: 'Si fue solo ese día, deja la misma fecha.',
      inputKind: 'date',
      suggestedValue: phase.startDate,
    };
  }

  if (phase.type === 'activity_desc') {
    return {
      prompt: '¿Qué actividad realizaste en esa fecha?',
      hint: getFirstPersonVerbHint(),
      inputKind: 'text',
      placeholder: 'Ej.: Realicé el registro de tiempos de producción en el tablero diario.',
    };
  }

  if (phase.type === 'activity_evidence') {
    return {
      prompt: '¿Qué evidencia concreta quedó de esa actividad?',
      hint: 'Por ejemplo: un reporte en Excel, planilla, registro o correo.',
      inputKind: 'text',
      placeholder: 'Ej.: Reporte diario de producción en Excel',
    };
  }

  if (phase.type === 'activity_competency') {
    return {
      prompt: '¿Qué competencia de tu programa aplicaste?',
      inputKind: 'choice',
      options: data.competenciesCatalog.map((comp) => ({ value: comp, label: comp })),
    };
  }

  if (phase.type === 'activity_observations') {
    return {
      prompt: '¿Tienes alguna observación o novedad para esta actividad? (Opcional)',
      hint: 'Si no hay nada que aclarar, puedes omitir este paso.',
      inputKind: 'text',
      placeholder: 'Ej.: Apoyo operativo al módulo en labores de empaque.',
      optional: true,
    };
  }

  if (phase.type === 'arl') {
    const q = ARL_AND_CLOSING_QUESTIONS[phase.index];
    return {
      prompt: q.prompt,
      hint: q.hint,
      inputKind: q.inputKind,
      options: q.options,
      placeholder: q.placeholder,
      suggestedValue: q.currentValue?.(data) ?? '',
      optional: q.optional,
    };
  }

  return {
    prompt: '¡Listo! Ya terminamos todas las preguntas. Puedes descargar tu bitácora en Excel ahora mismo.',
    inputKind: 'done',
  };
}

export function ChatAssistant({
  data,
  issues,
  isExporting,
  onChange,
  onDownload,
  onSwitchToForm,
}: ChatAssistantProps) {
  const firstPrompt = getPromptForPhase({ type: 'static', index: 0 }, data);
  const [phase, setPhase] = useState<ChatPhase>({ type: 'static', index: 0 });
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: createMessageId(),
      sender: 'bot',
      text: firstPrompt.prompt,
      hint: firstPrompt.hint,
    },
  ]);
  const [inputValue, setInputValue] = useState<string>(firstPrompt.suggestedValue ?? '');
  const [history, setHistory] = useState<ChatSnapshot[]>([]);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const currentPrompt = useMemo(() => getPromptForPhase(phase, data), [phase, data]);
  const errorCount = useMemo(
    () => issues.filter((issue) => issue.severity === 'error').length,
    [issues]
  );

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, phase]);

  const advanceToPhase = (nextPhase: ChatPhase, updatedData: BitacoraData, extraBotNote?: string) => {
    // Auto-skip conditional ARL questions when not needed
    let resolvedPhase = nextPhase;
    if (resolvedPhase.type === 'arl') {
      let idx = resolvedPhase.index;
      while (
        idx < ARL_AND_CLOSING_QUESTIONS.length &&
        ARL_AND_CLOSING_QUESTIONS[idx].shouldSkip?.(updatedData)
      ) {
        idx += 1;
      }
      resolvedPhase =
        idx < ARL_AND_CLOSING_QUESTIONS.length ? { type: 'arl', index: idx } : { type: 'done' };
    }

    const nextPrompt = getPromptForPhase(resolvedPhase, updatedData);
    setPhase(resolvedPhase);
    setInputValue(nextPrompt.suggestedValue ?? '');

    setMessages((prev) => {
      const additions: ChatMessage[] = [];
      if (extraBotNote) {
        additions.push({ id: createMessageId(), sender: 'bot', text: extraBotNote });
      }
      additions.push({
        id: createMessageId(),
        sender: 'bot',
        text: nextPrompt.prompt,
        hint: nextPrompt.hint,
      });
      return [...prev, ...additions];
    });
  };

  const handleAnswer = (rawAnswer: string, displayLabel?: string) => {
    const trimmed = rawAnswer.trim();
    if (!trimmed && !currentPrompt.optional) return;

    // Save snapshot so the user can undo or edit the previous answer at any time
    setHistory((prev) => [
      ...prev,
      {
        phase,
        messages,
        data,
        previousAnswer: trimmed,
      },
    ]);

    const userDisplay =
      displayLabel ??
      (currentPrompt.inputKind === 'date' && trimmed
        ? formatDisplayDate(trimmed)
        : trimmed || 'Omitido');

    setMessages((prev) => [
      ...prev,
      { id: createMessageId(), sender: 'user', text: userDisplay },
    ]);

    if (phase.type === 'static') {
      const q = STATIC_CHAT_QUESTIONS[phase.index];
      const updated = q.applyAnswer(data, trimmed);
      onChange(() => updated);

      const nextIndex = phase.index + 1;
      if (nextIndex < STATIC_CHAT_QUESTIONS.length) {
        advanceToPhase({ type: 'static', index: nextIndex }, updated);
      } else {
        advanceToPhase({ type: 'activity_gate' }, updated);
      }
      return;
    }

    if (phase.type === 'activity_gate') {
      if (trimmed === 'ADD') {
        advanceToPhase({ type: 'activity_start' }, data);
      } else {
        advanceToPhase({ type: 'arl', index: 0 }, data);
      }
      return;
    }

    if (phase.type === 'activity_start') {
      advanceToPhase({ type: 'activity_end', startDate: trimmed }, data);
      return;
    }

    if (phase.type === 'activity_end') {
      const endDate = trimmed < phase.startDate ? phase.startDate : trimmed;
      const holidayNote = buildHolidayFeedback(phase.startDate, endDate) ?? undefined;
      advanceToPhase(
        { type: 'activity_desc', startDate: phase.startDate, endDate },
        data,
        holidayNote
      );
      return;
    }

    if (phase.type === 'activity_desc') {
      advanceToPhase(
        {
          type: 'activity_evidence',
          startDate: phase.startDate,
          endDate: phase.endDate,
          description: trimmed,
        },
        data
      );
      return;
    }

    if (phase.type === 'activity_evidence') {
      advanceToPhase(
        {
          type: 'activity_competency',
          startDate: phase.startDate,
          endDate: phase.endDate,
          description: phase.description,
          evidence: trimmed,
        },
        data
      );
      return;
    }

    if (phase.type === 'activity_competency') {
      advanceToPhase(
        {
          type: 'activity_observations',
          startDate: phase.startDate,
          endDate: phase.endDate,
          description: phase.description,
          evidence: phase.evidence,
          competency: trimmed,
        },
        data
      );
      return;
    }

    if (phase.type === 'activity_observations') {
      const newActivity = createDraftActivityFromChat(
        phase.startDate,
        phase.endDate,
        phase.description,
        phase.evidence,
        phase.competency,
        trimmed
      );
      const updated: BitacoraData = {
        ...data,
        activities: [...data.activities, newActivity],
      };
      onChange(() => updated);
      advanceToPhase(
        { type: 'activity_gate' },
        updated,
        `Actividad #${updated.activities.length} guardada.`
      );
      return;
    }

    if (phase.type === 'arl') {
      const q = ARL_AND_CLOSING_QUESTIONS[phase.index];
      const updated = q.applyAnswer(data, trimmed);
      onChange(() => updated);
      advanceToPhase({ type: 'arl', index: phase.index + 1 }, updated);
    }
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    handleAnswer(inputValue);
  };

  const handleRestartChat = async () => {
    if (history.length > 0) {
      const confirmed = await confirmAction({
        title: '¿Reiniciar la conversación?',
        text: 'El chat volverá a la primera pregunta (los datos que ya guardaste se mantienen en el formulario).',
        confirmText: 'Sí, reiniciar',
      });
      if (!confirmed) return;
    }
    const startPhase: ChatPhase = { type: 'static', index: 0 };
    const startPrompt = getPromptForPhase(startPhase, data);
    setPhase(startPhase);
    setInputValue(startPrompt.suggestedValue ?? '');
    setHistory([]);
    setMessages([
      {
        id: createMessageId(),
        sender: 'bot',
        text: startPrompt.prompt,
        hint: startPrompt.hint,
      },
    ]);
  };

  const handleUndoLastStep = () => {
    if (history.length === 0) return;
    const lastSnapshot = history[history.length - 1];
    setHistory((prev) => prev.slice(0, -1));
    setPhase(lastSnapshot.phase);
    setMessages(lastSnapshot.messages);
    onChange(() => lastSnapshot.data);
    setInputValue(lastSnapshot.previousAnswer);
  };

  const handleSkipToActivities = () => {
    setHistory((prev) => [
      ...prev,
      {
        phase,
        messages,
        data,
        previousAnswer: inputValue,
      },
    ]);
    const gatePhase: ChatPhase = { type: 'activity_gate' };
    const gatePrompt = getPromptForPhase(gatePhase, data);
    setPhase(gatePhase);
    setInputValue('');
    setMessages((prev) => [
      ...prev,
      { id: createMessageId(), sender: 'user', text: 'Ir directo a actividades' },
      { id: createMessageId(), sender: 'bot', text: gatePrompt.prompt, hint: gatePrompt.hint },
    ]);
  };

  const totalSteps = STATIC_CHAT_QUESTIONS.length + ARL_AND_CLOSING_QUESTIONS.length + 1;
  const currentStepProgress =
    phase.type === 'static'
      ? phase.index + 1
      : phase.type === 'arl'
        ? STATIC_CHAT_QUESTIONS.length + 1 + phase.index + 1
        : phase.type === 'done'
          ? totalSteps
          : STATIC_CHAT_QUESTIONS.length + 1;

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm sm:rounded-2xl">
      {/* Chat header */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-slate-200 bg-slate-50 px-3.5 py-3 sm:px-5 sm:py-3.5">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-white sm:h-9 sm:w-9">
            <Bot className="h-4 w-4 sm:h-5 sm:w-5" />
          </div>
          <div className="min-w-0">
            <h2 className="truncate text-sm font-semibold text-slate-900">Asistente interactivo</h2>
            <p className="text-xs text-slate-500">
              Paso {currentStepProgress} de {totalSteps}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          {history.length > 0 && (
            <button
              type="button"
              onClick={handleUndoLastStep}
              className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-xs font-medium text-amber-800 hover:bg-amber-100 cursor-pointer"
              title="Volver a la pregunta anterior para corregir tu respuesta"
            >
              <Undo2 className="h-3.5 w-3.5" />
              Devolver
            </button>
          )}
          {phase.type === 'static' && data.apprentice.fullName && (
            <button
              type="button"
              onClick={handleSkipToActivities}
              className="min-h-[36px] rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-medium text-emerald-800 hover:bg-emerald-100 cursor-pointer"
            >
              A actividades
            </button>
          )}
          <button
            type="button"
            onClick={handleRestartChat}
            className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Reiniciar</span>
          </button>
        </div>
      </div>

      {/* Messages area */}
      <div className="h-[calc(100dvh-285px)] min-h-[320px] max-h-[520px] space-y-3 overflow-y-auto bg-slate-50/50 p-3.5 sm:h-[460px] sm:p-5">
        {messages.map((msg, msgIndex) => {
          const isBot = msg.sender === 'bot';
          const isLastUserMessage =
            !isBot &&
            history.length > 0 &&
            messages.slice(msgIndex + 1).every((nextMsg) => nextMsg.sender === 'bot');

          return (
            <div
              key={msg.id}
              className={`flex items-end gap-2.5 ${isBot ? 'justify-start' : 'justify-end'}`}
            >
              {isBot && (
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
                  <Bot className="h-4 w-4" />
                </div>
              )}
              {isLastUserMessage && (
                <button
                  type="button"
                  onClick={handleUndoLastStep}
                  className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-slate-500 hover:bg-slate-200/70 hover:text-slate-800 cursor-pointer"
                  title="Editar esta respuesta"
                >
                  <Pencil className="h-3 w-3" />
                  Editar
                </button>
              )}
              <div
                className={`max-w-[82%] rounded-2xl px-4 py-2.5 text-sm shadow-xs ${
                  isBot
                    ? 'rounded-bl-sm border border-slate-200 bg-white text-slate-800'
                    : 'rounded-br-sm bg-emerald-600 text-white'
                }`}
              >
                <p className="whitespace-pre-line">{msg.text}</p>
                {msg.hint && <p className="mt-1 text-xs text-slate-500">{msg.hint}</p>}
              </div>
              {!isBot && (
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-slate-200 text-slate-600">
                  <User className="h-4 w-4" />
                </div>
              )}
            </div>
          );
        })}

        {/* Final download card inside chat */}
        {phase.type === 'done' && (
          <div className="mt-4 rounded-2xl border border-emerald-200 bg-emerald-50 p-5">
            <div className="flex items-start gap-3">
              {errorCount === 0 ? (
                <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-emerald-600" />
              ) : (
                <AlertCircle className="mt-0.5 h-6 w-6 shrink-0 text-amber-600" />
              )}
              <div className="flex-1">
                <h3 className="text-base font-semibold text-slate-900">
                  Bitácora N° {String(data.bitacoraNumber).padStart(2, '0')} lista
                </h3>
                <p className="mt-1 text-sm text-slate-700">
                  {errorCount === 0
                    ? 'Todos los datos obligatorios están completos.'
                    : `Hay ${errorCount} punto(s) por revisar (por ejemplo días hábiles faltantes o campos vacíos). Puedes revisarlos en el formulario o descargar el Excel de una vez.`}
                </p>

                <div className="mt-4 flex flex-wrap gap-2.5">
                  <button
                    type="button"
                    onClick={onDownload}
                    disabled={isExporting}
                    className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-emerald-700 disabled:opacity-60 cursor-pointer"
                  >
                    <FileSpreadsheet className="h-4 w-4" />
                    {isExporting ? 'Preparando archivo…' : 'Descargar bitácora en Excel'}
                  </button>
                  <button
                    type="button"
                    onClick={onSwitchToForm}
                    className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    <SlidersHorizontal className="h-4 w-4" />
                    Revisar en el formulario
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      {/* Answer composer */}
      {phase.type !== 'done' && (
        <div className="border-t border-slate-200 bg-white p-3 sm:p-4">
          {currentPrompt.inputKind === 'choice' && currentPrompt.options ? (
            <div className="flex max-h-48 flex-col gap-2 overflow-y-auto sm:max-h-none sm:flex-row sm:flex-wrap">
              {currentPrompt.options.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => handleAnswer(opt.value, opt.label)}
                  className="min-h-[44px] w-full rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5 text-left text-sm font-medium text-emerald-900 transition hover:bg-emerald-100 sm:w-auto cursor-pointer"
                >
                  {opt.label}
                </button>
              ))}
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <input
                type={currentPrompt.inputKind === 'date' ? 'date' : currentPrompt.inputKind}
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                placeholder={currentPrompt.placeholder ?? 'Escribe tu respuesta…'}
                autoFocus
                className="min-h-[44px] w-full flex-1 rounded-xl border border-slate-300 px-3.5 py-2.5 text-base text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-4 focus:ring-emerald-500/15 sm:text-sm"
              />
              <div className="flex gap-2">
                {currentPrompt.optional && (
                  <button
                    type="button"
                    onClick={() => handleAnswer('', 'Sin observaciones')}
                    className="min-h-[44px] flex-1 rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-50 sm:flex-none cursor-pointer"
                  >
                    Omitir
                  </button>
                )}
                <button
                  type="submit"
                  disabled={!inputValue.trim() && !currentPrompt.optional}
                  className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-40 sm:flex-none cursor-pointer"
                >
                  Enviar
                  <Send className="h-4 w-4" />
                </button>
              </div>
            </form>
          )}
        </div>
      )}
    </div>
  );
}
