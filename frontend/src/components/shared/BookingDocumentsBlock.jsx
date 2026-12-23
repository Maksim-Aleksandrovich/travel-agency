import React, { useEffect, useState } from 'react';
import { reservationApi } from '../../api/reservationApi';
import { exportContractToPdf } from '../../utils/contractPdf';

const formatDateShort = (raw) => (raw ? String(raw).replace('T', ' ').slice(0, 16) : '');

export default function BookingDocumentsBlock({ reservation, tourists = [] }) {
  const [docs, setDocs] = useState([]);
  const [loading, setLoading] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState('');
  const [previewDocId, setPreviewDocId] = useState(null);

  const statusUpper = reservation?.status?.toUpperCase() || '';
  const canGenerateContract =
    statusUpper === 'CONFIRMED' || statusUpper === 'PAID' || statusUpper === 'COMPLETED';

  useEffect(() => {
    let active = true;
    if (!reservation?.id) {
      setDocs([]);
      return;
    }
    setLoading(true);
    setError('');
    setPreviewDocId(null);
    reservationApi
      .getDocuments(reservation.id)
      .then((list) => {
        if (active) setDocs(Array.isArray(list) ? list : []);
      })
      .catch(() => {
        if (active) setDocs([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [reservation?.id, reservation?.status]);

  const contracts = docs.filter((d) => d.documentType === 'SERVICE_CONTRACT');
  const receipts = docs.filter((d) => d.documentType === 'PAYMENT_RECEIPT');
  const mainContract = contracts[0] || null;

  const handleGenerateContract = async () => {
    if (!reservation?.id || generating) return;
    setGenerating(true);
    setError('');
    try {
      const created = await reservationApi.generateContract(reservation.id);
      setDocs((prev) => {
        const exists = prev.some((d) => d.id === created.id);
        return exists ? prev : [created, ...prev];
      });
    } catch (err) {
      setError(err?.message || 'Не удалось сформировать договор');
    } finally {
      setGenerating(false);
    }
  };

  const handleDownloadTextReceipt = (doc) => {
    const blob = new Blob([doc.content || ''], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${doc.documentNumber || `receipt-${doc.id}`}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-3">
      <h4 className="font-semibold text-xs text-slate-500 uppercase tracking-wider">
        Документы по заявке
      </h4>

      {error && (
        <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs">
          {error}
        </div>
      )}

      {loading ? (
        <p className="text-xs text-slate-400">Загрузка документов...</p>
      ) : (
        <div className="space-y-2.5">
          {/* Contract block */}
          {mainContract ? (
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 space-y-2 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-semibold text-slate-900">
                    Договор {mainContract.documentNumber || `#${mainContract.id}`}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Оформлен: {formatDateShort(mainContract.createdAt) || 'по заявке'}
                  </p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      setPreviewDocId((prev) => (prev === mainContract.id ? null : mainContract.id))
                    }
                    className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 font-semibold transition cursor-pointer"
                  >
                    {previewDocId === mainContract.id ? 'Скрыть' : 'Просмотр'}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      exportContractToPdf({ doc: mainContract, reservation, tourists })
                    }
                    className="px-2.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold transition cursor-pointer"
                  >
                    Скачать PDF
                  </button>
                </div>
              </div>
              {previewDocId === mainContract.id && mainContract.content && (
                <pre className="p-3 rounded-lg bg-white border border-slate-200/80 text-[11px] text-slate-700 whitespace-pre-wrap font-mono leading-relaxed max-h-52 overflow-y-auto">
                  {mainContract.content}
                </pre>
              )}
            </div>
          ) : canGenerateContract ? (
            <div className="p-3 rounded-xl bg-blue-50/60 border border-blue-200/80 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="min-w-0">
                <p className="font-semibold text-slate-900">Договор оказания туруслуг</p>
                <p className="text-[11px] text-slate-600">
                  Заявка подтверждена — договор можно сформировать до оплаты
                </p>
              </div>
              <button
                type="button"
                disabled={generating}
                onClick={handleGenerateContract}
                className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-semibold transition cursor-pointer shrink-0"
              >
                {generating ? 'Формирование...' : 'Сформировать договор'}
              </button>
            </div>
          ) : (
            <p className="text-[11px] text-slate-500 bg-slate-50 p-2.5 rounded-xl border border-slate-200/80">
              Формирование договора станет доступно после подтверждения заявки.
            </p>
          )}

          {/* Receipts generated automatically after individual payments */}
          {receipts.length > 0 && (
            <div className="space-y-1.5">
              {receipts.map((doc) => (
                <div
                  key={doc.id}
                  className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/80 space-y-2 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-semibold text-slate-900 truncate">
                        Квитанция {doc.documentNumber || `#${doc.id}`}
                      </p>
                      <p className="text-[10px] text-slate-400">
                        {formatDateShort(doc.createdAt) || 'PAYMENT_RECEIPT'}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          setPreviewDocId((prev) => (prev === doc.id ? null : doc.id))
                        }
                        className="px-2 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 font-medium cursor-pointer"
                      >
                        {previewDocId === doc.id ? 'Скрыть' : 'Просмотр'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDownloadTextReceipt(doc)}
                        className="px-2 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-blue-600 font-semibold cursor-pointer"
                      >
                        Скачать
                      </button>
                    </div>
                  </div>
                  {previewDocId === doc.id && doc.content && (
                    <pre className="p-2.5 rounded-lg bg-white border border-slate-200/80 text-[11px] text-slate-700 whitespace-pre-wrap font-mono leading-relaxed max-h-40 overflow-y-auto">
                      {doc.content}
                    </pre>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
