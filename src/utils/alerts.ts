import Swal from 'sweetalert2';

export interface ConfirmOptions {
  title: string;
  text?: string;
  confirmText?: string;
  cancelText?: string;
  variant?: 'default' | 'danger';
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

/**
 * Lets the user choose whether to reuse only recurring fields for the next quincena
 * or also import existing activities from an uploaded .xlsx bitácora.
 */
export async function chooseExcelImportMode(fileName: string): Promise<ExcelImportChoice> {
  const result = await Swal.fire({
    title: '¿Cómo quieres cargar este Excel?',
    text: `Archivo: ${fileName}`,
    icon: 'question',
    showDenyButton: true,
    showCancelButton: true,
    confirmButtonText: 'Siguiente quincena (solo datos fijos)',
    denyButtonText: 'Cargar todo (incluyendo actividades)',
    cancelButtonText: 'Cancelar',
    confirmButtonColor: '#059669',
    denyButtonColor: '#0f172a',
    cancelButtonColor: '#64748b',
  });

  if (result.isConfirmed) return 'next_quincena';
  if (result.isDenied) return 'keep_all';
  return 'cancel';
}

