import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { reservationApi } from '../api/reservationApi';
import { paymentApi } from '../api/paymentApi';

export default function PaymentPage() {
  const { reservationId } = useParams();
  const navigate = useNavigate();

  const [reservation, setReservation] = useState(null);
  const [payments, setPayments] = useState([]);
  const [documents, setDocuments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [paying, setPaying] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const loadPaymentData = async () => {
    setLoading(true);
    setError('');
    try {
      const [resData, payData, docData] = await Promise.all([
        reservationApi.getReservationById(reservationId),
        paymentApi.getPaymentsByReservation(reservationId).catch(() => []),
        reservationApi.getDocuments(reservationId).catch(() => []),
      ]);
      setReservation(resData);
      setPayments(Array.isArray(payData) ? payData : []);
      setDocuments(Array.isArray(docData) ? docData : []);
    } catch (err) {
      setError(err.message || 'Не удалось загрузить данные бронирования для оплаты');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPaymentData();
  }, [reservationId]);

  const paidAmount = payments.reduce((sum, p) => sum + Number(p.amount || 0), 0);
  const totalPrice = Number(reservation?.totalPrice || 0);
  const remainingAmount = Math.max(0, totalPrice - paidAmount);
  const statusUpper = reservation?.status?.toUpperCase();
  const isPending = statusUpper === 'PENDING';
  const isPaid = statusUpper === 'PAID' || (totalPrice > 0 && remainingAmount === 0);
  const isCancelled = statusUpper === 'CANCELLED' || statusUpper === 'COMPLETED';

  const handleTestPay = async () => {
    if (paying || isPending || isPaid || isCancelled) return;
    setPaying(true);
    setError('');
    setSuccessMsg('');

    try {
      const result = await paymentApi.clientPay(reservationId);
      setSuccessMsg(
        `Тестовый платёж на сумму ${Number(result.amount).toLocaleString()} BYN успешно выполнен! Сформирована квитанция ${result.receiptDocumentNumber || ''}.`
      );
      await loadPaymentData();
    } catch (err) {
      setError(err.message || 'Ошибка при проведении тестового платежа');
    } finally {
      setPaying(false);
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

  const receipts = documents.filter((d) => d.documentType === 'PAYMENT_RECEIPT');

  const statusTranslations = {
    PENDING: 'В обработке',
    CONFIRMED: 'Подтверждена',
    PAID: 'Оплачена',
    CANCELLED: 'Отменена',
    COMPLETED: 'Завершена',
  };

  return (
    <div className="min-h-screen bg-[#F5F7FB] text-slate-900 py-8 px-4 font-sans">
      <div className="max-w-2xl mx-auto">
        <button
          onClick={() => navigate('/client')}
          className="mb-5 inline-flex items-center gap-2 text-sm text-slate-600 hover:text-blue-600 font-medium transition cursor-pointer"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 19l-7-7 7-7" />
          </svg>
          Вернуться в личный кабинет
        </button>

        <div className="bg-white border border-slate-200/80 rounded-2xl p-6 sm:p-8 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-5 mb-6">
            <div>
              <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
                Оплата бронирования №{reservationId}
              </h1>
              <div className="mt-2 inline-flex items-center gap-2 px-3 py-1 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 text-xs font-medium">
                <span>Тестовый платёжный режим — реальное списание банковских средств не выполняется</span>
              </div>
            </div>
            {reservation && (
              <span
                className={`self-start px-3 py-1 rounded-full text-xs font-semibold border ${
                  isPaid
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : isCancelled
                    ? 'bg-rose-50 text-rose-700 border-rose-200'
                    : 'bg-blue-50 text-blue-700 border-blue-200'
                }`}
              >
                {statusTranslations[reservation.status?.toUpperCase()] || reservation.status}
              </span>
            )}
          </div>

          {loading ? (
            <p className="text-slate-500 text-sm py-8 text-center">Загрузка данных оплаты...</p>
          ) : (
            <>
              {error && (
                <div className="mb-5 p-3.5 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl text-sm">
                  {error}
                </div>
              )}

              {successMsg && (
                <div className="mb-5 p-3.5 bg-emerald-50 border border-emerald-200 text-emerald-700 rounded-xl text-sm">
                  {successMsg}
                </div>
              )}

              {reservation && (
                <div className="space-y-3 bg-slate-50 border border-slate-200/80 rounded-xl p-5 mb-6 text-sm">
                  <div className="flex justify-between gap-4">
                    <span className="text-slate-500">Тур</span>
                    <span className="font-semibold text-slate-900 text-right">{reservation.tourTitle || 'Тур'}</span>
                  </div>
                  <div className="flex justify-between gap-4">
                    <span className="text-slate-500">Даты поездки</span>
                    <span className="text-slate-700 font-medium">
                      {reservation.tourStartDate || '—'} — {reservation.tourEndDate || '—'}
                    </span>
                  </div>
                  <div className="flex justify-between gap-4">
                    <span className="text-slate-500">Общая стоимость</span>
                    <span className="font-semibold text-slate-900">{totalPrice.toLocaleString()} BYN</span>
                  </div>
                  <div className="flex justify-between gap-4">
                    <span className="text-slate-500">Уже оплачено</span>
                    <span className="font-medium text-emerald-600">{paidAmount.toLocaleString()} BYN</span>
                  </div>
                  <div className="flex justify-between items-center border-t border-slate-200 pt-3 mt-2 text-base">
                    <span className="text-slate-700 font-semibold">К оплате</span>
                    <span className="text-xl font-bold text-blue-600">{remainingAmount.toLocaleString()} BYN</span>
                  </div>
                </div>
              )}

              {isPending && reservation && (
                <div className="mb-5 p-4 bg-amber-50 border border-amber-200 text-amber-800 rounded-xl text-sm">
                  Оплата недоступна: бронирование находится в статусе «В обработке». Оплата станет доступна после подтверждения заявки менеджером.
                </div>
              )}

              {!isPending && !isPaid && !isCancelled && reservation && remainingAmount > 0 && (
                <button
                  onClick={handleTestPay}
                  disabled={paying}
                  className="w-full py-3 px-5 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-semibold rounded-xl transition shadow-sm text-sm cursor-pointer"
                >
                  {paying
                    ? 'Выполнение тестового платежа...'
                    : `Оплатить (тестовый платёж) — ${remainingAmount.toLocaleString()} BYN`}
                </button>
              )}

              {receipts.length > 0 && (
                <div className="mt-7 pt-6 border-t border-slate-100">
                  <h2 className="text-base font-bold text-slate-900 mb-3">Квитанции об оплате</h2>
                  <div className="space-y-3">
                    {receipts.map((doc) => (
                      <div key={doc.id} className="bg-slate-50 border border-slate-200 rounded-xl p-4">
                        <div className="flex flex-wrap justify-between items-center gap-2 mb-3">
                          <span className="font-mono text-xs text-blue-700 bg-blue-50 border border-blue-200 px-2.5 py-1 rounded-md font-semibold">
                            {doc.documentNumber || `DOC-${doc.id}`}
                          </span>
                          <button
                            onClick={() => handleDownloadReceipt(doc)}
                            className="text-xs bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 px-3 py-1.5 rounded-lg font-medium transition cursor-pointer"
                          >
                            Скачать квитанцию (.txt)
                          </button>
                        </div>
                        <pre className="text-xs text-slate-700 whitespace-pre-wrap font-mono leading-relaxed bg-white p-3.5 rounded-lg border border-slate-200/80">
                          {doc.content}
                        </pre>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
