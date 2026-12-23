import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { userApi } from '../api/userApi';
import { tourApi } from '../api/tourApi';
import { reservationApi } from '../api/reservationApi';
import { touristApi } from '../api/touristApi';
import { referenceApi } from '../api/referenceApi';
import { StatusBadge } from '../components/ui/StatusBadge';
import SideDetailPanel from '../components/ui/SideDetailPanel';
import TourCatalogView from '../components/shared/TourCatalogView';
import BookingDocumentsBlock from '../components/shared/BookingDocumentsBlock';

export default function ClientDashboard() {
  const navigate = useNavigate();
  const location = useLocation();
  const [activeTab, setActiveTab] = useState('tours');
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  const todayDateStr = new Date().toISOString().split('T')[0];

  const statusTranslations = {
    PENDING: 'В обработке',
    CONFIRMED: 'Подтверждена',
    CANCELLED: 'Отменена',
    PAID: 'Оплачена',
    CANCELED: 'Отменена',
    COMPLETED: 'Завершена',
  };

  const getStatusText = (status) =>
    statusTranslations[status?.toUpperCase()] || status || 'В обработке';

  const validatePassport = (passport) => /^[A-Z]{2}\d{7}$/.test(passport?.trim().toUpperCase());

  const validateBirthDate = (dateStr) => {
    if (!dateStr) return false;
    const birth = new Date(dateStr);
    const today = new Date();
    const minDate = new Date('1900-01-01');
    return birth < today && birth >= minDate;
  };

  // --- Profile ---
  const [profile, setProfile] = useState(() => {
    const savedUser = localStorage.getItem('user');
    const parsed = savedUser ? JSON.parse(savedUser) : {};
    return {
      id: parsed.id || 1,
      firstName: parsed.firstName || 'Клиент',
      lastName: parsed.lastName || '',
      email: parsed.email || localStorage.getItem('userEmail') || '',
      phone: parsed.phone || '',
    };
  });
  const [profileFeedback, setProfileFeedback] = useState({ type: '', text: '' });
  const [savingProfile, setSavingProfile] = useState(false);

  // --- Tours ---
  const [tours, setTours] = useState([]);

  // --- Booking Modal ---
  const [selectedTourForDetails, setSelectedTourForDetails] = useState(null);
  const [modalPhotoIndex, setModalPhotoIndex] = useState(0);
  const [bookingTourists, setBookingTourists] = useState([]);
  const [tempTourist, setTempTourist] = useState({ fullName: '', passportNumber: '', birthDate: '' });
  const [submittingBooking, setSubmittingBooking] = useState(false);

  // --- Search & Filters ---
  const [searchTitle, setSearchTitle] = useState('');

  // --- Reservations & Notifications ---
  const [reservations, setReservations] = useState([]);
  const [reservationStatusFilter, setReservationStatusFilter] = useState('ALL');
  const [notifications, setNotifications] = useState([]);
  const [conversation, setConversation] = useState([]);
  const [replyText, setReplyText] = useState('');
  const [replyContextResId, setReplyContextResId] = useState('');
  const [replyRecipientStaffId, setReplyRecipientStaffId] = useState('');
  const [sendingReply, setSendingReply] = useState(false);
  const [replyError, setReplyError] = useState('');
  const [selectedReservation, setSelectedReservation] = useState(null);
  const [reservationTourists, setReservationTourists] = useState([]);
  const [confirmDeleteReservationModal, setConfirmDeleteReservationModal] = useState(false);
  const [actionFeedback, setActionFeedback] = useState({ type: '', text: '' });

  // --- Tourist Management inside Reservation Modal ---
  const [editingTourist, setEditingTourist] = useState(null);
  const [showAddTouristForm, setShowAddTouristForm] = useState(false);
  const [newTouristForReservation, setNewTouristForReservation] = useState({
    fullName: '',
    passportNumber: '',
    birthDate: '',
  });
  const [touristToDelete, setTouristToDelete] = useState(null);
  const [formError, setFormError] = useState('');

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('role');
    localStorage.removeItem('user');
    localStorage.removeItem('userId');
    navigate('/login');
  };

  const sortReservations = (list) =>
    [...list].sort((a, b) => {
      const statusA = a.status?.toUpperCase();
      const statusB = b.status?.toUpperCase();
      const isCancelledA = statusA === 'CANCELLED' || statusA === 'CANCELED';
      const isCancelledB = statusB === 'CANCELLED' || statusB === 'CANCELED';
      if (isCancelledA && !isCancelledB) return 1;
      if (!isCancelledA && isCancelledB) return -1;
      return b.id - a.id;
    });

  useEffect(() => {
    const loadClientData = async () => {
      try {
        const userData = await userApi.getMe();
        if (userData && userData.id) {
          setProfile(userData);
          localStorage.setItem('user', JSON.stringify(userData));
          localStorage.setItem('userId', String(userData.id));

          const [clientRes, myNotifs, convList] = await Promise.all([
            reservationApi.getClientReservations(userData.id).catch(() => []),
            referenceApi.getMyNotifications().catch(() => []),
            referenceApi.getClientConversation(userData.id).catch(() => []),
          ]);
          if (Array.isArray(clientRes)) {
            setReservations(sortReservations(clientRes));
          }
          if (Array.isArray(myNotifs)) {
            setNotifications(myNotifs);
          }
          if (Array.isArray(convList)) {
            setConversation(convList);
          }
        }
      } catch {
        // 401 handled by apiClient interceptor
      }

      try {
        const activeTours = await tourApi.getActiveTours();
        if (Array.isArray(activeTours)) {
          const sortedTours = [...activeTours].sort((a, b) => b.id - a.id);
          setTours(sortedTours);

          const bookTourId = new URLSearchParams(location.search).get('bookTourId');
          if (bookTourId) {
            const targetTour = sortedTours.find((t) => String(t.id) === String(bookTourId));
            if (targetTour) {
              setActiveTab('tours');
              setSelectedTourForDetails(targetTour);
              setModalPhotoIndex(0);
              setBookingTourists([]);
              setTempTourist({ fullName: '', passportNumber: '', birthDate: '' });
              setFormError('');
            }
            navigate('/client', { replace: true });
          }
        }
      } catch {
        // ignore
      }
    };

    loadClientData();
  }, []);

  const getTouristFullName = (t) => {
    if (!t) return '';
    if (t.fullName && t.fullName.trim()) return t.fullName;
    if (t.name && t.name.trim()) return t.name;
    if (t.firstName || t.lastName) return `${t.firstName || ''} ${t.lastName || ''}`.trim();
    return '';
  };

  // --- Booking Flow ---
  const handleAddBookingTourist = (e) => {
    e.preventDefault();
    setFormError('');

    if (!tempTourist.fullName.trim()) {
      setFormError('Укажите ФИО туриста');
      return;
    }
    if (!validatePassport(tempTourist.passportNumber)) {
      setFormError(
        'Серия и номер паспорта должны состоять из 2 заглавных букв латиницы и 7 цифр (например: AB1234567)'
      );
      return;
    }
    if (!validateBirthDate(tempTourist.birthDate)) {
      setFormError('Укажите корректную дату рождения (в прошлом)');
      return;
    }

    const cleanPassport = tempTourist.passportNumber.trim().toUpperCase();
    if (bookingTourists.some((t) => t.passportNumber === cleanPassport)) {
      setFormError('Турист с таким номером паспорта уже добавлен в заявку');
      return;
    }

    setBookingTourists([
      ...bookingTourists,
      { id: Date.now(), ...tempTourist, fullName: tempTourist.fullName.trim(), passportNumber: cleanPassport },
    ]);
    setTempTourist({ fullName: '', passportNumber: '', birthDate: '' });
  };

  const handleConfirmReservation = async () => {
    if (bookingTourists.length === 0 || submittingBooking) return;
    setFormError('');
    setSubmittingBooking(true);

    try {
      const dto = {
        tourId: selectedTourForDetails.id,
        changeRequestNotes: 'Заявка оформлена через клиентский кабинет',
        tourists: bookingTourists.map((t) => ({
          fullName: t.fullName,
          passportNumber: t.passportNumber,
          birthDate: t.birthDate,
        })),
      };

      const newRes = await reservationApi.createReservation(dto);
      setReservations(sortReservations([...reservations, newRes]));
      setSelectedTourForDetails(null);
      setBookingTourists([]);
      setActionFeedback({ type: 'success', text: `Заявка №${newRes.id} успешно оформлена.` });
      setActiveTab('reservations');

      const activeTours = await tourApi.getActiveTours().catch(() => null);
      if (Array.isArray(activeTours)) {
        setTours(activeTours.sort((a, b) => b.id - a.id));
      }
    } catch (err) {
      setFormError(err.message || 'Не удалось оформить бронирование');
    } finally {
      setSubmittingBooking(false);
    }
  };

  // --- Delete Reservation (Hard Delete) ---
  const handleDeleteReservation = async (reservation) => {
    const status = reservation.status?.toUpperCase();
    if (status === 'CONFIRMED' || status === 'PAID') {
      setFormError('Невозможно удалить подтверждённую или оплаченную заявку.');
      setConfirmDeleteReservationModal(false);
      return;
    }

    try {
      await reservationApi.deleteReservation(reservation.id);
      setReservations(reservations.filter((r) => r.id !== reservation.id));
      setConfirmDeleteReservationModal(false);
      setSelectedReservation(null);
      setActionFeedback({ type: 'success', text: `Заявка №${reservation.id} удалена.` });
      const activeTours = await tourApi.getActiveTours().catch(() => null);
      if (Array.isArray(activeTours)) {
        setTours(activeTours.sort((a, b) => b.id - a.id));
      }
    } catch (err) {
      setConfirmDeleteReservationModal(false);
      setFormError(err.message || 'Не удалось удалить заявку');
    }
  };

  // --- Reservation Details & Tourist CRUD ---
  const openReservationDetails = async (res) => {
    setSelectedReservation(res);
    setEditingTourist(null);
    setShowAddTouristForm(false);
    setTouristToDelete(null);
    setConfirmDeleteReservationModal(false);
    setFormError('');
    setNewTouristForReservation({ fullName: '', passportNumber: '', birthDate: '' });

    try {
      const data = await touristApi.getTourists(res.id);
      setReservationTourists(Array.isArray(data) ? data : res.tourists || []);
    } catch {
      setReservationTourists(res.tourists || []);
    }
  };

  const handleSaveTouristChanges = async (e) => {
    e.preventDefault();
    setFormError('');
    if (!editingTourist) return;

    const nameVal = getTouristFullName(editingTourist);
    if (!nameVal.trim()) {
      setFormError('Укажите ФИО туриста');
      return;
    }
    if (!validatePassport(editingTourist.passportNumber)) {
      setFormError(
        'Серия и номер паспорта должны состоять из 2 заглавных букв латиницы и 7 цифр (например: AB1234567)'
      );
      return;
    }
    if (!validateBirthDate(editingTourist.birthDate)) {
      setFormError('Укажите корректную дату рождения');
      return;
    }

    const payload = {
      fullName: nameVal,
      firstName: nameVal,
      passportNumber: editingTourist.passportNumber.toUpperCase(),
      birthDate: editingTourist.birthDate,
    };

    try {
      const updated = await touristApi.updateTourist(
        selectedReservation.id,
        editingTourist.id,
        payload
      );
      setReservationTourists(reservationTourists.map((t) => (t.id === updated.id ? updated : t)));
      setEditingTourist(null);
    } catch (err) {
      setFormError(err.message || 'Не удалось обновить данные туриста');
    }
  };

  const handleSaveNewTourist = async (e) => {
    e.preventDefault();
    setFormError('');

    if (!newTouristForReservation.fullName.trim()) {
      setFormError('Укажите ФИО туриста');
      return;
    }
    if (!validatePassport(newTouristForReservation.passportNumber)) {
      setFormError(
        'Серия и номер паспорта должны состоять из 2 заглавных букв латиницы и 7 цифр (например: AB1234567)'
      );
      return;
    }
    if (!validateBirthDate(newTouristForReservation.birthDate)) {
      setFormError('Укажите корректную дату рождения');
      return;
    }

    const payload = {
      fullName: newTouristForReservation.fullName,
      firstName: newTouristForReservation.fullName,
      passportNumber: newTouristForReservation.passportNumber.toUpperCase(),
      birthDate: newTouristForReservation.birthDate,
    };

    try {
      const savedTourist = await touristApi.addTourist(selectedReservation.id, payload);
      setReservationTourists([...reservationTourists, savedTourist]);
      setNewTouristForReservation({ fullName: '', passportNumber: '', birthDate: '' });
      setShowAddTouristForm(false);

      const refreshed = await reservationApi.getReservationById(selectedReservation.id).catch(() => null);
      if (refreshed) {
        setSelectedReservation(refreshed);
        setReservations((prev) => prev.map((r) => (r.id === refreshed.id ? refreshed : r)));
      }
    } catch (err) {
      setFormError(err.message || 'Не удалось добавить туриста');
    }
  };

  const confirmDeleteTourist = async () => {
    if (!touristToDelete) return;
    setFormError('');

    try {
      await touristApi.removeTourist(selectedReservation.id, touristToDelete.id);
      setReservationTourists(reservationTourists.filter((t) => t.id !== touristToDelete.id));
      setTouristToDelete(null);

      const refreshed = await reservationApi.getReservationById(selectedReservation.id).catch(() => null);
      if (refreshed) {
        setSelectedReservation(refreshed);
        setReservations((prev) => prev.map((r) => (r.id === refreshed.id ? refreshed : r)));
      }
    } catch (err) {
      setFormError(err.message || 'Не удалось удалить туриста');
      setTouristToDelete(null);
    }
  };

  const handleFinalConfirmChanges = () => {
    setSelectedReservation(null);
    setEditingTourist(null);
    setShowAddTouristForm(false);
    setConfirmDeleteReservationModal(false);
  };

  const handleProcessPayment = () => {
    if (!selectedReservation) return;
    const status = selectedReservation.status?.toUpperCase();
    if (status !== 'CONFIRMED' && status !== 'PAID') {
      setFormError('Оплата недоступна: заявка должна быть подтверждена менеджером.');
      return;
    }
    navigate(`/payment/${selectedReservation.id}`);
  };

  const hasManagerMessage = conversation.some(
    (m) => m.senderId != null && (m.senderRole === 'EMPLOYEE' || m.senderRole === 'ADMIN')
  );

  const handleSendClientReply = async (e) => {
    e.preventDefault();
    if (!hasManagerMessage) {
      setReplyError('Ответ доступен только после первого сообщения от менеджера.');
      return;
    }
    if (!replyText.trim()) {
      setReplyError('Введите текст ответа.');
      return;
    }

    setSendingReply(true);
    setReplyError('');
    try {
      const created = await referenceApi.sendNotificationMessage({
        userId: replyRecipientStaffId ? Number(replyRecipientStaffId) : null,
        message: replyText.trim(),
        reservationId: replyContextResId ? Number(replyContextResId) : null,
      });
      setConversation((prev) => [...prev, created]);
      setReplyText('');
      const myNotifs = await referenceApi.getMyNotifications().catch(() => null);
      if (Array.isArray(myNotifs)) {
        setNotifications(myNotifs);
      }
    } catch (err) {
      setReplyError(err?.message || 'Не удалось отправить ответ менеджеру.');
    } finally {
      setSendingReply(false);
    }
  };

  const handleSaveProfile = async (e) => {
    if (e) e.preventDefault();
    setProfileFeedback({ type: '', text: '' });

    const trimmedEmail = (profile.email || '').trim();
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setProfileFeedback({ type: 'error', text: 'Введите корректный адрес электронной почты.' });
      return;
    }
    if (!(profile.firstName || '').trim()) {
      setProfileFeedback({ type: 'error', text: 'Имя не может быть пустым.' });
      return;
    }

    setSavingProfile(true);
    try {
      const updatedUser = await userApi.updateMe({
        firstName: profile.firstName.trim(),
        lastName: (profile.lastName || '').trim(),
        email: trimmedEmail,
        phone: (profile.phone || '').trim(),
      });
      if (updatedUser?.token) {
        localStorage.setItem('token', updatedUser.token);
      }
      const { token: _ignoredToken, ...userFields } = updatedUser || {};
      const savedUser = JSON.parse(localStorage.getItem('user') || '{}');
      const newUserData = { ...savedUser, ...userFields };
      localStorage.setItem('user', JSON.stringify(newUserData));
      setProfile(newUserData);
      setProfileFeedback({ type: 'success', text: 'Профиль успешно обновлён.' });
    } catch (err) {
      setProfileFeedback({ type: 'error', text: err.message || 'Не удалось обновить профиль' });
    } finally {
      setSavingProfile(false);
    }
  };

  const handleMarkNotificationRead = async (notificationId) => {
    try {
      const updated = await referenceApi.markNotificationRead(notificationId);
      setNotifications((prev) => prev.map((n) => (n.id === notificationId ? { ...n, ...updated, isRead: true } : n)));
    } catch {
      // ignore if endpoint unavailable
    }
  };

  const handleOpenNotification = async (n) => {
    if (!n.isRead) {
      await handleMarkNotificationRead(n.id);
    }
    if (n.senderId && n.senderRole !== 'SYSTEM') {
      setReplyRecipientStaffId(String(n.senderId));
      if (n.reservationId) {
        setReplyContextResId(String(n.reservationId));
      }
      setActiveTab('notifications');
      if (profile?.id) {
        const convList = await referenceApi.getClientConversation(profile.id).catch(() => null);
        if (Array.isArray(convList)) {
          setConversation(convList);
        }
      }
      return;
    }
    if (n.reservationId) {
      const targetRes = reservations.find((r) => r.id === n.reservationId);
      if (targetRes) {
        setActiveTab('reservations');
        openReservationDetails(targetRes);
      }
    }
  };

  const handleMarkAllNotificationsRead = async () => {
    try {
      await referenceApi.markAllNotificationsRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    } catch {
      // ignore
    }
  };

  const unreadCount = notifications.filter((n) => !n.isRead).length;
  const userInitials = `${(profile.firstName || 'К')[0]}${(profile.lastName || '')[0] || ''}`.toUpperCase();

  const navItems = [
    {
      id: 'tours',
      label: 'Каталог туров',
      icon: (
        <svg className="w-[18px] h-[18px]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.9" d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" />
        </svg>
      ),
    },
    {
      id: 'reservations',
      label: 'Мои заявки',
      count: reservations.length,
      icon: (
        <svg className="w-[18px] h-[18px]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.9" d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" />
        </svg>
      ),
    },
    {
      id: 'notifications',
      label: 'Уведомления',
      badge: unreadCount,
      icon: (
        <svg className="w-[18px] h-[18px]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.9" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
        </svg>
      ),
    },
    {
      id: 'profile',
      label: 'Профиль',
      icon: (
        <svg className="w-[18px] h-[18px]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.9" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
        </svg>
      ),
    },
  ];

  const renderSidebarContent = (onSelectTab) => (
    <div className="flex flex-col h-full">
      <div className="flex items-center gap-2.5 px-2 py-2 mb-6">
        <div className="w-9 h-9 rounded-xl bg-blue-50 border border-blue-100 text-blue-600 flex items-center justify-center shrink-0">
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.9" d="M3.055 11H5a2 2 0 012 2v1a2 2 0 002 2 2 2 0 012 2v2.945M8 3.935V5.5A2.5 2.5 0 0010.5 8h.5a2 2 0 012 2 2 2 0 104 0 2 2 0 012-2h1.064M15 20.488V18a2 2 0 012-2h3.064M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
        </div>
        <div>
          <span className="text-base font-bold text-slate-900 leading-tight block">Travel Pro</span>
        </div>
      </div>

      <nav className="space-y-1 flex-1">
        {navItems.map((item) => {
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => {
                setActiveTab(item.id);
                setActionFeedback({ type: '', text: '' });
                if (onSelectTab) onSelectTab();
              }}
              className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium transition cursor-pointer ${isActive
                ? 'bg-blue-600 text-white shadow-sm'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
            >
              <span className="flex items-center gap-3 text-left">
                <span className={isActive ? 'text-white' : 'text-slate-400'}>{item.icon}</span>
                <span>{item.label}</span>
              </span>
              {item.badge > 0 && (
                <span
                  className={`min-w-5 h-5 px-1.5 rounded-full text-[11px] font-bold flex items-center justify-center ${isActive ? 'bg-white text-blue-600' : 'bg-rose-500 text-white'
                    }`}
                >
                  {item.badge}
                </span>
              )}
              {item.count !== undefined && item.count > 0 && !item.badge && (
                <span
                  className={`text-xs px-2 py-0.5 rounded-full font-semibold ${isActive ? 'bg-blue-500 text-white' : 'bg-slate-100 text-slate-600'
                    }`}
                >
                  {item.count}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="mt-6 space-y-3">
        <div className="rounded-2xl bg-gradient-to-br from-sky-50 to-blue-50 border border-blue-100/80 p-4 text-center">
          <div className="w-10 h-10 mx-auto mb-2 rounded-full bg-white border border-blue-100 flex items-center justify-center text-blue-600 shadow-xs">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
            </svg>
          </div>
          <p className="text-xs font-medium text-slate-600 leading-snug">
            Ваши путешествия начинаются здесь
          </p>
        </div>

        <button
          onClick={handleLogout}
          className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium text-rose-600 hover:bg-rose-50 border border-transparent hover:border-rose-100 transition cursor-pointer"
        >
          <svg className="w-[18px] h-[18px]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.9" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
          </svg>
          <span>Выйти</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F5F7FB] text-slate-900 flex font-sans">
      {/* Desktop Compact Sidebar */}
      <aside className="hidden lg:flex w-64 shrink-0 bg-white border-r border-slate-200/80 p-4 flex-col sticky top-0 h-screen">
        {renderSidebarContent(null)}
      </aside>

      {/* Mobile Drawer */}
      {isDrawerOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-[2px]"
            onClick={() => setIsDrawerOpen(false)}
          ></div>
          <div className="relative w-72 max-w-[85vw] bg-white h-full shadow-xl p-4 flex flex-col z-10 border-r border-slate-200">
            <button
              onClick={() => setIsDrawerOpen(false)}
              className="absolute right-3 top-3 p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
              aria-label="Закрыть меню"
            >
              ✕
            </button>
            {renderSidebarContent(() => setIsDrawerOpen(false))}
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Header */}
        <header className="bg-white/90 backdrop-blur-xs border-b border-slate-200/80 px-4 sm:px-8 py-3.5 flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3 flex-1 max-w-xl">
            <button
              onClick={() => setIsDrawerOpen(true)}
              className="lg:hidden p-2 rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 cursor-pointer"
              aria-label="Открыть меню"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>

            <div className="relative flex-1">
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
                onChange={(e) => {
                  setSearchTitle(e.target.value);
                  if (activeTab !== 'tours') setActiveTab('tours');
                }}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-10 pr-9 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition"
              />
              {searchTitle && (
                <button
                  onClick={() => setSearchTitle('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 text-xs cursor-pointer"
                >
                  ✕
                </button>
              )}
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={() => setActiveTab('notifications')}
              className="relative p-2 rounded-xl text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition cursor-pointer"
              title="Уведомления"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.9" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
              </svg>
              {unreadCount > 0 && (
                <span className="absolute top-1 right-1 min-w-4 h-4 px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center">
                  {unreadCount}
                </span>
              )}
            </button>

            <button
              onClick={() => setActiveTab('profile')}
              className="flex items-center gap-2.5 pl-1.5 pr-3 py-1 rounded-full hover:bg-slate-100 transition cursor-pointer"
            >
              <div className="w-8 h-8 rounded-full bg-blue-600 text-white text-xs font-bold flex items-center justify-center">
                {userInitials}
              </div>
              <span className="hidden sm:inline text-sm font-medium text-slate-700">
                {profile.firstName} {profile.lastName}
              </span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {actionFeedback.text && (
            <div
              className={`mb-5 p-3.5 rounded-xl border text-sm flex justify-between items-center ${actionFeedback.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-rose-50 border-rose-200 text-rose-800'
                }`}
            >
              <span>{actionFeedback.text}</span>
              <button
                onClick={() => setActionFeedback({ type: '', text: '' })}
                className="text-xs opacity-70 hover:opacity-100 ml-4 cursor-pointer"
              >
                ✕
              </button>
            </div>
          )}

          {/* TAB 1: TOUR CATALOG */}
          {activeTab === 'tours' && (
            <TourCatalogView
              tours={tours}
              searchTitle={searchTitle}
              onSearchTitleChange={setSearchTitle}
              onSelectTour={(tour) => {
                setSelectedTourForDetails(tour);
                setModalPhotoIndex(0);
                setBookingTourists([]);
                setTempTourist({ fullName: '', passportNumber: '', birthDate: '' });
                setFormError('');
              }}
              actionLabel="Забронировать"
            />
          )}

          {/* TAB 2: MY RESERVATIONS */}
          {activeTab === 'reservations' && (() => {
            const filteredReservations = reservations.filter((r) => {
              if (reservationStatusFilter === 'ALL') return true;
              const s = r.status?.toUpperCase();
              if (reservationStatusFilter === 'CANCELLED') {
                return s === 'CANCELLED' || s === 'CANCELED';
              }
              return s === reservationStatusFilter;
            });

            const statusUpper = selectedReservation?.status?.toUpperCase();
            const isConfirmed = statusUpper === 'CONFIRMED';
            const isPaid = statusUpper === 'PAID';
            const isCompleted = statusUpper === 'COMPLETED';
            const isCancelled = statusUpper === 'CANCELLED' || statusUpper === 'CANCELED';
            const isLocked = isConfirmed || isPaid || isCompleted || isCancelled;

            return (
              <div className="flex flex-col lg:flex-row gap-5 items-start">
                <div className="flex-1 min-w-0 w-full bg-white border border-slate-200/80 rounded-2xl p-4 sm:p-5 shadow-xs">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
                    <div>
                      <h2 className="text-xl font-bold text-slate-900">Мои заявки на бронирование</h2>
                      <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                        Выберите заявку в таблице, чтобы управлять туристами или перейти к оплате
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <label htmlFor="client-res-status-filter" className="text-xs font-medium text-slate-500">
                        Статус:
                      </label>
                      <select
                        id="client-res-status-filter"
                        value={reservationStatusFilter}
                        onChange={(e) => setReservationStatusFilter(e.target.value)}
                        className="border border-slate-200 rounded-xl px-3 py-2 text-xs font-medium text-slate-700 bg-white outline-none focus:border-blue-500 cursor-pointer"
                      >
                        <option value="ALL">Все статусы</option>
                        <option value="PENDING">В обработке</option>
                        <option value="CONFIRMED">Подтверждена</option>
                        <option value="PAID">Оплачена</option>
                        <option value="COMPLETED">Завершена</option>
                        <option value="CANCELLED">Отменена</option>
                      </select>
                    </div>
                  </div>

                  {filteredReservations.length === 0 ? (
                    <div className="py-12 text-center border border-dashed border-slate-200 rounded-xl bg-slate-50/50">
                      <p className="text-slate-500 text-sm mb-3">
                        {reservations.length === 0
                          ? 'У вас пока нет активных или оформленных заявок.'
                          : 'Нет заявок с выбранным статусом.'}
                      </p>
                      {reservations.length === 0 && (
                        <button
                          onClick={() => setActiveTab('tours')}
                          className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-xl transition cursor-pointer"
                        >
                          Перейти в каталог туров
                        </button>
                      )}
                    </div>
                  ) : (
                    <div className="border border-slate-200/80 rounded-xl overflow-hidden">
                      <table className="w-full table-fixed text-left border-collapse">
                        <thead>
                          <tr className="bg-slate-50 border-b border-slate-200/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                            <th className="py-2.5 px-3">Заявка и тур</th>
                            <th className="py-2.5 px-2.5 text-right w-[104px] hidden sm:table-cell">Сумма</th>
                            <th className="py-2.5 px-2.5 w-[112px] sm:w-[124px]">Статус</th>
                            <th className="py-2.5 px-3 text-right w-[78px] sm:w-[88px]">Действие</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 text-sm">
                          {filteredReservations.map((res) => {
                            const isSelected = selectedReservation?.id === res.id;
                            const touristsCount = res.tourists?.length || 1;
                            const datesLabel = res.tourStartDate
                              ? `${res.tourStartDate} — ${res.tourEndDate || ''}`
                              : res.createdAt
                                ? res.createdAt.split('T')[0]
                                : '—';
                            return (
                              <tr
                                key={res.id}
                                onClick={() => openReservationDetails(res)}
                                className={`cursor-pointer transition ${
                                  isSelected ? 'bg-blue-50/70' : 'hover:bg-slate-50/80'
                                }`}
                              >
                                <td className="py-3 px-3 min-w-0">
                                  <div className="flex items-center gap-1.5 min-w-0">
                                    <span className="font-mono text-[11px] font-semibold text-slate-500 shrink-0">
                                      #{res.id}
                                    </span>
                                    <span className="font-semibold text-slate-900 truncate">
                                      {res.tourTitle || res.tour?.title || 'Тур'}
                                    </span>
                                  </div>
                                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-400 mt-0.5">
                                    <span className="truncate">{datesLabel}</span>
                                    <span className="shrink-0">· {touristsCount} чел.</span>
                                    <span className="sm:hidden font-semibold text-slate-700 shrink-0">
                                      · {Number(res.totalPrice || 0).toLocaleString()} BYN
                                    </span>
                                  </div>
                                </td>
                                <td className="py-3 px-2.5 text-right font-semibold text-slate-900 whitespace-nowrap hidden sm:table-cell text-xs sm:text-sm">
                                  {Number(res.totalPrice || 0).toLocaleString()} BYN
                                </td>
                                <td className="py-3 px-2.5 whitespace-nowrap">
                                  <StatusBadge status={res.status} />
                                </td>
                                <td className="py-3 px-3 text-right whitespace-nowrap">
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      openReservationDetails(res);
                                    }}
                                    className="inline-flex items-center justify-center px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-xs font-medium text-slate-700 transition cursor-pointer"
                                  >
                                    Открыть
                                  </button>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                {selectedReservation && (
                  <SideDetailPanel
                    open={Boolean(selectedReservation)}
                    title={`Заявка #${selectedReservation.id}`}
                    subtitle={selectedReservation.tourTitle || selectedReservation.tour?.title || 'Тур'}
                    onClose={() => setSelectedReservation(null)}
                    footer={
                      <div className="flex flex-wrap gap-2">
                        {!isConfirmed && !isPaid && !isCompleted && !confirmDeleteReservationModal && (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteReservationModal(true)}
                            className="bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 font-semibold px-3.5 py-2 rounded-xl transition text-xs cursor-pointer"
                          >
                            {isCancelled ? 'Удалить со страницы' : 'Удалить заявку'}
                          </button>
                        )}
                        {hasManagerMessage && (
                          <button
                            type="button"
                            onClick={() => {
                              setReplyContextResId(String(selectedReservation.id));
                              setSelectedReservation(null);
                              setActiveTab('notifications');
                            }}
                            className="bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 font-semibold px-3.5 py-2 rounded-xl transition text-xs cursor-pointer"
                          >
                            Написать менеджеру
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={handleFinalConfirmChanges}
                          className="flex-1 bg-slate-900 hover:bg-slate-800 text-white font-semibold py-2 px-4 rounded-xl transition text-xs text-center cursor-pointer"
                        >
                          Готово
                        </button>
                      </div>
                    }
                  >
                    <div className="space-y-4 text-sm">
                      <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200/80 space-y-2 text-xs">
                        <div className="flex justify-between gap-3">
                          <span className="text-slate-500">Дата оформления:</span>
                          <span className="text-slate-800 font-medium">
                            {selectedReservation.createdAt ? selectedReservation.createdAt.split('T')[0] : '—'}
                          </span>
                        </div>
                        {selectedReservation.tourStartDate && (
                          <div className="flex justify-between gap-3">
                            <span className="text-slate-500">Даты поездки:</span>
                            <span className="text-slate-800 font-medium">
                              {selectedReservation.tourStartDate} — {selectedReservation.tourEndDate}
                            </span>
                          </div>
                        )}
                        <div className="flex justify-between items-center pt-1.5 border-t border-slate-200">
                          <span className="text-slate-600 font-medium">Итоговая стоимость:</span>
                          <span className="text-sm font-bold text-slate-900">
                            {Number(selectedReservation.totalPrice || 0).toLocaleString()} BYN
                          </span>
                        </div>
                      </div>

                      {/* Payment Block */}
                      <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200/80 space-y-2.5">
                        <div className="flex justify-between items-center text-xs">
                          <span className="text-slate-600 font-medium">Оплата:</span>
                          {isPaid || isCompleted ? (
                            <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-semibold text-[11px]">
                              Оплачено
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 border border-slate-200 font-semibold text-[11px]">
                              Не оплачено
                            </span>
                          )}
                        </div>

                        {(isConfirmed || isPaid || isCompleted) ? (
                          <button
                            type="button"
                            onClick={handleProcessPayment}
                            className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold py-2 rounded-xl transition text-xs shadow-xs cursor-pointer"
                          >
                            {isPaid || isCompleted
                              ? 'Открыть квитанцию об оплате'
                              : `Оплатить онлайн (${Number(selectedReservation.totalPrice || 0).toLocaleString()} BYN)`}
                          </button>
                        ) : statusUpper === 'PENDING' ? (
                          <p className="p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 text-[11px] leading-relaxed">
                            Оплата откроется после подтверждения заявки менеджером.
                          </p>
                        ) : null}
                      </div>

                      <BookingDocumentsBlock
                        reservation={selectedReservation}
                        tourists={reservationTourists}
                      />

                      {/* Tourists Block */}
                      <div>
                        <div className="flex justify-between items-center mb-2.5">
                          <h4 className="font-semibold text-xs text-slate-500 uppercase tracking-wider">
                            Туристы ({reservationTourists.length})
                          </h4>
                          {!isLocked && !editingTourist && !showAddTouristForm && (
                            <button
                              type="button"
                              onClick={() => {
                                setShowAddTouristForm(true);
                                setFormError('');
                              }}
                              className="text-xs bg-blue-50 hover:bg-blue-100 text-blue-700 px-2.5 py-1 rounded-lg border border-blue-200 transition font-semibold cursor-pointer"
                            >
                              + Добавить
                            </button>
                          )}
                        </div>

                        {isLocked && (
                          <p className="text-[11px] text-amber-800 bg-amber-50 p-2.5 rounded-lg border border-amber-200 mb-2.5">
                            Изменение списка туристов в текущем статусе недоступно.
                          </p>
                        )}

                        {formError && (
                          <div className="bg-rose-50 border border-rose-200 text-rose-700 p-2.5 rounded-lg text-xs mb-2.5">
                            {formError}
                          </div>
                        )}

                        {touristToDelete && !isLocked && (
                          <div className="bg-rose-50 border border-rose-200 p-3 rounded-xl mb-3 space-y-2.5">
                            <p className="text-xs text-rose-900 font-medium">
                              Удалить туриста <strong className="font-bold">{getTouristFullName(touristToDelete)}</strong>?
                            </p>
                            <div className="flex gap-2">
                              <button
                                type="button"
                                onClick={confirmDeleteTourist}
                                className="flex-1 bg-rose-600 hover:bg-rose-700 text-white py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer"
                              >
                                Удалить
                              </button>
                              <button
                                type="button"
                                onClick={() => setTouristToDelete(null)}
                                className="flex-1 bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer"
                              >
                                Отмена
                              </button>
                            </div>
                          </div>
                        )}

                        {editingTourist && !isLocked && (
                          <form
                            onSubmit={handleSaveTouristChanges}
                            className="bg-slate-50 p-3.5 rounded-xl border border-blue-200 space-y-2.5 mb-3"
                          >
                            <p className="text-[11px] font-semibold text-blue-700 uppercase tracking-wider">
                              Редактирование туриста
                            </p>
                            <input
                              type="text"
                              required
                              placeholder="ФИО туриста *"
                              value={getTouristFullName(editingTourist)}
                              onChange={(e) =>
                                setEditingTourist({ ...editingTourist, fullName: e.target.value })
                              }
                              className="w-full bg-white border border-slate-200 rounded-lg p-2 text-xs text-slate-900"
                            />
                            <div className="grid grid-cols-2 gap-2">
                              <input
                                type="text"
                                required
                                placeholder="Паспорт AB1234567"
                                value={editingTourist.passportNumber || ''}
                                onChange={(e) =>
                                  setEditingTourist({
                                    ...editingTourist,
                                    passportNumber: e.target.value.toUpperCase(),
                                  })
                                }
                                className="w-full bg-white border border-slate-200 rounded-lg p-2 text-xs text-slate-900 uppercase"
                              />
                              <input
                                type="date"
                                required
                                max={todayDateStr}
                                value={editingTourist.birthDate || ''}
                                onChange={(e) =>
                                  setEditingTourist({ ...editingTourist, birthDate: e.target.value })
                                }
                                className="w-full bg-white border border-slate-200 rounded-lg p-2 text-xs text-slate-900"
                              />
                            </div>
                            <div className="flex gap-2">
                              <button
                                type="submit"
                                className="flex-1 bg-blue-600 hover:bg-blue-700 text-white py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer"
                              >
                                Сохранить
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingTourist(null);
                                  setFormError('');
                                }}
                                className="flex-1 bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer"
                              >
                                Отмена
                              </button>
                            </div>
                          </form>
                        )}

                        {showAddTouristForm && !editingTourist && !isLocked && (
                          <form
                            onSubmit={handleSaveNewTourist}
                            className="bg-slate-50 p-3.5 rounded-xl border border-blue-200 space-y-2.5 mb-3"
                          >
                            <p className="text-[11px] font-semibold text-blue-700 uppercase tracking-wider">
                              Новый участник поездки
                            </p>
                            <input
                              type="text"
                              placeholder="ФИО туриста *"
                              required
                              value={newTouristForReservation.fullName}
                              onChange={(e) =>
                                setNewTouristForReservation({
                                  ...newTouristForReservation,
                                  fullName: e.target.value,
                                })
                              }
                              className="w-full bg-white border border-slate-200 rounded-lg p-2 text-xs text-slate-900 focus:outline-none focus:border-blue-500"
                            />
                            <div className="grid grid-cols-2 gap-2">
                              <input
                                type="text"
                                placeholder="AB1234567 *"
                                required
                                value={newTouristForReservation.passportNumber}
                                onChange={(e) =>
                                  setNewTouristForReservation({
                                    ...newTouristForReservation,
                                    passportNumber: e.target.value.toUpperCase(),
                                  })
                                }
                                className="w-full bg-white border border-slate-200 rounded-lg p-2 text-xs text-slate-900 focus:outline-none focus:border-blue-500 uppercase"
                              />
                              <input
                                type="date"
                                required
                                max={todayDateStr}
                                value={newTouristForReservation.birthDate}
                                onChange={(e) =>
                                  setNewTouristForReservation({
                                    ...newTouristForReservation,
                                    birthDate: e.target.value,
                                  })
                                }
                                className="w-full bg-white border border-slate-200 rounded-lg p-2 text-xs text-slate-700 focus:outline-none focus:border-blue-500"
                              />
                            </div>
                            <div className="flex gap-2">
                              <button
                                type="submit"
                                className="flex-1 bg-blue-600 hover:bg-blue-700 text-white py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer"
                              >
                                Добавить
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setShowAddTouristForm(false);
                                  setFormError('');
                                }}
                                className="flex-1 bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer"
                              >
                                Отмена
                              </button>
                            </div>
                          </form>
                        )}

                        <div className="space-y-2">
                          {reservationTourists.length === 0 ? (
                            <p className="text-xs text-slate-400 italic py-1">Список участников пуст.</p>
                          ) : (
                            reservationTourists.map((t, idx) => {
                              const touristName = getTouristFullName(t);
                              const isOnlyOne = reservationTourists.length <= 1;

                              return (
                                <div
                                  key={t.id || idx}
                                  className="bg-slate-50 p-3 rounded-xl border border-slate-200/80 flex justify-between items-center gap-2"
                                >
                                  <div className="min-w-0">
                                    <span className="font-semibold text-slate-900 text-xs block truncate">
                                      {touristName || 'ФИО не указано'}
                                    </span>
                                    <span className="text-[11px] text-slate-500 block">
                                      {t.passportNumber || '—'} · {t.birthDate || '—'}
                                    </span>
                                  </div>

                                  {!isLocked && (
                                    <div className="flex items-center gap-1.5 shrink-0">
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setEditingTourist(t);
                                          setShowAddTouristForm(false);
                                          setTouristToDelete(null);
                                          setFormError('');
                                        }}
                                        className="bg-white hover:bg-slate-100 text-blue-600 px-2 py-1 rounded-lg text-[11px] font-semibold border border-slate-200 transition cursor-pointer"
                                      >
                                        Изм.
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setTouristToDelete(t);
                                          setFormError('');
                                        }}
                                        disabled={isOnlyOne}
                                        title={
                                          isOnlyOne
                                            ? 'Нельзя удалить единственного туриста из заявки'
                                            : 'Удалить туриста'
                                        }
                                        className={`px-2 py-1 rounded-lg text-[11px] font-semibold border transition ${isOnlyOne
                                          ? 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed'
                                          : 'bg-white hover:bg-rose-50 text-rose-600 border-slate-200 cursor-pointer'
                                          }`}
                                      >
                                        Удал.
                                      </button>
                                    </div>
                                  )}
                                </div>
                              );
                            })
                          )}
                        </div>
                      </div>

                      {confirmDeleteReservationModal && (
                        <div className="bg-rose-50 border border-rose-200 p-3.5 rounded-xl space-y-2.5">
                          <p className="text-xs text-rose-900 font-medium">
                            Удалить заявку #{selectedReservation.id} безвозвратно?
                          </p>
                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={() => handleDeleteReservation(selectedReservation)}
                              className="flex-1 bg-rose-600 hover:bg-rose-700 text-white py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer"
                            >
                              Да, удалить
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteReservationModal(false)}
                              className="flex-1 bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer"
                            >
                              Отмена
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  </SideDetailPanel>
                )}
              </div>
            );
          })()}

          {/* TAB 3: NOTIFICATIONS */}
          {activeTab === 'notifications' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-7 bg-white border border-slate-200/80 rounded-2xl p-6 sm:p-7 w-full shadow-xs">
                <div className="flex flex-wrap justify-between items-center gap-3 pb-4 mb-5 border-b border-slate-100">
                  <div>
                    <h2 className="text-xl font-bold text-slate-900">Уведомления</h2>
                    <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                      События по бронированиям и сообщения от менеджеров ({notifications.length})
                    </p>
                  </div>
                  {unreadCount > 0 && (
                    <button
                      onClick={handleMarkAllNotificationsRead}
                      className="text-xs font-semibold text-blue-600 hover:text-blue-700 bg-blue-50 hover:bg-blue-100 px-3.5 py-2 rounded-xl transition cursor-pointer"
                    >
                      Отметить все прочитанными
                    </button>
                  )}
                </div>

                {notifications.length === 0 ? (
                  <div className="py-12 text-center border border-dashed border-slate-200 rounded-xl bg-slate-50/50">
                    <p className="text-slate-500 text-sm">Уведомления отсутствуют.</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {notifications.map((n) => (
                      <div
                        key={n.id}
                        onClick={() => handleOpenNotification(n)}
                        className={`p-4 rounded-xl border flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3 cursor-pointer transition ${n.isRead
                          ? 'bg-slate-50/70 border-slate-200/70 hover:bg-slate-100/70'
                          : 'bg-blue-50/60 border-blue-200 hover:bg-blue-50'
                          }`}
                      >
                        <div className="flex items-start gap-3">
                          <span
                            className={`mt-1.5 w-2 h-2 rounded-full shrink-0 ${n.isRead ? 'bg-slate-300' : 'bg-blue-600'
                              }`}
                          />
                          <div>
                            <div className="flex flex-wrap items-center gap-1.5 mb-1">
                              {n.senderName && n.senderRole !== 'SYSTEM' && (
                                <span className="text-xs font-semibold text-slate-900">
                                  {n.senderName}
                                </span>
                              )}
                              {n.reservationId && (
                                <span className="px-2 py-0.5 rounded bg-white border border-slate-200 text-[10px] font-medium text-slate-600">
                                  Заявка #{n.reservationId}
                                </span>
                              )}
                              {n.tourTitle && (
                                <span className="px-2 py-0.5 rounded bg-white border border-slate-200 text-[10px] font-medium text-slate-600">
                                  Тур: {n.tourTitle}
                                </span>
                              )}
                            </div>
                            <p className="text-sm text-slate-800 font-medium">{n.message}</p>
                            <span className="text-xs text-slate-400 mt-1 block">
                              {n.createdAt?.replace('T', ' ').substring(0, 16)}
                            </span>
                          </div>
                        </div>
                        <span className="text-xs font-medium text-blue-600 shrink-0">
                          {n.senderId && n.senderRole !== 'SYSTEM' ? 'Открыть диалог →' : n.reservationId ? 'Открыть заявку →' : ''}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Conversation with Manager via Notifications */}
              <div className="lg:col-span-5 bg-white border border-slate-200/80 rounded-2xl p-6 shadow-xs space-y-4">
                <div>
                  <h3 className="text-base font-bold text-slate-900">Переписка с менеджером</h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Сообщения и ответы доставляются через систему уведомлений
                  </p>
                </div>

                {!hasManagerMessage ? (
                  <div className="p-4 rounded-xl bg-slate-50 border border-dashed border-slate-200 text-xs text-slate-500 leading-relaxed">
                    Ответ станет доступен после того, как сотрудник агентства направит вам первое сообщение.
                  </div>
                ) : (
                  <>
                    <div className="max-h-72 overflow-y-auto space-y-2.5 pr-1">
                      {conversation.map((m) => {
                        const isMine = m.senderRole === 'CLIENT';
                        return (
                          <div
                            key={m.id}
                            className={`p-3 rounded-xl border text-xs ${isMine
                              ? 'bg-blue-50/70 border-blue-200/80 ml-5'
                              : 'bg-slate-50 border-slate-200/80 mr-5'
                              }`}
                          >
                            <div className="flex items-center justify-between gap-2 mb-1">
                              <span className="font-semibold text-slate-900">
                                {isMine ? 'Вы' : m.senderName}
                              </span>
                              <span className="text-[10px] text-slate-400">
                                {m.createdAt ? m.createdAt.replace('T', ' ').slice(0, 16) : ''}
                              </span>
                            </div>
                            <p className="text-slate-700 whitespace-pre-wrap leading-relaxed">
                              {m.message}
                            </p>
                            {(m.reservationId || m.tourTitle) && (
                              <div className="flex flex-wrap gap-1.5 mt-2">
                                {m.reservationId && (
                                  <span className="px-2 py-0.5 rounded bg-white border border-slate-200 text-[10px] text-slate-600">
                                    Заявка #{m.reservationId}
                                  </span>
                                )}
                                {m.tourTitle && (
                                  <span className="px-2 py-0.5 rounded bg-white border border-slate-200 text-[10px] text-slate-600">
                                    Тур: {m.tourTitle}
                                  </span>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>

                    {replyError && (
                      <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs">
                        {replyError}
                      </div>
                    )}

                    <form
                      onSubmit={handleSendClientReply}
                      className="space-y-2.5 bg-slate-50 p-3.5 rounded-xl border border-slate-200/80"
                    >
                      {reservations.length > 0 && (
                        <select
                          value={replyContextResId}
                          onChange={(e) => setReplyContextResId(e.target.value)}
                          className="w-full border border-slate-200 rounded-lg px-2.5 py-2 text-xs bg-white text-slate-700 outline-none focus:border-blue-500"
                        >
                          <option value="">По текущему диалогу (автоконтекст)</option>
                          {reservations.map((r) => (
                            <option key={`reply-res-${r.id}`} value={r.id}>
                              Заявка #{r.id} — {r.tourTitle || r.tour?.title || 'Тур'}
                            </option>
                          ))}
                        </select>
                      )}
                      <textarea
                        rows="3"
                        required
                        placeholder="Напишите ответ менеджеру..."
                        value={replyText}
                        onChange={(e) => setReplyText(e.target.value)}
                        className="w-full border border-slate-200 rounded-lg p-2.5 text-xs bg-white text-slate-900 outline-none focus:border-blue-500"
                      />
                      <button
                        type="submit"
                        disabled={sendingReply}
                        className="w-full bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-xs font-semibold py-2 rounded-xl transition cursor-pointer"
                      >
                        {sendingReply ? 'Отправка...' : 'Отправить ответ'}
                      </button>
                    </form>
                  </>
                )}
              </div>
            </div>
          )}

          {/* TAB 5: PROFILE */}
          {activeTab === 'profile' && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 w-full max-w-5xl mx-auto">
              {/* Avatar / Summary Card */}
              <div className="bg-white border border-slate-200/80 rounded-2xl p-6 sm:p-8 shadow-xs flex flex-col items-center text-center">
                <div className="w-24 h-24 rounded-full bg-gradient-to-br from-blue-600 to-sky-500 text-white text-2xl font-bold flex items-center justify-center shadow-sm mb-4">
                  {userInitials}
                </div>
                <h3 className="text-lg font-bold text-slate-900">
                  {profile.firstName} {profile.lastName}
                </h3>
                <p className="text-sm text-slate-500 mt-0.5">{profile.email}</p>
                {profile.phone && (
                  <p className="text-xs font-medium text-slate-600 mt-2 bg-slate-100 px-3 py-1 rounded-full">
                    {profile.phone}
                  </p>
                )}
              </div>

              {/* Profile Edit Form */}
              <div className="lg:col-span-2 bg-white border border-slate-200/80 rounded-2xl p-6 sm:p-8 shadow-xs">
                <h2 className="text-xl font-bold text-slate-900 mb-1">Настройки профиля</h2>
                <p className="text-sm text-slate-500 mb-6">Личные данные для оформления туров</p>

                {profileFeedback.text && (
                  <div
                    className={`mb-5 p-3.5 rounded-xl border text-sm ${profileFeedback.type === 'success'
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                      : 'bg-rose-50 border-rose-200 text-rose-700'
                      }`}
                  >
                    {profileFeedback.text}
                  </div>
                )}

                <form onSubmit={handleSaveProfile} className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                      Email / Учетная запись
                    </label>
                    <input
                      type="email"
                      required
                      value={profile.email}
                      onChange={(e) => setProfile({ ...profile, email: e.target.value })}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition"
                      placeholder="name@example.com"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1.5">Имя</label>
                      <input
                        type="text"
                        value={profile.firstName}
                        onChange={(e) => setProfile({ ...profile, firstName: e.target.value })}
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                        Фамилия
                      </label>
                      <input
                        type="text"
                        value={profile.lastName}
                        onChange={(e) => setProfile({ ...profile, lastName: e.target.value })}
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                      Контактный телефон
                    </label>
                    <input
                      type="text"
                      value={profile.phone}
                      onChange={(e) => setProfile({ ...profile, phone: e.target.value })}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition"
                      placeholder="+375 29 000-00-00"
                    />
                  </div>
                  <div className="pt-2 flex justify-end">
                    <button
                      type="submit"
                      disabled={savingProfile}
                      className="w-full sm:w-auto px-6 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-semibold py-2.5 rounded-xl text-sm shadow-xs transition cursor-pointer"
                    >
                      {savingProfile ? 'Сохранение...' : 'Сохранить изменения'}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* MODAL 1: TOUR DETAILS & BOOKING */}
      {selectedTourForDetails && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-slate-900/45 backdrop-blur-xs"
            onClick={() => setSelectedTourForDetails(null)}
          ></div>
          <div className="relative bg-white border border-slate-200 rounded-2xl max-w-4xl w-full max-h-[90vh] flex flex-col overflow-hidden shadow-2xl z-10 text-slate-900">
            <div className="sticky top-0 bg-white z-10 px-6 py-4 border-b border-slate-100 flex justify-between items-center gap-3">
              <div>
                <h3 className="text-lg sm:text-xl font-bold tracking-tight text-slate-900">
                  {selectedTourForDetails.title}
                </h3>
                <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                  {selectedTourForDetails.destination} · {selectedTourForDetails.startDate} —{' '}
                  {selectedTourForDetails.endDate}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedTourForDetails(null)}
                className="w-8 h-8 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 flex items-center justify-center font-bold text-sm transition cursor-pointer shrink-0"
                aria-label="Закрыть окно"
              >
                ✕
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-5">
              <div className="bg-slate-50 p-4 sm:p-5 rounded-2xl border border-slate-200/80 space-y-4">
                {(() => {
                  const photosList =
                    selectedTourForDetails.photos && selectedTourForDetails.photos.length > 0
                      ? selectedTourForDetails.photos
                      : selectedTourForDetails.imageUrl
                        ? [selectedTourForDetails.imageUrl]
                        : [];
                  const currentImg = photosList[modalPhotoIndex] || '';

                  return (
                    <div className="relative h-56 sm:h-64 w-full rounded-xl overflow-hidden bg-slate-100 flex items-center justify-center">
                      {currentImg ? (
                        <img
                          src={currentImg}
                          alt={selectedTourForDetails.title}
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

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs text-slate-700 bg-white p-4 rounded-xl border border-slate-200/80">
                  <div>
                    <span className="text-slate-400 block mb-0.5">Отель</span>
                    <p className="font-semibold text-slate-900">
                      {selectedTourForDetails.hotel?.name || 'Отель'} (
                      {selectedTourForDetails.hotel?.stars ? `${selectedTourForDetails.hotel.stars}★` : '4★'})
                    </p>
                  </div>
                  <div>
                    <span className="text-slate-400 block mb-0.5">Город и страна</span>
                    <p className="font-semibold text-slate-900">
                      {selectedTourForDetails.hotel?.city || 'Не указан'}
                      {selectedTourForDetails.hotel?.country ? `, ${selectedTourForDetails.hotel.country}` : ''}
                    </p>
                  </div>
                  <div>
                    <span className="text-slate-400 block mb-0.5">Тип питания</span>
                    <p className="font-semibold text-slate-900">
                      {selectedTourForDetails.mealType?.name ||
                        selectedTourForDetails.mealType?.code ||
                        selectedTourForDetails.mealType ||
                        'Не указано'}
                    </p>
                  </div>
                  <div>
                    <span className="text-slate-400 block mb-0.5">Транспорт</span>
                    <p className="font-semibold text-slate-900">
                      {selectedTourForDetails.transportType?.name ||
                        selectedTourForDetails.transportType?.code ||
                        selectedTourForDetails.transportType ||
                        'Не указан'}
                    </p>
                  </div>
                  <div>
                    <span className="text-slate-400 block mb-0.5">Визовый режим</span>
                    <p className="font-semibold text-slate-900">
                      {selectedTourForDetails.visaRequired ? 'Требуется виза' : 'Без визы'}
                    </p>
                  </div>
                  <div>
                    <span className="text-slate-400 block mb-0.5">Свободно мест</span>
                    <p className="font-semibold text-emerald-700">
                      {selectedTourForDetails.availableSeats ?? 15} / {selectedTourForDetails.totalSeats ?? 15}
                    </p>
                  </div>
                </div>

                {selectedTourForDetails.description && (
                  <div className="bg-white p-4 rounded-xl border border-slate-200/80">
                    <h4 className="font-semibold text-[11px] text-slate-400 uppercase tracking-wider mb-1">
                      Описание программы
                    </h4>
                    <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                      {selectedTourForDetails.description}
                    </p>
                  </div>
                )}
              </div>

              <div className="border-t border-slate-100 pt-4">
                <h4 className="font-bold text-sm text-slate-900 mb-3">Список туристов</h4>

                {bookingTourists.length > 0 && (
                  <div className="space-y-2 mb-4">
                    {bookingTourists.map((t) => (
                      <div
                        key={t.id}
                        className="bg-slate-50 p-3 rounded-xl border border-slate-200/80 flex justify-between items-center text-sm"
                      >
                        <div>
                          <span className="font-semibold text-slate-900 block">{t.fullName}</span>
                          <span className="text-xs text-slate-500 block">
                            Паспорт: {t.passportNumber} · Дата рождения: {t.birthDate}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setBookingTourists(bookingTourists.filter((item) => item.id !== t.id))
                          }
                          className="text-rose-600 hover:underline text-xs font-semibold cursor-pointer"
                        >
                          Удалить
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {formError && (
                  <div className="bg-rose-50 border border-rose-200 text-rose-700 p-3 rounded-xl text-xs mb-3">
                    {formError}
                  </div>
                )}

                <form
                  onSubmit={handleAddBookingTourist}
                  className="bg-slate-50 p-4 rounded-xl border border-slate-200/80 space-y-3"
                >
                  <p className="text-xs font-semibold text-slate-600 uppercase tracking-wider">
                    Добавление туриста
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <input
                      type="text"
                      placeholder="ФИО туриста *"
                      required
                      value={tempTourist.fullName}
                      onChange={(e) => setTempTourist({ ...tempTourist, fullName: e.target.value })}
                      className="w-full bg-white border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-slate-900 focus:outline-none focus:border-blue-500"
                    />
                    <input
                      type="text"
                      placeholder="Паспорт AB1234567 *"
                      required
                      value={tempTourist.passportNumber}
                      onChange={(e) =>
                        setTempTourist({
                          ...tempTourist,
                          passportNumber: e.target.value.toUpperCase(),
                        })
                      }
                      className="w-full bg-white border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-slate-900 focus:outline-none focus:border-blue-500 uppercase"
                    />
                    <input
                      type="date"
                      required
                      max={todayDateStr}
                      value={tempTourist.birthDate}
                      onChange={(e) => setTempTourist({ ...tempTourist, birthDate: e.target.value })}
                      className="w-full bg-white border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-slate-700 focus:outline-none focus:border-blue-500"
                    />
                  </div>
                  <button
                    type="submit"
                    className="bg-slate-900 hover:bg-slate-800 text-white font-semibold py-2 px-4 rounded-xl text-xs transition cursor-pointer"
                  >
                    + Добавить туриста в список
                  </button>
                </form>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-4 border-t border-slate-100">
                <div>
                  <p className="text-xs text-slate-500">
                    Туристов:{' '}
                    <span className="font-bold text-slate-900">{Math.max(1, bookingTourists.length)}</span>
                  </p>
                  <p className="text-base font-bold text-slate-900">
                    Итоговая стоимость:{' '}
                    {(
                      Number(selectedTourForDetails.price || 0) * Math.max(1, bookingTourists.length)
                    ).toLocaleString()}{' '}
                    BYN
                  </p>
                </div>
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setSelectedTourForDetails(null)}
                    className="bg-slate-100 hover:bg-slate-200 text-slate-700 px-5 py-2.5 rounded-xl font-semibold text-xs sm:text-sm transition cursor-pointer"
                  >
                    Отмена
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirmReservation}
                    disabled={bookingTourists.length === 0 || submittingBooking}
                    className={`px-6 py-2.5 rounded-xl font-semibold text-xs sm:text-sm transition shadow-xs ${bookingTourists.length > 0 && !submittingBooking
                      ? 'bg-blue-600 hover:bg-blue-700 text-white cursor-pointer'
                      : 'bg-slate-200 text-slate-400 cursor-not-allowed'
                      }`}
                  >
                    {submittingBooking ? 'Оформление...' : 'Подтвердить бронирование'}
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
