import React from 'react';

const formatDisplayDate = (ymd) => {
  if (!ymd || ymd.length < 10) return '—';
  const [y, m, d] = ymd.slice(0, 10).split('-');
  return `${d}.${m}.${y}`;
};

/**
 * Shared two-column tour card for Employee and Admin tour management grids.
 */
export default function StaffTourCard({
  tour,
  photoIdx = 0,
  participantsCount = 0,
  onPrevPhoto,
  onNextPhoto,
  onOpenParticipants,
  onEdit,
  onToggleActive,
  onDelete,
  selectable = false,
  selected = false,
  onToggleSelect,
}) {
  const photos = Array.isArray(tour.photos) && tour.photos.length > 0 ? tour.photos : [];
  const activePhoto = photos[photoIdx] || null;
  const seats = Number(tour.availableSeats ?? 0);
  const totalSeats = Number(tour.totalSeats ?? 0);
  const isInactive = tour.isActive === false;
  const mealLabel = tour.mealType?.code || tour.mealType?.name || tour.mealType || null;
  const transportLabel = tour.transportType?.name || tour.transportType?.code || tour.transportType || null;

  return (
    <div
      className={`border rounded-2xl overflow-hidden shadow-2xs hover:shadow-sm transition flex flex-col justify-between ${
        isInactive ? 'bg-slate-50/70' : 'bg-white'
      } ${
        selected
          ? 'border-blue-400 ring-2 ring-blue-500/15'
          : isInactive
          ? 'border-slate-300/80'
          : 'border-slate-200/80 hover:border-slate-300'
      }`}
    >
      <div>
        <div className="relative w-full h-44 bg-slate-100 overflow-hidden flex items-center justify-center">
          {activePhoto ? (
            <img
              src={activePhoto}
              alt={tour.title}
              className={`w-full h-full object-cover transition ${isInactive ? 'opacity-65 grayscale-[30%]' : ''}`}
            />
          ) : (
            <div className="flex flex-col items-center gap-1.5 text-slate-400 text-xs">
              <svg className="w-7 h-7 text-slate-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.6" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
              </svg>
              <span>Нет фотографии</span>
            </div>
          )}

          {selectable && (
            <label
              onClick={(e) => e.stopPropagation()}
              className="absolute top-3 left-3 z-10 bg-white/95 border border-slate-200 rounded-lg p-1.5 shadow-2xs cursor-pointer flex items-center"
            >
              <input
                type="checkbox"
                checked={selected}
                onChange={(e) => onToggleSelect?.(e.target.checked)}
                className="rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
              />
            </label>
          )}

          <div className="absolute top-3 right-3 flex flex-wrap justify-end gap-1.5">
            <span
              className={`px-2 py-0.5 rounded-md text-[11px] font-medium border shadow-2xs ${
                isInactive
                  ? 'bg-slate-900/90 text-white border-slate-900'
                  : 'bg-white/95 text-slate-700 border-slate-200'
              }`}
            >
              {isInactive ? 'Неактивен' : 'Активен'}
            </span>
            <span
              className={`px-2 py-0.5 rounded-md text-[11px] font-medium border shadow-2xs ${
                seats > 0
                  ? 'bg-white/95 text-slate-800 border-slate-200'
                  : 'bg-stone-100 text-stone-600 border-stone-300'
              }`}
            >
              {seats > 0 ? `Мест: ${seats} / ${totalSeats}` : 'Мест нет'}
            </span>
          </div>

          {photos.length > 1 && (
            <>
              <button
                type="button"
                onClick={onPrevPhoto}
                className="absolute left-2.5 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full bg-white/90 hover:bg-white text-slate-700 text-xs shadow-sm flex items-center justify-center cursor-pointer transition"
                aria-label="Предыдущее фото"
              >
                ‹
              </button>
              <button
                type="button"
                onClick={onNextPhoto}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full bg-white/90 hover:bg-white text-slate-700 text-xs shadow-sm flex items-center justify-center cursor-pointer transition"
                aria-label="Следующее фото"
              >
                ›
              </button>
              <span className="absolute bottom-2.5 right-2.5 bg-slate-900/75 text-white text-[10px] font-medium px-2 py-0.5 rounded-full">
                {photoIdx + 1} / {photos.length}
              </span>
            </>
          )}
        </div>

        <div className="p-4 space-y-2.5">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h3 className="font-bold text-slate-900 text-base leading-snug line-clamp-1" title={tour.title}>
                {tour.title}
              </h3>
              <p className="text-xs font-medium text-blue-700 mt-0.5">{tour.destination}</p>
            </div>
            <span className="text-base font-bold text-slate-900 whitespace-nowrap shrink-0">
              {Number(tour.price || 0).toLocaleString('ru-RU')} BYN
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
            <span>
              {formatDisplayDate(tour.startDate)} — {formatDisplayDate(tour.endDate)}
            </span>
            {tour.hotel?.name && (
              <span className="text-slate-700 font-medium">
                {tour.hotel.name} ({tour.hotel.stars || 4}★)
              </span>
            )}
          </div>

          {(mealLabel || transportLabel || tour.visaRequired) && (
            <div className="flex flex-wrap gap-1.5 pt-0.5">
              {mealLabel && (
                <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[11px] font-medium">
                  Питание: {mealLabel}
                </span>
              )}
              {transportLabel && (
                <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[11px] font-medium">
                  {transportLabel}
                </span>
              )}
              {tour.visaRequired && (
                <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 border border-slate-200 text-[11px] font-medium">
                  Требуется виза
                </span>
              )}
            </div>
          )}

          {tour.description && (
            <p className="text-xs text-slate-500 line-clamp-2 leading-relaxed">{tour.description}</p>
          )}
        </div>
      </div>

      <div className="px-4 py-3 border-t border-slate-100 bg-slate-50/40 flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={onOpenParticipants}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-slate-200 hover:border-blue-300 hover:text-blue-600 text-slate-700 text-xs font-medium transition cursor-pointer"
        >
          <svg className="w-3.5 h-3.5 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
          </svg>
          <span>Участники ({participantsCount})</span>
        </button>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={onEdit}
            className="px-2.5 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-medium transition cursor-pointer"
          >
            Изменить
          </button>
          {onToggleActive && (
            <button
              type="button"
              onClick={onToggleActive}
              className={`px-2.5 py-1.5 rounded-xl border text-xs font-medium transition cursor-pointer ${
                isInactive
                  ? 'bg-slate-900 hover:bg-slate-800 text-white border-slate-900'
                  : 'bg-white hover:bg-slate-100 text-slate-700 border-slate-200'
              }`}
              title={isInactive ? 'Показать тур в каталоге клиентов' : 'Скрыть тур из каталога клиентов'}
            >
              {isInactive ? 'Активировать' : 'Деактивировать'}
            </button>
          )}
          <button
            type="button"
            onClick={onDelete}
            className="px-2.5 py-1.5 rounded-xl bg-white border border-slate-200 hover:bg-rose-50 hover:border-rose-200 hover:text-rose-600 text-slate-500 text-xs font-medium transition cursor-pointer"
            title="Удалить тур"
          >
            Удалить
          </button>
        </div>
      </div>
    </div>
  );
}
