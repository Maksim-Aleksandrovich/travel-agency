import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { tourApi } from '../api/tourApi';
import TourCatalogView from '../components/shared/TourCatalogView';

const hasValidSession = () => {
  const token = localStorage.getItem('token');
  if (!token) return false;
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return false;
    const payload = JSON.parse(atob(parts[1].replace(/-/g, '+').replace(/_/g, '/')));
    if (payload.exp && payload.exp * 1000 <= Date.now()) return false;
    return true;
  } catch {
    return false;
  }
};

export default function PublicCatalogPage() {
  const navigate = useNavigate();
  const [tours, setTours] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTitle, setSearchTitle] = useState('');
  const [selectedTour, setSelectedTour] = useState(null);
  const [modalPhotoIndex, setModalPhotoIndex] = useState(0);

  const authenticated = hasValidSession();
  const currentRole = localStorage.getItem('role')?.toUpperCase();

  useEffect(() => {
    let active = true;
    tourApi
      .getActiveTours()
      .then((list) => {
        if (active && Array.isArray(list)) {
          setTours([...list].sort((a, b) => b.id - a.id));
        }
      })
      .catch(() => { })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const getDashboardRoute = () => {
    if (currentRole === 'ADMIN') return '/admin';
    if (currentRole === 'EMPLOYEE') return '/employee';
    return '/client';
  };

  const handleOpenTourDetails = (tour) => {
    setSelectedTour(tour);
    setModalPhotoIndex(0);
  };

  const handleBookTourAction = (tour) => {
    if (authenticated) {
      if (currentRole === 'EMPLOYEE') {
        navigate('/employee');
        return;
      }
      navigate(`/client?bookTourId=${tour.id}`);
      return;
    }
    sessionStorage.setItem(
      'postAuthRedirect',
      JSON.stringify({ redirectTo: '/client', tourId: tour.id })
    );
    navigate('/login', { state: { redirectTo: '/client', tourId: tour.id } });
  };

  const handleLoginClick = () => {
    sessionStorage.setItem(
      'postAuthRedirect',
      JSON.stringify({ redirectTo: '/client' })
    );
    navigate('/login', { state: { redirectTo: '/client' } });
  };

  const handleLogout = () => {
    localStorage.clear();
    sessionStorage.removeItem('postAuthRedirect');
    navigate('/');
  };

  return (
    <div className="min-h-screen bg-[#F5F7FB] text-slate-900 flex flex-col font-sans">
      {/* Public Top Header (no client dashboard sidebar or navigation tabs) */}
      <header className="bg-white/95 backdrop-blur-xs border-b border-slate-200/80 px-4 sm:px-8 py-3.5 sticky top-0 z-30">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3 sm:gap-4">
          <div className="flex items-center gap-2.5 shrink-0">
            <div className="w-9 h-9 rounded-xl bg-blue-50 border border-blue-100 text-blue-600 flex items-center justify-center shrink-0">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.9" d="M3.055 11H5a2 2 0 012 2v1a2 2 0 002 2 2 2 0 012 2v2.945M8 3.935V5.5A2.5 2.5 0 0010.5 8h.5a2 2 0 012 2 2 2 0 104 0 2 2 0 012-2h1.064M15 20.488V18a2 2 0 012-2h3.064M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <span className="text-base sm:text-lg font-bold text-slate-900 tracking-tight">
              Travel Pro
            </span>
          </div>

          <div className="relative flex-1 min-w-[200px] max-w-md order-3 sm:order-2 w-full sm:w-auto">
            <svg
              className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
            <input
              type="text"
              placeholder="Поиск по странам, турам..."
              value={searchTitle}
              onChange={(e) => setSearchTitle(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-10 pr-9 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition"
            />
            {searchTitle && (
              <button
                type="button"
                onClick={() => setSearchTitle('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 text-xs cursor-pointer"
              >
                ✕
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 order-2 sm:order-3">
            {authenticated ? (
              <>
                <button
                  type="button"
                  onClick={() => navigate(getDashboardRoute())}
                  className="bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-semibold px-4 py-2 rounded-xl shadow-xs transition cursor-pointer"
                >
                  Личный кабинет
                </button>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 text-xs sm:text-sm font-medium px-3.5 py-2 rounded-xl transition cursor-pointer"
                >
                  Выйти
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={handleLoginClick}
                  className="bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 text-xs sm:text-sm font-semibold px-4 py-2 rounded-xl transition cursor-pointer"
                >
                  Войти
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/register')}
                  className="bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-semibold px-4 py-2 rounded-xl shadow-xs transition cursor-pointer"
                >
                  Регистрация
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
        <TourCatalogView
          tours={tours}
          loading={loading}
          searchTitle={searchTitle}
          onSearchTitleChange={setSearchTitle}
          onSelectTour={handleOpenTourDetails}
          actionLabel="Забронировать"
        />
      </main>

      {/* Public Tour Details Modal */}
      {selectedTour && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-slate-900/45 backdrop-blur-xs"
            onClick={() => setSelectedTour(null)}
          />
          <div className="relative bg-white border border-slate-200 rounded-2xl max-w-3xl w-full max-h-[90vh] flex flex-col overflow-hidden shadow-2xl z-10 text-slate-900">
            <div className="sticky top-0 bg-white z-10 px-6 py-4 border-b border-slate-100 flex justify-between items-center gap-3">
              <div>
                <h3 className="text-lg sm:text-xl font-bold tracking-tight text-slate-900">
                  {selectedTour.title}
                </h3>
                <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                  {selectedTour.destination} · {selectedTour.startDate} — {selectedTour.endDate}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedTour(null)}
                className="w-8 h-8 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 flex items-center justify-center font-bold text-sm transition cursor-pointer shrink-0"
                aria-label="Закрыть окно"
              >
                ✕
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-5">
              {(() => {
                const photosList =
                  selectedTour.photos && selectedTour.photos.length > 0
                    ? selectedTour.photos
                    : selectedTour.imageUrl
                      ? [selectedTour.imageUrl]
                      : [];
                const currentImg = photosList[modalPhotoIndex] || '';

                return (
                  <div className="relative h-56 sm:h-64 w-full rounded-xl overflow-hidden bg-slate-100 flex items-center justify-center">
                    {currentImg ? (
                      <img
                        src={currentImg}
                        alt={selectedTour.title}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <span className="text-slate-400 text-sm">Изображение отсутствует</span>
                    )}

                    {photosList.length > 1 && (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            setModalPhotoIndex(
                              (modalPhotoIndex - 1 + photosList.length) % photosList.length
                            )
                          }
                          className="absolute left-3 top-1/2 -translate-y-1/2 bg-white/90 text-slate-800 w-9 h-9 rounded-full text-sm shadow hover:bg-white transition flex items-center justify-center cursor-pointer"
                        >
                          ❮
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setModalPhotoIndex((modalPhotoIndex + 1) % photosList.length)
                          }
                          className="absolute right-3 top-1/2 -translate-y-1/2 bg-white/90 text-slate-800 w-9 h-9 rounded-full text-sm shadow hover:bg-white transition flex items-center justify-center cursor-pointer"
                        >
                          ❯
                        </button>
                        <span className="absolute bottom-3 right-3 bg-slate-900/75 text-white text-xs px-2.5 py-1 rounded-full font-mono">
                          {modalPhotoIndex + 1} / {photosList.length}
                        </span>
                      </>
                    )}
                  </div>
                );
              })()}

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs text-slate-700 bg-slate-50 p-4 rounded-xl border border-slate-200/80">
                <div>
                  <span className="text-slate-400 block mb-0.5">Отель</span>
                  <p className="font-semibold text-slate-900">
                    {selectedTour.hotel?.name || 'Отель'} (
                    {selectedTour.hotel?.stars ? `${selectedTour.hotel.stars}★` : '4★'})
                  </p>
                </div>
                <div>
                  <span className="text-slate-400 block mb-0.5">Город и страна</span>
                  <p className="font-semibold text-slate-900">
                    {selectedTour.hotel?.city || 'Не указан'}
                    {selectedTour.hotel?.country ? `, ${selectedTour.hotel.country}` : ''}
                  </p>
                </div>
                <div>
                  <span className="text-slate-400 block mb-0.5">Тип питания</span>
                  <p className="font-semibold text-slate-900">
                    {selectedTour.mealType?.name ||
                      selectedTour.mealType?.code ||
                      selectedTour.mealType ||
                      'Не указано'}
                  </p>
                </div>
                <div>
                  <span className="text-slate-400 block mb-0.5">Транспорт</span>
                  <p className="font-semibold text-slate-900">
                    {selectedTour.transportType?.name ||
                      selectedTour.transportType?.code ||
                      selectedTour.transportType ||
                      'Не указан'}
                  </p>
                </div>
                <div>
                  <span className="text-slate-400 block mb-0.5">Визовый режим</span>
                  <p className="font-semibold text-slate-900">
                    {selectedTour.visaRequired ? 'Требуется виза' : 'Без визы'}
                  </p>
                </div>
                <div>
                  <span className="text-slate-400 block mb-0.5">Свободно мест</span>
                  <p className="font-semibold text-emerald-700">
                    {selectedTour.availableSeats ?? 15} / {selectedTour.totalSeats ?? 15}
                  </p>
                </div>
              </div>

              {selectedTour.description && (
                <div className="bg-slate-50 p-4 rounded-xl border border-slate-200/80">
                  <h4 className="font-semibold text-[11px] text-slate-400 uppercase tracking-wider mb-1">
                    Описание программы
                  </h4>
                  <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                    {selectedTour.description}
                  </p>
                </div>
              )}

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-4 border-t border-slate-100">
                <div>
                  <span className="text-xs text-slate-500 block">Стоимость на 1 туриста</span>
                  <span className="text-lg font-bold text-slate-900">
                    {Number(selectedTour.price || 0).toLocaleString()} BYN
                  </span>
                </div>
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setSelectedTour(null)}
                    className="bg-slate-100 hover:bg-slate-200 text-slate-700 px-5 py-2.5 rounded-xl font-semibold text-xs sm:text-sm transition cursor-pointer"
                  >
                    Закрыть
                  </button>
                  <button
                    type="button"
                    disabled={(selectedTour.availableSeats ?? 15) <= 0}
                    onClick={() => handleBookTourAction(selectedTour)}
                    className={`px-6 py-2.5 rounded-xl font-semibold text-xs sm:text-sm transition shadow-xs ${(selectedTour.availableSeats ?? 15) > 0
                        ? 'bg-blue-600 hover:bg-blue-700 text-white cursor-pointer'
                        : 'bg-slate-200 text-slate-400 cursor-not-allowed'
                      }`}
                  >
                    {authenticated ? 'Забронировать тур' : 'Войти и забронировать'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
