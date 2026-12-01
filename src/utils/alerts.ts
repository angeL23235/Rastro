import Swal from 'sweetalert2';
import { isDarkThemeActive } from './theme';

export interface ConfirmOptions {
  title: string;
  text?: string;
  confirmText?: string;
  cancelText?: string;
  variant?: 'default' | 'danger';
}

function getSwalThemeOptions() {
  if (!isDarkThemeActive()) return {};
  return {
    background: '#0f172a',
    color: '#f1f5f9',
  };
}

/**
 * Displays a styled SweetAlert2 confirmation dialog and returns true if confirmed.
 */
export async function confirmAction({
  title,
  text,
  confirmText = 'Sí, continuar',
  cancelText = 'Cancelar',
  variant = 'default',
}: ConfirmOptions): Promise<boolean> {
  const result = await Swal.fire({
    ...getSwalThemeOptions(),
    title,
    text,
    icon: variant === 'danger' ? 'warning' : 'question',
    showCancelButton: true,
    confirmButtonText: confirmText,
    cancelButtonText: cancelText,
    confirmButtonColor: variant === 'danger' ? '#e11d48' : '#059669',
    cancelButtonColor: '#64748b',
    reverseButtons: true,
    focusCancel: variant === 'danger',
  });

  return result.isConfirmed;
}

export type ExcelImportChoice = 'next_quincena' | 'keep_all' | 'cancel';

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Lets the user choose whether to reuse only recurring fields for the next quincena
 * or also import existing activities from an uploaded .xlsx bitácora.
 */
export async function chooseExcelImportMode(fileName: string): Promise<ExcelImportChoice> {
  const dark = isDarkThemeActive();
  const safeName = escapeHtml(fileName);
  const subTextColor = dark ? '#94a3b8' : '#64748b';
  const boxBg = dark ? '#1e293b' : '#f8fafc';
  const boxBorder = dark ? '#334155' : '#e2e8f0';
  const boxText = dark ? '#e2e8f0' : '#334155';
  const greenHighlight = dark ? '#34d399' : '#047857';
  const strongColor = dark ? '#f8fafc' : '#0f172a';

  const result = await Swal.fire({
    ...getSwalThemeOptions(),
    title: '¿Qué quieres hacer con este archivo?',
    html: `
      <p style="margin:0 0 12px;font-size:13px;color:${subTextColor};">Archivo: <strong>${safeName}</strong></p>
      <div style="text-align:left;font-size:13px;color:${boxText};background:${boxBg};border:1px solid ${boxBorder};border-radius:12px;padding:12px 14px;line-height:1.45;">
        <p style="margin:0 0 8px;">
          <strong style="color:${greenHighlight};">• Crear siguiente bitácora:</strong>
          copia tus datos personales, empresa y ARL, avanza a la próxima quincena y deja las actividades vacías.
        </p>
        <p style="margin:0;">
          <strong style="color:${strongColor};">• Editar esta bitácora:</strong>
          carga también las actividades que ya tiene para corregirlas.
        </p>
      </div>
    `,
    icon: 'question',
    showDenyButton: true,
    showCancelButton: true,
    confirmButtonText: 'Crear siguiente bitácora',
    denyButtonText: 'Editar esta bitácora',
    cancelButtonText: 'Cancelar',
    confirmButtonColor: '#059669',
    denyButtonColor: dark ? '#334155' : '#0f172a',
    cancelButtonColor: '#64748b',
  });

  if (result.isConfirmed) return 'next_quincena';
  if (result.isDenied) return 'keep_all';
  return 'cancel';
}

