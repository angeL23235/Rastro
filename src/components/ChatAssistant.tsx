import { useEffect, useMemo, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  FileSpreadsheet,
  Pencil,
  RotateCcw,
  Send,
  SlidersHorizontal,
  Undo2,
  User,
  X,
} from 'lucide-react';
import type { BitacoraData, ValidationIssue } from '../types/bitacora';
import type { SelectOption } from '../types/ui';
import {
  ARL_AND_CLOSING_QUESTIONS,
  buildHolidayFeedback,
  buildWeekendFeedback,
  createDraftActivityFromChat,
  getFirstPersonVerbHint,
  getSuggestedNextBusinessDay,
  STATIC_CHAT_QUESTIONS,
  type ChatInputKind,
  validateActivityDescription,
  validateActivityEndDate,
  validateActivityEvidence,
  validateActivityObservations,
  validateActivityStartDate,
} from '../utils/chatFlow';
import {
  formatDisplayDate,
  getBusinessDaysInRange,
  parseIsoDate,
} from '../utils/colombiaHolidays';
import { confirmAction } from '../utils/alerts';
import { CHATBOT_NAME } from '../constants/chatbot';
import {
  CHATBOT_MOOD_LABEL,
  CHATBOT_MOOD_SRC,
  moodForStep,
  reactionForAnswer,
  type ChatMood,
  type ChatReaction,
} from '../utils/chatPersonality';

interface ChatMessage {
  id: string;
  sender: 'bot' | 'user';
  text: string;
  hint?: string;
  mood?: ChatMood;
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

function stepIdForPhase(phase: ChatPhase): string {
  if (phase.type === 'static') return STATIC_CHAT_QUESTIONS[phase.index]?.id ?? 'static';
  if (phase.type === 'arl') return ARL_AND_CLOSING_QUESTIONS[phase.index]?.id ?? 'done';
  return phase.type;
}

function botMessage(text: string, mood: ChatMood, hint?: string): ChatMessage {
  return { id: createMessageId(), sender: 'bot', text, hint, mood };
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
        ? `Ahora lo bueno: tus actividades. Hay ${businessDays.length} días de trabajo. ¿Arrancamos con la primera?`
        : `Ya van ${count}. ¿Otra más o saltamos a ARL y firmas?`;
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
    prompt: '¡Terminamos! Ya puedes descargar tu bitácora en Excel.',
    inputKind: 'done',
  };
}

/** Returns why an answer is not acceptable for the current step, or null when it can be saved. */
function getAnswerError(phase: ChatPhase, answer: string, data: BitacoraData): string | null {
  if (!answer) return null;

  const prompt = getPromptForPhase(phase, data);
  if (
    prompt.inputKind === 'choice' &&
    prompt.options &&
    !prompt.options.some((option) => option.value === answer)
  ) {
    return 'Elige una de las opciones disponibles.';
  }
  if (prompt.inputKind === 'date' && !parseIsoDate(answer)) {
    return 'Escribe una fecha válida.';
  }

  switch (phase.type) {
    case 'static':
      return STATIC_CHAT_QUESTIONS[phase.index]?.validate?.(answer, data) ?? null;
    case 'arl':
      return ARL_AND_CLOSING_QUESTIONS[phase.index]?.validate?.(answer, data) ?? null;
    case 'activity_start':
      return validateActivityStartDate(answer, data);
    case 'activity_end':
      return validateActivityEndDate(answer, phase.startDate, data);
    case 'activity_desc':
      return validateActivityDescription(answer);
    case 'activity_evidence':
      return validateActivityEvidence(answer);
    case 'activity_observations':
      return validateActivityObservations(answer);
    default:
      return null;
  }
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
    botMessage(firstPrompt.prompt, 'wave', firstPrompt.hint),
  ]);
  const [isOpen, setIsOpen] = useState(false);
  const [inputValue, setInputValue] = useState<string>(firstPrompt.suggestedValue ?? '');
  const [history, setHistory] = useState<ChatSnapshot[]>([]);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const currentPrompt = useMemo(() => getPromptForPhase(phase, data), [phase, data]);
  const errorCount = useMemo(
    () => issues.filter((issue) => issue.severity === 'error').length,
    [issues]
  );

  useEffect(() => {
    if (isOpen) {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, phase, isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen]);

  const advanceToPhase = (
    nextPhase: ChatPhase,
    updatedData: BitacoraData,
    reaction?: ChatReaction
  ) => {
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
    const questionMood = moodForStep(stepIdForPhase(resolvedPhase));
    setPhase(resolvedPhase);
    setInputValue(nextPrompt.suggestedValue ?? '');

    setMessages((prev) => {
      const additions: ChatMessage[] = [];
      if (reaction) {
        additions.push(botMessage(reaction.text, reaction.mood));
      }
      additions.push(botMessage(nextPrompt.prompt, questionMood, nextPrompt.hint));
      return [...prev, ...additions];
    });
  };

  const handleAnswer = (rawAnswer: string, displayLabel?: string) => {
    const trimmed = rawAnswer.trim();
    if (!trimmed && !currentPrompt.optional) return;

    // Reject invalid answers before saving history or data: the bot asks again on the same step
    const answerError = getAnswerError(phase, trimmed, data);
    if (answerError) {
      setMessages((prev) => [...prev, botMessage(answerError, 'think')]);
      return;
    }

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

      const reaction = reactionForAnswer(q.id, trimmed);
      const nextIndex = phase.index + 1;
      if (nextIndex < STATIC_CHAT_QUESTIONS.length) {
        advanceToPhase({ type: 'static', index: nextIndex }, updated, reaction);
      } else {
        advanceToPhase({ type: 'activity_gate' }, updated, reaction);
      }
      return;
    }

    if (phase.type === 'activity_gate') {
      const reaction = reactionForAnswer(trimmed === 'ADD' ? 'activity_add' : 'activity_continue', trimmed);
      if (trimmed === 'ADD') {
        advanceToPhase({ type: 'activity_start' }, data, reaction);
      } else {
        advanceToPhase({ type: 'arl', index: 0 }, data, reaction);
      }
      return;
    }

    if (phase.type === 'activity_start') {
      advanceToPhase(
        { type: 'activity_end', startDate: trimmed },
        data,
        reactionForAnswer('activity_start', trimmed)
      );
      return;
    }

    if (phase.type === 'activity_end') {
      const endDate = trimmed;
      const holidayNote = buildHolidayFeedback(phase.startDate, endDate);
      const weekendNote = buildWeekendFeedback(phase.startDate, endDate);
      const notes = [holidayNote, weekendNote].filter(Boolean).join(' ');
      const reaction: ChatReaction = notes
        ? { mood: holidayNote ? 'shock' : 'think', text: notes }
        : reactionForAnswer('activity_end', trimmed);
      advanceToPhase(
        { type: 'activity_desc', startDate: phase.startDate, endDate },
        data,
        reaction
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
        data,
        reactionForAnswer('activity_desc', trimmed)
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
        data,
        reactionForAnswer('activity_evidence', trimmed)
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
        data,
        reactionForAnswer('activity_competency', trimmed)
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
      const saved = reactionForAnswer('activity_saved', String(updated.activities.length));
      const note = trimmed
        ? reactionForAnswer('activity_observations', trimmed)
        : reactionForAnswer('activity_observations_skip', '');
      advanceToPhase({ type: 'activity_gate' }, updated, {
        mood: 'cheer',
        text: `${saved.text} ${note.text}`,
      });
      return;
    }

    if (phase.type === 'arl') {
      const q = ARL_AND_CLOSING_QUESTIONS[phase.index];
      const updated = q.applyAnswer(data, trimmed);
      onChange(() => updated);
      advanceToPhase(
        { type: 'arl', index: phase.index + 1 },
        updated,
        reactionForAnswer(q.id, trimmed)
      );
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
    setMessages([botMessage(startPrompt.prompt, 'wave', startPrompt.hint)]);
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
    const jump = reactionForAnswer('skip_to_activities', '');
    setMessages((prev) => [
      ...prev,
      { id: createMessageId(), sender: 'user', text: 'Ir directo a actividades' },
      botMessage(jump.text, jump.mood),
      botMessage(gatePrompt.prompt, moodForStep('activity_gate'), gatePrompt.hint),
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

  const conversationMood = useMemo<ChatMood>(() => {
    for (let index = messages.length - 1; index >= 0; index -= 1) {
      const message = messages[index];
      if (message?.sender === 'bot' && message.mood) return message.mood;
    }
    return 'wave';
  }, [messages]);
  const launcherMood: ChatMood = isOpen ? conversationMood : 'wave';

  return (
    <>
      {isOpen && (
        <div
          role="dialog"
          aria-label={`${CHATBOT_NAME}, asistente de bitácoras`}
          className="animate-chatbot-pop fixed inset-x-2 z-50 flex max-h-[min(34rem,calc(100dvh-9.5rem-env(safe-area-inset-bottom,0px)))] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl bottom-[calc(5.25rem+env(safe-area-inset-bottom,0px))] sm:inset-x-auto sm:right-6 sm:bottom-28 sm:w-[420px] sm:max-w-[calc(100vw-3rem)] sm:max-h-[min(36rem,calc(100dvh-8rem))] dark:border-slate-700 dark:bg-slate-900"
        >
          {/* Chat header */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-3.5 py-3 sm:px-4 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="relative shrink-0">
                <img
                  key={conversationMood}
                  src={CHATBOT_MOOD_SRC[conversationMood]}
                  alt={`${CHATBOT_NAME} ${CHATBOT_MOOD_LABEL[conversationMood]}`}
                  className="animate-chatbot-mood h-9 w-9 rounded-full object-cover object-top ring-2 ring-emerald-500/30 sm:h-10 sm:w-10"
                />
                <span className="absolute right-0 bottom-0 h-2.5 w-2.5 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-slate-900" />
              </div>
              <div className="min-w-0">
                <h2 className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">{CHATBOT_NAME}</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Paso {currentStepProgress} de {totalSteps}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {history.length > 0 && (
                <button
                  type="button"
                  onClick={handleUndoLastStep}
                  className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-2 py-1 text-xs font-medium text-amber-800 hover:bg-amber-100 cursor-pointer dark:border-amber-800/70 dark:bg-amber-950/60 dark:text-amber-300 dark:hover:bg-amber-900/60"
                  title="Volver a la pregunta anterior para corregir tu respuesta"
                >
                  <Undo2 className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Devolver</span>
                </button>
              )}
              {phase.type === 'static' && data.apprentice.fullName && (
                <button
                  type="button"
                  onClick={handleSkipToActivities}
                  className="min-h-[34px] rounded-lg border border-emerald-200 bg-emerald-50 px-2 py-1 text-xs font-medium text-emerald-800 hover:bg-emerald-100 cursor-pointer dark:border-emerald-800/70 dark:bg-emerald-950/60 dark:text-emerald-300 dark:hover:bg-emerald-900/60"
                >
                  A actividades
                </button>
              )}
              <button
                type="button"
                onClick={handleRestartChat}
                className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100 cursor-pointer dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
                title="Reiniciar conversación"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label="Minimizar asistente"
                title="Minimizar asistente"
                className="inline-flex h-[34px] w-[34px] items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 hover:bg-slate-100 hover:text-slate-800 cursor-pointer dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400 dark:hover:bg-slate-700 dark:hover:text-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Messages area */}
          <div className="min-h-[260px] flex-1 space-y-3 overflow-y-auto bg-slate-50/50 p-3.5 sm:max-h-[420px] sm:p-4 dark:bg-slate-950/60">
            {messages.map((msg, msgIndex) => {
              const isBot = msg.sender === 'bot';
              const isLastUserMessage =
                !isBot &&
                history.length > 0 &&
                messages.slice(msgIndex + 1).every((nextMsg) => nextMsg.sender === 'bot');

              return (
                <div
                  key={msg.id}
                  className={`flex items-end gap-2 ${isBot ? 'justify-start' : 'justify-end'}`}
                >
                  {isBot && (
                    <img
                      src={CHATBOT_MOOD_SRC[msg.mood ?? 'wave']}
                      alt={CHATBOT_NAME}
                      className="h-7 w-7 shrink-0 rounded-full object-cover object-top ring-1 ring-slate-200 dark:ring-slate-700"
                    />
                  )}
                  {isLastUserMessage && (
                    <button
                      type="button"
                      onClick={handleUndoLastStep}
                      className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-slate-500 hover:bg-slate-200/70 hover:text-slate-800 cursor-pointer dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                      title="Editar esta respuesta"
                    >
                      <Pencil className="h-3 w-3" />
                      Editar
                    </button>
                  )}
                  <div
                    className={`max-w-[82%] rounded-2xl px-3.5 py-2.5 text-sm shadow-xs ${
                      isBot
                        ? 'rounded-bl-sm border border-slate-200 bg-white text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100'
                        : 'rounded-br-sm bg-emerald-600 text-white'
                    }`}
                  >
                    <p className="whitespace-pre-line">{msg.text}</p>
                    {msg.hint && (
                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{msg.hint}</p>
                    )}
                  </div>
                  {!isBot && (
                    <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-slate-200 text-slate-600 dark:bg-slate-700 dark:text-slate-200">
                      <User className="h-4 w-4" />
                    </div>
                  )}
                </div>
              );
            })}

            {/* Final download card inside chat */}
            {phase.type === 'done' && (
              <div className="mt-4 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 dark:border-emerald-900/70 dark:bg-emerald-950/40">
                <div className="flex items-start gap-3">
                  {errorCount === 0 ? (
                    <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  ) : (
                    <AlertCircle className="mt-0.5 h-6 w-6 shrink-0 text-amber-600 dark:text-amber-400" />
                  )}
                  <div className="flex-1">
                    <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                      Bitácora N° {String(data.bitacoraNumber).padStart(2, '0')} lista
                    </h3>
                    <p className="mt-1 text-sm text-slate-700 dark:text-slate-300">
                      {errorCount === 0
                        ? 'Todos los datos obligatorios están completos.'
                        : `Hay ${errorCount} punto(s) por revisar (por ejemplo días hábiles faltantes o campos vacíos). Puedes revisarlos en el formulario o descargar el Excel de una vez.`}
                    </p>

                    <div className="mt-3 flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={onDownload}
                        disabled={isExporting}
                        className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-emerald-700 disabled:opacity-60 cursor-pointer"
                      >
                        <FileSpreadsheet className="h-4 w-4" />
                        {isExporting ? 'Preparando archivo…' : 'Descargar Excel'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setIsOpen(false);
                          onSwitchToForm();
                        }}
                        className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                      >
                        <SlidersHorizontal className="h-4 w-4" />
                        Revisar en formulario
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
            <div className="border-t border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
              {currentPrompt.inputKind === 'choice' && currentPrompt.options ? (
                <div className="flex max-h-40 flex-col gap-2 overflow-y-auto sm:flex-row sm:flex-wrap">
                  {currentPrompt.options.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => handleAnswer(opt.value, opt.label)}
                      className="min-h-[40px] w-full rounded-xl border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-left text-sm font-medium text-emerald-900 transition hover:bg-emerald-100 sm:w-auto cursor-pointer dark:border-emerald-800/70 dark:bg-emerald-950/60 dark:text-emerald-200 dark:hover:bg-emerald-900/60"
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="flex flex-col gap-2">
                  <input
                    type={currentPrompt.inputKind === 'date' ? 'date' : currentPrompt.inputKind}
                    value={inputValue}
                    onChange={(e) => setInputValue(e.target.value)}
                    placeholder={currentPrompt.placeholder ?? 'Escribe tu respuesta…'}
                    autoFocus
                    className="min-h-[42px] w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-base text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-4 focus:ring-emerald-500/15 sm:text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-emerald-400"
                  />
                  <div className="flex gap-2">
                    {currentPrompt.optional && (
                      <button
                        type="button"
                        onClick={() => handleAnswer('', 'Sin observaciones')}
                        className="min-h-[40px] flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 cursor-pointer dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
                      >
                        Omitir
                      </button>
                    )}
                    <button
                      type="submit"
                      disabled={!inputValue.trim() && !currentPrompt.optional}
                      className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-40 cursor-pointer"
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
      )}

      {/* Floating interactive avatar launcher.
          pointer-events-none on the wrapper so the greeting bubble never blocks
          the form footer buttons (Anterior / Siguiente) underneath. */}
      <div className="pointer-events-none fixed right-3 z-40 flex flex-col items-end gap-2 bottom-[calc(5.25rem+env(safe-area-inset-bottom,0px))] sm:right-6 sm:bottom-6">
        {!isOpen && (
          <div className="max-w-[12rem] rounded-2xl rounded-br-sm border border-slate-200/90 bg-white/95 px-3 py-2 text-xs font-medium leading-snug text-slate-700 shadow-lg backdrop-blur-xs sm:max-w-[14rem] sm:px-3.5 dark:border-slate-700 dark:bg-slate-900/95 dark:text-slate-200">
            <span className="sm:hidden">¡Hola! Soy {CHATBOT_NAME}.</span>
            <span className="hidden sm:inline">
              ¡Hola! Soy {CHATBOT_NAME}. ¿Te ayudo con tu bitácora?
            </span>
          </div>
        )}

        <button
          type="button"
          onClick={() => setIsOpen((prev) => !prev)}
          aria-label={isOpen ? `Cerrar a ${CHATBOT_NAME}` : `Abrir a ${CHATBOT_NAME}`}
          aria-expanded={isOpen}
          title={isOpen ? `Minimizar a ${CHATBOT_NAME}` : `Hablar con ${CHATBOT_NAME}`}
          className={`pointer-events-auto group relative h-14 w-14 shrink-0 rounded-full p-0 transition-transform duration-300 hover:scale-110 hover:-rotate-3 active:scale-95 focus:outline-none focus-visible:ring-4 focus-visible:ring-indigo-500/40 sm:h-[72px] sm:w-[72px] cursor-pointer ${
            isOpen ? '' : 'animate-chatbot-float'
          }`}
        >
          {!isOpen && (
            <span
              aria-hidden="true"
              className="absolute -inset-1 rounded-full bg-indigo-500/25 blur-sm transition-opacity duration-300 group-hover:bg-indigo-500/40"
            />
          )}
          <img
            key={launcherMood}
            src={CHATBOT_MOOD_SRC[launcherMood]}
            alt={CHATBOT_NAME}
            draggable={false}
            className={`animate-chatbot-mood relative h-full w-full rounded-full object-cover object-top shadow-xl ring-[3px] transition-all duration-300 ${
              isOpen
                ? 'ring-emerald-500 brightness-95'
                : 'ring-white group-hover:ring-indigo-300 dark:ring-slate-800'
            }`}
          />
          <span
            aria-hidden="true"
            className={`absolute right-0.5 bottom-0.5 h-4 w-4 rounded-full ring-2 ring-white transition-colors dark:ring-slate-900 ${
              isOpen ? 'bg-slate-700' : 'bg-emerald-500'
            }`}
          />
        </button>
      </div>
    </>
  );
}
