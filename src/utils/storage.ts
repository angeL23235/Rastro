import type { BitacoraData } from '../types/bitacora';

const CURRENT_KEY = 'sena_bitacora_current_v1';
const DRAFTS_KEY = 'sena_bitacora_drafts_v1';

export function loadCurrentBitacora(): BitacoraData | null {
  try {
    const raw = localStorage.getItem(CURRENT_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as BitacoraData;
  } catch {
    return null;
  }
}

export function saveCurrentBitacora(data: BitacoraData): void {
  try {
    localStorage.setItem(CURRENT_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function loadSavedDrafts(): BitacoraData[] {
  try {
    const raw = localStorage.getItem(DRAFTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as BitacoraData[]) : [];
  } catch {
    return [];
  }
}

export function saveDraft(data: BitacoraData): BitacoraData[] {
  const drafts = loadSavedDrafts();
  const updated: BitacoraData = { ...data, updatedAt: new Date().toISOString() };
  const existingIndex = drafts.findIndex((item) => item.id === updated.id);
  if (existingIndex >= 0) {
    drafts[existingIndex] = updated;
  } else {
    drafts.unshift(updated);
  }
  try {
    localStorage.setItem(DRAFTS_KEY, JSON.stringify(drafts));
  } catch {
    // Ignore storage quota errors
  }
  return drafts;
}

export function deleteDraft(id: string): BitacoraData[] {
  const drafts = loadSavedDrafts().filter((item) => item.id !== id);
  try {
    localStorage.setItem(DRAFTS_KEY, JSON.stringify(drafts));
  } catch {
    // Ignore storage quota errors
  }
  return drafts;
}

export function exportBitacoraJson(data: BitacoraData): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], {
    type: 'application/json',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const num = String(data.bitacoraNumber).padStart(2, '0');
  link.href = url;
  link.download = `BITACORA-${num}-respaldo.json`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
