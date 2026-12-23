import React, { useEffect, useMemo, useRef, useState } from 'react';
import { paymentApi } from '../../api/paymentApi';
import { reservationApi } from '../../api/reservationApi';
import SideDetailPanel from '../ui/SideDetailPanel';

const PAYMENT_METHODS = [
  { value: 'CASH', label: 'Наличные' },
  { value: 'CARD', label: 'Банковская карта' },
  { value: 'BANK_TRANSFER', label: 'Банковский перевод' },
  { value: 'ERIP', label: 'ЕРИП / Расчёт' },
];

const PAYMENT_METHOD_LABELS = {
  CASH: 'Наличные',
  CARD: 'Банковская карта',
  BANK_TRANSFER: 'Банковский перевод',
  ERIP: 'ЕРИП / Расчёт',
  ONLINE_GATEWAY: 'Онлайн-оплата',
};

const formatPaymentMethod = (method) =>
  PAYMENT_METHOD_LABELS[method] || 'Наличные';

const formatByn = (val) => `${Number(val || 0).toLocaleString('ru-RU')} BYN`;

const formatDateTime = (raw) =>
  raw ? String(raw).replace('T', ' ').slice(0, 16) : '—';

const getRegistrarDisplay = (payment) => {
  const name = (payment?.registeredByName || '').trim();
  const email = (payment?.registeredByEmail || '').trim();
  if (name && email) return { name, email };
  if (name) return { name, email: 'Email не указан' };
  if (email) return { name: 'Сотрудник агентства', email };
  return { name: 'Система', email: '' };
};

export default function PaymentControlSection({
  payments = [],
  reservations = [],
  initialSearch = '',
  openCreateRequest = null,
  onRefresh,
  onNotify,
}) {
  const [search, setSearch] = useState(initialSearch);
  const [selectedPayment, setSelectedPayment] = useState(null);
  const [selectedResDocs, setSelectedResDocs] = useState([]);
  const [loadingDocs, setLoadingDocs] = useState(false);

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [bookingFilter, setBookingFilter] = useState('');
  const [reservationIdInput, setReservationIdInput] = useState('');
  const [amountInput, setAmountInput] = useState('');
  const [paymentMethodInput, setPaymentMethodInput] = useState('CASH');
  const [processing, setProcessing] = useState(false);
  const lastHandledNonceRef = useRef(null);

  const paidByReservationMap = useMemo(() => {
    const map = {};
    for (const p of payments) {
      const rid = p.reservationId ?? p.reservation?.id;
      if (rid != null) {
        map[rid] = Number(((map[rid] || 0) + Number(p.amount || 0)).toFixed(2));
      }
    }
    return map;
  }, [payments]);

  const reservationsById = useMemo(() => {
    const map = {};
    for (const r of reservations) {
      const total = Number(r.rawPrice ?? r.totalPrice ?? 0) || 0;
      const paid = paidByReservationMap[r.id] || 0;
      const remaining = Math.max(0, Number((total - paid).toFixed(2)));
      map[String(r.id)] = { ...r, total, paid, remaining };
    }
    return map;
  }, [reservations, paidByReservationMap]);

  const payableReservations = useMemo(
    () =>
      Object.values(reservationsById)
        .filter((r) => String(r.status || '').toUpperCase() === 'CONFIRMED' && r.remaining > 0.01)
        .sort((a, b) => Number(b.id) - Number(a.id)),
    [reservationsById]
  );

  const filteredPayableReservations = useMemo(() => {
    const q = bookingFilter.trim().toLowerCase();
    if (!q) return payableReservations;
    return payableReservations.filter((r) =>
      `${r.id} ${r.clientName || ''} ${r.clientEmail || ''} ${r.tourTitle || ''}`
        .toLowerCase()
        .includes(q)
    );
  }, [payableReservations, bookingFilter]);

  const selectedBookingSummary = useMemo(() => {
    const idKey = String(reservationIdInput || '').trim();
    if (!idKey) return null;
    return reservationsById[idKey] || null;
  }, [reservationIdInput, reservationsById]);

  useEffect(() => {
    if (!openCreateRequest?.nonce || lastHandledNonceRef.current === openCreateRequest.nonce) {
      return;
    }
    lastHandledNonceRef.current = openCreateRequest.nonce;
    const targetId = openCreateRequest.reservationId ? String(openCreateRequest.reservationId) : '';
    setBookingFilter('');
    setReservationIdInput(targetId);
    setPaymentMethodInput('CASH');
    if (openCreateRequest.amount != null) {
      setAmountInput(String(openCreateRequest.amount));
    } else if (targetId) {
      const match = reservationsById[targetId];
      setAmountInput(match && match.remaining > 0 ? String(match.remaining) : '');
    } else {
      setAmountInput('');
    }
    setShowCreateModal(true);
  }, [openCreateRequest, reservationsById]);

  useEffect(() => {
    if (!selectedPayment) return;
    const updated = payments.find((p) => p.id === selectedPayment.id);
    if (updated) {
      setSelectedPayment(updated);
    }
  }, [payments, selectedPayment?.id]);

  const totalCollected = useMemo(
    () => payments.reduce((sum, p) => sum + Number(p.amount || 0), 0),
    [payments]
  );
  const avgPayment = payments.length > 0 ? totalCollected / payments.length : 0;

  const filteredPayments = useMemo(() => {
    const q = (search || '').trim().toLowerCase();
    if (!q) return payments;
    return payments.filter((p) => {
      const reg = getRegistrarDisplay(p);
      const resInfo = reservationsById[String(p.reservationId)];
      const methodLabel = formatPaymentMethod(p.paymentMethod);
      return `${p.id} ${p.reservationId ?? ''} ${p.amount ?? ''} ${methodLabel} ${reg.name} ${reg.email} ${resInfo?.clientName ?? ''} ${resInfo?.tourTitle ?? ''} ${p.receiptDocumentNumber ?? ''}`
        .toLowerCase()
        .includes(q);
    });
  }, [payments, search, reservationsById]);

  const openDetailDrawer = async (payment) => {
    setSelectedPayment(payment);
    if (!payment?.reservationId) {
      setSelectedResDocs([]);
      return;
    }
    setLoadingDocs(true);
    try {
      const docs = await reservationApi.getDocuments(payment.reservationId);
      setSelectedResDocs(Array.isArray(docs) ? docs : []);
    } catch {
      setSelectedResDocs([]);
    } finally {
      setLoadingDocs(false);
    }
  };

  const handleOpenCreateModal = () => {
    const firstPayable = payableReservations[0];
    setBookingFilter('');
    setReservationIdInput(firstPayable ? String(firstPayable.id) : '');
    setAmountInput(firstPayable ? String(firstPayable.remaining) : '');
    setPaymentMethodInput('CASH');
    setShowCreateModal(true);
  };

  const handleSelectReservationInModal = (val) => {
    setReservationIdInput(val);
    const match = reservationsById[String(val)];
    if (match && match.remaining > 0) {
      setAmountInput(String(match.remaining));
    } else {
      setAmountInput('');
    }
  };

  const handleRegisterPayment = async (e) => {
    e.preventDefault();
    const resIdNum = Number(reservationIdInput);
    const amount = Number(amountInput);
    if (!Number.isFinite(resIdNum) || resIdNum <= 0) {
      onNotify?.('Ошибка', 'Выберите подтверждённую заявку к оплате.');
      return;
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      onNotify?.('Ошибка', 'Укажите корректную сумму оплаты больше 0.');
      return;
    }
    if (selectedBookingSummary) {
      if (String(selectedBookingSummary.status || '').toUpperCase() !== 'CONFIRMED') {
        onNotify?.('Ошибка', 'Принять оплату можно только по подтверждённому бронированию с остатком долга.');
        return;
      }
      if (amount - selectedBookingSummary.remaining > 0.01) {
        onNotify?.(
          'Ошибка',
          `Сумма оплаты (${formatByn(amount)}) превышает остаток к оплате (${formatByn(selectedBookingSummary.remaining)}).`
        );
        return;
      }
    }

    setProcessing(true);
    try {
      const result = await paymentApi.processPayment({
        reservationId: resIdNum,
        amount,
        paymentMethod: paymentMethodInput,
      });
      setShowCreateModal(false);
      setBookingFilter('');
      setReservationIdInput('');
      setAmountInput('');
      setPaymentMethodInput('CASH');
      if (onRefresh) {
        await onRefresh();
      }
      if (result) {
        await openDetailDrawer(result);
      }
      onNotify?.(
        'Оплата зарегистрирована',
        `Платёж ${formatByn(result?.amount || amount)} (${formatPaymentMethod(result?.paymentMethod || paymentMethodInput)}) проведён.${
          result?.receiptDocumentNumber
            ? ` Сформирована квитанция ${result.receiptDocumentNumber}.`
            : ''
        }`
      );
    } catch (err) {
      onNotify?.('Ошибка', err?.message || 'Не удалось зарегистрировать оплату.');
    } finally {
      setProcessing(false);
    }
  };

  const handleDownloadReceipt = (doc) => {
    const blob = new Blob([doc.content || ''], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${doc.documentNumber || 'receipt'}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const selectedRegistrar = selectedPayment ? getRegistrarDisplay(selectedPayment) : null;
  const receipts = selectedResDocs.filter((d) => d.documentType === 'PAYMENT_RECEIPT');

  return (
    <div className="flex flex-col lg:flex-row gap-5 lg:items-stretch">
      <div className="flex-1 min-w-0 w-full space-y-4">
        {/* Payment KPI Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="rounded-2xl border border-emerald-100 bg-gradient-to-br from-emerald-50/80 to-white p-4">
            <p className="text-xs font-semibold text-emerald-700 uppercase">Поступило оплат</p>
            <p className="text-xl font-bold text-slate-900 mt-1">{formatByn(totalCollected)}</p>
          </div>
          <div className="rounded-2xl border border-blue-100 bg-gradient-to-br from-blue-50/80 to-white p-4">
            <p className="text-xs font-semibold text-blue-700 uppercase">Всего платежей</p>
            <p className="text-xl font-bold text-slate-900 mt-1">{payments.length}</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <p className="text-xs font-semibold text-slate-500 uppercase">Средний платёж</p>
            <p className="text-xl font-bold text-slate-900 mt-1">{formatByn(avgPayment)}</p>
          </div>
        </div>

        {/* Payments Table */}
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-5 sm:p-6">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 mb-4">
            <div>
              <h2 className="text-xl font-bold text-slate-900">Контроль оплат</h2>
              <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                Реестр транзакций, проведение платежей и квитанции
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
              <input
                type="text"
                placeholder="Поиск по ID, сумме, регистратору..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="border border-slate-200 px-3 py-2 rounded-xl text-xs sm:text-sm bg-slate-50/70 focus:bg-white text-slate-900 outline-none focus:border-blue-500 flex-1 sm:w-60"
              />
              <button
                type="button"
                onClick={handleOpenCreateModal}
                className="inline-flex items-center gap-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm px-4 py-2 rounded-xl font-semibold shadow-2xs transition cursor-pointer"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.9" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M3 7a2 2 0 012-2h14a2 2 0 012 2v10a2 2 0 01-2 2H5a2 2 0 01-2-2V7zM3 10h18M7 15h4" />
                </svg>
                Принять оплату
              </button>
            </div>
          </div>

          <div className="overflow-x-auto border border-slate-200/80 rounded-xl">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 text-slate-500 uppercase text-[11px] font-semibold tracking-wider border-b border-slate-200/80">
                  <th className="py-3 px-4">ID платежа</th>
                  <th className="py-3 px-4">Дата / способ</th>
                  <th className="py-3 px-4 hidden md:table-cell">Регистратор</th>
                  <th className="py-3 px-4 hidden sm:table-cell">Квитанция</th>
                  <th className="py-3 px-4 text-right">Сумма</th>
                  <th className="py-3 px-4 text-right">Действие</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredPayments.length === 0 ? (
                  <tr>
                    <td colSpan="6" className="py-8 text-center text-slate-400 text-xs">
                      Платежи не найдены.
                    </td>
                  </tr>
                ) : (
                  filteredPayments.map((p) => {
                    const isSelected = selectedPayment?.id === p.id;
                    const reg = getRegistrarDisplay(p);
                    return (
                      <tr
                        key={p.id}
                        onClick={() => openDetailDrawer(p)}
                        className={`cursor-pointer transition ${
                          isSelected ? 'bg-blue-50/70' : 'hover:bg-slate-50/80'
                        }`}
                      >
                        <td className="py-3.5 px-4 font-mono text-xs font-semibold text-slate-700 whitespace-nowrap">
                          #{p.id}
                          {p.reservationId && (
                            <div className="text-[11px] font-normal text-slate-400">
                              Заявка #{p.reservationId}
                            </div>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-xs text-slate-600 whitespace-nowrap">
                          <div>{formatDateTime(p.paymentDate || p.createdAt)}</div>
                          <div className="text-[11px] text-slate-400">
                            {formatPaymentMethod(p.paymentMethod)}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-xs hidden md:table-cell">
                          <div className="font-semibold text-slate-900">{reg.name}</div>
                          {reg.email && <div className="text-[11px] text-slate-500">{reg.email}</div>}
                        </td>
                        <td className="py-3.5 px-4 text-xs hidden sm:table-cell">
                          {p.receiptDocumentNumber ? (
                            <span className="px-2 py-0.5 rounded-md border border-slate-200 bg-slate-50 text-slate-700 font-mono text-[11px]">
                              {p.receiptDocumentNumber}
                            </span>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-right font-bold text-slate-900 whitespace-nowrap">
                          {formatByn(p.amount)}
                        </td>
                        <td
                          className="py-3.5 px-4 text-right whitespace-nowrap"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            onClick={() => openDetailDrawer(p)}
                            className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-xs font-medium text-slate-700 transition cursor-pointer"
                          >
                            Открыть
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Equal-Height Payment Details Side Panel */}
      {selectedPayment && (
        <SideDetailPanel
          open={Boolean(selectedPayment)}
          fullHeight
          title={`Платёж #${selectedPayment.id}`}
          subtitle={
            formatDateTime(selectedPayment.paymentDate || selectedPayment.createdAt) !== '—'
              ? formatDateTime(selectedPayment.paymentDate || selectedPayment.createdAt)
              : 'Проведённая транзакция'
          }
          onClose={() => setSelectedPayment(null)}
        >
          <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200/80 space-y-2.5 text-xs">
            {selectedPayment.reservationId && reservationsById[String(selectedPayment.reservationId)] && (
              <>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500">Заявка / Клиент:</span>
                  <span className="font-semibold text-slate-900 text-right">
                    #{selectedPayment.reservationId} ·{' '}
                    {reservationsById[String(selectedPayment.reservationId)].clientName}
                  </span>
                </div>
                <div className="flex justify-between gap-2 pb-1.5 border-b border-slate-200">
                  <span className="text-slate-500">Тур:</span>
                  <span className="font-medium text-slate-800 text-right">
                    {reservationsById[String(selectedPayment.reservationId)].tourTitle}
                  </span>
                </div>
              </>
            )}
            <div className="flex justify-between gap-2">
              <span className="text-slate-500">Сумма платежа:</span>
              <span className="font-bold text-slate-900">{formatByn(selectedPayment.amount)}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-slate-500">Способ оплаты:</span>
              <span className="font-semibold text-slate-800">
                {formatPaymentMethod(selectedPayment.paymentMethod)}
              </span>
            </div>
            {selectedPayment.paidAmount != null && (
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Всего оплачено:</span>
                <span className="font-semibold text-slate-900">
                  {formatByn(selectedPayment.paidAmount)}
                </span>
              </div>
            )}
            {selectedPayment.remainingAmount != null && (
              <div className="flex justify-between gap-2 pt-1.5 border-t border-slate-200">
                <span className="text-slate-600 font-semibold">Остаток оплаты:</span>
                <span className="font-bold text-slate-900">
                  {formatByn(selectedPayment.remainingAmount)}
                </span>
              </div>
            )}
            <div className="pt-2 border-t border-slate-200 space-y-0.5">
              <span className="text-slate-500 block">Зарегистрировал:</span>
              <div className="font-semibold text-slate-900">{selectedRegistrar?.name}</div>
              {selectedRegistrar?.email && (
                <div className="text-[11px] text-slate-600 break-all">{selectedRegistrar.email}</div>
              )}
            </div>
          </div>

          <div>
            <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">
              Квитанции ({receipts.length})
            </h4>
            {loadingDocs ? (
              <p className="text-xs text-slate-400">Загрузка квитанций...</p>
            ) : receipts.length === 0 ? (
              <p className="text-xs text-slate-400 italic">Квитанции не найдены.</p>
            ) : (
              <div className="space-y-2">
                {receipts.map((doc) => (
                  <div
                    key={doc.id}
                    className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/80 flex justify-between items-center gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-slate-900 truncate">
                        {doc.documentNumber || `Квитанция #${doc.id}`}
                      </p>
                      <p className="text-[11px] text-slate-400">PAYMENT_RECEIPT</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDownloadReceipt(doc)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-blue-600 font-semibold shrink-0 cursor-pointer"
                    >
                      <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="1.9" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v12m0 0l-4-4m4 4l4-4M4 17v2a2 2 0 002 2h12a2 2 0 002-2v-2" />
                      </svg>
                      Скачать
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </SideDetailPanel>
      )}

      {/* PAYMENT CREATE MODAL */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-slate-900/45 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between gap-2 pb-3 mb-4 border-b border-slate-100">
              <div>
                <h3 className="text-base font-bold text-slate-900">Регистрация платежа</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Проведение оплаты по подтверждённому бронированию
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="text-slate-400 hover:text-slate-700 p-1 rounded-lg cursor-pointer"
                aria-label="Закрыть"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <form onSubmit={handleRegisterPayment} className="space-y-3.5 text-xs">
              {payableReservations.length > 0 ? (
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <label className="block font-semibold text-slate-600">
                      Подтверждённая заявка к оплате ({payableReservations.length}) *
                    </label>
                  </div>
                  {payableReservations.length > 5 && (
                    <input
                      type="text"
                      placeholder="Фильтр по ID, ФИО клиента или туру..."
                      value={bookingFilter}
                      onChange={(e) => setBookingFilter(e.target.value)}
                      className="w-full border border-slate-200 px-3 py-2 rounded-xl bg-slate-50/70 focus:bg-white text-slate-900 outline-none focus:border-blue-500"
                    />
                  )}
                  <select
                    value={
                      payableReservations.some((r) => String(r.id) === String(reservationIdInput))
                        ? String(reservationIdInput)
                        : ''
                    }
                    onChange={(e) => handleSelectReservationInModal(e.target.value)}
                    className="w-full border border-slate-200 p-2.5 rounded-xl bg-white text-slate-900 outline-none focus:border-blue-500 cursor-pointer"
                  >
                    <option value="">Выберите заявку из списка...</option>
                    {filteredPayableReservations.map((r) => (
                      <option key={r.id} value={r.id}>
                        #{r.id} · {r.clientName || 'Клиент'} · {r.tourTitle || 'Тур'} (остаток {formatByn(r.remaining)})
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-800">
                  Нет подтверждённых заявок с неоплаченным остатком.
                </div>
              )}

              <div>
                <label className="block font-semibold text-slate-600 mb-1">
                  ID подтверждённого бронирования *
                </label>
                <input
                  type="number"
                  min="1"
                  required
                  placeholder="Например, 36"
                  value={reservationIdInput}
                  onChange={(e) => handleSelectReservationInModal(e.target.value)}
                  className="w-full border border-slate-200 p-2.5 rounded-xl bg-white text-slate-900 outline-none focus:border-blue-500 font-mono"
                />
              </div>

              {selectedBookingSummary && (
                <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-3.5 space-y-2">
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-500">Клиент:</span>
                    <span className="font-semibold text-slate-900 text-right">
                      {selectedBookingSummary.clientName || '—'}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-500">Тур:</span>
                    <span className="font-semibold text-slate-900 text-right">
                      {selectedBookingSummary.tourTitle || '—'}
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-200">
                    <div className="bg-white rounded-lg p-2 border border-slate-200/70">
                      <span className="block text-[10px] text-slate-500 uppercase">Стоимость</span>
                      <span className="font-bold text-slate-900">
                        {formatByn(selectedBookingSummary.total)}
                      </span>
                    </div>
                    <div className="bg-white rounded-lg p-2 border border-slate-200/70">
                      <span className="block text-[10px] text-slate-500 uppercase">Оплачено</span>
                      <span className="font-bold text-emerald-700">
                        {formatByn(selectedBookingSummary.paid)}
                      </span>
                    </div>
                    <div className="bg-white rounded-lg p-2 border border-blue-200/80">
                      <span className="block text-[10px] text-blue-600 uppercase font-semibold">Остаток</span>
                      <span className="font-bold text-blue-700">
                        {formatByn(selectedBookingSummary.remaining)}
                      </span>
                    </div>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <label className="block font-semibold text-slate-600">
                      Сумма оплаты (BYN) *
                    </label>
                    {selectedBookingSummary && selectedBookingSummary.remaining > 0 && (
                      <div className="flex items-center gap-1.5 text-[11px]">
                        <button
                          type="button"
                          onClick={() =>
                            setAmountInput(
                              String(Number((selectedBookingSummary.remaining / 2).toFixed(2)))
                            )
                          }
                          className="text-blue-600 hover:underline font-medium cursor-pointer"
                        >
                          50%
                        </button>
                        <span className="text-slate-300">·</span>
                        <button
                          type="button"
                          onClick={() => setAmountInput(String(selectedBookingSummary.remaining))}
                          className="text-blue-600 hover:underline font-semibold cursor-pointer"
                        >
                          Остаток
                        </button>
                      </div>
                    )}
                  </div>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    max={selectedBookingSummary ? selectedBookingSummary.remaining : undefined}
                    required
                    placeholder="0.00"
                    value={amountInput}
                    onChange={(e) => setAmountInput(e.target.value)}
                    className="w-full border border-slate-200 p-2.5 rounded-xl bg-white text-slate-900 outline-none focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-600 mb-1">
                    Способ оплаты *
                  </label>
                  <select
                    value={paymentMethodInput}
                    onChange={(e) => setPaymentMethodInput(e.target.value)}
                    className="w-full border border-slate-200 p-2.5 rounded-xl bg-white text-slate-900 outline-none focus:border-blue-500 cursor-pointer"
                  >
                    {PAYMENT_METHODS.map((m) => (
                      <option key={m.value} value={m.value}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 rounded-xl text-slate-700 font-medium cursor-pointer"
                >
                  Отмена
                </button>
                <button
                  type="submit"
                  disabled={processing}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white rounded-xl font-semibold cursor-pointer"
                >
                  {processing ? 'Проведение...' : 'Провести оплату'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
