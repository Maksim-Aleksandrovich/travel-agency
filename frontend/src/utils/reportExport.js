import * as XLSX from 'xlsx';
import pdfMake from 'pdfmake/build/pdfmake.js';
import * as pdfFonts from 'pdfmake/build/vfs_fonts.js';

let vfsInitialized = false;
const ensurePdfVfs = () => {
  if (vfsInitialized) return;
  const vfs = pdfFonts?.default || pdfFonts?.pdfMake?.vfs || pdfFonts;
  if (typeof pdfMake.addVirtualFileSystem === 'function') {
    pdfMake.addVirtualFileSystem(vfs);
  } else {
    pdfMake.vfs = vfs;
  }
  vfsInitialized = true;
};

const formatDateRu = (ymd) => {
  if (!ymd || ymd.length < 10) return '—';
  const [y, m, d] = ymd.slice(0, 10).split('-');
  return `${d}.${m}.${y}`;
};

const formatMoney = (value) =>
  `${Number(value || 0).toLocaleString('ru-RU', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} BYN`;

const escapeXml = (str) =>
  String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const STATUS_LABELS_RU = {
  PENDING: 'В обработке',
  CONFIRMED: 'Подтверждена',
  PAID: 'Оплачена',
  COMPLETED: 'Завершена',
  CANCELLED: 'Отменена',
};

const buildPaymentsChartSvg = (series) => {
  if (!series || series.length === 0) return null;
  const width = 500;
  const height = 140;
  const padL = 48;
  const padR = 14;
  const padT = 14;
  const padB = 26;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;
  const maxVal = Math.max(...series.map((p) => Number(p.amount || 0)), 1);

  const pts = series.map((pt, idx) => {
    const x = series.length === 1 ? padL + plotW / 2 : padL + (idx / (series.length - 1)) * plotW;
    const y = padT + plotH - (Number(pt.amount || 0) / maxVal) * plotH;
    return { x, y, label: pt.label, amount: Number(pt.amount || 0) };
  });

  const polylinePts = pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  const labelStep = Math.max(1, Math.ceil(pts.length / 6));

  const gridLines = [0, 0.5, 1]
    .map((ratio) => {
      const y = (padT + plotH - ratio * plotH).toFixed(1);
      const val = Math.round(ratio * maxVal).toLocaleString('ru-RU');
      return `<line x1="${padL}" y1="${y}" x2="${width - padR}" y2="${y}" stroke="#E2E8F0" stroke-width="1" />
              <text x="${padL - 6}" y="${Number(y) + 3}" text-anchor="end" font-size="8" fill="#000000" font-family="Roboto">${escapeXml(val)}</text>`;
    })
    .join('');

  const xLabels = pts
    .map((p, idx) => {
      if (idx % labelStep !== 0 && idx !== pts.length - 1) return '';
      return `<text x="${p.x.toFixed(1)}" y="${height - 8}" text-anchor="middle" font-size="8" fill="#000000" font-family="Roboto">${escapeXml(p.label)}</text>`;
    })
    .join('');

  const dots = pts
    .map((p) => `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="2.5" fill="#2563EB" />`)
    .join('');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
    ${gridLines}
    <polyline fill="none" stroke="#2563EB" stroke-width="2" points="${polylinePts}" />
    ${dots}
    ${xLabels}
  </svg>`;
};

const buildDestinationsChartSvg = (destinationRows) => {
  const top = (destinationRows || []).slice(0, 5);
  if (top.length === 0) return null;
  const width = 500;
  const height = 140;
  const padL = 20;
  const padR = 20;
  const padT = 20;
  const padB = 26;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;
  const maxCount = Math.max(...top.map((d) => d.reservationsCount), 1);
  const slotW = plotW / top.length;
  const barW = Math.min(48, slotW * 0.55);

  const bars = top
    .map((item, idx) => {
      const h = Math.max(8, (item.reservationsCount / maxCount) * plotH);
      const x = padL + idx * slotW + (slotW - barW) / 2;
      const y = padT + plotH - h;
      const cx = x + barW / 2;
      const shortName = item.destination.length > 14 ? `${item.destination.slice(0, 13)}…` : item.destination;
      return `
        <rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${barW.toFixed(1)}" height="${h.toFixed(1)}" rx="4" fill="#60A5FA" />
        <text x="${cx.toFixed(1)}" y="${(y - 5).toFixed(1)}" text-anchor="middle" font-size="9" font-weight="bold" fill="#000000" font-family="Roboto">${item.reservationsCount}</text>
        <text x="${cx.toFixed(1)}" y="${height - 8}" text-anchor="middle" font-size="8" fill="#000000" font-family="Roboto">${escapeXml(shortName)}</text>
      `;
    })
    .join('');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
    <line x1="${padL}" y1="${padT + plotH}" x2="${width - padR}" y2="${padT + plotH}" stroke="#CBD5E1" stroke-width="1" />
    ${bars}
  </svg>`;
};

export const buildReportWorkbook = ({
  reportTitle = 'Отчёт и аналитика — Travel Pro',
  startDate,
  endDate,
  kpis,
  destinationRows,
  paymentRows,
  statusRows = null,
  tourRows = null,
}) => {
  const wb = XLSX.utils.book_new();
  const periodLabel =
    startDate || endDate ? `${formatDateRu(startDate)} — ${formatDateRu(endDate)}` : 'За всё время';

  const summarySheetData = [
    [reportTitle],
    ['Период отчёта', periodLabel],
    ['Дата формирования', new Date().toLocaleString('ru-RU')],
    [],
    ['Показатель', 'Значение'],
    ['Выручка (BYN)', Number(Number(kpis.revenue || 0).toFixed(2))],
    ['Бронирования (шт.)', kpis.totalReservations || 0],
    ['Подтверждено (шт.)', kpis.confirmedReservations || 0],
    ['Отменено (шт.)', kpis.cancelledReservations || 0],
  ];
  const summaryWs = XLSX.utils.aoa_to_sheet(summarySheetData);
  summaryWs['!cols'] = [{ wch: 28 }, { wch: 24 }];
  XLSX.utils.book_append_sheet(wb, summaryWs, 'Сводка');

  const destSheetData = [
    ['Направление', 'Бронирований', 'Туристов', 'Общая стоимость (BYN)'],
    ...destinationRows.map((row) => [
      row.destination,
      row.reservationsCount,
      row.touristsCount,
      Number(Number(row.totalValue || 0).toFixed(2)),
    ]),
  ];
  if (destinationRows.length > 0) {
    destSheetData.push([
      'Итого',
      destinationRows.reduce((s, r) => s + r.reservationsCount, 0),
      destinationRows.reduce((s, r) => s + r.touristsCount, 0),
      Number(destinationRows.reduce((s, r) => s + Number(r.totalValue || 0), 0).toFixed(2)),
    ]);
  } else {
    destSheetData.push(['Нет данных за выбранный период', '', '', '']);
  }
  const destWs = XLSX.utils.aoa_to_sheet(destSheetData);
  destWs['!cols'] = [{ wch: 28 }, { wch: 16 }, { wch: 14 }, { wch: 24 }];
  XLSX.utils.book_append_sheet(wb, destWs, 'По направлениям');

  const paySheetData = [
    ['Дата платежа', 'Количество платежей', 'Фактическая сумма (BYN)'],
    ...paymentRows.map((row) => [
      formatDateRu(row.date),
      row.paymentsCount,
      Number(Number(row.totalAmount || 0).toFixed(2)),
    ]),
  ];
  if (paymentRows.length > 0) {
    paySheetData.push([
      'Итого',
      paymentRows.reduce((s, r) => s + r.paymentsCount, 0),
      Number(paymentRows.reduce((s, r) => s + Number(r.totalAmount || 0), 0).toFixed(2)),
    ]);
  } else {
    paySheetData.push(['Нет платежей за выбранный период', '', '']);
  }
  const payWs = XLSX.utils.aoa_to_sheet(paySheetData);
  payWs['!cols'] = [{ wch: 18 }, { wch: 22 }, { wch: 26 }];
  XLSX.utils.book_append_sheet(wb, payWs, 'По платежам');

  if (Array.isArray(statusRows) && statusRows.length > 0) {
    const statusWsData = [
      ['Статус', 'Заявок', 'Доля (%)', 'Сумма заявок (BYN)', 'Оплачено (BYN)'],
      ...statusRows.map((r) => [
        STATUS_LABELS_RU[r.status] || r.status,
        r.count,
        r.share,
        Number(Number(r.total || 0).toFixed(2)),
        Number(Number(r.collected || 0).toFixed(2)),
      ]),
    ];
    const statusWs = XLSX.utils.aoa_to_sheet(statusWsData);
    statusWs['!cols'] = [{ wch: 18 }, { wch: 12 }, { wch: 12 }, { wch: 22 }, { wch: 22 }];
    XLSX.utils.book_append_sheet(wb, statusWs, 'По статусам');
  }

  if (Array.isArray(tourRows) && tourRows.length > 0) {
    const tourWsData = [
      ['Тур', 'Направление', 'Даты', 'Статус', 'Занято мест', 'Всего мест', 'Загрузка (%)', 'Заявок', 'Выручка (BYN)'],
      ...tourRows.map((t) => [
        t.title,
        t.destination,
        t.dates,
        t.isActive ? 'Активен' : 'Неактивен',
        t.occupied,
        t.totalSeats,
        t.occupancyPct,
        t.bookingsCount,
        Number(Number(t.revenue || 0).toFixed(2)),
      ]),
    ];
    const tourWs = XLSX.utils.aoa_to_sheet(tourWsData);
    tourWs['!cols'] = [{ wch: 26 }, { wch: 18 }, { wch: 24 }, { wch: 12 }, { wch: 14 }, { wch: 12 }, { wch: 14 }, { wch: 10 }, { wch: 18 }];
    XLSX.utils.book_append_sheet(wb, tourWs, 'По турам');
  }

  return wb;
};

export const exportReportToExcel = (params) => {
  const wb = buildReportWorkbook(params);
  const fileName = `travel-agency-report_${params.startDate || 'all'}_${params.endDate || 'all'}.xlsx`;
  XLSX.writeFile(wb, fileName);
};

export const buildReportPdfDefinition = ({
  reportTitle = 'Travel Pro — Отчёт и аналитика',
  startDate,
  endDate,
  kpis,
  paymentSeries,
  destinationRows,
  paymentRows,
  statusRows = null,
  tourRows = null,
  agencySummary = null,
}) => {
  const paymentChartSvg = buildPaymentsChartSvg(paymentSeries);
  const destChartSvg = buildDestinationsChartSvg(destinationRows);
  const periodLabel =
    startDate || endDate ? `${formatDateRu(startDate)} — ${formatDateRu(endDate)}` : 'За всё время';

  const destBody = [
    [
      { text: 'Направление', style: 'tableHeader' },
      { text: 'Бронирований', style: 'tableHeader', alignment: 'right' },
      { text: 'Туристов', style: 'tableHeader', alignment: 'right' },
      { text: 'Общая стоимость', style: 'tableHeader', alignment: 'right' },
    ],
    ...(destinationRows.length > 0
      ? [
          ...destinationRows.map((r) => [
            r.destination,
            { text: String(r.reservationsCount), alignment: 'right' },
            { text: String(r.touristsCount), alignment: 'right' },
            { text: formatMoney(r.totalValue), alignment: 'right' },
          ]),
          [
            { text: 'Итого', bold: true },
            { text: String(destinationRows.reduce((s, r) => s + r.reservationsCount, 0)), bold: true, alignment: 'right' },
            { text: String(destinationRows.reduce((s, r) => s + r.touristsCount, 0)), bold: true, alignment: 'right' },
            { text: formatMoney(destinationRows.reduce((s, r) => s + Number(r.totalValue || 0), 0)), bold: true, alignment: 'right' },
          ],
        ]
      : [[{ text: 'Нет данных по направлениям за выбранный период', colSpan: 4, color: '#64748B' }, {}, {}, {}]]),
  ];

  const payBody = [
    [
      { text: 'Дата платежа', style: 'tableHeader' },
      { text: 'Количество платежей', style: 'tableHeader', alignment: 'right' },
      { text: 'Фактическая сумма', style: 'tableHeader', alignment: 'right' },
    ],
    ...(paymentRows.length > 0
      ? [
          ...paymentRows.map((r) => [
            formatDateRu(r.date),
            { text: String(r.paymentsCount), alignment: 'right' },
            { text: formatMoney(r.totalAmount), alignment: 'right' },
          ]),
          [
            { text: 'Итого', bold: true },
            { text: String(paymentRows.reduce((s, r) => s + r.paymentsCount, 0)), bold: true, alignment: 'right' },
            { text: formatMoney(paymentRows.reduce((s, r) => s + Number(r.totalAmount || 0), 0)), bold: true, alignment: 'right' },
          ],
        ]
      : [[{ text: 'Нет поступлений платежей за выбранный период', colSpan: 3, color: '#64748B' }, {}, {}]]),
  ];

  const content = [
    { text: reportTitle, style: 'title' },
    {
      text: `Период: ${periodLabel}   |   Сформирован: ${new Date().toLocaleString('ru-RU')}`,
      style: 'subtitle',
      margin: [0, 2, 0, 14],
    },
    {
      table: {
        widths: ['*', '*', '*', '*'],
        body: [
          [
            { text: 'Выручка', style: 'kpiLabel' },
            { text: 'Бронирования', style: 'kpiLabel' },
            { text: 'Подтверждено', style: 'kpiLabel' },
            { text: 'Отменено', style: 'kpiLabel' },
          ],
          [
            { text: formatMoney(kpis.revenue), style: 'kpiValue' },
            { text: String(kpis.totalReservations || 0), style: 'kpiValue' },
            { text: String(kpis.confirmedReservations || 0), style: 'kpiValue' },
            { text: String(kpis.cancelledReservations || 0), style: 'kpiValue' },
          ],
        ],
      },
      layout: 'lightHorizontalLines',
      margin: [0, 0, 0, 14],
    },
  ];

  if (agencySummary) {
    content.push({
      table: {
        widths: ['*', '*', '*', '*'],
        body: [
          [
            { text: 'Объём заявок', style: 'kpiLabel' },
            { text: 'Дебиторский остаток', style: 'kpiLabel' },
            { text: 'Средний чек', style: 'kpiLabel' },
            { text: 'Ресурсы агентства', style: 'kpiLabel' },
          ],
          [
            { text: formatMoney(agencySummary.totalBookedVolume), style: 'kpiValue' },
            { text: formatMoney(agencySummary.awaitingPaymentTotal), style: 'kpiValue' },
            { text: formatMoney(agencySummary.avgBookingValue), style: 'kpiValue' },
            {
              text: `${agencySummary.clientsCount} кл. / ${agencySummary.employeesCount} сотр. / ${agencySummary.hotelsCount} от.`,
              fontSize: 10,
              bold: true,
              color: '#000000',
              margin: [0, 4, 0, 4],
            },
          ],
        ],
      },
      layout: 'lightHorizontalLines',
      margin: [0, 0, 0, 16],
    });
  }

  if (paymentChartSvg) {
    content.push({ text: 'Динамика поступления платежей (BYN)', style: 'sectionHeading', margin: [0, 0, 0, 6] });
    content.push({ svg: paymentChartSvg, width: 500, margin: [0, 0, 0, 14] });
  }

  if (destChartSvg) {
    content.push({ text: 'Популярные направления (по бронированиям)', style: 'sectionHeading', margin: [0, 0, 0, 6] });
    content.push({ svg: destChartSvg, width: 500, margin: [0, 0, 0, 14] });
  }

  content.push({ text: 'Сводка по направлениям', style: 'sectionHeading', margin: [0, 4, 0, 6] });
  content.push({
    table: { headerRows: 1, widths: ['*', 'auto', 'auto', 'auto'], body: destBody },
    layout: 'lightHorizontalLines',
    margin: [0, 0, 0, 14],
  });

  content.push({ text: 'Сводка по платежам', style: 'sectionHeading', margin: [0, 4, 0, 6] });
  content.push({
    table: { headerRows: 1, widths: ['*', 'auto', 'auto'], body: payBody },
    layout: 'lightHorizontalLines',
    margin: [0, 0, 0, 14],
  });

  if (Array.isArray(statusRows) && statusRows.length > 0) {
    const statusBody = [
      [
        { text: 'Статус', style: 'tableHeader' },
        { text: 'Заявок', style: 'tableHeader', alignment: 'right' },
        { text: 'Сумма заявок', style: 'tableHeader', alignment: 'right' },
        { text: 'Оплачено', style: 'tableHeader', alignment: 'right' },
      ],
      ...statusRows.map((r) => [
        STATUS_LABELS_RU[r.status] || r.status,
        { text: `${r.count} (${r.share}%)`, alignment: 'right' },
        { text: formatMoney(r.total), alignment: 'right' },
        { text: formatMoney(r.collected), alignment: 'right' },
      ]),
    ];
    content.push({ text: 'Финансовая сводка по статусам', style: 'sectionHeading', margin: [0, 4, 0, 6] });
    content.push({
      table: { headerRows: 1, widths: ['*', 'auto', 'auto', 'auto'], body: statusBody },
      layout: 'lightHorizontalLines',
      margin: [0, 0, 0, 14],
    });
  }

  if (Array.isArray(tourRows) && tourRows.length > 0) {
    const tourBody = [
      [
        { text: 'Тур', style: 'tableHeader' },
        { text: 'Загрузка мест', style: 'tableHeader', alignment: 'right' },
        { text: 'Заявок', style: 'tableHeader', alignment: 'right' },
        { text: 'Выручка', style: 'tableHeader', alignment: 'right' },
      ],
      ...tourRows.map((t) => [
        `${t.title} (${t.destination})`,
        { text: `${t.occupied}/${t.totalSeats} (${t.occupancyPct}%)`, alignment: 'right' },
        { text: String(t.bookingsCount), alignment: 'right' },
        { text: formatMoney(t.revenue), alignment: 'right' },
      ]),
    ];
    content.push({ text: 'Загрузка и выручка по турам', style: 'sectionHeading', margin: [0, 4, 0, 6] });
    content.push({
      table: { headerRows: 1, widths: ['*', 'auto', 'auto', 'auto'], body: tourBody },
      layout: 'lightHorizontalLines',
    });
  }

  return {
    pageSize: 'A4',
    pageMargins: [36, 36, 36, 36],
    defaultStyle: { font: 'Roboto', fontSize: 10, color: '#000000' },
    styles: {
      title: { fontSize: 17, bold: true, color: '#000000' },
      subtitle: { fontSize: 9.5, color: '#475569' },
      sectionHeading: { fontSize: 12, bold: true, color: '#000000' },
      kpiLabel: { fontSize: 9, color: '#475569', bold: true },
      kpiValue: { fontSize: 13, bold: true, color: '#000000', margin: [0, 2, 0, 4] },
      tableHeader: { fontSize: 9.5, bold: true, color: '#000000', fillColor: '#F1F5F9' },
    },
    content,
  };
};

export const exportReportToPdf = async (params) => {
  ensurePdfVfs();
  const docDef = buildReportPdfDefinition(params);
  const fileName = `travel-agency-report_${params.startDate || 'all'}_${params.endDate || 'all'}.pdf`;
  const pdfDoc = pdfMake.createPdf(docDef);
  await Promise.resolve(pdfDoc.download(fileName));
};
