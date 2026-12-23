export interface ConfirmOptions {
  title: string;
  description?: string;
  confirmLabel?: string;
  destructive?: boolean;
  /** The user must type this exact text to enable the confirm button. */
  requireText?: string;
}

export type PendingConfirm = ConfirmOptions & { resolve: (ok: boolean) => void };
let show: ((p: PendingConfirm) => void) | null = null;

export function registerConfirmHost(fn: ((p: PendingConfirm) => void) | null): void {
  show = fn;
}

/**
 * Promise-based replacement for window.confirm: styled, keyboard-accessible,
 * and able to demand typed confirmation for destructive bulk actions. Needs one
 * <ConfirmHost /> mounted (the admin shell does this); without it, it falls back
 * to window.confirm so a missing host can never silently approve.
 */
export function confirmAction(opts: ConfirmOptions): Promise<boolean> {
  if (!show) return Promise.resolve(window.confirm(opts.title));
  return new Promise((resolve) => show?.({ ...opts, resolve }));
}
