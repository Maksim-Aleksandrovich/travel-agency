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

const csvCell = (val) => `"${String(val ?? '').replace(/"/g, '""')}"`;

const getPresetDates = (presetKey, now = new Date()) => {
  if (presetKey === 'all') {
    return { startDate: '', endDate: '' };
  }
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
  return { startDate: '', endDate: '' };
};

const inDateRange = (ymd, startDate, endDate) => {
  if (!startDate && !endDate) return true;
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

export default function AdminReports({
  applications = [],
  payments = [],
  tours = [],
  clients = [],
  employees = [],
  hotels = [],
  loading = false,
  error = '',
  onRetry,
}) {
  const [activePreset, setActivePreset] = useState('month');
  const [dateRange, setDateRange] = useState(() => getPresetDates('month'));
  const [summaryView, setSummaryView] = useState('destinations');
  const [showDownloadMenu, setShowDownloadMenu] = useState(false);
  const [exporting, setExporting] = useState('');
  const [exportError, setExportError] = useState('');
  const [hoveredPaymentIdx, setHoveredPaymentIdx] = useState(null);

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

    const paidByResMap = {};
    for (const p of payments) {
      const rid = p.reservationId ?? p.reservation?.id;
      if (rid != null) {
        paidByResMap[rid] = (paidByResMap[rid] || 0) + Number(p.amount || 0);
      }
    }

    const filteredPayments = payments.filter((p) =>
      inDateRange(extractYmd(p.paymentDate || p.createdAt), startDate, endDate)
    );
    const revenue = filteredPayments.reduce((sum, p) => sum + Number(p.amount || 0), 0);

    const filteredReservations = applications.filter((a) =>
      inDateRange(extractYmd(a.createdAt || a.date), startDate, endDate)
    );
    const confirmedReservations = filteredReservations.filter(
      (a) => a.status === 'CONFIRMED' || a.status === 'PAID' || a.status === 'COMPLETED'
    );
    const cancelledReservations = filteredReservations.filter(
      (a) => a.status === 'CANCELLED' || a.status === 'CANCELED'
    );
    const pendingReservations = filteredReservations.filter((a) => a.status === 'PENDING');
    const nonCancelledApps = filteredReservations.filter(
      (a) => a.status !== 'CANCELLED' && a.status !== 'CANCELED'
    );
    const totalBookedVolume = nonCancelledApps.reduce((s, a) => s + Number(a.rawPrice || 0), 0);
    const awaitingPaymentTotal = filteredReservations
      .filter((a) => a.status === 'CONFIRMED')
      .reduce((s, a) => s + Math.max(0, Number(a.rawPrice || 0) - (paidByResMap[a.id] || 0)), 0);
    const avgBookingValue =
      nonCancelledApps.length > 0 ? Math.round(totalBookedVolume / nonCancelledApps.length) : 0;

    // Payments grouped by date
    const payByDateMap = new Map();
    for (const p of filteredPayments) {
      const ymd = extractYmd(p.paymentDate || p.createdAt);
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

    const startObj = startDate ? new Date(`${startDate}T00:00:00`) : null;
    const endObj = endDate ? new Date(`${endDate}T00:00:00`) : null;
    const spanDays =
      startObj && endObj ? Math.round((endObj - startObj) / (1000 * 60 * 60 * 24)) + 1 : 0;

    let paymentSeries = [];
    if ((spanDays > 62 || (!startDate && !endDate && paymentRowsChrono.length > 15)) && paymentRowsChrono.length > 0) {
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

    // Destination aggregation
    const destMap = new Map();
    for (const app of nonCancelledApps) {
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

    // Status breakdown (preserved Admin metric)
    const statusBreakdown = ['PENDING', 'CONFIRMED', 'PAID', 'COMPLETED', 'CANCELLED'].map((status) => {
      const list = filteredReservations.filter((a) => a.status === status);
      const total = list.reduce((s, a) => s + Number(a.rawPrice || 0), 0);
      const collected = list.reduce((s, a) => s + (paidByResMap[a.id] || 0), 0);
      const share =
        filteredReservations.length > 0 ? Math.round((list.length / filteredReservations.length) * 100) : 0;
      return { status, count: list.length, total, collected, share };
    });

    // Tour utilization & revenue (preserved Admin metric)
    const tourPerformance = tours
      .map((tour) => {
        const tourApps = nonCancelledApps.filter((a) => Number(a.tourId) === Number(tour.id));
        const totalSeats = Number(tour.totalSeats || 0);
        const availableSeats = Number(tour.availableSeats ?? 0);
        const occupied = Math.max(0, totalSeats - availableSeats);
        const occupancyPct = totalSeats > 0 ? Math.round((occupied / totalSeats) * 100) : 0;
        const tourRevenue = tourApps.reduce(
          (s, a) =>
            s +
            (a.status === 'PAID' || a.status === 'COMPLETED'
              ? Number(a.rawPrice || 0)
              : paidByResMap[a.id] || 0),
          0
        );
        return {
          id: tour.id,
          title: tour.title,
          destination: tour.destination,
          isActive: tour.isActive !== false,
          dates: `${tour.startDate || '—'} — ${tour.endDate || '—'}`,
          bookingsCount: tourApps.length,
          occupied,
          totalSeats,
          occupancyPct,
          revenue: tourRevenue,
        };
      })
      .sort((a, b) => b.revenue - a.revenue || b.occupancyPct - a.occupancyPct);

    return {
      kpis: {
        revenue,
        paymentsCount: filteredPayments.length,
        totalReservations: filteredReservations.length,
        confirmedReservations: confirmedReservations.length,
        cancelledReservations: cancelledReservations.length,
        pendingReservations: pendingReservations.length,
      },
      agencySummary: {
        totalBookedVolume,
        awaitingPaymentTotal,
        avgBookingValue,
        clientsCount: clients.length,
        employeesCount: employees.length,
        hotelsCount: hotels.length,
      },
      paymentSeries,
      destinationRows,
      paymentRows: paymentRowsDesc,
      statusBreakdown,
      tourPerformance,
    };
  }, [applications, payments, tours, clients, employees, hotels, dateRange]);

  const handleExportExcel = async () => {
    setExportError('');
    setShowDownloadMenu(false);
    try {
      setExporting('xlsx');
      const { exportReportToExcel } = await import('../../utils/reportExport');
      exportReportToExcel({
        reportTitle: 'Управленческий отчёт агентства — Travel Pro',
        startDate: dateRange.startDate,
        endDate: dateRange.endDate,
        kpis: reportData.kpis,
        destinationRows: reportData.destinationRows,
        paymentRows: reportData.paymentRows,
        statusRows: reportData.statusBreakdown,
        tourRows: reportData.tourPerformance,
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
        reportTitle: 'Travel Pro — Управленческий отчёт и аналитика',
        startDate: dateRange.startDate,
        endDate: dateRange.endDate,
        kpis: reportData.kpis,
        paymentSeries: reportData.paymentSeries,
        destinationRows: reportData.destinationRows,
        paymentRows: reportData.paymentRows,
        statusRows: reportData.statusBreakdown,
        tourRows: reportData.tourPerformance,
        agencySummary: reportData.agencySummary,
      });
    } catch (e) {
      setExportError(e?.message || 'Не удалось сформировать PDF-отчёт');
    } finally {
      setExporting('');
    }
  };

  const handleExportCsv = () => {
    setShowDownloadMenu(false);
    const header = [
      'Тур',
      'Направление',
      'Даты',
      'Статус',
      'Занято мест',
      'Всего мест',
      'Загрузка %',
      'Заявок в периоде',
      'Выручка BYN',
    ];
    const rows = reportData.tourPerformance.map((t) => [
      csvCell(t.title),
      csvCell(t.destination),
      csvCell(t.dates),
      csvCell(t.isActive ? 'Активен' : 'Неактивен'),
      csvCell(t.occupied),
      csvCell(t.totalSeats),
      csvCell(t.occupancyPct),
      csvCell(t.bookingsCount),
      csvCell(t.revenue),
    ]);
    const csv = '\uFEFF' + [header.map(csvCell).join(';'), ...rows.map((r) => r.join(';'))].join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `agency-report-${toLocalYmd(new Date())}.csv`;
    a.click();
    URL.revokeObjectURL(url);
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
      {/* Header matching EmployeeReports */}
      <div className="flex flex-col gap-1">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-blue-100 text-blue-600 flex items-center justify-center shrink-0">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
            </svg>
          </div>
          <h2 className="text-2xl sm:text-[28px] font-bold text-slate-900 tracking-tight">
            Отчёты и аналитика агентства
          </h2>
        </div>
        <p className="text-sm text-slate-500">
          Финансовые показатели, динамика платежей, статусы заявок и загрузка туров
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
            { key: 'all', label: 'Всё время' },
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
                  onClick={handleExportPdf}
                  className="w-full text-left px-3.5 py-2 hover:bg-slate-50 text-slate-700 font-medium cursor-pointer"
                >
                  Экспорт в PDF (.pdf)
                </button>
                <button
                  type="button"
                  onClick={handleExportExcel}
                  className="w-full text-left px-3.5 py-2 hover:bg-slate-50 text-slate-700 font-medium cursor-pointer"
                >
                  Экспорт в Excel (.xlsx)
                </button>
                <button
                  type="button"
                  onClick={handleExportCsv}
                  className="w-full text-left px-3.5 py-2 hover:bg-slate-50 text-slate-700 font-medium cursor-pointer"
                >
                  Экспорт в CSV (.csv)
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {(error || exportError) && (
        <div className="bg-rose-50 border border-rose-200 text-rose-800 rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-sm">
          <span>{exportError || error}</span>
          {error && onRetry && (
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

      {/* Primary KPI Cards matching EmployeeReports */}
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

        <div className="bg-[#F2FBF7] border border-emerald-200/80 border-t-[3px] border-t-emerald-500 rounded-2xl p-4 sm:p-5 shadow-xs flex items-center gap-4">
          <div className="w-11 h-11 rounded-2xl bg-white border border-emerald-100 text-emerald-600 flex items-center justify-center shrink-0 shadow-2xs">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7" />
            </svg>
          </div>
          <div className="min-w-0">
            <p className="text-xs font-medium text-slate-600">Подтверждено</p>
            <p className="text-2xl font-bold text-slate-900 mt-0.5">
              {reportData.kpis.confirmedReservations}
            </p>
            <p className="text-[11px] text-slate-500 mt-0.5">Подтверждённые и оплаченные</p>
          </div>
        </div>

        <div className="bg-[#FFF4F6] border border-rose-200/80 border-t-[3px] border-t-rose-500 rounded-2xl p-4 sm:p-5 shadow-xs flex items-center gap-4">
          <div className="w-11 h-11 rounded-2xl bg-white border border-rose-100 text-rose-600 flex items-center justify-center shrink-0 shadow-2xs">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </div>
          <div className="min-w-0">
            <p className="text-xs font-medium text-slate-600">Отменено</p>
            <p className="text-2xl font-bold text-slate-900 mt-0.5">
              {reportData.kpis.cancelledReservations}
            </p>
            <p className="text-[11px] text-slate-500 mt-0.5">Отклонённые и отменённые</p>
          </div>
        </div>
      </div>

      {/* Preserved Admin Management Metrics Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200/80 rounded-2xl p-4 shadow-2xs">
          <p className="text-xs font-medium text-slate-500">Объём бронирований</p>
          <p className="text-lg font-bold text-slate-900 mt-1">
            {formatCurrency(reportData.agencySummary.totalBookedVolume)}
          </p>
        </div>
        <div className="bg-white border border-slate-200/80 rounded-2xl p-4 shadow-2xs">
          <p className="text-xs font-medium text-slate-500">Дебиторский остаток</p>
          <p className="text-lg font-bold text-slate-900 mt-1">
            {formatCurrency(reportData.agencySummary.awaitingPaymentTotal)}
          </p>
        </div>
        <div className="bg-white border border-slate-200/80 rounded-2xl p-4 shadow-2xs">
          <p className="text-xs font-medium text-slate-500">Средний чек заявки</p>
          <p className="text-lg font-bold text-slate-900 mt-1">
            {formatCurrency(reportData.agencySummary.avgBookingValue)}
          </p>
        </div>
        <div className="bg-white border border-slate-200/80 rounded-2xl p-4 shadow-2xs">
          <p className="text-xs font-medium text-slate-500">База агентства</p>
          <p className="text-sm font-bold text-slate-900 mt-1.5">
            Клиентов: {reportData.agencySummary.clientsCount} · Сотрудников:{' '}
            {reportData.agencySummary.employeesCount} · Отелей: {reportData.agencySummary.hotelsCount}
          </p>
        </div>
      </div>

      {/* Charts Row matching EmployeeReports */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <section className="lg:col-span-7 bg-white border border-slate-200/80 rounded-2xl p-5 shadow-xs flex flex-col">
          <div className="flex items-center justify-between gap-2 mb-3">
            <h3 className="text-base font-bold text-slate-900">Динамика поступления платежей</h3>
            <span className="text-xs text-slate-500">BYN</span>
          </div>

          {payChartPoints.length === 0 ? (
            <div className="flex-1 flex items-center justify-center py-14 text-sm text-slate-400">
              За выбранный период платежей нет
            </div>
          ) : (
            <div className="relative">
              <svg viewBox={`0 0 ${svgW} ${svgH}`} className="w-full h-56 overflow-visible">
                <defs>
                  <linearGradient id="adminPayGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#3B82F6" stopOpacity="0.22" />
                    <stop offset="100%" stopColor="#3B82F6" stopOpacity="0.01" />
                  </linearGradient>
                </defs>
                {yTicks.map((tick) => {
                  const y = padT + plotH - (tick / (yMax || 1)) * plotH;
                  return (
                    <g key={tick}>
                      <line x1={padL} y1={y} x2={svgW - padR} y2={y} stroke="#E2E8F0" strokeWidth="1" />
                      <text x={padL - 8} y={y + 4} textAnchor="end" className="fill-slate-400 text-[10px]">
                        {tick.toLocaleString('ru-RU')}
                      </text>
                    </g>
                  );
                })}
                {payAreaPath && <path d={payAreaPath} fill="url(#adminPayGrad)" />}
                {payLinePath && (
                  <path d={payLinePath} fill="none" stroke="#2563EB" strokeWidth="2.5" strokeLinecap="round" />
                )}
                {payChartPoints.map((pt, idx) => {
                  const showXLabel = idx % xLabelStep === 0 || idx === payChartPoints.length - 1;
                  const isHovered = hoveredPaymentIdx === idx;
                  return (
                    <g key={pt.key}>
                      <circle
                        cx={pt.x}
                        cy={pt.y}
                        r={isHovered ? 5 : 3.2}
                        fill="#FFFFFF"
                        stroke="#2563EB"
                        strokeWidth="2"
                      />
                      <circle
                        cx={pt.x}
                        cy={pt.y}
                        r={12}
                        fill="transparent"
                        className="cursor-pointer"
                        onMouseEnter={() => setHoveredPaymentIdx(idx)}
                        onMouseLeave={() => setHoveredPaymentIdx(null)}
                      />
                      {showXLabel && (
                        <text x={pt.x} y={svgH - 6} textAnchor="middle" className="fill-slate-500 text-[10px]">
                          {pt.label}
                        </text>
                      )}
                    </g>
                  );
                })}
              </svg>
              {hoveredPaymentIdx != null && payChartPoints[hoveredPaymentIdx] && (
                <div className="mt-1 text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-lg px-3 py-1.5 inline-flex items-center gap-2">
                  <span className="font-medium">{payChartPoints[hoveredPaymentIdx].fullLabel}:</span>
                  <span className="font-bold text-slate-900">
                    {formatCurrency(payChartPoints[hoveredPaymentIdx].amount)}
                  </span>
                </div>
              )}
            </div>
          )}
        </section>

        <section className="lg:col-span-5 bg-white border border-slate-200/80 rounded-2xl p-5 shadow-xs flex flex-col">
          <div className="mb-4">
            <h3 className="text-base font-bold text-slate-900">Популярные направления</h3>
            <p className="text-xs text-slate-500 mt-0.5">По количеству бронирований</p>
          </div>

          {topDestinations.length === 0 ? (
            <div className="flex-1 flex items-center justify-center py-12 text-sm text-slate-400">
              Нет данных за период
            </div>
          ) : (
            <div className="flex-1 flex flex-col justify-end">
              <div className="flex items-end justify-around gap-3 h-44 pt-4 pb-1 border-b border-slate-200">
                {topDestinations.map((item) => {
                  const heightPct = Math.max(16, Math.round((item.reservationsCount / maxDestCount) * 100));
                  return (
                    <div
                      key={item.destination}
                      className="flex-1 max-w-[72px] flex flex-col items-center justify-end h-full"
                    >
                      <span className="text-xs font-bold text-slate-900 mb-1.5">{item.reservationsCount}</span>
                      <div className="w-full flex items-end justify-center flex-1">
                        <div
                          style={{ height: `${heightPct}%` }}
                          className="w-10 rounded-t-lg bg-gradient-to-b from-[#7EB0FF] to-[#5B8DEF]"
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
                    className="flex-1 max-w-[72px] text-center text-xs font-medium text-slate-600 truncate"
                    title={item.destination}
                  >
                    {item.destination}
                  </span>
                ))}
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Report Detail Section matching EmployeeReports + Admin Tabs */}
      <section className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="flex flex-wrap items-center gap-3">
            <h3 className="text-base font-bold text-slate-900">Детализация отчёта</h3>
            <div className="inline-flex flex-wrap bg-slate-100 p-1 rounded-xl text-xs gap-1">
              {[
                { id: 'destinations', label: 'По направлениям' },
                { id: 'payments', label: 'По платежам' },
                { id: 'statuses', label: 'По статусам' },
                { id: 'tours', label: 'По турам' },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setSummaryView(t.id)}
                  className={`px-3 py-1.5 rounded-lg transition cursor-pointer ${
                    summaryView === t.id
                      ? 'bg-blue-600 text-white font-semibold shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900 font-medium'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={Boolean(exporting)}
              onClick={handleExportExcel}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 rounded-xl text-xs font-medium transition cursor-pointer disabled:opacity-50"
            >
              Экспорт в Excel
            </button>
            <button
              type="button"
              disabled={Boolean(exporting)}
              onClick={handleExportPdf}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 rounded-xl text-xs font-medium transition cursor-pointer disabled:opacity-50"
            >
              PDF
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 rounded-xl text-xs font-medium transition cursor-pointer"
            >
              CSV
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
              </table>
            </div>
          )
        ) : summaryView === 'payments' ? (
          reportData.paymentRows.length === 0 ? (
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
                      <td className="py-3 pl-4 text-right font-semibold text-slate-900">
                        {formatCurrency(row.totalAmount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : summaryView === 'statuses' ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500">
                  <th className="py-2.5 pr-4">Статус</th>
                  <th className="py-2.5 px-4 text-right">Кол-во</th>
                  <th className="py-2.5 px-4 text-right">Сумма заявок</th>
                  <th className="py-2.5 pl-4 text-right">Оплачено</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {reportData.statusBreakdown.map((row) => (
                  <tr key={row.status} className="hover:bg-slate-50/70">
                    <td className="py-3 pr-4">
                      <StatusBadge status={row.status} compact />
                    </td>
                    <td className="py-3 px-4 text-right font-semibold text-slate-900">
                      {row.count} <span className="text-slate-400 font-normal">({row.share}%)</span>
                    </td>
                    <td className="py-3 px-4 text-right text-slate-700">
                      {formatCurrency(row.total)}
                    </td>
                    <td className="py-3 pl-4 text-right font-semibold text-slate-900">
                      {formatCurrency(row.collected)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500">
                  <th className="py-2.5 pr-4">Тур</th>
                  <th className="py-2.5 px-4">Загрузка мест</th>
                  <th className="py-2.5 px-4 text-right">Заявок</th>
                  <th className="py-2.5 pl-4 text-right">Выручка</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {reportData.tourPerformance.map((t) => (
                  <tr key={t.id} className="hover:bg-slate-50/70">
                    <td className="py-3 pr-4">
                      <div className="font-semibold text-slate-900 flex items-center gap-2">
                        <span>{t.title}</span>
                        {!t.isActive && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 border border-slate-200 text-slate-600 font-medium">
                            Неактивен
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-slate-400">
                        {t.destination} · {t.dates}
                      </div>
                    </td>
                    <td className="py-3 px-4 min-w-[140px]">
                      <div className="flex justify-between text-xs text-slate-700 mb-1">
                        <span>
                          {t.occupied} / {t.totalSeats}
                        </span>
                        <span className="font-semibold text-slate-900">{t.occupancyPct}%</span>
                      </div>
                      <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-blue-600"
                          style={{ width: `${Math.min(100, t.occupancyPct)}%` }}
                        />
                      </div>
                    </td>
                    <td className="py-3 px-4 text-right font-medium text-slate-800">
                      {t.bookingsCount}
                    </td>
                    <td className="py-3 pl-4 text-right font-semibold text-slate-900 whitespace-nowrap">
                      {formatCurrency(t.revenue)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
