import React from 'react';

export const BOOKING_STATUS_CONFIG = {
  PENDING: {
    label: 'В обработке',
    pillClass: 'bg-amber-50/90 text-amber-800 border-amber-200/90',
  },
  CONFIRMED: {
    label: 'Подтверждена',
    pillClass: 'bg-blue-50/90 text-blue-700 border-blue-200/90',
  },
  PAID: {
    label: 'Оплачена',
    pillClass: 'bg-emerald-50/90 text-emerald-700 border-emerald-200/90',
  },
  COMPLETED: {
    label: 'Завершена',
    pillClass: 'bg-slate-100 text-slate-700 border-slate-300/80',
  },
  CANCELLED: {
    label: 'Отменена',
    pillClass: 'bg-rose-50/80 text-rose-700 border-rose-200/80',
  },
  CANCELED: {
    label: 'Отменена',
    pillClass: 'bg-rose-50/80 text-rose-700 border-rose-200/80',
  },
};

export function StatusBadge({ status, cancelledLabel = 'Отменена', compact = false }) {
  const key = status?.toUpperCase() || 'PENDING';
  const cfg = BOOKING_STATUS_CONFIG[key] || {
    label: status || 'Неизвестно',
    pillClass: 'bg-slate-100 text-slate-700 border-slate-200',
  };
  const label = key === 'CANCELLED' || key === 'CANCELED' ? cancelledLabel : cfg.label;

  return (
    <span
      className={`inline-flex items-center rounded-md border font-medium whitespace-nowrap ${
        compact ? 'px-2 py-0.5 text-[11px] leading-4' : 'px-2.5 py-0.5 text-xs leading-4'
      } ${cfg.pillClass}`}
    >
      {label}
    </span>
  );
}

export function RoleBadge({ role }) {
  const key = role?.toUpperCase();
  const cfg =
    key === 'ADMIN'
      ? { label: 'Администратор', cls: 'bg-slate-900 text-white border-slate-900' }
      : key === 'EMPLOYEE'
      ? { label: 'Сотрудник', cls: 'bg-slate-100 text-slate-800 border-slate-300' }
      : { label: 'Клиент', cls: 'bg-white text-slate-700 border-slate-200' };

  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-md border text-[11px] font-medium whitespace-nowrap ${cfg.cls}`}
    >
      {cfg.label}
    </span>
  );
}
