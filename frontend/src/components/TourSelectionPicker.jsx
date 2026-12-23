import React, { useMemo, useState } from 'react';

const formatDisplayDate = (ymd) => {
  if (!ymd || ymd.length < 10) return '—';
  const [y, m, d] = ymd.slice(0, 10).split('-');
  return `${d}.${m}.${y}`;
};

export default function TourSelectionPicker({ tours, onSelectTour }) {
  const [searchQuery, setSearchQuery] = useState('');
  const [destinationFilter, setDestinationFilter] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [startDateFrom, setStartDateFrom] = useState('');
  const [onlyAvailable, setOnlyAvailable] = useState(true);

  const destinations = useMemo(() => {
    const set = new Set(
      (tours || [])
        .filter((t) => t.isActive !== false && t.destination)
        .map((t) => t.destination.trim())
    );
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'ru'));
  }, [tours]);

  const filteredTours = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return (tours || []).filter((tour) => {
      if (tour.isActive === false) return false;
      if (q && !`${tour.title || ''} ${tour.destination || ''}`.toLowerCase().includes(q)) return false;
      if (destinationFilter && tour.destination !== destinationFilter) return false;
      if (maxPrice !== '' && Number(tour.price) > Number(maxPrice)) return false;
      if (startDateFrom && (!tour.startDate || tour.startDate < startDateFrom)) return false;
      if (onlyAvailable && Number(tour.availableSeats || 0) <= 0) return false;
      return true;
    });
  }, [tours, searchQuery, destinationFilter, maxPrice, startDateFrom, onlyAvailable]);

  const hasActiveFilters = Boolean(searchQuery || destinationFilter || maxPrice || startDateFrom || !onlyAvailable);

  const resetFilters = () => {
    setSearchQuery('');
    setDestinationFilter('');
    setMaxPrice('');
    setStartDateFrom('');
    setOnlyAvailable(true);
  };

  return (
    <div className="space-y-4">
      {/* Search & Filters Bar */}
      <div className="bg-slate-50 border border-slate-200/80 rounded-2xl p-3.5 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          <div className="relative">
            <svg
              className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
            <input
              type="text"
              placeholder="Поиск по названию..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-2 bg-white border border-slate-200 rounded-xl text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-400"
            />
          </div>

          <select
            value={destinationFilter}
            onChange={(e) => setDestinationFilter(e.target.value)}
            aria-label="Фильтр по направлению"
            className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs sm:text-sm text-slate-900 outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-400"
          >
            <option value="">Все направления</option>
            {destinations.map((dest) => (
              <option key={dest} value={dest}>
                {dest}
              </option>
            ))}
          </select>

          <input
            type="number"
            min="0"
            placeholder="Цена до (BYN)"
            value={maxPrice}
            onChange={(e) => setMaxPrice(e.target.value)}
            className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-400"
          />

          <input
            type="date"
            value={startDateFrom}
            onChange={(e) => setStartDateFrom(e.target.value)}
            title="Дата выезда от"
            aria-label="Дата выезда от"
            className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs sm:text-sm text-slate-900 outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-400"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <label className="inline-flex items-center gap-2 text-slate-700 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={onlyAvailable}
              onChange={(e) => setOnlyAvailable(e.target.checked)}
              className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
            />
            <span>Только со свободными местами</span>
          </label>

          <div className="flex items-center gap-3">
            <span className="text-slate-500">Найдено туров: {filteredTours.length}</span>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="text-blue-600 hover:text-blue-700 font-semibold cursor-pointer"
              >
                Сбросить
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Tour Cards Grid */}
      {filteredTours.length === 0 ? (
        <div className="py-12 text-center border border-dashed border-slate-200 rounded-2xl bg-slate-50/50">
          <p className="text-sm font-medium text-slate-600 mb-2">Подходящие туры не найдены</p>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="px-4 py-1.5 text-xs font-semibold text-blue-600 bg-white border border-blue-200 rounded-xl hover:bg-blue-50 cursor-pointer"
            >
              Сбросить фильтры
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredTours.map((tour) => {
            const seats = Number(tour.availableSeats || 0);
            const mealLabel = tour.mealType?.code || tour.mealType?.name || tour.mealType || '—';
            const transportLabel = tour.transportType?.name || tour.transportType?.code || tour.transportType || '—';
            return (
              <div
                key={tour.id}
                className="border border-slate-200/90 rounded-2xl p-4 flex flex-col justify-between bg-white shadow-2xs hover:border-blue-300 hover:shadow-sm transition"
              >
                <div>
                  {tour.photos && tour.photos.length > 0 ? (
                    <img
                      src={tour.photos[0]}
                      alt={tour.title}
                      className="w-full h-36 object-cover rounded-xl mb-3 bg-slate-100"
                    />
                  ) : (
                    <div className="w-full h-36 rounded-xl mb-3 bg-slate-100 flex items-center justify-center text-xs text-slate-400">
                      Нет изображения
                    </div>
                  )}

                  <div className="flex justify-between items-start gap-2 mb-1">
                    <h4 className="font-bold text-slate-900 text-base leading-snug">{tour.title}</h4>
                    <span
                      className={`shrink-0 text-[11px] px-2.5 py-0.5 rounded-full font-semibold ${
                        seats > 0
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : 'bg-rose-50 text-rose-700 border border-rose-200'
                      }`}
                    >
                      {seats > 0 ? `Мест: ${seats} / ${tour.totalSeats}` : 'Мест нет'}
                    </span>
                  </div>

                  <p className="text-xs font-medium text-blue-700 mb-2">{tour.destination}</p>

                  <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-xs text-slate-600 bg-slate-50 rounded-xl p-2.5 mb-3">
                    <div>
                      <span className="text-slate-400">Даты: </span>
                      <span className="font-medium text-slate-800">
                        {formatDisplayDate(tour.startDate)} — {formatDisplayDate(tour.endDate)}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-400">Отель: </span>
                      <span className="font-medium text-slate-800">
                        {tour.hotel?.name ? `${tour.hotel.name} (${tour.hotel.stars || 4}★)` : 'Не указан'}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-400">Питание: </span>
                      <span className="font-medium text-slate-800">{mealLabel}</span>
                    </div>
                    <div>
                      <span className="text-slate-400">Транспорт: </span>
                      <span className="font-medium text-slate-800">{transportLabel}</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3 pt-2 border-t border-slate-100">
                  <div>
                    <span className="text-[11px] text-slate-400 block">Стоимость за туриста</span>
                    <span className="font-bold text-slate-900 text-base">
                      {Number(tour.price || 0).toLocaleString('ru-RU')} BYN
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onSelectTour(tour)}
                    disabled={seats <= 0}
                    className="px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-200 disabled:text-slate-500 text-white text-xs rounded-xl font-semibold transition cursor-pointer disabled:cursor-not-allowed"
                  >
                    {seats > 0 ? 'Выбрать тур' : 'Мест нет'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
