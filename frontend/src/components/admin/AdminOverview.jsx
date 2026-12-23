import React from 'react';
import { StatusBadge } from '../ui/StatusBadge';

const formatByn = (value) => `${Number(value || 0).toLocaleString('ru-RU')} BYN`;

export default function AdminOverview({
  applications = [],
  payments = [],
  tours = [],
  clients = [],
  employees = [],
  hotels = [],
  mealTypes = [],
  transportTypes = [],
  loading = false,
  error = '',
  onRetry,
  onNavigateTab,
}) {
  if (loading && applications.length === 0 && tours.length === 0) {
    return (
      <div className="space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="bg-white border border-slate-200/80 rounded-2xl p-5 animate-pulse">
              <div className="h-3 w-28 bg-slate-200 rounded mb-3" />
              <div className="h-7 w-32 bg-slate-200 rounded mb-2" />
              <div className="h-3 w-20 bg-slate-100 rounded" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  const paidByResMap = {};
  for (const p of payments) {
    const rid = p.reservationId ?? p.reservation?.id;
    if (rid != null) {
      paidByResMap[rid] = (paidByResMap[rid] || 0) + Number(p.amount || 0);
    }
  }

  const totalRevenue = payments.reduce((sum, p) => sum + Number(p.amount || 0), 0);
  const pendingApps = applications.filter((a) => a.status === 'PENDING');
  const awaitingPaymentApps = applications.filter((a) => {
    if (a.status !== 'CONFIRMED') return false;
    const paid = paidByResMap[a.id] || 0;
    return Number(a.rawPrice || 0) - paid > 0.01;
  });
  const activeTours = tours.filter((t) => t.isActive !== false);
  const lowSeatsTours = activeTours.filter((t) => Number(t.availableSeats ?? 0) <= 3);
  const inactiveTours = tours.filter((t) => t.isActive === false);

  const statusOrder = ['PENDING', 'CONFIRMED', 'PAID', 'COMPLETED', 'CANCELLED'];
  const statusStats = statusOrder.map((status) => {
    const matching = applications.filter((a) => a.status === status);
    const amount = matching.reduce((s, a) => s + Number(a.rawPrice || 0), 0);
    const pct = applications.length > 0 ? Math.round((matching.length / applications.length) * 100) : 0;
    return { status, count: matching.length, amount, pct };
  });

  const recentApps = [...applications].slice(0, 6);

  return (
    <div className="space-y-5">
      {error && (
        <div className="bg-rose-50 border border-rose-200 text-rose-800 px-4 py-3 rounded-xl flex items-center justify-between gap-3 text-sm">
          <span>{error}</span>
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="px-3 py-1.5 rounded-lg bg-white border border-rose-200 text-rose-700 font-semibold text-xs hover:bg-rose-100 cursor-pointer"
            >
              Повторить
            </button>
          )}
        </div>
      )}

      {/* Agency KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-emerald-100 bg-gradient-to-br from-emerald-50/80 to-white p-5 shadow-2xs">
          <p className="text-xs font-semibold text-emerald-700 uppercase tracking-wider">Выручка по оплатам</p>
          <p className="text-2xl font-bold text-slate-900 mt-2">{formatByn(totalRevenue)}</p>
          <p className="text-xs text-slate-500 mt-1.5">Проведено платежей: {payments.length}</p>
        </div>

        <div className="rounded-2xl border border-blue-100 bg-gradient-to-br from-blue-50/80 to-white p-5 shadow-2xs">
          <p className="text-xs font-semibold text-blue-700 uppercase tracking-wider">Заявки агентства</p>
          <p className="text-2xl font-bold text-slate-900 mt-2">{applications.length}</p>
          <p className="text-xs text-slate-500 mt-1.5">
            В обработке: {pendingApps.length} · К оплате: {awaitingPaymentApps.length}
          </p>
        </div>

        <div className="rounded-2xl border border-indigo-100 bg-gradient-to-br from-indigo-50/80 to-white p-5 shadow-2xs">
          <p className="text-xs font-semibold text-indigo-700 uppercase tracking-wider">База пользователей</p>
          <p className="text-2xl font-bold text-slate-900 mt-2">{clients.length + employees.length}</p>
          <p className="text-xs text-slate-500 mt-1.5">
            Клиентов: {clients.length} · Сотрудников: {employees.length}
          </p>
        </div>

        <div className="rounded-2xl border border-amber-100 bg-gradient-to-br from-amber-50/80 to-white p-5 shadow-2xs">
          <p className="text-xs font-semibold text-amber-700 uppercase tracking-wider">Туры и отели</p>
          <p className="text-2xl font-bold text-slate-900 mt-2">{activeTours.length} / {tours.length}</p>
          <p className="text-xs text-slate-500 mt-1.5">
            Активных туров · Отелей в базе: {hotels.length}
          </p>
        </div>
      </div>

      {/* Attention Queue & Status Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-5 bg-white border border-slate-200/80 rounded-2xl p-5 shadow-2xs">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-base font-bold text-slate-900">Требуют внимания</h3>
            <button
              type="button"
              onClick={() => onNavigateTab?.('reservations')}
              className="text-xs font-semibold text-blue-600 hover:text-blue-700 cursor-pointer"
            >
              Все заявки →
            </button>
          </div>

          <div className="space-y-2.5">
            <button
              type="button"
              onClick={() => onNavigateTab?.('reservations', { status: 'PENDING' })}
              className="w-full text-left p-3.5 rounded-xl border border-amber-200/70 bg-amber-50/50 hover:bg-amber-50 transition flex items-center justify-between gap-3 cursor-pointer"
            >
              <div>
                <p className="text-sm font-semibold text-slate-900">Ожидают подтверждения</p>
                <p className="text-xs text-slate-500">Заявки в статусе «В обработке»</p>
              </div>
              <span className="text-lg font-bold text-slate-900 px-3 py-1 rounded-lg bg-white border border-amber-200/80">
                {pendingApps.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => onNavigateTab?.('payments')}
              className="w-full text-left p-3.5 rounded-xl border border-blue-200/70 bg-blue-50/50 hover:bg-blue-50 transition flex items-center justify-between gap-3 cursor-pointer"
            >
              <div>
                <p className="text-sm font-semibold text-slate-900">Ожидают оплаты</p>
                <p className="text-xs text-slate-500">Подтверждённые заявки с остатком долга</p>
              </div>
              <span className="text-lg font-bold text-slate-900 px-3 py-1 rounded-lg bg-white border border-blue-200/80">
                {awaitingPaymentApps.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => onNavigateTab?.('tours')}
              className="w-full text-left p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 hover:bg-slate-100/80 transition flex items-center justify-between gap-3 cursor-pointer"
            >
              <div>
                <p className="text-sm font-semibold text-slate-900">Заполнение туров</p>
                <p className="text-xs text-slate-500">
                  Мало мест (≤3): {lowSeatsTours.length} · Скрыто в каталоге: {inactiveTours.length}
                </p>
              </div>
              <span className="text-lg font-bold text-slate-900 px-3 py-1 rounded-lg bg-white border border-slate-200">
                {lowSeatsTours.length}
              </span>
            </button>
          </div>
        </div>

        <div className="lg:col-span-7 bg-white border border-slate-200/80 rounded-2xl p-5 shadow-2xs">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-base font-bold text-slate-900">Структура заявок по статусам</h3>
            <button
              type="button"
              onClick={() => onNavigateTab?.('reports')}
              className="text-xs font-semibold text-blue-600 hover:text-blue-700 cursor-pointer"
            >
              Отчёты →
            </button>
          </div>

          <div className="space-y-3">
            {statusStats.map((row) => (
              <div key={row.status} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2.5">
                    <StatusBadge status={row.status} cancelledLabel="Отменена" />
                    <span className="text-slate-600 font-medium">{row.count} шт.</span>
                  </div>
                  <span className="font-semibold text-slate-700">{row.pct}%</span>
                </div>
                <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all bg-blue-600"
                    style={{ width: `${row.pct}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Infrastructure & Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-4 bg-white border border-slate-200/80 rounded-2xl p-5 shadow-2xs flex flex-col justify-between">
          <div>
            <h3 className="text-base font-bold text-slate-900 mb-3">Ресурсы и справочники</h3>
            <div className="divide-y divide-slate-100 text-sm">
              <div className="py-2.5 flex items-center justify-between">
                <span className="text-slate-600">Персонал и админы</span>
                <button
                  type="button"
                  onClick={() => onNavigateTab?.('employees')}
                  className="font-bold text-blue-600 hover:underline cursor-pointer"
                >
                  {employees.length} чел.
                </button>
              </div>
              <div className="py-2.5 flex items-center justify-between">
                <span className="text-slate-600">Зарегистрированные клиенты</span>
                <button
                  type="button"
                  onClick={() => onNavigateTab?.('clients')}
                  className="font-bold text-blue-600 hover:underline cursor-pointer"
                >
                  {clients.length} чел.
                </button>
              </div>
              <div className="py-2.5 flex items-center justify-between">
                <span className="text-slate-600">Отели</span>
                <button
                  type="button"
                  onClick={() => onNavigateTab?.('hotels')}
                  className="font-bold text-blue-600 hover:underline cursor-pointer"
                >
                  {hotels.length} ед.
                </button>
              </div>
              <div className="py-2.5 flex items-center justify-between">
                <span className="text-slate-600">Типы питания и транспорта</span>
                <button
                  type="button"
                  onClick={() => onNavigateTab?.('references')}
                  className="font-bold text-blue-600 hover:underline cursor-pointer"
                >
                  {mealTypes.length + transportTypes.length} поз.
                </button>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onNavigateTab?.('notifications')}
            className="mt-4 w-full py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-700 transition cursor-pointer"
          >
            Отправить уведомление пользователю
          </button>
        </div>

        <div className="lg:col-span-8 bg-white border border-slate-200/80 rounded-2xl p-5 shadow-2xs">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-base font-bold text-slate-900">Последние заявки</h3>
            <button
              type="button"
              onClick={() => onNavigateTab?.('reservations')}
              className="text-xs font-semibold text-blue-600 hover:text-blue-700 cursor-pointer"
            >
              Открыть раздел →
            </button>
          </div>

          {recentApps.length === 0 ? (
            <p className="text-sm text-slate-400 py-8 text-center">Заявки пока отсутствуют.</p>
          ) : (
            <div className="overflow-x-auto border border-slate-200/70 rounded-xl">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-slate-50 text-slate-500 uppercase text-[11px] font-semibold border-b border-slate-200/70">
                    <th className="py-2.5 px-3.5">ID</th>
                    <th className="py-2.5 px-3.5">Клиент</th>
                    <th className="py-2.5 px-3.5">Тур</th>
                    <th className="py-2.5 px-3.5 text-right">Сумма</th>
                    <th className="py-2.5 px-3.5">Статус</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {recentApps.map((app) => (
                    <tr
                      key={app.id}
                      onClick={() => onNavigateTab?.('reservations', { selectApp: app })}
                      className="hover:bg-slate-50 cursor-pointer transition"
                    >
                      <td className="py-2.5 px-3.5 font-mono text-xs text-slate-500">#{app.id}</td>
                      <td className="py-2.5 px-3.5 font-medium text-slate-900">{app.clientName}</td>
                      <td className="py-2.5 px-3.5 text-slate-600 max-w-[200px] truncate">{app.tourTitle}</td>
                      <td className="py-2.5 px-3.5 text-right font-semibold text-slate-900 whitespace-nowrap">
                        {formatByn(app.rawPrice)}
                      </td>
                      <td className="py-2.5 px-3.5 whitespace-nowrap">
                        <StatusBadge status={app.status} compact />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
