'use client';

import React from 'react';
import { CheckCircle2, Info, X, XCircle } from 'lucide-react';

export type AlertVariant = 'success' | 'error' | 'info';

export interface AlertDialogProps {
  open: boolean;
  variant?: AlertVariant;
  title: string;
  description: string;
  confirmLabel?: string;
  onClose: () => void;
}

export function AlertDialog({
  open,
  variant = 'info',
  title,
  description,
  confirmLabel = 'Đã hiểu',
  onClose,
}: AlertDialogProps) {
  if (!open) return null;

  const icon =
    variant === 'success' ? (
      <CheckCircle2 className="h-5 w-5 text-emerald-400" />
    ) : variant === 'error' ? (
      <XCircle className="h-5 w-5 text-rose-400" />
    ) : (
      <Info className="h-5 w-5 text-sky-400" />
    );

  const badgeBg =
    variant === 'success'
      ? 'bg-emerald-500/15'
      : variant === 'error'
        ? 'bg-rose-500/15'
        : 'bg-sky-500/15';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="alert-dialog-title"
    >
      <div className="w-full max-w-md bg-slate-800 border border-slate-700 rounded-xl shadow-2xl overflow-hidden">
        <div className="flex items-start justify-between p-5 border-b border-slate-700/80">
          <div className="flex items-center gap-3">
            <div
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${badgeBg}`}
            >
              {icon}
            </div>
            <h3
              id="alert-dialog-title"
              className="text-base font-semibold text-white"
            >
              {title}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-700 hover:text-white transition-colors"
            aria-label="Đóng thông báo"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5 text-sm leading-relaxed text-slate-300 whitespace-pre-line">
          {description}
        </div>

        <div className="flex items-center justify-end px-5 py-4 bg-slate-900/40 border-t border-slate-700/80">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg text-sm font-semibold text-white bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-500 hover:to-pink-500 transition-all"
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
