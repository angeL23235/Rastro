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
