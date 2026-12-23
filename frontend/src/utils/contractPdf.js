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

const formatMoney = (value) =>
  `${Number(value || 0).toLocaleString('ru-RU', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} BYN`;

export const exportContractToPdf = async ({ doc, reservation, tourists = [] }) => {
  ensurePdfVfs();

  const docNumber = doc?.documentNumber || `CTR-${reservation?.id || '0'}`;
  const clientName =
    reservation?.clientName ||
    [reservation?.clientFirstName, reservation?.clientLastName].filter(Boolean).join(' ') ||
    'Заказчик';
  const tourTitle = reservation?.tourTitle || reservation?.tour?.title || 'Туристический пакет';
  const dates = reservation?.tourStartDate
    ? `${reservation.tourStartDate} — ${reservation.tourEndDate || '—'}`
    : reservation?.date || 'По программе тура';

  const touristList = Array.isArray(tourists) && tourists.length > 0
    ? tourists
    : Array.isArray(reservation?.tourists)
    ? reservation.tourists
    : [];

  const content = [
    {
      columns: [
        { text: 'TRAVEL PRO — ДОГОВОР ОКАЗАНИЯ ТУРИСТИЧЕСКИХ УСЛУГ', style: 'brandTag' },
        { text: docNumber, alignment: 'right', style: 'docNumber' },
      ],
      margin: [0, 0, 0, 6],
    },
    { text: `Договор № ${docNumber}`, style: 'title', margin: [0, 0, 0, 2] },
    {
      text: `Заявка #${reservation?.id || doc?.reservationId || '—'} · Дата формирования: ${
        doc?.createdAt ? String(doc.createdAt).slice(0, 10) : new Date().toISOString().slice(0, 10)
      }`,
      style: 'subtitle',
      margin: [0, 0, 0, 14],
    },
    {
      table: {
        widths: ['34%', '66%'],
        body: [
          [{ text: 'Исполнитель', style: 'cellLabel' }, { text: 'Туристическое агентство «Travel Pro»', style: 'cellValue' }],
          [{ text: 'Заказчик', style: 'cellLabel' }, { text: clientName, style: 'cellValue' }],
          [{ text: 'Контакты заказчика', style: 'cellLabel' }, { text: [reservation?.clientEmail, reservation?.clientPhone].filter(Boolean).join(' · ') || '—', style: 'cellValue' }],
          [{ text: 'Туристический продукт', style: 'cellLabel' }, { text: tourTitle, style: 'cellValue' }],
          [{ text: 'Даты поездки', style: 'cellLabel' }, { text: dates, style: 'cellValue' }],
          [{ text: 'Общая стоимость', style: 'cellLabel' }, { text: formatMoney(reservation?.rawPrice ?? reservation?.totalPrice), style: 'cellBold' }],
        ],
      },
      layout: 'lightHorizontalLines',
      margin: [0, 0, 0, 14],
    },
    { text: `Список туристов (${touristList.length} чел.)`, style: 'sectionHeading', margin: [0, 0, 0, 6] },
    touristList.length > 0
      ? {
          table: {
            headerRows: 1,
            widths: ['auto', '*', 'auto', 'auto'],
            body: [
              [
                { text: '№', style: 'tableHeader' },
                { text: 'ФИО туриста', style: 'tableHeader' },
                { text: 'Паспорт', style: 'tableHeader' },
                { text: 'Дата рождения', style: 'tableHeader' },
              ],
              ...touristList.map((t, idx) => [
                String(idx + 1),
                t.fullName || `${t.firstName || ''} ${t.lastName || ''}`.trim() || '—',
                t.passportNumber || '—',
                t.birthDate || '—',
              ]),
            ],
          },
          layout: 'lightHorizontalLines',
          margin: [0, 0, 0, 14],
        }
      : { text: 'Туристы указаны в параметрах бронирования.', style: 'bodyText', margin: [0, 0, 0, 14] },
  ];

  if (doc?.content) {
    content.push({
      text: 'Полный текст и условия договора (учебный проект)',
      style: 'sectionHeading',
      margin: [0, 0, 0, 6],
    });
    content.push({
      text: doc.content,
      style: 'contractBody',
      margin: [0, 0, 0, 16],
    });
  }

  content.push({
    columns: [
      { text: 'Исполнитель: Travel Pro\nПодпись: _______________', style: 'signature' },
      { text: `Заказчик: ${clientName}\nПодпись: _______________`, alignment: 'right', style: 'signature' },
    ],
    margin: [0, 12, 0, 0],
  });

  const docDefinition = {
    pageSize: 'A4',
    pageMargins: [40, 36, 40, 36],
    defaultStyle: { font: 'Roboto', fontSize: 10, color: '#0F172A' },
    styles: {
      brandTag: { fontSize: 8.5, bold: true, color: '#2563EB' },
      docNumber: { fontSize: 9, bold: true, color: '#334155' },
      title: { fontSize: 16, bold: true, color: '#0F172A' },
      subtitle: { fontSize: 9.5, color: '#475569' },
      sectionHeading: { fontSize: 11.5, bold: true, color: '#0F172A' },
      tableHeader: { fontSize: 9, bold: true, color: '#0F172A', fillColor: '#F1F5F9' },
      cellLabel: { fontSize: 9.5, color: '#475569', bold: true },
      cellValue: { fontSize: 9.5, color: '#0F172A' },
      cellBold: { fontSize: 10, bold: true, color: '#0F172A' },
      bodyText: { fontSize: 9.5, color: '#334155' },
      contractBody: { fontSize: 8.5, color: '#1E293B', lineHeight: 1.35 },
      signature: { fontSize: 9, color: '#334155', lineHeight: 1.4 },
    },
    content,
  };

  const pdfDoc = pdfMake.createPdf(docDefinition);
  await Promise.resolve(pdfDoc.download(`${docNumber}.pdf`));
};
