/** Uppercases text using Spanish rules (keeps accents such as Ó and Á). */
export function toUpperSpanish(value: string): string {
  return value.toLocaleUpperCase('es-CO');
}

/**
 * Capitalizes the first letter without trimming spaces,
 * so the user can keep typing naturally while the text is being edited.
 */
export function capitalizeFirst(value: string): string {
  const leadingSpaces = value.match(/^\s*/)?.[0] ?? '';
  const rest = value.slice(leadingSpaces.length);
  if (!rest) return value;
  return `${leadingSpaces}${rest.charAt(0).toLocaleUpperCase('es-CO')}${rest.slice(1)}`;
}
