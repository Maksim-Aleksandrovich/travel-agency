import React, { useMemo, useState } from 'react';
import { StatusBadge } from '../ui/StatusBadge';

const toLocalYmd = (dateObj) => {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, '0');
  const d = String(dateObj.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

const extractYmd = (value) => {
  if (!value || typeof value !== 'string') return '';
  return value.slice(0, 10);
};

const parseYmdLocal = (ymd) => {
  if (!ymd || ymd.length < 10) return null;
  const [y, m, d] = ymd.slice(0, 10).split('-').map(Number);
  if (!y || !m || !d) return null;
  return new Date(y, m - 1, d);
};

const formatDisplayDate = (ymd) => {
  if (!ymd || ymd.length < 10) return '—';
  const [y, m, d] = ymd.slice(0, 10).split('-');
  return `${d}.${m}.${y}`;
};

const formatCurrency = (value) => {
  const num = Number(value || 0);
  return `${num.toLocaleString('ru-RU', { maximumFractionDigits: 2 })} BYN`;
};

const buildSmoothPath = (points) => {
  if (points.length === 0) return '';
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;
  let d = `M ${points[0].x} ${points[0].y}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i === 0 ? i : i - 1];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[i + 2 < points.length ? i + 2 : i + 1];

    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;
    d += ` C ${cp1x} ${cp1y}, ${cp2x} ${cp2y}, ${p2.x} ${p2.y}`;
  }
  return d;
};

const getCurrentMonthWindow = (now) => {
  const start = new Date(now.getFullYear(), now.getMonth(), 1);
  const end = new Date(now.getFullYear(), now.getMonth() + 1, 0);
  return { startYmd: toLocalYmd(start), endYmd: toLocalYmd(end) };
};

const inYmdRange = (ymd, startYmd, endYmd) => {
  if (!ymd) return false;
  if (!startYmd && !endYmd) return true;
  if (startYmd && ymd < startYmd) return false;
  if (endYmd && ymd > endYmd) return false;
  return true;
};

export default function EmployeeOverview({
  applications,
  tours,
  payments,
  clients,
  loading,
  error,
  onRetry,
  globalSearch,
  onNavigateApplications,
  onNavigateClients,
  onNavigateUpcomingTours,
  onNavigatePayments,
  onOpenApplicationDetails,
}) {
  const [chartRange, setChartRange] = useState('7d');
  const [hoveredPointIdx, setHoveredPointIdx] = useState(null);

  const now = new Date();
  const todayYmd = toLocalYmd(now);
  const upcomingLimitDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 14);
  const upcomingLimitYmd = toLocalYmd(upcomingLimitDate);

  const metrics = useMemo(() => {
    const paidByReservation = new Map();
    for (const p of payments) {
      const resId = p.reservationId;
      if (resId != null) {
        paidByReservation.set(resId, (paidByReservation.get(resId) || 0) + Number(p.amount || 0));
      }
    }

    const pendingApps = applications.filter((a) => a.status === 'PENDING');
    const pendingTodayCount = pendingApps.filter((a) => a.date === todayYmd).length;

    const awaitingPaymentApps = applications.filter((a) => {
      if (a.status !== 'CONFIRMED') return false;
      const total = Number(a.rawPrice || 0);
      const paid = paidByReservation.get(a.id) || 0;
      return total <= 0 || paid < total;
    });
    const awaitingPaymentBalance = awaitingPaymentApps.reduce((sum, a) => {
      const total = Number(a.rawPrice || 0);
      const paid = paidByReservation.get(a.id) || 0;
      return sum + Math.max(0, total - paid);
    }, 0);

    const upcomingTours = tours.filter((t) => {
      if (t.isActive === false) return false;
      return t.startDate && t.startDate >= todayYmd && t.startDate <= upcomingLimitYmd;
    });

    const { startYmd, endYmd } = getCurrentMonthWindow(now);

    const periodPayments = payments.filter((p) => inYmdRange(extractYmd(p.paymentDate), startYmd, endYmd));
    const periodRevenue = periodPayments.reduce((sum, p) => sum + Number(p.amount || 0), 0);

    const periodAllApps = applications.filter((a) => inYmdRange(a.date, startYmd, endYmd));
    const periodSalesApps = periodAllApps.filter((a) => a.status !== 'CANCELLED');

    return {
      pendingCount: pendingApps.length,
      pendingTodayCount,
      awaitingPaymentCount: awaitingPaymentApps.length,
      awaitingPaymentBalance,
      upcomingToursCount: upcomingTours.length,
      periodRevenue,
      periodPaymentCount: periodPayments.length,
      periodSalesCount: periodSalesApps.length,
      periodAllCount: periodAllApps.length,
      periodStartYmd: startYmd,
      periodEndYmd: endYmd,
    };
  }, [applications, payments, tours, todayYmd, upcomingLimitYmd]);

  const bookingSeries = useMemo(() => {
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const validApps = applications.filter((a) => a.date);

    if (chartRange === '7d') {
      const weekdayShort = ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'];
      const points = [];
      for (let offset = 6; offset >= 0; offset--) {
        const d = new Date(today);
        d.setDate(d.getDate() - offset);
        const ymd = toLocalYmd(d);
        const count = validApps.filter((a) => a.date === ymd).length;
        points.push({
          key: ymd,
          label: weekdayShort[d.getDay()],
          fullLabel: formatDisplayDate(ymd),
          value: count,
        });
      }
      return points;
    }

    if (chartRange === '30d') {
      const points = [];
      for (let offset = 29; offset >= 0; offset--) {
        const d = new Date(today);
        d.setDate(d.getDate() - offset);
        const ymd = toLocalYmd(d);
        const count = validApps.filter((a) => a.date === ymd).length;
        const showLabel = offset === 29 || offset === 22 || offset === 15 || offset === 8 || offset === 0;
        points.push({
          key: ymd,
          label: showLabel ? `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}` : '',
          fullLabel: formatDisplayDate(ymd),
          value: count,
        });
      }
      return points;
    }

    // 12 months
    const monthNames = ['Янв', 'Фев', 'Мар', 'Апр', 'Май', 'Июн', 'Июл', 'Авг', 'Сен', 'Окт', 'Ноя', 'Дек'];
    const points = [];
    for (let offset = 11; offset >= 0; offset--) {
      const d = new Date(today.getFullYear(), today.getMonth() - offset, 1);
      const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const count = validApps.filter((a) => a.date.startsWith(ym)).length;
      points.push({
        key: ym,
        label: monthNames[d.getMonth()],
        fullLabel: `${monthNames[d.getMonth()]} ${d.getFullYear()}`,
        value: count,
      });
    }
    return points;
  }, [applications, chartRange]);

  const topDestinations = useMemo(() => {
    const tourById = new Map(tours.map((t) => [t.id, t]));
    const counts = new Map();
    for (const app of applications) {
      if (app.status === 'CANCELLED') continue;
      const tour = tourById.get(app.tourId);
      const dest = (tour?.destination || app.tourTitle || 'Другое').trim();
      counts.set(dest, (counts.get(dest) || 0) + 1);
    }
    return Array.from(counts.entries())
      .map(([destination, count]) => ({ destination, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);
  }, [applications, tours]);

  const recentApplications = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    const filtered = q
      ? applications.filter(
          (a) =>
            a.clientName.toLowerCase().includes(q) ||
            a.tourTitle.toLowerCase().includes(q) ||
            String(a.id).includes(q)
        )
      : applications;
    return filtered.slice(0, 5);
  }, [applications, globalSearch]);

  const searchQuickCounts = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    if (!q) return null;
    return {
      apps: applications.filter((a) => a.clientName.toLowerCase().includes(q) || a.tourTitle.toLowerCase().includes(q) || String(a.id).includes(q)).length,
      clients: clients.filter((c) => `${c.firstName} ${c.lastName} ${c.email} ${c.phone}`.toLowerCase().includes(q)).length,
      tours: tours.filter((t) => `${t.title} ${t.destination}`.toLowerCase().includes(q)).length,
    };
  }, [globalSearch, applications, clients, tours]);

  const revenueTitle = 'Выручка за месяц';

  // SVG chart geometry
  const svgW = 540;
  const svgH = 200;
  const padL = 34;
  const padR = 16;
  const padT = 18;
  const padB = 30;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;

  const maxSeriesVal = Math.max(...bookingSeries.map((p) => p.value), 0);
  const yTop = maxSeriesVal <= 3 ? 3 : Math.ceil(maxSeriesVal * 1.25);
  const yTicks = [0, Math.round(yTop / 3), Math.round((yTop * 2) / 3), yTop];

  const chartPoints = bookingSeries.map((pt, idx) => {
    const x =
      bookingSeries.length === 1
        ? padL + plotW / 2
        : padL + (idx / (bookingSeries.length - 1)) * plotW;
    const y = padT + plotH - (pt.value / (yTop || 1)) * plotH;
    return { ...pt, x, y };
  });

  const linePath = buildSmoothPath(chartPoints);
  const areaPath =
    chartPoints.length > 0
      ? `${linePath} L ${chartPoints[chartPoints.length - 1].x} ${padT + plotH} L ${chartPoints[0].x} ${padT + plotH} Z`
      : '';

  const maxDestCount = Math.max(...topDestinations.map((d) => d.count), 1);

  if (loading && applications.length === 0 && tours.length === 0) {
    return (
      <div className="space-y-5">
        <div>
          <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">Добро пожаловать!</h2>
          <p className="text-sm text-slate-500 mt-1">Вот что происходит в вашем агентстве сегодня</p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="bg-white rounded-2xl border border-slate-200/80 p-5 h-28 animate-pulse">
              <div className="h-4 w-24 bg-slate-200 rounded mb-3"></div>
              <div className="h-7 w-16 bg-slate-200 rounded"></div>
            </div>
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200/80 h-64 animate-pulse"></div>
          <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200/80 h-64 animate-pulse"></div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Heading */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div>
          <h2 className="text-2xl sm:text-[28px] font-bold text-slate-900 tracking-tight leading-tight">
            Добро пожаловать!
          </h2>
          <p className="text-sm text-slate-500 mt-1">
            Вот что происходит в вашем агентстве сегодня
          </p>
        </div>
        {searchQuickCounts && (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="text-slate-500">Найдено по «{globalSearch.trim()}»:</span>
            <button
              onClick={() => onNavigateApplications({ client: globalSearch.trim(), status: '' })}
              className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-blue-600 hover:bg-blue-50 font-medium cursor-pointer transition"
            >
              Заявки ({searchQuickCounts.apps})
            </button>
            <button
              onClick={() => onNavigateClients(globalSearch.trim())}
              className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-blue-600 hover:bg-blue-50 font-medium cursor-pointer transition"
            >
              Клиенты ({searchQuickCounts.clients})
            </button>
            <button
              onClick={() => onNavigateUpcomingTours(globalSearch.trim(), true)}
              className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-blue-600 hover:bg-blue-50 font-medium cursor-pointer transition"
            >
              Туры ({searchQuickCounts.tours})
            </button>
          </div>
        )}
      </div>

      {/* Error banner */}
      {error && (
        <div className="bg-rose-50 border border-rose-200 text-rose-800 rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-sm">
          <span>{error}</span>
          <button
            onClick={onRetry}
            className="px-3.5 py-1.5 bg-white border border-rose-200 text-rose-700 hover:bg-rose-100 rounded-xl text-xs font-semibold cursor-pointer transition"
          >
            Повторить
          </button>
        </div>
      )}

      {/* KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {/* KPI 1: Новые заявки */}
        <button
          type="button"
          onClick={() => onNavigateApplications({ status: 'PENDING' })}
          className="bg-[#F4F8FF] hover:bg-[#ECF3FF] border border-blue-200/80 border-t-[3px] border-t-blue-500 hover:border-blue-300 rounded-2xl p-4 sm:p-5 shadow-xs hover:shadow-sm transition text-left flex items-center gap-4 cursor-pointer"
        >
          <div className="w-12 h-12 rounded-2xl bg-white border border-blue-100 text-blue-600 flex items-center justify-center shrink-0 shadow-2xs">
            <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 24 24">
              <path d="M21 16v-2l-8-5V3.5a1.5 1.5 0 00-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5l8 2.5z" />
            </svg>
          </div>
          <div className="min-w-0">
            <p className="text-xs font-medium text-slate-600 truncate">Новые заявки</p>
            <p className="text-2xl font-bold text-slate-900 leading-tight mt-0.5">{metrics.pendingCount}</p>
            {metrics.pendingTodayCount > 0 && (
              <p className="text-[11px] font-medium text-emerald-700 mt-1">
                +{metrics.pendingTodayCount} за сегодня
              </p>
            )}
          </div>
        </button>

        {/* KPI 2: Ожидают оплаты */}
        <button
          type="button"
          onClick={() => onNavigateApplications({ status: 'CONFIRMED' })}
          className="bg-[#FFF9F2] hover:bg-[#FFF3E6] border border-amber-200/80 border-t-[3px] border-t-amber-500 hover:border-amber-300 rounded-2xl p-4 sm:p-5 shadow-xs hover:shadow-sm transition text-left flex items-center gap-4 cursor-pointer"
        >
          <div className="w-12 h-12 rounded-2xl bg-white border border-amber-100 text-amber-600 flex items-center justify-center shrink-0 shadow-2xs">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.9" d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" />
            </svg>
          </div>
          <div className="min-w-0">
            <p className="text-xs font-medium text-slate-600 truncate">Ожидают оплаты</p>
            <p className="text-2xl font-bold text-slate-900 leading-tight mt-0.5">{metrics.awaitingPaymentCount}</p>
            {metrics.awaitingPaymentBalance > 0 && (
              <p className="text-[11px] font-medium text-slate-500 mt-1 truncate">
                Долг: {formatCurrency(metrics.awaitingPaymentBalance)}
              </p>
            )}
          </div>
        </button>

        {/* KPI 3: Выручка за месяц */}
        <button
          type="button"
          onClick={onNavigatePayments}
          className="bg-[#F2FBF6] hover:bg-[#E7F8EE] border border-emerald-200/80 border-t-[3px] border-t-emerald-500 hover:border-emerald-300 rounded-2xl p-4 sm:p-5 shadow-xs hover:shadow-sm transition text-left flex items-center gap-4 cursor-pointer"
        >
          <div className="w-12 h-12 rounded-2xl bg-white border border-emerald-100 text-emerald-600 flex items-center justify-center shrink-0 shadow-2xs">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
            </svg>
          </div>
          <div className="min-w-0">
            <p className="text-xs font-medium text-slate-600 truncate">{revenueTitle}</p>
            <p className="text-xl sm:text-2xl font-bold text-slate-900 leading-tight mt-0.5 truncate">
              {formatCurrency(metrics.periodRevenue)}
            </p>
            <p className="text-[11px] text-slate-500 mt-1 truncate">
              Платежей за месяц: {metrics.periodPaymentCount}
            </p>
          </div>
        </button>

        {/* KPI 4: Продажи туров */}
        <button
          type="button"
          onClick={() => onNavigateApplications({ status: '' })}
          className="bg-[#F7F4FF] hover:bg-[#EFEAFF] border border-violet-200/80 border-t-[3px] border-t-violet-500 hover:border-violet-300 rounded-2xl p-4 sm:p-5 shadow-xs hover:shadow-sm transition text-left flex items-center gap-4 cursor-pointer"
        >
          <div className="w-12 h-12 rounded-2xl bg-white border border-violet-100 text-violet-600 flex items-center justify-center shrink-0 shadow-2xs">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.9" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
          </div>
          <div className="min-w-0">
            <p className="text-xs font-medium text-slate-600 truncate">Продажи туров</p>
            <p className="text-2xl font-bold text-slate-900 leading-tight mt-0.5">{metrics.periodSalesCount}</p>
            <p className="text-[11px] text-slate-500 mt-1 truncate">
              {formatDisplayDate(metrics.periodStartYmd)} — {formatDisplayDate(metrics.periodEndYmd)}
            </p>
          </div>
        </button>
      </div>

      {/* Middle Row: Attention Queue + Booking Dynamics Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Требуют внимания */}
        <section className="lg:col-span-5 bg-white border border-slate-200/80 rounded-2xl p-5 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <span className="w-6 h-6 rounded-lg bg-amber-100 text-amber-600 flex items-center justify-center text-xs font-bold">
                <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                </svg>
              </span>
              <h3 className="text-base font-bold text-slate-900">Требуют внимания</h3>
            </div>
            <button
              type="button"
              onClick={() => onNavigateApplications({ status: '' })}
              className="text-xs font-semibold text-blue-600 hover:text-blue-700 cursor-pointer transition"
            >
              Все задачи →
            </button>
          </div>

          <div className="space-y-3">
            {/* Row 1: Заявки на подтверждение */}
            <button
              type="button"
              onClick={() => onNavigateApplications({ status: 'PENDING' })}
              className="w-full flex items-center justify-between gap-3 p-3.5 rounded-xl bg-[#FFF3DF] hover:bg-[#FFE8C4] border border-amber-200/70 transition text-left cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-amber-500/15 text-amber-700 flex items-center justify-center shrink-0">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.9" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                  </svg>
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-slate-900 truncate">Заявки на подтверждение</p>
                  <p className="text-xs text-slate-600 truncate">Новые бронирования, ожидающие решения</p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="text-xl font-bold text-amber-700">{metrics.pendingCount}</span>
                <svg className="w-4 h-4 text-amber-700" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.2" d="M9 5l7 7-7 7" />
                </svg>
              </div>
            </button>

            {/* Row 2: Ожидают оплаты */}
            <button
              type="button"
              onClick={() => onNavigateApplications({ status: 'CONFIRMED' })}
              className="w-full flex items-center justify-between gap-3 p-3.5 rounded-xl bg-[#E9F2FF] hover:bg-[#DBEAFE] border border-blue-200/70 transition text-left cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-blue-600/15 text-blue-600 flex items-center justify-center shrink-0">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.9" d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" />
                  </svg>
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-slate-900 truncate">Ожидают оплаты</p>
                  <p className="text-xs text-slate-600 truncate">Подтверждённые бронирования</p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="text-xl font-bold text-blue-600">{metrics.awaitingPaymentCount}</span>
                <svg className="w-4 h-4 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.2" d="M9 5l7 7-7 7" />
                </svg>
              </div>
            </button>

            {/* Row 3: Скоро отправляются */}
            <button
              type="button"
              onClick={() => onNavigateUpcomingTours('', false, todayYmd, upcomingLimitYmd)}
              className="w-full flex items-center justify-between gap-3 p-3.5 rounded-xl bg-[#E4F6EC] hover:bg-[#D1F2DF] border border-emerald-200/70 transition text-left cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-emerald-600/15 text-emerald-700 flex items-center justify-center shrink-0">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.9" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                  </svg>
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-slate-900 truncate">Скоро отправляются</p>
                  <p className="text-xs text-slate-600 truncate">Туры с ближайшими датами начала (14 дн.)</p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="text-xl font-bold text-emerald-700">{metrics.upcomingToursCount}</span>
                <svg className="w-4 h-4 text-emerald-700" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.2" d="M9 5l7 7-7 7" />
                </svg>
              </div>
            </button>
          </div>
        </section>

        {/* Динамика бронирований */}
        <section className="lg:col-span-7 bg-white border border-slate-200/80 rounded-2xl p-5 shadow-xs flex flex-col justify-between">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
            <h3 className="text-base font-bold text-slate-900">Динамика бронирований</h3>
            <div className="inline-flex items-center bg-slate-100 p-1 rounded-xl text-xs">
              {[
                { key: '7d', label: '7 дней' },
                { key: '30d', label: '30 дней' },
                { key: '12m', label: '12 мес.' },
              ].map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => {
                    setChartRange(opt.key);
                    setHoveredPointIdx(null);
                  }}
                  className={`px-3 py-1 rounded-lg transition cursor-pointer ${
                    chartRange === opt.key
                      ? 'bg-white text-blue-600 font-semibold shadow-xs'
                      : 'text-slate-600 hover:text-slate-900 font-medium'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="relative w-full">
            <svg viewBox={`0 0 ${svgW} ${svgH}`} className="w-full h-52 overflow-visible" role="img" aria-label="Динамика бронирований">
              <defs>
                <linearGradient id="empBookingsArea" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#3B82F6" stopOpacity="0.24" />
                  <stop offset="100%" stopColor="#3B82F6" stopOpacity="0.01" />
                </linearGradient>
              </defs>

              {/* Horizontal grid lines + Y labels */}
              {yTicks.map((tickVal, idx) => {
                const y = padT + plotH - (tickVal / (yTop || 1)) * plotH;
                return (
                  <g key={idx}>
                    <line
                      x1={padL}
                      y1={y}
                      x2={svgW - padR}
                      y2={y}
                      stroke="#E2E8F0"
                      strokeWidth="1"
                      strokeDasharray={tickVal === 0 ? undefined : '3 3'}
                    />
                    <text x={padL - 8} y={y + 4} textAnchor="end" className="fill-slate-400 text-[11px]">
                      {tickVal}
                    </text>
                  </g>
                );
              })}

              {/* Vertical subtle grid lines */}
              {chartPoints.map((pt) =>
                pt.label ? (
                  <line
                    key={`v-${pt.key}`}
                    x1={pt.x}
                    y1={padT}
                    x2={pt.x}
                    y2={padT + plotH}
                    stroke="#F1F5F9"
                    strokeWidth="1"
                  />
                ) : null
              )}

              {/* Area + Smooth line */}
              {areaPath && <path d={areaPath} fill="url(#empBookingsArea)" />}
              {linePath && (
                <path
                  d={linePath}
                  fill="none"
                  stroke="#2563EB"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}

              {/* Points + X labels */}
              {chartPoints.map((pt, idx) => {
                const isHovered = hoveredPointIdx === idx;
                const showDot = chartRange !== '30d' || pt.value > 0 || isHovered;
                return (
                  <g key={pt.key}>
                    {pt.label && (
                      <text
                        x={pt.x}
                        y={svgH - 8}
                        textAnchor="middle"
                        className="fill-slate-500 text-[11px]"
                      >
                        {pt.label}
                      </text>
                    )}
                    {showDot && (
                      <circle
                        cx={pt.x}
                        cy={pt.y}
                        r={isHovered ? 5.5 : chartRange === '30d' ? 3 : 4}
                        fill={isHovered ? '#1D4ED8' : '#2563EB'}
                        stroke="#FFFFFF"
                        strokeWidth="2"
                      />
                    )}
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r={14}
                      fill="transparent"
                      className="cursor-pointer"
                      onMouseEnter={() => setHoveredPointIdx(idx)}
                      onMouseLeave={() => setHoveredPointIdx(null)}
                    />
                  </g>
                );
              })}
            </svg>

            {hoveredPointIdx !== null && chartPoints[hoveredPointIdx] && (
              <div
                className="pointer-events-none absolute top-2 right-3 bg-slate-900 text-white text-xs px-2.5 py-1.5 rounded-lg shadow-md"
              >
                <span className="text-slate-300">{chartPoints[hoveredPointIdx].fullLabel}: </span>
                <span className="font-bold">{chartPoints[hoveredPointIdx].value}</span>
              </div>
            )}

            {maxSeriesVal === 0 && (
              <p className="text-center text-xs text-slate-400 -mt-2">
                За выбранный период бронирований нет
              </p>
            )}
          </div>
        </section>
      </div>

      {/* Bottom Row: Popular Destinations + Recent Reservations */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Популярные направления */}
        <section className="lg:col-span-5 bg-white border border-slate-200/80 rounded-2xl p-5 shadow-xs flex flex-col">
          <div className="flex items-start gap-2.5 mb-5">
            <div className="w-8 h-8 rounded-xl bg-violet-50 text-violet-600 flex items-center justify-center shrink-0">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
              </svg>
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 leading-tight">Популярные направления</h3>
              <p className="text-xs text-slate-500 mt-0.5">По количеству бронирований</p>
            </div>
          </div>

          {topDestinations.length === 0 ? (
            <div className="flex-1 flex items-center justify-center py-10 text-sm text-slate-400 text-center">
              Нет активных бронирований для построения рейтинга
            </div>
          ) : (
            <div className="flex-1 flex items-end justify-around gap-3 pt-4 pb-1 min-h-[180px] border-b border-slate-200">
              {topDestinations.map((item) => {
                const heightPct = Math.max(16, Math.round((item.count / maxDestCount) * 100));
                return (
                  <div
                    key={item.destination}
                    className="flex-1 max-w-[76px] flex flex-col items-center justify-end h-40 group"
                    title={`${item.destination}: ${item.count}`}
                  >
                    <span className="text-xs font-bold text-slate-700 mb-1.5">{item.count}</span>
                    <div className="w-full flex items-end justify-center flex-1">
                      <div
                        style={{ height: `${heightPct}%` }}
                        className="w-10 sm:w-12 rounded-t-lg bg-gradient-to-b from-[#7EB0FF] to-[#5B8DEF] group-hover:from-[#5B8DEF] group-hover:to-[#2563EB] transition-all shadow-xs"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {topDestinations.length > 0 && (
            <div className="flex items-start justify-around gap-3 pt-2.5">
              {topDestinations.map((item) => (
                <span
                  key={`lbl-${item.destination}`}
                  className="flex-1 max-w-[76px] text-center text-xs font-medium text-slate-600 truncate"
                  title={item.destination}
                >
                  {item.destination}
                </span>
              ))}
            </div>
          )}
        </section>

        {/* Последние заявки */}
        <section className="lg:col-span-7 bg-white border border-slate-200/80 rounded-2xl p-5 shadow-xs flex flex-col">
          <div className="flex items-center justify-between gap-3 mb-4">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
              </div>
              <h3 className="text-base font-bold text-slate-900">Последние заявки</h3>
            </div>
            <button
              type="button"
              onClick={() => onNavigateApplications({ status: '' })}
              className="text-xs font-semibold text-blue-600 hover:text-blue-700 cursor-pointer transition"
            >
              Все заявки →
            </button>
          </div>

          {recentApplications.length === 0 ? (
            <div className="flex-1 flex items-center justify-center py-10 text-sm text-slate-400 text-center">
              {globalSearch.trim() ? 'По вашему запросу заявки не найдены' : 'Заявок пока нет'}
            </div>
          ) : (
            <div className="overflow-x-auto -mx-2 px-2">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                    <th className="py-2.5 pr-3">Клиент</th>
                    <th className="py-2.5 px-3">Тур</th>
                    <th className="py-2.5 px-3 whitespace-nowrap">Дата заявки</th>
                    <th className="py-2.5 pl-3 text-right">Статус</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {recentApplications.map((app) => (
                    <tr
                      key={app.id}
                      onClick={() => onOpenApplicationDetails(app)}
                      className="hover:bg-slate-50/90 cursor-pointer transition"
                    >
                      <td className="py-3 pr-3 font-medium text-slate-900 whitespace-nowrap max-w-[160px] truncate">
                        {app.clientName}
                      </td>
                      <td className="py-3 px-3 text-slate-700 max-w-[220px] truncate" title={app.tourTitle}>
                        {app.tourTitle}
                      </td>
                      <td className="py-3 px-3 text-slate-500 text-xs whitespace-nowrap">
                        {formatDisplayDate(app.date)}
                      </td>
                      <td className="py-3 pl-3 text-right whitespace-nowrap">
                        <StatusBadge status={app.status} cancelledLabel="Отклонена" compact />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
