import React, { useEffect, useMemo, useState } from 'react';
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

const formatDisplayDate = (ymd) => {
  if (!ymd || ymd.length < 10) return '—';
  const [y, m, d] = ymd.slice(0, 10).split('-');
  return `${d}.${m}.${y}`;
};

const formatCurrency = (value) =>
  `${Number(value || 0).toLocaleString('ru-RU', { maximumFractionDigits: 2 })} BYN`;

const getPresetDates = (presetKey, now = new Date()) => {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (presetKey === 'month') {
    return {
      startDate: toLocalYmd(new Date(today.getFullYear(), today.getMonth(), 1)),
      endDate: toLocalYmd(new Date(today.getFullYear(), today.getMonth() + 1, 0)),
    };
  }
  if (presetKey === 'prevMonth') {
    return {
      startDate: toLocalYmd(new Date(today.getFullYear(), today.getMonth() - 1, 1)),
      endDate: toLocalYmd(new Date(today.getFullYear(), today.getMonth(), 0)),
    };
  }
  if (presetKey === '3m') {
    return {
      startDate: toLocalYmd(new Date(today.getFullYear(), today.getMonth() - 2, 1)),
      endDate: toLocalYmd(new Date(today.getFullYear(), today.getMonth() + 1, 0)),
    };
  }
  if (presetKey === 'year') {
    return {
      startDate: toLocalYmd(new Date(today.getFullYear(), 0, 1)),
      endDate: toLocalYmd(new Date(today.getFullYear(), 11, 31)),
    };
  }
  return {
    startDate: toLocalYmd(new Date(today.getFullYear(), today.getMonth(), 1)),
    endDate: toLocalYmd(new Date(today.getFullYear(), today.getMonth() + 1, 0)),
  };
};

const inDateRange = (ymd, startDate, endDate) => {
  if (!ymd) return false;
  if (startDate && ymd < startDate) return false;
  if (endDate && ymd > endDate) return false;
  return true;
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

export default function EmployeeReports({ applications, tours, payments, loading, error, onRetry }) {
  const [activePreset, setActivePreset] = useState('month');
  const [dateRange, setDateRange] = useState(() => getPresetDates('month'));
  const [summaryView, setSummaryView] = useState('destinations');
  const [showDownloadMenu, setShowDownloadMenu] = useState(false);
  const [exporting, setExporting] = useState('');
  const [exportError, setExportError] = useState('');
  const [hoveredPaymentIdx, setHoveredPaymentIdx] = useState(null);

  // Keep preset dates synchronized if calendar rolls into a new month while tab is open
  useEffect(() => {
    const syncPresetIfNeeded = () => {
      if (activePreset !== 'custom') {
        const expected = getPresetDates(activePreset, new Date());
        setDateRange((prev) =>
          prev.startDate === expected.startDate && prev.endDate === expected.endDate ? prev : expected
        );
      }
    };
    window.addEventListener('focus', syncPresetIfNeeded);
    return () => window.removeEventListener('focus', syncPresetIfNeeded);
  }, [activePreset]);

  const handleSelectPreset = (presetKey) => {
    setActivePreset(presetKey);
    setDateRange(getPresetDates(presetKey, new Date()));
    setHoveredPaymentIdx(null);
  };

  const handleDateChange = (field, value) => {
    setActivePreset('custom');
    setDateRange((prev) => {
      const next = { ...prev, [field]: value };
      if (next.startDate && next.endDate && next.endDate < next.startDate) {
        if (field === 'startDate') next.endDate = value;
        else next.startDate = value;
      }
      return next;
    });
    setHoveredPaymentIdx(null);
  };

  const reportData = useMemo(() => {
    const { startDate, endDate } = dateRange;
    const tourById = new Map(tours.map((t) => [t.id, t]));

    const filteredPayments = payments.filter((p) =>
      inDateRange(extractYmd(p.paymentDate), startDate, endDate)
    );
    const revenue = filteredPayments.reduce((sum, p) => sum + Number(p.amount || 0), 0);

    const filteredReservations = applications.filter((a) =>
      inDateRange(a.date, startDate, endDate)
    );
    const confirmedReservations = filteredReservations.filter(
      (a) => a.status === 'CONFIRMED' || a.status === 'PAID' || a.status === 'COMPLETED'
    );
    const cancelledReservations = filteredReservations.filter((a) => a.status === 'CANCELLED');
    const pendingReservations = filteredReservations.filter((a) => a.status === 'PENDING');

    // Payments grouped by date (for chart and "По платежам" table)
    const payByDateMap = new Map();
    for (const p of filteredPayments) {
      const ymd = extractYmd(p.paymentDate);
      if (!ymd) continue;
      const existing = payByDateMap.get(ymd) || { date: ymd, paymentsCount: 0, totalAmount: 0 };
      existing.paymentsCount += 1;
      existing.totalAmount += Number(p.amount || 0);
      payByDateMap.set(ymd, existing);
    }

    const paymentRowsChrono = Array.from(payByDateMap.values()).sort((a, b) =>
      a.date.localeCompare(b.date)
    );
    const paymentRowsDesc = [...paymentRowsChrono].sort((a, b) => b.date.localeCompare(a.date));

    // Decide whether payment chart groups by month (for wide ranges > 62 days) or day
    const startObj = startDate ? new Date(`${startDate}T00:00:00`) : null;
    const endObj = endDate ? new Date(`${endDate}T00:00:00`) : null;
    const spanDays =
      startObj && endObj ? Math.round((endObj - startObj) / (1000 * 60 * 60 * 24)) + 1 : 0;

    let paymentSeries = [];
    if (spanDays > 62 && paymentRowsChrono.length > 0) {
      const monthNames = ['Янв', 'Фев', 'Мар', 'Апр', 'Май', 'Июн', 'Июл', 'Авг', 'Сен', 'Окт', 'Ноя', 'Дек'];
      const byMonth = new Map();
      for (const row of paymentRowsChrono) {
        const ym = row.date.slice(0, 7);
        const cur = byMonth.get(ym) || { ym, amount: 0 };
        cur.amount += row.totalAmount;
        byMonth.set(ym, cur);
      }
      paymentSeries = Array.from(byMonth.values())
        .sort((a, b) => a.ym.localeCompare(b.ym))
        .map((m) => {
          const [y, mm] = m.ym.split('-');
          const mIdx = Math.max(0, Number(mm) - 1);
          return {
            key: m.ym,
            label: `${monthNames[mIdx]} ${y.slice(2)}`,
            fullLabel: `${monthNames[mIdx]} ${y}`,
            amount: m.amount,
          };
        });
    } else {
      paymentSeries = paymentRowsChrono.map((r) => ({
        key: r.date,
        label: `${r.date.slice(8, 10)}.${r.date.slice(5, 7)}`,
        fullLabel: formatDisplayDate(r.date),
        amount: r.totalAmount,
      }));
    }

    // Destination aggregation (non-cancelled reservations in period)
    const destMap = new Map();
    for (const app of filteredReservations) {
      if (app.status === 'CANCELLED') continue;
      const tour = tourById.get(app.tourId);
      const dest = (tour?.destination || app.tourTitle || 'Без направления').trim();
      const current = destMap.get(dest) || {
        destination: dest,
        reservationsCount: 0,
        touristsCount: 0,
        totalValue: 0,
      };
      current.reservationsCount += 1;
      current.touristsCount += Array.isArray(app.tourists) ? app.tourists.length : 0;
      current.totalValue += Number(app.rawPrice || 0);
      destMap.set(dest, current);
    }

    const destinationRows = Array.from(destMap.values()).sort(
      (a, b) => b.reservationsCount - a.reservationsCount || b.totalValue - a.totalValue
    );

    const statusOrder = ['PENDING', 'CONFIRMED', 'PAID', 'COMPLETED', 'CANCELLED'];
    const totalResCount = filteredReservations.length;
    const statusDistribution = statusOrder.map((status) => {
      const count = filteredReservations.filter((a) => a.status === status).length;
      const pct = totalResCount > 0 ? Math.round((count / totalResCount) * 100) : 0;
      return { status, count, pct };
    });

    return {
      kpis: {
        revenue,
        paymentsCount: filteredPayments.length,
        totalReservations: filteredReservations.length,
        confirmedReservations: confirmedReservations.length,
        cancelledReservations: cancelledReservations.length,
        pendingReservations: pendingReservations.length,
      },
      paymentSeries,
      destinationRows,
      paymentRows: paymentRowsDesc,
      statusDistribution,
    };
  }, [applications, payments, tours, dateRange]);

  const handleExportExcel = async () => {
    setExportError('');
    setShowDownloadMenu(false);
    try {
      setExporting('xlsx');
      const { exportReportToExcel } = await import('../../utils/reportExport');
      exportReportToExcel({
        startDate: dateRange.startDate,
        endDate: dateRange.endDate,
        kpis: reportData.kpis,
        destinationRows: reportData.destinationRows,
        paymentRows: reportData.paymentRows,
      });
    } catch (e) {
      setExportError(e?.message || 'Не удалось сформировать Excel-файл');
    } finally {
      setExporting('');
    }
  };

  const handleExportPdf = async () => {
    setExportError('');
    setShowDownloadMenu(false);
    try {
      setExporting('pdf');
      const { exportReportToPdf } = await import('../../utils/reportExport');
      await exportReportToPdf({
        startDate: dateRange.startDate,
        endDate: dateRange.endDate,
        kpis: reportData.kpis,
        paymentSeries: reportData.paymentSeries,
        destinationRows: reportData.destinationRows,
        paymentRows: reportData.paymentRows,
      });
    } catch (e) {
      setExportError(e?.message || 'Не удалось сформировать PDF-отчёт');
    } finally {
      setExporting('');
    }
  };

  // SVG Payment Chart geometry
  const svgW = 540;
  const svgH = 210;
  const padL = 56;
  const padR = 16;
  const padT = 18;
  const padB = 30;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;
  const maxPayVal = Math.max(...reportData.paymentSeries.map((p) => p.amount), 0);
  const yMax = maxPayVal <= 0 ? 1000 : Math.ceil(maxPayVal * 1.15);
  const yTicks = [0, Math.round(yMax / 3), Math.round((yMax * 2) / 3), yMax];

  const payChartPoints = reportData.paymentSeries.map((pt, idx) => {
    const x =
      reportData.paymentSeries.length === 1
        ? padL + plotW / 2
        : padL + (idx / (reportData.paymentSeries.length - 1)) * plotW;
    const y = padT + plotH - (pt.amount / (yMax || 1)) * plotH;
    return { ...pt, x, y };
  });

  const payLinePath = buildSmoothPath(payChartPoints);
  const payAreaPath =
    payChartPoints.length > 0
      ? `${payLinePath} L ${payChartPoints[payChartPoints.length - 1].x} ${padT + plotH} L ${payChartPoints[0].x} ${padT + plotH} Z`
      : '';
  const xLabelStep = Math.max(1, Math.ceil(payChartPoints.length / 6));

  const topDestinations = reportData.destinationRows.slice(0, 5);
  const maxDestCount = Math.max(...topDestinations.map((d) => d.reservationsCount), 1);

  if (loading && applications.length === 0 && payments.length === 0) {
    return (
      <div className="space-y-5">
        <div className="h-8 w-64 bg-slate-200 rounded-lg animate-pulse" />
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="bg-white rounded-2xl border border-slate-200/80 h-28 animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col gap-1">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-blue-100 text-blue-600 flex items-center justify-center shrink-0">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
            </svg>
          </div>
          <h2 className="text-2xl sm:text-[28px] font-bold text-slate-900 tracking-tight">
            Отчёты и аналитика
          </h2>
        </div>
        <p className="text-sm text-slate-500">
          Анализируйте результаты работы и отслеживайте ключевые показатели
        </p>
      </div>

      {/* Period Filter & Download Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {[
            { key: 'month', label: 'Текущий месяц' },
            { key: 'prevMonth', label: 'Предыдущий месяц' },
            { key: '3m', label: 'Последние 3 месяца' },
            { key: 'year', label: 'Текущий год' },
          ].map((preset) => (
            <button
              key={preset.key}
              type="button"
              onClick={() => handleSelectPreset(preset.key)}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
                activePreset === preset.key
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-slate-900'
              }`}
            >
              {preset.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-2 bg-white border border-slate-200 rounded-xl px-3 py-1.5 text-xs shadow-2xs">
            <span className="text-slate-400 font-medium">с</span>
            <input
              type="date"
              value={dateRange.startDate}
              max={dateRange.endDate || undefined}
              onChange={(e) => handleDateChange('startDate', e.target.value)}
              aria-label="Дата начала периода"
              className="text-slate-800 font-medium bg-transparent outline-none cursor-pointer"
            />
          </div>

          <div className="flex items-center gap-2 bg-white border border-slate-200 rounded-xl px-3 py-1.5 text-xs shadow-2xs">
            <span className="text-slate-400 font-medium">по</span>
            <input
              type="date"
              value={dateRange.endDate}
              min={dateRange.startDate || undefined}
              onChange={(e) => handleDateChange('endDate', e.target.value)}
              aria-label="Дата окончания периода"
              className="text-slate-800 font-medium bg-transparent outline-none cursor-pointer"
            />
          </div>

          <div className="relative">
            <button
              type="button"
              disabled={Boolean(exporting)}
              onClick={() => setShowDownloadMenu((prev) => !prev)}
              className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white rounded-xl text-xs font-semibold shadow-xs transition cursor-pointer"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
              </svg>
              <span>{exporting ? 'Формирование...' : 'Скачать отчёт'}</span>
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
              </svg>
            </button>

            {showDownloadMenu && (
              <div className="absolute right-0 mt-1.5 w-48 bg-white border border-slate-200 rounded-xl shadow-lg z-30 py-1 text-xs">
                <button
                  type="button"
                  onClick={handleExportExcel}
                  className="w-full text-left px-3.5 py-2 hover:bg-slate-50 text-slate-700 font-medium cursor-pointer"
                >
                  Экспорт в Excel (.xlsx)
                </button>
                <button
                  type="button"
                  onClick={handleExportPdf}
                  className="w-full text-left px-3.5 py-2 hover:bg-slate-50 text-slate-700 font-medium cursor-pointer"
                >
                  Экспорт в PDF (.pdf)
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {(error || exportError) && (
        <div className="bg-rose-50 border border-rose-200 text-rose-800 rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-sm">
          <span>{exportError || error}</span>
          {error && (
            <button
              type="button"
              onClick={onRetry}
              className="px-3 py-1 bg-white border border-rose-200 text-rose-700 rounded-xl text-xs font-semibold cursor-pointer"
            >
              Повторить
            </button>
          )}
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-[#F4F8FF] border border-blue-200/80 border-t-[3px] border-t-blue-500 rounded-2xl p-4 sm:p-5 shadow-xs flex items-center gap-4">
          <div className="w-11 h-11 rounded-2xl bg-white border border-blue-100 text-blue-600 flex items-center justify-center shrink-0 shadow-2xs">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
          <div className="min-w-0">
            <p className="text-xs font-medium text-slate-600">Выручка</p>
            <p className="text-xl sm:text-2xl font-bold text-slate-900 mt-0.5 truncate">
              {formatCurrency(reportData.kpis.revenue)}
            </p>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Поступивших платежей: {reportData.kpis.paymentsCount}
            </p>
          </div>
        </div>

        <div className="bg-[#F7F4FF] border border-violet-200/80 border-t-[3px] border-t-violet-500 rounded-2xl p-4 sm:p-5 shadow-xs flex items-center gap-4">
          <div className="w-11 h-11 rounded-2xl bg-white border border-violet-100 text-violet-600 flex items-center justify-center shrink-0 shadow-2xs">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
          </div>
          <div className="min-w-0">
            <p className="text-xs font-medium text-slate-600">Бронирования</p>
            <p className="text-2xl font-bold text-slate-900 mt-0.5">
              {reportData.kpis.totalReservations}
            </p>
            <p className="text-[11px] text-slate-500 mt-0.5">
              В обработке: {reportData.kpis.pendingReservations}
            </p>
          </div>
        </div>

        <div className="bg-[#F2FBF6] border border-emerald-200/80 border-t-[3px] border-t-emerald-500 rounded-2xl p-4 sm:p-5 shadow-xs flex items-center gap-4">
          <div className="w-11 h-11 rounded-2xl bg-white border border-emerald-100 text-emerald-600 flex items-center justify-center shrink-0 shadow-2xs">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.2" d="M5 13l4 4L19 7" />
            </svg>
          </div>
          <div className="min-w-0">
            <p className="text-xs font-medium text-slate-600">Подтверждено</p>
            <p className="text-2xl font-bold text-slate-900 mt-0.5">
              {reportData.kpis.confirmedReservations}
            </p>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Включая оплаченные и завершённые
            </p>
          </div>
        </div>

        <div className="bg-[#FFF5F6] border border-rose-200/80 border-t-[3px] border-t-rose-500 rounded-2xl p-4 sm:p-5 shadow-xs flex items-center gap-4">
          <div className="w-11 h-11 rounded-2xl bg-white border border-rose-100 text-rose-600 flex items-center justify-center shrink-0 shadow-2xs">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.2" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </div>
          <div className="min-w-0">
            <p className="text-xs font-medium text-slate-600">Отменено</p>
            <p className="text-2xl font-bold text-slate-900 mt-0.5">
              {reportData.kpis.cancelledReservations}
            </p>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Отклонённых заявок за период
            </p>
          </div>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Chart 1: Динамика поступления платежей */}
        <section className="lg:col-span-7 bg-white border border-slate-200/80 rounded-2xl p-5 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2 mb-3">
            <div className="flex items-center gap-2">
              <span className="w-7 h-7 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M7 12l3-3 3 3 4-4M8 21l4-4 4 4M3 4h18M4 4h16v12a1 1 0 01-1 1H5a1 1 0 01-1-1V4z" />
                </svg>
              </span>
              <h3 className="text-base font-bold text-slate-900">Динамика поступления платежей</h3>
            </div>
            <span className="text-xs text-slate-400">
              {formatDisplayDate(dateRange.startDate)} — {formatDisplayDate(dateRange.endDate)}
            </span>
          </div>

          {reportData.paymentSeries.length === 0 ? (
            <div className="flex-1 flex items-center justify-center py-12 text-sm text-slate-400 text-center">
              За выбранный период поступлений платежей не было
            </div>
          ) : (
            <div className="relative w-full">
              <svg
                viewBox={`0 0 ${svgW} ${svgH}`}
                className="w-full h-52 overflow-visible"
                role="img"
                aria-label="Динамика поступления платежей"
              >
                <defs>
                  <linearGradient id="reportsPaymentsArea" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#3B82F6" stopOpacity="0.24" />
                    <stop offset="100%" stopColor="#3B82F6" stopOpacity="0.01" />
                  </linearGradient>
                </defs>

                {yTicks.map((tickVal, idx) => {
                  const y = padT + plotH - (tickVal / (yMax || 1)) * plotH;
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
                      <text x={padL - 8} y={y + 4} textAnchor="end" className="fill-slate-400 text-[10px]">
                        {tickVal.toLocaleString('ru-RU')}
                      </text>
                    </g>
                  );
                })}

                {payAreaPath && <path d={payAreaPath} fill="url(#reportsPaymentsArea)" />}
                {payLinePath && (
                  <path
                    d={payLinePath}
                    fill="none"
                    stroke="#2563EB"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                )}

                {payChartPoints.map((pt, idx) => {
                  const isHovered = hoveredPaymentIdx === idx;
                  const showLabel = idx % xLabelStep === 0 || idx === payChartPoints.length - 1;
                  return (
                    <g key={pt.key}>
                      {showLabel && (
                        <text
                          x={pt.x}
                          y={svgH - 8}
                          textAnchor="middle"
                          className="fill-slate-500 text-[10px]"
                        >
                          {pt.label}
                        </text>
                      )}
                      <circle
                        cx={pt.x}
                        cy={pt.y}
                        r={isHovered ? 5.5 : 4}
                        fill={isHovered ? '#1D4ED8' : '#2563EB'}
                        stroke="#FFFFFF"
                        strokeWidth="2"
                      />
                      <circle
                        cx={pt.x}
                        cy={pt.y}
                        r={14}
                        fill="transparent"
                        className="cursor-pointer"
                        onMouseEnter={() => setHoveredPaymentIdx(idx)}
                        onMouseLeave={() => setHoveredPaymentIdx(null)}
                      />
                    </g>
                  );
                })}
              </svg>

              {hoveredPaymentIdx !== null && payChartPoints[hoveredPaymentIdx] && (
                <div className="pointer-events-none absolute top-2 right-3 bg-slate-900 text-white text-xs px-3 py-1.5 rounded-xl shadow-md">
                  <div className="text-slate-300 text-[11px]">{payChartPoints[hoveredPaymentIdx].fullLabel}</div>
                  <div className="font-bold">{formatCurrency(payChartPoints[hoveredPaymentIdx].amount)}</div>
                </div>
              )}
            </div>
          )}
        </section>

        {/* Chart 2: Популярные направления */}
        <section className="lg:col-span-5 bg-white border border-slate-200/80 rounded-2xl p-5 shadow-xs flex flex-col">
          <div className="flex items-center gap-2 mb-4">
            <span className="w-7 h-7 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3.055 11H5a2 2 0 012 2v1a2 2 0 002 2 2 2 0 012 2v2.945M8 3.935V5.5A2.5 2.5 0 0010.5 8h.5a2 2 0 012 2 2 2 0 104 0 2 2 0 012-2h1.064M15 20.488V18a2 2 0 012-2h3.064M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </span>
            <div>
              <h3 className="text-base font-bold text-slate-900 leading-tight">Популярные направления</h3>
              <p className="text-xs text-slate-500">По количеству бронирований за период</p>
            </div>
          </div>

          {topDestinations.length === 0 ? (
            <div className="flex-1 flex items-center justify-center py-12 text-sm text-slate-400 text-center">
              За выбранный период бронирований нет
            </div>
          ) : (
            <>
              <div className="flex-1 flex items-end justify-around gap-3 pt-4 pb-1 min-h-[180px] border-b border-slate-200">
                {topDestinations.map((item) => {
                  const heightPct = Math.max(16, Math.round((item.reservationsCount / maxDestCount) * 100));
                  return (
                    <div
                      key={item.destination}
                      className="flex-1 max-w-[76px] flex flex-col items-center justify-end h-40 group"
                      title={`${item.destination}: ${item.reservationsCount}`}
                    >
                      <span className="text-xs font-bold text-slate-700 mb-1.5">
                        {item.reservationsCount}
                      </span>
                      <div className="w-full flex items-end justify-center flex-1">
                        <div
                          style={{ height: `${heightPct}%` }}
                          className="w-10 sm:w-12 rounded-t-lg bg-gradient-to-b from-[#7EB0FF] to-[#4A85F6] group-hover:from-[#5B8DEF] group-hover:to-[#2563EB] transition-all shadow-xs"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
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
            </>
          )}
        </section>
      </div>

      {/* Status Structure Chart (single consistent color, non-financial count & share distribution) */}
      <section className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div className="flex items-center gap-2">
            <span className="w-7 h-7 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 6h16M4 12h10M4 18h14" />
              </svg>
            </span>
            <div>
              <h3 className="text-base font-bold text-slate-900 leading-tight">
                Структура заявок по статусам
              </h3>
              <p className="text-xs text-slate-500">Распределение количества бронирований за период</p>
            </div>
          </div>
          <span className="text-xs font-medium text-slate-500">
            Всего заявок: {reportData.kpis.totalReservations}
          </span>
        </div>

        {reportData.kpis.totalReservations === 0 ? (
          <div className="py-8 text-center text-sm text-slate-400">
            За выбранный период заявок нет
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
            {reportData.statusDistribution.map((row) => (
              <div
                key={row.status}
                className="p-3.5 rounded-xl border border-slate-200/80 bg-slate-50/50 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <StatusBadge status={row.status} cancelledLabel="Отклонена" compact />
                  <span className="text-xs font-bold text-slate-800">{row.pct}%</span>
                </div>
                <div className="h-2 rounded-full bg-slate-200/70 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-blue-600 transition-all"
                    style={{ width: `${row.pct}%` }}
                  />
                </div>
                <p className="text-xs text-slate-600 font-medium">{row.count} шт.</p>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Analytical Summary Table */}
      <section className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <span className="w-7 h-7 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 6h16M4 10h16M4 14h16M4 18h16" />
                </svg>
              </span>
              <h3 className="text-base font-bold text-slate-900">Детализация отчёта</h3>
            </div>

            <div className="inline-flex items-center bg-slate-100 p-1 rounded-xl text-xs">
              <button
                type="button"
                onClick={() => setSummaryView('destinations')}
                className={`px-3 py-1.5 rounded-lg transition cursor-pointer ${
                  summaryView === 'destinations'
                    ? 'bg-blue-600 text-white font-semibold shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900 font-medium'
                }`}
              >
                По направлениям
              </button>
              <button
                type="button"
                onClick={() => setSummaryView('payments')}
                className={`px-3 py-1.5 rounded-lg transition cursor-pointer ${
                  summaryView === 'payments'
                    ? 'bg-blue-600 text-white font-semibold shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900 font-medium'
                }`}
              >
                По платежам
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={Boolean(exporting)}
              onClick={handleExportExcel}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 rounded-xl text-xs font-medium transition cursor-pointer disabled:opacity-50"
            >
              <svg className="w-4 h-4 text-emerald-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 17v-2m3 2v-4m3 4v-6m2 10H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
              Экспорт в Excel
            </button>
            <button
              type="button"
              disabled={Boolean(exporting)}
              onClick={handleExportPdf}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 rounded-xl text-xs font-medium transition cursor-pointer disabled:opacity-50"
            >
              <svg className="w-4 h-4 text-rose-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
              </svg>
              PDF
            </button>
          </div>
        </div>

        {summaryView === 'destinations' ? (
          reportData.destinationRows.length === 0 ? (
            <p className="text-sm text-slate-400 text-center py-8">
              Нет бронирований по направлениям за выбранный период
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500">
                    <th className="py-2.5 pr-4">Направление</th>
                    <th className="py-2.5 px-4 text-right">Бронирований</th>
                    <th className="py-2.5 px-4 text-right">Туристов</th>
                    <th className="py-2.5 pl-4 text-right">Общая стоимость</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {reportData.destinationRows.map((row) => (
                    <tr key={row.destination} className="hover:bg-slate-50/70">
                      <td className="py-3 pr-4 font-semibold text-slate-900">{row.destination}</td>
                      <td className="py-3 px-4 text-right text-slate-700">{row.reservationsCount}</td>
                      <td className="py-3 px-4 text-right text-slate-700">{row.touristsCount}</td>
                      <td className="py-3 pl-4 text-right font-semibold text-slate-900">
                        {formatCurrency(row.totalValue)}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t border-slate-200 bg-slate-50/80 font-bold text-slate-900 text-xs sm:text-sm">
                    <td className="py-2.5 pr-4">Итого</td>
                    <td className="py-2.5 px-4 text-right">
                      {reportData.destinationRows.reduce((s, r) => s + r.reservationsCount, 0)}
                    </td>
                    <td className="py-2.5 px-4 text-right">
                      {reportData.destinationRows.reduce((s, r) => s + r.touristsCount, 0)}
                    </td>
                    <td className="py-2.5 pl-4 text-right text-blue-700">
                      {formatCurrency(reportData.destinationRows.reduce((s, r) => s + r.totalValue, 0))}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          )
        ) : reportData.paymentRows.length === 0 ? (
          <p className="text-sm text-slate-400 text-center py-8">
            Нет зарегистрированных платежей за выбранный период
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500">
                  <th className="py-2.5 pr-4">Дата платежа</th>
                  <th className="py-2.5 px-4 text-right">Количество платежей</th>
                  <th className="py-2.5 pl-4 text-right">Фактическая сумма</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {reportData.paymentRows.map((row) => (
                  <tr key={row.date} className="hover:bg-slate-50/70">
                    <td className="py-3 pr-4 font-medium text-slate-900">{formatDisplayDate(row.date)}</td>
                    <td className="py-3 px-4 text-right text-slate-700">{row.paymentsCount}</td>
                    <td className="py-3 pl-4 text-right font-semibold text-emerald-700">
                      {formatCurrency(row.totalAmount)}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t border-slate-200 bg-slate-50/80 font-bold text-slate-900 text-xs sm:text-sm">
                  <td className="py-2.5 pr-4">Итого</td>
                  <td className="py-2.5 px-4 text-right">
                    {reportData.paymentRows.reduce((s, r) => s + r.paymentsCount, 0)}
                  </td>
                  <td className="py-2.5 pl-4 text-right text-emerald-700">
                    {formatCurrency(reportData.paymentRows.reduce((s, r) => s + r.totalAmount, 0))}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
