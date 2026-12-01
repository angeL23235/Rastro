export type ChatMood = 'wave' | 'cheer' | 'think' | 'shock';

export interface ChatReaction {
  text: string;
  mood: ChatMood;
}

export const CHATBOT_MOOD_SRC: Record<ChatMood, string> = {
  wave: '/chatbot-wave.png',
  cheer: '/chatbot-cheer.png',
  think: '/chatbot-think.png',
  shock: '/chatbot-shock.png',
};

export const CHATBOT_MOOD_LABEL: Record<ChatMood, string> = {
  wave: 'saludando',
  cheer: 'celebrando',
  think: 'pensando',
  shock: 'sorprendido',
};

const THINKING_STEPS = new Set([
  'periodStart',
  'periodEnd',
  'address',
  'trainingProgram',
  'companyNit',
  'institutionalEmail',
  'personalEmail',
  'supervisorEmail',
  'instructorEmail',
  'activity_start',
  'activity_end',
  'activity_desc',
  'activity_evidence',
  'activity_observations',
  'arlEppJustification',
]);

function pick(lines: readonly string[]): string {
  return lines[Math.floor(Math.random() * lines.length)] ?? lines[0];
}

export function moodForStep(stepId: string): ChatMood {
  if (stepId === 'done' || stepId === 'activity_gate') return 'cheer';
  if (THINKING_STEPS.has(stepId)) return 'think';
  return 'wave';
}

export function reactionForAnswer(stepId: string, answer: string): ChatReaction {
  switch (stepId) {
    case 'bitacoraNumber':
      return { mood: 'cheer', text: '¡Esa es! Arrancamos.' };
    case 'periodStart':
      return { mood: 'cheer', text: 'Fecha de salida, anotada.' };
    case 'periodEnd':
      return { mood: 'cheer', text: 'Periodo cerrado. Bien.' };
    case 'apprenticeName':
      return { mood: 'cheer', text: '¡Qué nombre! Ya quedó.' };
    case 'documentType':
      return { mood: 'wave', text: 'Documento claro.' };
    case 'documentNumber':
      return { mood: 'cheer', text: 'Número guardado.' };
    case 'phone':
      return { mood: 'cheer', text: 'Si te busco, te encuentro.' };
    case 'institutionalEmail':
      return { mood: 'cheer', text: 'Correo del SENA, listo.' };
    case 'personalEmail':
      return { mood: 'cheer', text: 'El personal también.' };
    case 'address':
      return { mood: 'cheer', text: 'Ya sé por dónde vives.' };
    case 'groupNumber':
      return { mood: 'cheer', text: 'Ficha en su casilla.' };
    case 'trainingProgram':
      return { mood: 'cheer', text: 'Buen programa, eh.' };
    case 'trainingModality':
      return { mood: 'wave', text: 'Modalidad clara.' };
    case 'stageModality':
      return { mood: 'wave', text: 'Práctica ubicada.' };
    case 'companyName':
      return { mood: 'cheer', text: 'Empresa en el mapa.' };
    case 'companyNit':
      return { mood: 'cheer', text: 'NIT apuntado.' };
    case 'companyAddress':
      return { mood: 'cheer', text: 'Sede lista.' };
    case 'supervisorName':
      return { mood: 'cheer', text: 'Jefe anotado.' };
    case 'supervisorRole':
      return { mood: 'wave', text: 'Cargo claro.' };
    case 'supervisorPhone':
      return { mood: 'cheer', text: 'Teléfono del jefe, listo.' };
    case 'supervisorEmail':
      return { mood: 'cheer', text: 'Correo del jefe, ok.' };
    case 'instructorName':
      return { mood: 'cheer', text: 'Instructor ubicado.' };
    case 'instructorEmail':
      return { mood: 'cheer', text: 'Correo del instructor, listo.' };
    case 'alternative':
      return { mood: 'wave', text: 'Tipo de práctica, ok.' };
    case 'activity_add':
      return { mood: 'cheer', text: '¡Vamos con esa actividad!' };
    case 'activity_continue':
      return { mood: 'wave', text: 'Seguimos. Ya casi.' };
    case 'activity_start':
      return { mood: 'cheer', text: pick(['Inicio marcado.', 'Ese día cuenta.']) };
    case 'activity_end':
      return { mood: 'cheer', text: pick(['Rango listo.', 'Fechas cuadradas.']) };
    case 'activity_desc':
      return {
        mood: 'cheer',
        text: pick(['Suena a buen trabajo.', 'Me gusta cómo lo cuentas.', 'Eso se nota en la práctica.']),
      };
    case 'activity_evidence':
      return {
        mood: 'cheer',
        text: pick(['Evidencia que se ve.', 'Eso deja rastro. Bien.', 'Quedó sustentado.']),
      };
    case 'activity_competency':
      return {
        mood: 'cheer',
        text: pick(['Esa competencia suma.', 'Buen match con tu programa.']),
      };
    case 'activity_observations':
      return { mood: 'cheer', text: 'Detalle útil.' };
    case 'activity_observations_skip':
      return { mood: 'wave', text: 'Sin novedad, perfecto.' };
    case 'activity_saved':
      return { mood: 'cheer', text: `¡Actividad #${answer} en el bolsillo!` };
    case 'skip_to_activities':
      return { mood: 'cheer', text: '¡Directo a lo bueno!' };
    case 'arlAffiliated':
      return answer === 'NO'
        ? { mood: 'shock', text: '¡Uy! Lo dejamos anotado.' }
        : { mood: 'cheer', text: 'Bien cubierto.' };
    case 'arlRiskLevel':
      return { mood: 'wave', text: 'Nivel anotado.' };
    case 'arlMatches':
      return answer === 'NO'
        ? { mood: 'shock', text: 'Eso no cuadra. Ojo.' }
        : { mood: 'cheer', text: 'Cuadra con lo que haces.' };
    case 'arlEpp':
      if (answer === 'NO') return { mood: 'shock', text: 'Sin EPP. Cuéntame por qué.' };
      if (answer === 'NA') return { mood: 'shock', text: 'Si no aplica, explícame.' };
      return { mood: 'cheer', text: 'Protegido. Me gusta.' };
    case 'arlEppJustification':
      return { mood: 'wave', text: 'Gracias por explicarlo.' };
    case 'deliveryDate':
      return { mood: 'cheer', text: '¡Último dato, y qué bien!' };
    default:
      return { mood: 'cheer', text: pick(['¡Anotado!', 'Eso quedó.', 'Seguimos, vas bien.']) };
  }
}
