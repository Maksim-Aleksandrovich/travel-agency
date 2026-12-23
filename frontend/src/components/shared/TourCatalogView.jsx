import React, { useMemo, useState } from 'react';

const HERO_FALLBACK_IMAGE =
  'https://images.unsplash.com/photo-1570077188670-e3a8d69ac5ff?auto=format&fit=crop&w=1400&q=80';

const calculateNights = (start, end) => {
  if (!start || !end) return 1;
  const d1 = new Date(start);
  const d2 = new Date(end);
  if (isNaN(d1) || isNaN(d2) || d2 <= d1) return 1;
  return Math.ceil(Math.abs(d2 - d1) / (1000 * 60 * 60 * 24));
};

export default function TourCatalogView({
  tours = [],
  loading = false,
  searchTitle = '',
  onSearchTitleChange,
  onSelectTour,
  actionLabel = 'Забронировать',
}) {
  const [tourPhotoIndices, setTourPhotoIndices] = useState({});
  const [tempDestination, setTempDestination] = useState('');
  const [tempStartDate, setTempStartDate] = useState('');
  const [tempMinPrice, setTempMinPrice] = useState('');
  const [tempMaxPrice, setTempMaxPrice] = useState('');
  const [tempMinNights, setTempMinNights] = useState('');
  const [appliedFilters, setAppliedFilters] = useState({
    destination: '',
    startDate: '',
    minPrice: '',
    maxPrice: '',
    minNights: '',
  });

  const handleNonNegativeInput = (setter) => (e) => {
    const val = e.target.value;
    if (val === '' || Number(val) >= 0) setter(val);
  };

  const handleApplyFilters = () => {
    setAppliedFilters({
      destination: tempDestination,
      startDate: tempStartDate,
      minPrice: tempMinPrice,
      maxPrice: tempMaxPrice,
      minNights: tempMinNights,
    });
  };

  const handleResetFilters = () => {
    onSearchTitleChange?.('');
    setTempDestination('');
    setTempStartDate('');
    setTempMinPrice('');
    setTempMaxPrice('');
    setTempMinNights('');
    setAppliedFilters({
      destination: '',
      startDate: '',
      minPrice: '',
      maxPrice: '',
      minNights: '',
    });
  };

  const hasActiveFilters = Boolean(
    searchTitle ||
      appliedFilters.destination ||
      appliedFilters.startDate ||
      appliedFilters.minPrice ||
      appliedFilters.maxPrice ||
      appliedFilters.minNights
  );

  const uniqueDestinations = useMemo(
    () => Array.from(new Set(tours.map((t) => t.destination).filter(Boolean))).sort(),
    [tours]
  );

  const filteredTours = useMemo(
    () =>
      tours.filter((tour) => {
        const nights = calculateNights(tour.startDate, tour.endDate);
        const matchesTitle =
          !searchTitle ||
          tour.title?.toLowerCase().includes(searchTitle.toLowerCase()) ||
          tour.destination?.toLowerCase().includes(searchTitle.toLowerCase());
        const matchesDest =
          !appliedFilters.destination ||
          tour.destination?.toLowerCase().includes(appliedFilters.destination.toLowerCase());
        const matchesStart =
          !appliedFilters.startDate || (tour.startDate && tour.startDate >= appliedFilters.startDate);
        const matchesMinPrice =
          !appliedFilters.minPrice || Number(tour.price) >= Number(appliedFilters.minPrice);
        const matchesMaxPrice =
          !appliedFilters.maxPrice || Number(tour.price) <= Number(appliedFilters.maxPrice);
        const matchesNights =
          !appliedFilters.minNights || nights >= Number(appliedFilters.minNights);

        return (
          matchesTitle &&
          matchesDest &&
          matchesStart &&
          matchesMinPrice &&
          matchesMaxPrice &&
          matchesNights
        );
      }),
    [tours, searchTitle, appliedFilters]
  );

  const handlePrevPhoto = (tourId, photosLength, e) => {
    e.stopPropagation();
    setTourPhotoIndices((prev) => ({
      ...prev,
      [tourId]: ((prev[tourId] || 0) - 1 + photosLength) % photosLength,
    }));
  };

  const handleNextPhoto = (tourId, photosLength, e) => {
    e.stopPropagation();
    setTourPhotoIndices((prev) => ({
      ...prev,
      [tourId]: ((prev[tourId] || 0) + 1) % photosLength,
    }));
  };

  return (
    <div className="space-y-8">
      {/* Hero Banner + Overlapping Filter Bar */}
      <div>
        <div className="relative rounded-2xl overflow-hidden bg-gradient-to-r from-sky-100 via-blue-50 to-sky-200 border border-slate-200/60 min-h-[210px] sm:min-h-[230px] flex items-center">
          <img
            src={HERO_FALLBACK_IMAGE}
            alt="Travel destination"
            className="absolute inset-0 w-full h-full object-cover object-center"
            onError={(e) => {
              e.currentTarget.style.display = 'none';
            }}
          />
          <div className="absolute inset-0 bg-gradient-to-r from-white/95 via-white/80 to-white/10" />
          <div className="relative z-10 px-6 sm:px-10 py-8 max-w-xl">
            <h1 className="text-2xl sm:text-4xl font-extrabold text-slate-900 tracking-tight leading-tight">
              Путешествия,
              <br />
              которые стоит открыть
            </h1>
            <p className="text-slate-600 text-sm sm:text-base mt-2.5">
              Откройте для себя мир с нами
            </p>
          </div>
        </div>

        {/* Overlapping Filter Bar */}
        <div className="relative z-20 -mt-7 mx-2 sm:mx-6 bg-white rounded-2xl shadow-md border border-slate-200/80 p-3 sm:p-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex-1 min-w-[140px] px-2 py-1 border-b sm:border-b-0 lg:border-r border-slate-100">
              <label className="block text-[11px] font-medium text-slate-400 mb-0.5">
                Направление
              </label>
              <select
                value={tempDestination}
                onChange={(e) => {
                  const val = e.target.value;
                  setTempDestination(val);
                  setAppliedFilters((prev) => ({ ...prev, destination: val }));
                }}
                className="w-full text-sm font-semibold text-slate-800 bg-transparent focus:outline-none cursor-pointer"
              >
                <option value="">Все страны</option>
                {uniqueDestinations.map((dest) => (
                  <option key={dest} value={dest}>
                    {dest}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex-1 min-w-[140px] px-2 py-1 border-b sm:border-b-0 lg:border-r border-slate-100">
              <label className="block text-[11px] font-medium text-slate-400 mb-0.5">
                Дата вылета от
              </label>
              <input
                type="date"
                value={tempStartDate}
                onChange={(e) => setTempStartDate(e.target.value)}
                className="w-full text-sm font-semibold text-slate-800 bg-transparent focus:outline-none"
              />
            </div>

            <div className="flex-1 min-w-[130px] px-2 py-1 border-b sm:border-b-0 lg:border-r border-slate-100">
              <label className="block text-[11px] font-medium text-slate-400 mb-0.5">
                Длительность
              </label>
              <select
                value={tempMinNights}
                onChange={(e) => setTempMinNights(e.target.value)}
                className="w-full text-sm font-semibold text-slate-800 bg-transparent focus:outline-none cursor-pointer"
              >
                <option value="">Любая</option>
                <option value="3">От 3 ночей</option>
                <option value="5">От 5 ночей</option>
                <option value="7">От 7 ночей</option>
                <option value="10">От 10 ночей</option>
                <option value="14">От 14 ночей</option>
              </select>
            </div>

            <div className="flex-1 min-w-[120px] px-2 py-1 border-b sm:border-b-0 lg:border-r border-slate-100">
              <label className="block text-[11px] font-medium text-slate-400 mb-0.5">
                Цена от (BYN)
              </label>
              <input
                type="number"
                min="0"
                placeholder="0"
                value={tempMinPrice}
                onChange={handleNonNegativeInput(setTempMinPrice)}
                className="w-full text-sm font-semibold text-slate-800 placeholder:text-slate-400 bg-transparent focus:outline-none"
              />
            </div>

            <div className="flex-1 min-w-[120px] px-2 py-1 border-b sm:border-b-0 lg:border-r border-slate-100">
              <label className="block text-[11px] font-medium text-slate-400 mb-0.5">
                Цена до (BYN)
              </label>
              <input
                type="number"
                min="0"
                placeholder="Любая"
                value={tempMaxPrice}
                onChange={handleNonNegativeInput(setTempMaxPrice)}
                className="w-full text-sm font-semibold text-slate-800 placeholder:text-slate-400 bg-transparent focus:outline-none"
              />
            </div>

            <div className="flex items-center gap-2 shrink-0 w-full sm:w-auto justify-end pt-1 sm:pt-0">
              <button
                type="button"
                onClick={handleApplyFilters}
                className="flex-1 sm:flex-initial bg-blue-600 hover:bg-blue-700 text-white rounded-xl px-4 py-2.5 text-sm font-semibold shadow-xs transition flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
                Найти туры
              </button>
              <button
                type="button"
                onClick={handleResetFilters}
                title="Сбросить фильтры"
                className="px-3.5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 text-xs font-semibold transition cursor-pointer whitespace-nowrap"
              >
                Сбросить
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Tour Grid Section */}
      <div>
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-xl font-bold text-slate-900">
            Доступные туры{' '}
            <span className="text-sm font-medium text-slate-400 ml-1">
              ({filteredTours.length})
            </span>
          </h2>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="text-sm font-medium text-blue-600 hover:text-blue-700 cursor-pointer"
            >
              Сбросить все фильтры
            </button>
          )}
        </div>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="bg-white border border-slate-200/80 rounded-2xl overflow-hidden animate-pulse h-72" />
            ))}
          </div>
        ) : filteredTours.length === 0 ? (
          <div className="bg-white border border-slate-200/80 rounded-2xl p-10 text-center">
            <p className="text-slate-500 text-sm">
              Туров по запрошенным критериям не найдено.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
            {filteredTours.map((tour) => {
              const nights = calculateNights(tour.startDate, tour.endDate);
              const stars = tour.hotel?.stars ? '★'.repeat(tour.hotel.stars) : '★★★★';
              const photosList =
                tour.photos && tour.photos.length > 0
                  ? tour.photos
                  : tour.imageUrl
                  ? [tour.imageUrl]
                  : [];
              const photoIdx = tourPhotoIndices[tour.id] || 0;
              const currentPhoto = photosList[photoIdx] || '';
              const seats = tour.availableSeats ?? tour.totalSeats ?? 15;

              return (
                <div
                  key={tour.id}
                  onClick={() => onSelectTour?.(tour)}
                  className="bg-white border border-slate-200/80 rounded-2xl overflow-hidden flex flex-col justify-between shadow-xs hover:shadow-md transition duration-200 group cursor-pointer"
                >
                  <div>
                    <div className="relative h-44 w-full overflow-hidden bg-slate-100 flex items-center justify-center">
                      {currentPhoto ? (
                        <img
                          src={currentPhoto}
                          alt={tour.title}
                          className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
                        />
                      ) : (
                        <div className="flex flex-col items-center text-slate-400 text-xs gap-1">
                          <svg className="w-7 h-7 text-slate-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                          </svg>
                          <span>Фото скоро появится</span>
                        </div>
                      )}

                      {photosList.length > 1 && (
                        <>
                          <button
                            type="button"
                            onClick={(e) => handlePrevPhoto(tour.id, photosList.length, e)}
                            className="absolute left-2 top-1/2 -translate-y-1/2 bg-white/90 text-slate-700 w-7 h-7 rounded-full text-xs shadow-sm hover:bg-white transition flex items-center justify-center cursor-pointer"
                          >
                            ❮
                          </button>
                          <button
                            type="button"
                            onClick={(e) => handleNextPhoto(tour.id, photosList.length, e)}
                            className="absolute right-2 top-1/2 -translate-y-1/2 bg-white/90 text-slate-700 w-7 h-7 rounded-full text-xs shadow-sm hover:bg-white transition flex items-center justify-center cursor-pointer"
                          >
                            ❯
                          </button>
                          <span className="absolute bottom-2.5 right-2.5 bg-slate-900/70 text-white text-[10px] px-2 py-0.5 rounded-full font-medium">
                            {photoIdx + 1} / {photosList.length}
                          </span>
                        </>
                      )}

                      <div className="absolute top-3 left-3 bg-white/95 backdrop-blur-xs px-2.5 py-1 rounded-full text-xs font-semibold text-slate-700 shadow-xs">
                        {tour.destination}
                      </div>
                      <div
                        className={`absolute top-3 right-3 px-2.5 py-1 rounded-full text-[11px] font-semibold shadow-xs ${
                          seats > 0
                            ? 'bg-emerald-50/95 text-emerald-700 border border-emerald-200'
                            : 'bg-rose-50/95 text-rose-700 border border-rose-200'
                        }`}
                      >
                        {seats > 0 ? `${seats} мест` : 'Мест нет'}
                      </div>
                    </div>

                    <div className="p-4">
                      <h3 className="text-[15px] font-bold text-slate-900 mb-2 line-clamp-1">
                        {tour.title}
                      </h3>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                        <span className="inline-flex items-center gap-1">
                          <svg className="w-3.5 h-3.5 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                          </svg>
                          {nights} ночей
                        </span>
                        <span className="inline-flex items-center gap-1 text-slate-600 font-medium">
                          <span className="text-amber-400">★</span>
                          {tour.hotel?.name ? `${tour.hotel.name} ${stars}` : `Отель ${stars}`}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="px-4 pb-4 pt-3 flex justify-between items-center border-t border-slate-100 mt-auto">
                    <div>
                      <span className="text-[11px] text-slate-400 block">от</span>
                      <span className="text-base font-bold text-slate-900">
                        {Number(tour.price).toLocaleString()} BYN
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectTour?.(tour);
                      }}
                      className="bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold px-4 py-2 rounded-xl shadow-xs transition cursor-pointer"
                    >
                      {actionLabel}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Trust / Value Strip */}
      <div className="bg-white border border-slate-200/80 rounded-2xl p-5 sm:p-6 shadow-xs">
        <h3 className="text-base font-bold text-slate-900 mb-4">Почему выбирают нас?</h3>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[
            {
              title: 'Надёжное бронирование',
              desc: 'Моментальная фиксация мест и прозрачные условия',
              icon: (
                <svg className="w-5 h-5 text-emerald-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              ),
              bg: 'bg-emerald-50',
            },
            {
              title: 'Лучшие отели',
              desc: 'Проверенные объекты от 3 до 5 звёзд по всему миру',
              icon: (
                <svg className="w-5 h-5 text-amber-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z" />
                </svg>
              ),
              bg: 'bg-amber-50',
            },
            {
              title: 'Удобная оплата',
              desc: 'Онлайн-оплата и автоматические электронные квитанции',
              icon: (
                <svg className="w-5 h-5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" />
                </svg>
              ),
              bg: 'bg-blue-50',
            },
            {
              title: 'Поддержка 24/7',
              desc: 'Сопровождение менеджерами на всех этапах поездки',
              icon: (
                <svg className="w-5 h-5 text-indigo-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M18.364 5.636l-3.536 3.536m0 5.656l3.536 3.536M9.172 9.172L5.636 5.636m3.536 9.192l-3.536 3.536M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              ),
              bg: 'bg-indigo-50',
            },
          ].map((item) => (
            <div key={item.title} className="flex items-start gap-3">
              <div className={`w-10 h-10 rounded-xl ${item.bg} flex items-center justify-center shrink-0`}>
                {item.icon}
              </div>
              <div>
                <h4 className="text-xs sm:text-sm font-semibold text-slate-900">{item.title}</h4>
                <p className="text-[11px] sm:text-xs text-slate-500 mt-0.5 leading-snug">{item.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
