import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import EmployeeOverview from '../components/employee/EmployeeOverview';
import EmployeeReports from '../components/employee/EmployeeReports';
import TourSelectionPicker from '../components/TourSelectionPicker';
import { StatusBadge } from '../components/ui/StatusBadge';
import SideDetailPanel from '../components/ui/SideDetailPanel';
import StaffTourCard from '../components/ui/StaffTourCard';
import PaymentControlSection from '../components/shared/PaymentControlSection';
import BookingDocumentsBlock from '../components/shared/BookingDocumentsBlock';
import { userApi } from '../api/userApi';
import { tourApi } from '../api/tourApi';
import { reservationApi } from '../api/reservationApi';
import { paymentApi } from '../api/paymentApi';
import { referenceApi } from '../api/referenceApi';
import { hotelApi } from '../api/hotelApi';
import { generateTemporaryPassword } from '../utils/temporaryPassword';

const API_BASE = `${import.meta.env.VITE_API_URL || ''}/api`;
const SIDEBAR_TRAVEL_IMAGE =
  'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=700&q=80';

export default function EmployeeDashboard() {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('home');
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [sidebarImgError, setSidebarImgError] = useState(false);
  const [globalSearch, setGlobalSearch] = useState('');
  const [showNotifPopover, setShowNotifPopover] = useState(false);
  const [dashboardLoading, setDashboardLoading] = useState(true);
  const [dashboardError, setDashboardError] = useState('');

  // Данные сотрудника
  const [profile, setProfile] = useState({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    role: localStorage.getItem('role') || 'EMPLOYEE'
  });
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileFeedback, setProfileFeedback] = useState({ type: '', text: '' });

  // Уведомления
  const [notifications, setNotifications] = useState([]);

  // Модальные управления
  const [showAddClientModal, setShowAddClientModal] = useState(false);
  const [editingClient, setEditingClient] = useState(null);

  const [showAddTourModal, setShowAddTourModal] = useState(false);
  const [editingTour, setEditingTour] = useState(null);

  // Кастомные модалки
  const [deleteConfirmModal, setDeleteConfirmModal] = useState({ show: false, type: null, id: null, name: '', callback: null });
  const [notificationModal, setNotificationModal] = useState({ show: false, title: '', message: '' });
  const [paymentModalRequest, setPaymentModalRequest] = useState(null);

  // Просмотр детальной информации по заявке и клиенту
  const [selectedApplicationDetails, setSelectedApplicationDetails] = useState(null);
  const [rejectReason, setRejectReason] = useState('');
  const [showRejectInput, setShowRejectInput] = useState(false);
  const [selectedClientDetails, setSelectedClientDetails] = useState(null);
  const [clientDetailTab, setClientDetailTab] = useState('bookings');

  // Переписка с клиентом через систему уведомлений
  const [clientConversation, setClientConversation] = useState([]);
  const [loadingConversation, setLoadingConversation] = useState(false);
  const [clientMsgText, setClientMsgText] = useState('');
  const [clientMsgContext, setClientMsgContext] = useState('');
  const [sendingClientMsg, setSendingClientMsg] = useState(false);
  const [clientMsgError, setClientMsgError] = useState('');
  const [showBookingMessageStep, setShowBookingMessageStep] = useState(false);

  // Множественный выбор туров и переписка с коллегами
  const [selectedTourIds, setSelectedTourIds] = useState([]);
  const [staffUsers, setStaffUsers] = useState([]);
  const [selectedPeerUserId, setSelectedPeerUserId] = useState('');
  const [peerConversation, setPeerConversation] = useState([]);
  const [loadingPeerConv, setLoadingPeerConv] = useState(false);
  const [peerMsgText, setPeerMsgText] = useState('');
  const [sendingPeerMsg, setSendingPeerMsg] = useState(false);
  const [peerMsgError, setPeerMsgError] = useState('');

  // Просмотр списка участников тура
  const [selectedTourParticipants, setSelectedTourParticipants] = useState(null);
  const [editingParticipant, setEditingParticipant] = useState(null);
  const [participantForm, setParticipantForm] = useState({ firstName: '', lastName: '', passportNumber: '', birthDate: '' });

  // Галереи фото
  const [tourPhotoIndices, setTourPhotoIndices] = useState({});
  const [modalPhotoIndex, setModalPhotoIndex] = useState(0);

  // Формы
  const [clientForm, setClientForm] = useState({ firstName: '', lastName: '', email: '', phone: '' });
  const [clientSearch, setClientSearch] = useState('');

  // Фильтры заявок
  const [appFilters, setAppFilters] = useState({ client: '', tour: '', date: '', price: '', status: '' });

  // Фильтры туров (расширенные)
  const [tourSearch, setTourSearch] = useState('');
  const [showTourFilterModal, setShowTourFilterModal] = useState(false);
  const [tourFilters, setTourFilters] = useState({
    destination: '',
    minPrice: '',
    maxPrice: '',
    visaRequired: '',
    minSeats: '',
    startDate: '',
    endDate: '',
    maxStartDate: '',
    hotelStars: '',
    mealType: '',
    transportType: ''
  });

  // Форма тура
  const [tourForm, setTourForm] = useState({
    title: '',
    destination: '',
    price: '',
    startDate: '',
    endDate: '',
    totalSeats: 15,
    availableSeats: 15,
    visaRequired: false,
    isActive: true,
    description: '',
    hotel: { name: '', stars: 4, city: '', country: '' },
    mealType: 'BB',
    transportType: 'FLIGHT',
    photos: []
  });

  // Список клиентов из БД
  const [clients, setClients] = useState([]);

  // Список туров из БД
  const [tours, setTours] = useState([]);

  // Список участников по турам
  const [tourParticipantsMap, setTourParticipantsMap] = useState({});

  // Входящие заявки и платежи из БД
  const [applications, setApplications] = useState([]);
  const [payments, setPayments] = useState([]);

  // Бронирование тура
  const [selectedClientForBooking, setSelectedClientForBooking] = useState(null);
  const [selectedTour, setSelectedTour] = useState(null);
  const [bookingTourists, setBookingTourists] = useState([]);
  const [tempTourist, setTempTourist] = useState({ firstName: '', lastName: '', passportNumber: '', birthDate: '' });
  const [bookingError, setBookingError] = useState('');
  const [mealTypes, setMealTypes] = useState([]);
  const [transportTypes, setTransportTypes] = useState([]);
  const [hotels, setHotels] = useState([]);

  // Определение функции loadTourParticipants в единичном экземпляре
  const loadTourParticipants = (toursList, currentApplications) => {
    const newMap = {};
    for (const tour of toursList) {
      const tourApps = currentApplications.filter(a => a.tourId === tour.id && a.status !== 'CANCELLED');

      let allTourists = [];
      for (const app of tourApps) {
        if (app.tourists && Array.isArray(app.tourists)) {
          const touristsWithPhone = app.tourists.map(t => ({
            ...t,
            reservationId: app.id,
            clientPhone: app.clientPhone
          }));
          allTourists.push(...touristsWithPhone);
        }
      }
      newMap[tour.id] = allTourists;
    }
    setTourParticipantsMap(newMap);
  };

  const fetchAllData = async () => {
    setDashboardLoading(true);
    setDashboardError('');

    try {
      const [
        toursResult,
        resResult,
        clientsResult,
        allUsersResult,
        mealsResult,
        transportResult,
        hotelsResult,
        paymentsResult,
        notificationsResult,
      ] = await Promise.allSettled([
        tourApi.getAllTours(),
        reservationApi.getAllReservations(),
        userApi.getActiveClients(),
        userApi.getAllUsers(),
        referenceApi.getMealTypes(),
        referenceApi.getTransportTypes(),
        hotelApi.getAllHotels(),
        paymentApi.getAllPayments(),
        referenceApi.getMyNotifications(),
      ]);

      const fetchedTours =
        toursResult.status === 'fulfilled' && Array.isArray(toursResult.value)
          ? [...toursResult.value].sort((a, b) => b.id - a.id)
          : [];
      if (toursResult.status === 'fulfilled') {
        setTours(fetchedTours);
      }

      if (resResult.status === 'fulfilled' && Array.isArray(resResult.value)) {
        const mappedApps = resResult.value.map((app) => {
          const firstName = app.clientFirstName ?? app.client?.firstName ?? '';
          const lastName = app.clientLastName ?? app.client?.lastName ?? '';
          const embeddedTourists = Array.isArray(app.tourists)
            ? app.tourists.map((t) => ({ ...t, reservationId: app.id }))
            : [];
          return {
            id: app.id,
            tourId: app.tourId ?? app.tour?.id,
            clientId: app.clientId ?? app.client?.id,
            clientName: (firstName || lastName) ? `${firstName} ${lastName}`.trim() : 'Клиент',
            clientEmail: app.clientEmail ?? app.client?.email ?? '',
            clientPhone: app.clientPhone ?? app.client?.phone ?? '',
            tourTitle: app.tourTitle ?? app.tour?.title ?? 'Тур',
            status: app.status,
            date: app.createdAt ? app.createdAt.substring(0, 10) : '',
            createdAt: app.createdAt || '',
            totalPrice: `${app.totalPrice} BYN`,
            rawPrice: app.totalPrice,
            tourists: embeddedTourists,
          };
        });
        mappedApps.sort((a, b) => b.id - a.id);
        setApplications(mappedApps);

        if (fetchedTours.length > 0) {
          loadTourParticipants(fetchedTours, mappedApps);
        }
      }

      if (clientsResult.status === 'fulfilled') {
        setClients(Array.isArray(clientsResult.value) ? clientsResult.value : []);
      }
      if (allUsersResult.status === 'fulfilled' && Array.isArray(allUsersResult.value)) {
        const myId = Number(localStorage.getItem('userId'));
        setStaffUsers(
          allUsersResult.value.filter(
            (u) =>
              u.isActive !== false &&
              u.id !== myId &&
              (u.role === 'EMPLOYEE' || u.role === 'ADMIN')
          )
        );
      }
      if (mealsResult.status === 'fulfilled' && Array.isArray(mealsResult.value)) {
        setMealTypes(mealsResult.value);
      }
      if (transportResult.status === 'fulfilled' && Array.isArray(transportResult.value)) {
        setTransportTypes(transportResult.value);
      }
      if (hotelsResult.status === 'fulfilled' && Array.isArray(hotelsResult.value)) {
        setHotels(hotelsResult.value);
      }
      if (paymentsResult.status === 'fulfilled' && Array.isArray(paymentsResult.value)) {
        setPayments(paymentsResult.value);
      }
      if (notificationsResult.status === 'fulfilled' && Array.isArray(notificationsResult.value)) {
        setNotifications(notificationsResult.value);
      }

      if (toursResult.status === 'rejected' && resResult.status === 'rejected') {
        setDashboardError('Не удалось загрузить данные панели сотрудника. Проверьте соединение с сервером.');
      }
    } catch (e) {
      console.error('Ошибка при загрузке данных с бэкенда:', e);
      setDashboardError(e?.message || 'Ошибка при загрузке данных с сервера');
    } finally {
      setDashboardLoading(false);
    }
  };

  // --- ЗАГРУЗКА ДАННЫХ ИЗ БАЗЫ ДАННЫХ ПРИ СТАРТЕ ---
  useEffect(() => {
    const token = localStorage.getItem('token');
    const userId = localStorage.getItem('userId');

    if (!token || !userId) {
      navigate('/login');
      return;
    }

    const fetchUserProfile = async () => {
      try {
        const userData = await userApi.getMe();
        if (userData) {
          setProfile({
            firstName: userData.firstName || '',
            lastName: userData.lastName || '',
            email: userData.email || '',
            phone: userData.phone || '',
            role: userData.role || localStorage.getItem('role') || 'EMPLOYEE'
          });
        }
      } catch (e) {
        console.error('Ошибка загрузки профиля сотрудника', e);
      }
    };

    fetchUserProfile();
    fetchAllData();
  }, [navigate]);

  const handleLogout = () => {
    localStorage.clear();
    navigate('/login');
  };

  const showNotify = (title, message) => {
    setNotificationModal({ show: true, title, message });
  };

  const handleProfileSave = async (e) => {
    e.preventDefault();
    const userId = localStorage.getItem('userId');
    setProfileFeedback({ type: '', text: '' });

    if (!userId) {
      setProfileFeedback({ type: 'error', text: 'Не найден ID пользователя' });
      return;
    }

    const trimmedEmail = profile.email.trim();
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setProfileFeedback({ type: 'error', text: 'Введите корректный адрес электронной почты' });
      return;
    }

    setSavingProfile(true);
    try {
      const payload = {
        firstName: profile.firstName.trim(),
        lastName: profile.lastName.trim(),
        email: trimmedEmail,
        phone: profile.phone.trim()
      };

      const updatedUser = await userApi.updateMe(payload);
      if (updatedUser?.token) {
        localStorage.setItem('token', updatedUser.token);
      }
      const { token: _ignoredToken, ...userFields } = updatedUser || {};
      setProfile({
        firstName: userFields.firstName ?? payload.firstName,
        lastName: userFields.lastName ?? payload.lastName,
        email: userFields.email ?? payload.email,
        phone: userFields.phone ?? payload.phone,
        role: userFields.role || profile.role
      });

      const savedUser = JSON.parse(localStorage.getItem('user') || '{}');
      localStorage.setItem('user', JSON.stringify({ ...savedUser, ...userFields, ...payload }));
      setProfileFeedback({ type: 'success', text: 'Данные профиля успешно сохранены.' });
    } catch (err) {
      setProfileFeedback({
        type: 'error',
        text: err?.message || 'Не удалось сохранить изменения профиля'
      });
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSaveClient = async (e) => {
    e.preventDefault();
    const token = localStorage.getItem('token');
    const headers = { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' };

    try {
      if (editingClient) {
        const res = await fetch(`${API_BASE}/users/${editingClient.id}`, {
          method: 'PUT',
          headers,
          body: JSON.stringify(clientForm)
        });
        if (res.ok) {
          showNotify('Успешно', 'Данные клиента изменены.');
          setEditingClient(null);
          fetchAllData();
        } else {
          showNotify('Ошибка', 'Не удалось обновить клиента');
        }
      } else {
        const temporaryPassword = generateTemporaryPassword();
        const res = await fetch(`${API_BASE}/users`, {
          method: 'POST',
          headers,
          body: JSON.stringify({ ...clientForm, role: 'CLIENT', password: temporaryPassword })
        });
        if (res.ok) {
          showNotify('Клиент создан', `Клиент добавлен. Временный пароль: ${temporaryPassword}. Передайте его клиенту лично.`);
          setShowAddClientModal(false);
          fetchAllData();
        } else {
          const err = await res.json();
          showNotify('Ошибка', err.error || 'Не удалось добавить клиента');
        }
      }
      setClientForm({ firstName: '', lastName: '', email: '', phone: '' });
    } catch (e) {
      showNotify('Ошибка', 'Ошибка соединения с сервером');
    }
  };

  const handleMultiplePhotoUpload = (e) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    const photoUrls = [];
    let loadedCount = 0;

    files.forEach(file => {
      const reader = new FileReader();
      reader.onload = (uploadEvent) => {
        const result = uploadEvent.target?.result;
        if (typeof result === 'string') {
          photoUrls.push(result);
        }
        loadedCount++;
        if (loadedCount === files.length && photoUrls.length > 0) {
          setTourForm(prev => ({ ...prev, photos: [...prev.photos, ...photoUrls] }));
        }
      };
      reader.readAsDataURL(file);
    });
  };

  const handleSaveTour = async (e) => {
    e.preventDefault();
    if (tourForm.startDate && tourForm.endDate && tourForm.endDate < tourForm.startDate) {
      showNotify('Ошибка', 'Дата окончания не может быть раньше даты начала.');
      return;
    }

    const token = localStorage.getItem('token');
    const headers = { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' };

    try {
      const url = editingTour ? `${API_BASE}/tours/${editingTour.id}` : `${API_BASE}/tours`;
      const method = editingTour ? 'PUT' : 'POST';

      let calculatedAvailableSeats = Number(tourForm.availableSeats);
      if (editingTour) {
        const bookedCount = editingTour.totalSeats - editingTour.availableSeats;
        calculatedAvailableSeats = Math.max(0, Number(tourForm.totalSeats) - bookedCount);
      } else {
        calculatedAvailableSeats = Number(tourForm.totalSeats);
      }

      const mealCode = typeof tourForm.mealType === 'object' ? tourForm.mealType?.code : tourForm.mealType;
      const transportCode = typeof tourForm.transportType === 'object' ? tourForm.transportType?.code : tourForm.transportType;
      const matchedMeal = mealTypes.find(m => m.id === tourForm.mealType?.id || m.code === mealCode);
      const matchedTransport = transportTypes.find(t => t.id === tourForm.transportType?.id || t.code === transportCode);
      const matchedHotel = tourForm.hotel?.id
        ? hotels.find(h => h.id === Number(tourForm.hotel.id))
        : hotels.find(h => h.name?.toLowerCase() === tourForm.hotel?.name?.trim().toLowerCase());

      const payload = {
        title: tourForm.title,
        description: tourForm.description,
        destination: tourForm.destination,
        price: Number(tourForm.price),
        startDate: tourForm.startDate,
        endDate: tourForm.endDate,
        totalSeats: Number(tourForm.totalSeats),
        visaRequired: Boolean(tourForm.visaRequired),
        isActive: tourForm.isActive !== false,
        photos: tourForm.photos || [],
        hotelId: matchedHotel?.id || null,
        mealTypeId: matchedMeal?.id || null,
        transportTypeId: matchedTransport?.id || null,
      };

      const res = await fetch(url, {
        method,
        headers,
        body: JSON.stringify(payload)
      });

      if (res.ok) {
        showNotify('Успешно', editingTour ? 'Тур обновлен.' : 'Тур создан.');
        setShowAddTourModal(false);
        setEditingTour(null);
        resetTourForm();
        fetchAllData();
      } else {
        const errData = await res.json().catch(() => ({}));
        showNotify('Ошибка', errData.error || 'Не удалось сохранить тур в базу данных');
      }
    } catch (e) {
      showNotify('Ошибка', 'Ошибка соединения с сервером');
    }
  };

  const resetTourForm = () => {
    setTourForm({
      title: '',
      destination: '',
      price: '',
      startDate: '',
      endDate: '',
      totalSeats: 15,
      availableSeats: 15,
      visaRequired: false,
      isActive: true,
      description: '',
      hotel: { name: '', stars: 4, city: '', country: '' },
      mealType: 'BB',
      transportType: 'FLIGHT',
      photos: []
    });
  };

  const deleteWithCheck = async (url) => {
    const token = localStorage.getItem('token');
    const res = await fetch(url, {
      method: 'DELETE',
      headers: { 'Authorization': `Bearer ${token}` }
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.message || err.error || 'Не удалось выполнить удаление');
    }
  };

  const confirmDelete = async () => {
    const customSuccess = deleteConfirmModal.successMessage || 'Запись успешно удалена из базы данных.';
    try {
      if (deleteConfirmModal.callback) {
        await deleteConfirmModal.callback();
      }

      setDeleteConfirmModal({
        show: false,
        type: null,
        id: null,
        name: '',
        callback: null
      });

      await fetchAllData();
      showNotify('Успешно', customSuccess);
    } catch (error) {
      setDeleteConfirmModal({
        show: false,
        type: null,
        id: null,
        name: '',
        callback: null
      });
      showNotify('Ошибка', error.message || 'Не удалось выполнить действие');
    }
  };

  const handleEditParticipant = (t) => {
    setEditingParticipant(t);
    const parts = (t.fullName || '').split(' ');
    setParticipantForm({
      firstName: parts[0] || '',
      lastName: parts.slice(1).join(' ') || '',
      passportNumber: t.passportNumber || '',
      birthDate: t.birthDate || ''
    });
  };

  const handleSaveParticipant = async (e) => {
    e.preventDefault();
    if (!editingParticipant) return;

    const token = localStorage.getItem('token');
    try {
      const res = await fetch(`${API_BASE}/reservations/${editingParticipant.reservationId || 0}/tourists/${editingParticipant.id}`, {
        method: 'PUT',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(participantForm)
      });

      if (res.ok) {
        showNotify('Успешно', 'Данные туриста обновлены.');
        setEditingParticipant(null);
        fetchAllData();
      } else {
        showNotify('Ошибка', 'Не удалось обновить данные туриста.');
      }
    } catch (err) {
      showNotify('Ошибка', 'Ошибка соединения с сервером');
    }
  };

  const handleDeleteParticipant = (participant) => {
    setDeleteConfirmModal({
      show: true,
      type: 'participant',
      id: participant.id,
      name: participant.fullName,
      callback: async () => {
        const token = localStorage.getItem('token');
        const res = await fetch(`${API_BASE}/reservations/${participant.reservationId || 0}/tourists/${participant.id}`, {
          method: 'DELETE',
          headers: { 'Authorization': `Bearer ${token}` }
        });

        if (res.ok) {
          showNotify('Успешно', 'Турист удален из тура.');
          fetchAllData();
        } else {
          showNotify('Ошибка', 'Не удалось удалить туриста.');
        }
      }
    });
  };

  const handlePrevPhoto = (tourId, photosLength) => {
    setTourPhotoIndices(prev => ({
      ...prev,
      [tourId]: ((prev[tourId] || 0) - 1 + photosLength) % photosLength
    }));
  };

  const handleNextPhoto = (tourId, photosLength) => {
    setTourPhotoIndices(prev => ({
      ...prev,
      [tourId]: ((prev[tourId] || 0) + 1) % photosLength
    }));
  };

  const handleSelectTourForBooking = (tour) => {
    if (tour.availableSeats <= 0) {
      showNotify('Мест нет', 'На данный тур свободные места закончились.');
      return;
    }
    setSelectedTour(tour);
    setModalPhotoIndex(0);
    setBookingTourists([]);
    setTempTourist({ firstName: '', lastName: '', passportNumber: '', birthDate: '' });
    setBookingError('');
  };

  const handleAddTourist = () => {
    setBookingError('');
    if (!tempTourist.firstName.trim() || !tempTourist.lastName.trim() || !tempTourist.passportNumber.trim() || !tempTourist.birthDate) {
      setBookingError('Заполните все данные туриста (Имя, Фамилию, Паспорт, Дату рождения)');
      return;
    }

    const passportRegex = /^[A-Z]{2}\d{7}$/;
    const cleanPassport = tempTourist.passportNumber.trim().toUpperCase();
    if (!passportRegex.test(cleanPassport)) {
      setBookingError('Неверный формат паспорта (2 заглавные латинские буквы и 7 цифр, например AB1234567)');
      return;
    }

    if (bookingTourists.length >= selectedTour.availableSeats) {
      setBookingError(`Превышено количество доступных мест (${selectedTour.availableSeats})`);
      return;
    }

    const exists = bookingTourists.some(t => t.passportNumber === cleanPassport);
    if (exists) {
      setBookingError('Турист с таким паспортом уже добавлен');
      return;
    }

    setBookingTourists(prev => [...prev, {
      firstName: tempTourist.firstName.trim(),
      lastName: tempTourist.lastName.trim(),
      fullName: `${tempTourist.firstName.trim()} ${tempTourist.lastName.trim()}`,
      passportNumber: cleanPassport,
      birthDate: tempTourist.birthDate
    }]);
    setTempTourist({ firstName: '', lastName: '', passportNumber: '', birthDate: '' });
  };

  const handleConfirmBooking = async () => {
    if (!selectedClientForBooking?.id) {
      setBookingError('Выберите клиента из списка');
      return;
    }
    if (!selectedTour?.id) {
      setBookingError('Выберите тур');
      return;
    }
    if (bookingTourists.length === 0) {
      setBookingError('Добавьте хотя бы одного туриста');
      return;
    }

    setBookingError('');
    try {
      const createdReservation = await reservationApi.createReservation({
        clientId: Number(selectedClientForBooking.id),
        tourId: Number(selectedTour.id),
        changeRequestNotes: 'Оформлено сотрудником агентства',
        tourists: bookingTourists.map((t) => ({
          fullName: t.fullName,
          firstName: t.firstName,
          lastName: t.lastName,
          passportNumber: t.passportNumber,
          birthDate: t.birthDate,
        })),
      });

      const clientLabel =
        [selectedClientForBooking.firstName, selectedClientForBooking.lastName]
          .filter(Boolean)
          .join(' ') || selectedClientForBooking.email || 'клиента';

      showNotify('Успешно', `Заявка #${createdReservation.id} оформлена для клиента ${clientLabel}!`);
      setSelectedTour(null);
      setSelectedClientForBooking(null);
      setBookingTourists([]);
      fetchAllData();
    } catch (err) {
      setBookingError(err?.message || err?.data?.error || 'Ошибка создания бронирования');
    }
  };

  const handleConfirmApplication = async (app) => {
    const token = localStorage.getItem('token');
    try {
      const res = await fetch(`${API_BASE}/reservations/${app.id}/status?status=CONFIRMED`, {
        method: 'PATCH',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        showNotify('Успешно', 'Заявка подтверждена.');
        setSelectedApplicationDetails(null);
        fetchAllData();
      } else {
        showNotify('Ошибка', 'Не удалось подтвердить заявку');
      }
    } catch (e) {
      showNotify('Ошибка', 'Ошибка соединения с сервером');
    }
  };

  const handleRejectApplication = async (appId) => {
    const trimmedReason = rejectReason.trim();
    if (!trimmedReason) {
      showNotify('Внимание', 'Пожалуйста, укажите причину отклонения заявки.');
      return;
    }

    const token = localStorage.getItem('token');
    try {
      const res = await fetch(
        `${API_BASE}/reservations/${appId}/cancel?reason=${encodeURIComponent(trimmedReason)}`,
        {
          method: 'PATCH',
          headers: { 'Authorization': `Bearer ${token}` }
        }
      );
      if (res.ok) {
        showNotify('Отклонено', 'Заявка отклонена, клиенту отправлено уведомление с причиной.');
        setSelectedApplicationDetails(null);
        setRejectReason('');
        setShowRejectInput(false);
        fetchAllData();
      } else {
        const errData = await res.json().catch(() => null);
        showNotify('Ошибка', errData?.message || 'Не удалось отклонить заявку');
      }
    } catch (e) {
      showNotify('Ошибка', 'Ошибка соединения с сервером');
    }
  };

  const filteredClients = clients.filter(c =>
    `${c.firstName} ${c.lastName} ${c.email} ${c.phone}`.toLowerCase().includes(clientSearch.toLowerCase())
  );

  const filteredApplications = applications.filter(app => {
    const matchClient = app.clientName.toLowerCase().includes(appFilters.client.toLowerCase());
    const matchTour = app.tourTitle.toLowerCase().includes(appFilters.tour.toLowerCase());
    const matchDate = appFilters.date ? app.date.includes(appFilters.date) : true;
    const matchPrice = appFilters.price ? String(app.rawPrice || '').includes(appFilters.price) : true;
    const matchStatus = appFilters.status ? app.status === appFilters.status : true;
    return matchClient && matchTour && matchDate && matchPrice && matchStatus;
  });

  const handleMarkNotificationRead = async (notifId) => {
    try {
      await referenceApi.markNotificationRead(notifId);
      setNotifications(prev => prev.map(n => n.id === notifId ? { ...n, isRead: true, read: true } : n));
    } catch (e) {
      console.error('Не удалось отметить уведомление прочитанным', e);
    }
  };

  const handleMarkAllNotificationsRead = async () => {
    try {
      await referenceApi.markAllNotificationsRead();
      setNotifications(prev => prev.map(n => ({ ...n, isRead: true, read: true })));
    } catch (e) {
      console.error('Не удалось отметить все уведомления прочитанными', e);
    }
  };

  const unreadNotificationsCount = notifications.filter(n => n.isRead === false || n.read === false).length;

  const loadClientConversation = async (clientId) => {
    if (!clientId) return;
    setLoadingConversation(true);
    setClientMsgError('');
    try {
      const list = await referenceApi.getClientConversation(clientId);
      setClientConversation(Array.isArray(list) ? list : []);
    } catch (err) {
      setClientMsgError(err?.message || 'Не удалось загрузить переписку с клиентом');
      setClientConversation([]);
    } finally {
      setLoadingConversation(false);
    }
  };

  const openClientPanel = (client, initialTab = 'bookings') => {
    setSelectedClientDetails(client);
    setClientDetailTab(initialTab);
    setClientMsgText('');
    setClientMsgContext('');
    setClientMsgError('');
    loadClientConversation(client.id);
  };

  const openBookingModalForClient = (client, initialShowMessage = false) => {
    setSelectedClientForBooking(client);
    setSelectedTour(null);
    setBookingTourists([]);
    setBookingError('');
    setShowBookingMessageStep(initialShowMessage);
    setClientMsgText('');
    setClientMsgContext('');
    setClientMsgError('');
    loadClientConversation(client.id);
  };

  const handleSendMessageToClient = async (e, clientId, overrideTourId = null) => {
    e.preventDefault();
    if (!clientMsgText.trim()) {
      setClientMsgError('Введите текст сообщения');
      return;
    }

    let reservationId = null;
    let tourId = overrideTourId || null;
    if (clientMsgContext.startsWith('res:')) {
      reservationId = Number(clientMsgContext.slice(4));
    } else if (clientMsgContext.startsWith('tour:')) {
      tourId = Number(clientMsgContext.slice(5));
    }

    setSendingClientMsg(true);
    setClientMsgError('');
    try {
      const created = await referenceApi.sendNotificationMessage({
        userId: clientId,
        message: clientMsgText.trim(),
        reservationId,
        tourId,
      });
      setClientConversation((prev) => [...prev, created]);
      setClientMsgText('');
      fetchAllData();
    } catch (err) {
      setClientMsgError(err?.message || 'Не удалось отправить сообщение');
    } finally {
      setSendingClientMsg(false);
    }
  };

  const loadPeerConversation = async (peerId) => {
    if (!peerId) {
      setPeerConversation([]);
      return;
    }
    setLoadingPeerConv(true);
    setPeerMsgError('');
    try {
      const list = await referenceApi.getPeerConversation(peerId);
      setPeerConversation(Array.isArray(list) ? list : []);
    } catch (err) {
      setPeerMsgError(err?.message || 'Не удалось загрузить переписку с коллегой');
      setPeerConversation([]);
    } finally {
      setLoadingPeerConv(false);
    }
  };

  const handleSendPeerMessage = async (e) => {
    e.preventDefault();
    if (!selectedPeerUserId || !peerMsgText.trim()) {
      setPeerMsgError('Выберите получателя и введите сообщение');
      return;
    }
    setSendingPeerMsg(true);
    setPeerMsgError('');
    try {
      const created = await referenceApi.sendNotificationMessage({
        userId: Number(selectedPeerUserId),
        message: peerMsgText.trim(),
      });
      setPeerConversation((prev) => [...prev, created]);
      setPeerMsgText('');
      fetchAllData();
    } catch (err) {
      setPeerMsgError(err?.message || 'Не удалось отправить сообщение');
    } finally {
      setSendingPeerMsg(false);
    }
  };

  const handleOpenNotification = async (n) => {
    const isRead = n.isRead ?? n.read ?? false;
    if (!isRead) {
      await handleMarkNotificationRead(n.id);
    }
    setShowNotifPopover(false);

    if (n.clientId) {
      const targetClient = clients.find((c) => Number(c.id) === Number(n.clientId));
      if (targetClient) {
        setActiveTab('clients');
        openClientPanel(targetClient, 'messages');
        if (n.reservationId) {
          setClientMsgContext(`res:${n.reservationId}`);
        } else if (n.tourId) {
          setClientMsgContext(`tour:${n.tourId}`);
        }
        return;
      }
    }

    if (n.senderId && (n.senderRole === 'EMPLOYEE' || n.senderRole === 'ADMIN')) {
      setActiveTab('notifications');
      setSelectedPeerUserId(String(n.senderId));
      loadPeerConversation(n.senderId);
      return;
    }

    if (n.reservationId) {
      const targetApp = applications.find((a) => Number(a.id) === Number(n.reservationId));
      if (targetApp) {
        setActiveTab('applications');
        setSelectedApplicationDetails(targetApp);
        setShowRejectInput(false);
        return;
      }
    }

    setActiveTab('notifications');
  };

  const handleToggleTourActive = async (tour) => {
    const nextActive = tour.isActive === false;
    if (!nextActive) {
      setDeleteConfirmModal({
        show: true,
        type: 'tour_deactivate',
        id: tour.id,
        name: tour.title,
        title: 'Подтверждение деактивации',
        message: `Деактивировать тур «${tour.title}»? Он скроется из клиентского каталога, но бронирования и данные сохранятся.`,
        confirmLabel: 'Деактивировать',
        successMessage: `Тур «${tour.title}» деактивирован.`,
        callback: async () => {
          await tourApi.setActive(tour.id, false);
        },
      });
      return;
    }

    try {
      await tourApi.setActive(tour.id, true);
      await fetchAllData();
      showNotify('Успешно', `Тур «${tour.title}» активирован.`);
    } catch (err) {
      showNotify('Ошибка', err?.message || 'Не удалось активировать тур');
    }
  };

  const handleBatchTourActive = async (isActive) => {
    if (selectedTourIds.length === 0) return;
    const count = selectedTourIds.length;
    if (!isActive) {
      setDeleteConfirmModal({
        show: true,
        type: 'tour_batch_deactivate',
        id: null,
        name: `${count} туров`,
        title: 'Массовая деактивация туров',
        message: `Деактивировать выбранные туры (${count} шт.)? Все данные и бронирования сохранятся.`,
        confirmLabel: 'Деактивировать',
        successMessage: `Деактивировано туров: ${count}.`,
        callback: async () => {
          for (const id of selectedTourIds) {
            await tourApi.setActive(id, false);
          }
          setSelectedTourIds([]);
        },
      });
      return;
    }

    try {
      for (const id of selectedTourIds) {
        await tourApi.setActive(id, true);
      }
      setSelectedTourIds([]);
      await fetchAllData();
      showNotify('Успешно', `Активировано туров: ${count}.`);
    } catch (err) {
      showNotify('Ошибка', err?.message || 'Не удалось активировать выбранные туры');
    }
  };

  const handleBatchDeleteTours = () => {
    if (selectedTourIds.length === 0) return;
    setDeleteConfirmModal({
      show: true,
      type: 'tour_batch_delete',
      id: null,
      name: `выбранные туры (${selectedTourIds.length} шт.)`,
      title: 'Подтверждение удаления',
      confirmLabel: 'Удалить',
      callback: async () => {
        for (const id of selectedTourIds) {
          await tourApi.deleteTour(id);
        }
        setSelectedTourIds([]);
      },
    });
  };

  const emptyTourFilters = {
    destination: '',
    minPrice: '',
    maxPrice: '',
    visaRequired: '',
    minSeats: '',
    startDate: '',
    endDate: '',
    maxStartDate: '',
    hotelStars: '',
    mealType: '',
    transportType: ''
  };

  const filteredTours = tours.filter(tour => {
    const matchSearch = tour.title.toLowerCase().includes(tourSearch.toLowerCase());
    const matchDestination = tourFilters.destination ? tour.destination.toLowerCase().includes(tourFilters.destination.toLowerCase()) : true;
    const matchMinPrice = tourFilters.minPrice ? Number(tour.price) >= Number(tourFilters.minPrice) : true;
    const matchMaxPrice = tourFilters.maxPrice ? Number(tour.price) <= Number(tourFilters.maxPrice) : true;
    const matchVisa = tourFilters.visaRequired !== '' ? String(tour.visaRequired) === tourFilters.visaRequired : true;
    const matchMinSeats = tourFilters.minSeats ? Number(tour.availableSeats) >= Number(tourFilters.minSeats) : true;
    const matchStartDate = tourFilters.startDate ? tour.startDate >= tourFilters.startDate : true;
    const matchMaxStartDate = tourFilters.maxStartDate ? tour.startDate <= tourFilters.maxStartDate : true;
    const matchEndDate = tourFilters.endDate ? tour.endDate <= tourFilters.endDate : true;
    const matchHotelStars = tourFilters.hotelStars ? Number(tour.hotel?.stars) === Number(tourFilters.hotelStars) : true;
    const matchMeal = tourFilters.mealType ? (tour.mealType?.code === tourFilters.mealType || tour.mealType === tourFilters.mealType) : true;
    const matchTransport = tourFilters.transportType ? (tour.transportType?.code === tourFilters.transportType || tour.transportType === tourFilters.transportType) : true;

    return matchSearch && matchDestination && matchMinPrice && matchMaxPrice && matchVisa && matchMinSeats && matchStartDate && matchMaxStartDate && matchEndDate && matchHotelStars && matchMeal && matchTransport;
  });

  const navItems = [
    {
      id: 'home',
      label: 'Главная',
      icon: (
        <svg className="w-[18px] h-[18px]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.9" d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
        </svg>
      )
    },
    {
      id: 'applications',
      label: 'Заявки',
      icon: (
        <svg className="w-[18px] h-[18px]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.9" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01" />
        </svg>
      )
    },
    {
      id: 'clients',
      label: 'Клиенты',
      icon: (
        <svg className="w-[18px] h-[18px]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.9" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
        </svg>
      )
    },
    {
      id: 'tours',
      label: 'Туры',
      icon: (
        <svg className="w-[18px] h-[18px]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.9" d="M3.055 11H5a2 2 0 012 2v1a2 2 0 002 2 2 2 0 012 2v2.945M8 3.935V5.5A2.5 2.5 0 0010.5 8h.5a2 2 0 012 2 2 2 0 104 0 2 2 0 012-2h1.064M15 20.488V18a2 2 0 012-2h3.064M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
      )
    },
    {
      id: 'payments',
      label: 'Контроль оплат',
      icon: (
        <svg className="w-[18px] h-[18px]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.9" d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" />
        </svg>
      )
    },
    {
      id: 'notifications',
      label: 'Уведомления',
      badge: unreadNotificationsCount,
      icon: (
        <svg className="w-[18px] h-[18px]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.9" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
        </svg>
      )
    },
    {
      id: 'reports',
      label: 'Отчёты',
      icon: (
        <svg className="w-[18px] h-[18px]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.9" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
        </svg>
      )
    },
    {
      id: 'profile',
      label: 'Мой профиль',
      icon: (
        <svg className="w-[18px] h-[18px]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.9" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.9" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
        </svg>
      )
    }
  ];

  const handleGlobalSearchSubmit = (e) => {
    e.preventDefault();
    const q = globalSearch.trim();
    if (!q) return;
    setAppFilters({ client: q, tour: '', date: '', price: '', status: '' });
    setActiveTab('applications');
  };

  const employeeDisplayName = `${profile.firstName} ${profile.lastName}`.trim() || 'Сотрудник';
  const employeeInitials = `${(profile.firstName || 'С')[0] || ''}${(profile.lastName || '')[0] || ''}`.toUpperCase();

  const renderSidebarContent = (onCloseDrawer) => (
    <div className="flex flex-col h-full bg-gradient-to-b from-[#F4F8FF] via-white to-[#F7F9FD]">
      {/* Upper travel-themed image banner */}
      <div className="relative h-32 shrink-0 overflow-hidden bg-gradient-to-br from-sky-300 via-blue-200 to-cyan-100">
        {!sidebarImgError ? (
          <img
            src={SIDEBAR_TRAVEL_IMAGE}
            alt="Travel Pro"
            onError={() => setSidebarImgError(true)}
            className="w-full h-full object-cover object-center"
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-sky-400 via-cyan-200 to-amber-100" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-white via-white/35 to-sky-900/10" />
        <div className="absolute top-3.5 right-4 text-right">
          <span className="inline-block px-2.5 py-1 rounded-xl bg-white/80 backdrop-blur-xs text-slate-900 font-bold text-sm tracking-tight shadow-xs">
            Travel Pro
          </span>
        </div>
      </div>

      {/* Navigation items */}
      <nav className="flex-1 overflow-y-auto px-3 py-2 space-y-1">
        {navItems.map((item) => {
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setActiveTab(item.id);
                setShowNotifPopover(false);
                if (onCloseDrawer) onCloseDrawer();
              }}
              className={`w-full flex items-center justify-between px-3.5 py-2 rounded-xl text-sm transition cursor-pointer ${
                isActive
                  ? 'bg-[#DCE9FF] text-blue-600 font-semibold shadow-2xs'
                  : 'text-slate-600 hover:bg-slate-100/80 hover:text-slate-900 font-medium'
              }`}
            >
              <span className="flex items-center gap-3 min-w-0">
                <span className={isActive ? 'text-blue-600 shrink-0' : 'text-slate-400 shrink-0'}>
                  {item.icon}
                </span>
                <span className="truncate">{item.label}</span>
              </span>
              {item.badge > 0 && (
                <span className="min-w-5 h-5 px-1.5 rounded-full bg-rose-500 text-white text-[11px] font-bold flex items-center justify-center">
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Bottom Profile & Logout */}
      <div className="p-3 border-t border-slate-200/70 space-y-2 shrink-0 bg-white/70">
        <button
          type="button"
          onClick={() => {
            setActiveTab('profile');
            if (onCloseDrawer) onCloseDrawer();
          }}
          className="w-full flex items-center gap-3 p-2.5 rounded-2xl bg-white border border-slate-200/80 hover:border-blue-200 shadow-2xs transition text-left cursor-pointer"
        >
          <div className="w-10 h-10 rounded-full bg-blue-600 text-white flex items-center justify-center text-sm font-bold shrink-0">
            {employeeInitials || 'С'}
          </div>
          <div className="min-w-0">
            <p className="text-sm font-bold text-slate-900 truncate">{employeeDisplayName}</p>
            <p className="text-xs text-slate-500 truncate">
              {profile.role === 'ADMIN' ? 'Администратор' : 'Менеджер'}
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={handleLogout}
          className="w-full flex items-center gap-3 px-3.5 py-2 rounded-xl text-sm font-medium text-slate-600 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer"
        >
          <svg className="w-[18px] h-[18px] text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.9" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
          </svg>
          <span>Выйти</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#EEF2F9] text-slate-900 flex font-sans">
      {/* Desktop Left Sidebar */}
      <aside className="hidden lg:flex w-64 shrink-0 bg-white border-r border-slate-200/80 flex-col sticky top-0 h-screen overflow-hidden shadow-2xs">
        {renderSidebarContent(null)}
      </aside>

      {/* Mobile Sidebar Drawer */}
      {isSidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs"
            onClick={() => setIsSidebarOpen(false)}
          />
          <aside className="relative z-10 w-64 max-w-[85vw] bg-white h-full shadow-xl flex flex-col overflow-hidden">
            <button
              type="button"
              onClick={() => setIsSidebarOpen(false)}
              className="absolute top-3 left-3 z-20 w-8 h-8 rounded-full bg-white/90 text-slate-700 flex items-center justify-center shadow-sm font-bold text-sm"
              aria-label="Закрыть меню"
            >
              ✕
            </button>
            {renderSidebarContent(() => setIsSidebarOpen(false))}
          </aside>
        </div>
      )}

      {/* Main Content Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Header Bar */}
        <header className="px-4 sm:px-6 lg:px-8 pt-4 pb-2 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 flex-1 min-w-[240px] max-w-xl">
            <button
              type="button"
              onClick={() => setIsSidebarOpen(true)}
              className="lg:hidden p-2.5 rounded-xl bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 shadow-2xs"
              aria-label="Открыть меню"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>

            <form onSubmit={handleGlobalSearchSubmit} className="relative flex-1">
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
                value={globalSearch}
                onChange={(e) => setGlobalSearch(e.target.value)}
                placeholder="Поиск по заявкам, клиентам, турам..."
                className="w-full pl-10 pr-8 py-2.5 bg-white/95 border border-slate-200/80 rounded-xl text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-400 shadow-2xs transition"
              />
              {globalSearch && (
                <button
                  type="button"
                  onClick={() => setGlobalSearch('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-xs font-bold px-1"
                  title="Очистить"
                >
                  ✕
                </button>
              )}
            </form>
          </div>

          <div className="flex items-center gap-2.5">
            {/* Notification Bell Control */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setShowNotifPopover((prev) => !prev)}
                className="relative w-10 h-10 rounded-xl bg-white border border-slate-200/80 text-slate-600 hover:text-blue-600 hover:border-blue-200 flex items-center justify-center shadow-2xs transition cursor-pointer"
                title="Уведомления"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.9" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
                </svg>
                {unreadNotificationsCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center shadow-xs">
                    {unreadNotificationsCount}
                  </span>
                )}
              </button>

              {showNotifPopover && (
                <div className="absolute right-0 mt-2 w-80 bg-white border border-slate-200 rounded-2xl shadow-xl z-40 overflow-hidden">
                  <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
                    <span className="text-sm font-bold text-slate-900">Уведомления</span>
                    {unreadNotificationsCount > 0 && (
                      <button
                        type="button"
                        onClick={handleMarkAllNotificationsRead}
                        className="text-xs text-blue-600 hover:text-blue-700 font-medium cursor-pointer"
                      >
                        Прочитать все
                      </button>
                    )}
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
                    {notifications.length === 0 ? (
                      <p className="text-xs text-slate-400 text-center py-6">Уведомлений пока нет</p>
                    ) : (
                      notifications.slice(0, 5).map((n) => {
                        const isRead = n.isRead ?? n.read ?? false;
                        return (
                          <div
                            key={n.id}
                            onClick={() => handleOpenNotification(n)}
                            className={`p-3.5 text-xs transition cursor-pointer ${isRead ? 'bg-white hover:bg-slate-50' : 'bg-blue-50/60 hover:bg-blue-50'}`}
                          >
                            {n.senderName && n.senderRole !== 'SYSTEM' && (
                              <p className="text-[11px] font-semibold text-blue-700 mb-0.5">{n.senderName}</p>
                            )}
                            <p className="text-slate-800 font-medium leading-snug">{n.message || n.text || n.title}</p>
                            <p className="text-[11px] text-slate-400 mt-1">
                              {n.createdAt ? n.createdAt.replace('T', ' ').slice(0, 16) : (n.date || '')}
                            </p>
                          </div>
                        );
                      })
                    )}
                  </div>
                  <div className="px-4 py-2.5 border-t border-slate-100 bg-slate-50/60 text-center">
                    <button
                      type="button"
                      onClick={() => {
                        setShowNotifPopover(false);
                        setActiveTab('notifications');
                      }}
                      className="text-xs font-semibold text-blue-600 hover:text-blue-700 cursor-pointer"
                    >
                      Открыть центр уведомлений →
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Рабочая зона */}
        <main className="flex-1 px-4 sm:px-6 lg:px-8 pb-8 pt-2">
          {activeTab === 'home' ? (
            <EmployeeOverview
              applications={applications}
              tours={tours}
              payments={payments}
              clients={clients}
              loading={dashboardLoading}
              error={dashboardError}
              onRetry={fetchAllData}
              globalSearch={globalSearch}
              onNavigateApplications={(preset) => {
                setAppFilters({
                  client: preset?.client ?? '',
                  tour: '',
                  date: '',
                  price: '',
                  status: preset?.status ?? '',
                });
                setActiveTab('applications');
              }}
              onNavigateClients={(searchQuery) => {
                setClientSearch(searchQuery || '');
                setActiveTab('clients');
              }}
              onNavigateUpcomingTours={(searchQuery, clearDates, startYmd, maxStartYmd) => {
                setTourSearch(searchQuery || '');
                setTourFilters({
                  ...emptyTourFilters,
                  startDate: clearDates ? '' : (startYmd || ''),
                  maxStartDate: clearDates ? '' : (maxStartYmd || ''),
                });
                setActiveTab('tours');
              }}
              onNavigatePayments={() => setActiveTab('payments')}
              onOpenApplicationDetails={(app) => {
                setSelectedApplicationDetails(app);
                setShowRejectInput(false);
                setActiveTab('applications');
              }}
            />
          ) : activeTab === 'reports' ? (
            <EmployeeReports
              applications={applications}
              tours={tours}
              payments={payments}
              loading={dashboardLoading}
              error={dashboardError}
              onRetry={fetchAllData}
            />
          ) : activeTab === 'applications' ? (
            <div className="flex flex-col lg:flex-row gap-5 items-start">
              <div className="flex-1 min-w-0 w-full bg-white rounded-2xl border border-slate-200/80 shadow-xs p-5 sm:p-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
                  <div>
                    <h2 className="text-xl font-bold text-slate-900">Управление заявками</h2>
                    <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                      Выберите заявку в таблице, чтобы посмотреть туристов, подтвердить или отклонить бронирование
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-xs font-medium text-slate-500 bg-slate-100 px-3 py-1.5 rounded-lg">
                      Всего: {filteredApplications.length}
                    </span>
                    <button
                      type="button"
                      onClick={() => openBookingModalForClient(clients[0] || { id: null }, false)}
                      className="bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm px-3.5 py-1.5 rounded-xl font-semibold shadow-2xs transition cursor-pointer"
                    >
                      + Новая заявка
                    </button>
                  </div>
                </div>

                <div className="bg-slate-50/80 p-3 rounded-xl border border-slate-200/80 mb-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2 text-xs">
                  <input
                    type="text"
                    placeholder="Поиск по клиенту..."
                    value={appFilters.client}
                    onChange={(e) => setAppFilters({ ...appFilters, client: e.target.value })}
                    className="border border-slate-200 p-2 rounded-lg bg-white text-slate-900 focus:outline-none focus:border-blue-500"
                  />
                  <input
                    type="text"
                    placeholder="Поиск по туру..."
                    value={appFilters.tour}
                    onChange={(e) => setAppFilters({ ...appFilters, tour: e.target.value })}
                    className="border border-slate-200 p-2 rounded-lg bg-white text-slate-900 focus:outline-none focus:border-blue-500"
                  />
                  <input
                    type="date"
                    value={appFilters.date}
                    onChange={(e) => setAppFilters({ ...appFilters, date: e.target.value })}
                    className="border border-slate-200 p-2 rounded-lg bg-white text-slate-900 focus:outline-none focus:border-blue-500"
                  />
                  <input
                    type="number"
                    placeholder="Сумма..."
                    value={appFilters.price}
                    onChange={(e) => setAppFilters({ ...appFilters, price: e.target.value })}
                    className="border border-slate-200 p-2 rounded-lg bg-white text-slate-900 focus:outline-none focus:border-blue-500"
                  />
                  <div className="flex gap-1.5">
                    <select
                      value={appFilters.status}
                      onChange={(e) => setAppFilters({ ...appFilters, status: e.target.value })}
                      className="border border-slate-200 p-2 rounded-lg bg-white text-slate-900 flex-1 focus:outline-none focus:border-blue-500 cursor-pointer"
                    >
                      <option value="">Все статусы</option>
                      <option value="PENDING">В обработке</option>
                      <option value="CONFIRMED">Подтверждена</option>
                      <option value="PAID">Оплачена</option>
                      <option value="COMPLETED">Завершена</option>
                      <option value="CANCELLED">Отклонена</option>
                    </select>
                    {(appFilters.client || appFilters.tour || appFilters.date || appFilters.price || appFilters.status) && (
                      <button
                        type="button"
                        onClick={() => setAppFilters({ client: '', tour: '', date: '', price: '', status: '' })}
                        className="bg-slate-200 hover:bg-slate-300 text-slate-700 px-2.5 rounded-lg font-bold cursor-pointer"
                        title="Сбросить фильтры"
                      >
                        ✕
                      </button>
                    )}
                  </div>
                </div>

                {filteredApplications.length === 0 ? (
                  <div className="py-12 text-center border border-dashed border-slate-200 rounded-xl bg-slate-50/40 text-sm text-slate-500">
                    Заявки по заданным критериям не найдены.
                  </div>
                ) : (
                  <div className="overflow-x-auto border border-slate-200/80 rounded-xl">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-slate-50 text-slate-500 uppercase text-[11px] font-semibold tracking-wider border-b border-slate-200/80">
                          <th className="py-3 px-4">ID</th>
                          <th className="py-3 px-4">Клиент</th>
                          <th className="py-3 px-4">Тур</th>
                          <th className="py-3 px-4 hidden md:table-cell">Дата</th>
                          <th className="py-3 px-4 text-right">Сумма</th>
                          <th className="py-3 px-4">Статус</th>
                          <th className="py-3 px-4 text-right">Действие</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 text-sm">
                        {filteredApplications.map((app) => {
                          const isSelected = selectedApplicationDetails?.id === app.id;
                          return (
                            <tr
                              key={app.id}
                              onClick={() => {
                                setSelectedApplicationDetails(app);
                                setShowRejectInput(false);
                              }}
                              className={`cursor-pointer transition ${
                                isSelected ? 'bg-blue-50/70' : 'hover:bg-slate-50/80'
                              }`}
                            >
                              <td className="py-3.5 px-4 font-mono text-xs font-semibold text-slate-600 whitespace-nowrap">
                                #{app.id}
                              </td>
                              <td className="py-3.5 px-4">
                                <div className="font-semibold text-slate-900">{app.clientName}</div>
                                {app.clientEmail && (
                                  <div className="text-xs text-slate-400 truncate max-w-[180px]">{app.clientEmail}</div>
                                )}
                              </td>
                              <td className="py-3.5 px-4 text-slate-700">
                                <div className="line-clamp-1 font-medium">{app.tourTitle}</div>
                                <div className="text-xs text-slate-400">
                                  {(app.tourists || []).length} туриста
                                </div>
                              </td>
                              <td className="py-3.5 px-4 text-xs text-slate-500 whitespace-nowrap hidden md:table-cell">
                                {app.date || '—'}
                              </td>
                              <td className="py-3.5 px-4 text-right font-semibold text-slate-900 whitespace-nowrap">
                                {app.totalPrice}
                              </td>
                              <td className="py-3.5 px-4 whitespace-nowrap">
                                <StatusBadge status={app.status} cancelledLabel="Отклонена" />
                              </td>
                              <td className="py-3.5 px-4 text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                                <div className="inline-flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setSelectedApplicationDetails(app);
                                      setShowRejectInput(false);
                                    }}
                                    className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-xs font-medium text-slate-700 transition cursor-pointer"
                                  >
                                    Открыть
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {selectedApplicationDetails && (
                <SideDetailPanel
                  open={Boolean(selectedApplicationDetails)}
                  title={`Заявка #${selectedApplicationDetails.id}`}
                  subtitle={`${selectedApplicationDetails.clientName} · ${selectedApplicationDetails.date || '—'}`}
                  onClose={() => setSelectedApplicationDetails(null)}
                  footer={
                    <div className="flex flex-wrap gap-2">
                      {selectedApplicationDetails.status === 'PENDING' && !showRejectInput && (
                        <>
                          <button
                            type="button"
                            onClick={() => setShowRejectInput(true)}
                            className="bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 text-xs px-3.5 py-2 rounded-xl font-semibold transition cursor-pointer"
                          >
                            Отклонить
                          </button>
                          <button
                            type="button"
                            onClick={() => handleConfirmApplication(selectedApplicationDetails)}
                            className="flex-1 bg-blue-600 hover:bg-blue-700 text-white text-xs px-4 py-2 rounded-xl font-semibold shadow-xs transition cursor-pointer"
                          >
                            Подтвердить заявку
                          </button>
                        </>
                      )}
                      {selectedApplicationDetails.status === 'CONFIRMED' && (
                        <button
                          type="button"
                          onClick={() => {
                            setActiveTab('payments');
                            setPaymentModalRequest({
                              reservationId: selectedApplicationDetails.id,
                              nonce: Date.now(),
                            });
                          }}
                          className="flex-1 bg-blue-600 hover:bg-blue-700 text-white text-xs px-4 py-2 rounded-xl font-semibold shadow-xs transition cursor-pointer"
                        >
                          Перейти к оплате
                        </button>
                      )}
                      {selectedApplicationDetails.status !== 'PENDING' && (
                        <button
                          type="button"
                          onClick={() => setSelectedApplicationDetails(null)}
                          className={`${selectedApplicationDetails.status === 'CONFIRMED' ? '' : 'w-full'} bg-slate-900 hover:bg-slate-800 text-white text-xs px-4 py-2 rounded-xl font-semibold transition cursor-pointer`}
                        >
                          Закрыть
                        </button>
                      )}
                    </div>
                  }
                >
                  <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200/80 space-y-2 text-xs">
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-500">Клиент:</span>
                      <span className="font-semibold text-slate-900 text-right">{selectedApplicationDetails.clientName}</span>
                    </div>
                    {selectedApplicationDetails.clientEmail && (
                      <div className="flex justify-between gap-2">
                        <span className="text-slate-500">Email:</span>
                        <span className="text-slate-700 text-right">{selectedApplicationDetails.clientEmail}</span>
                      </div>
                    )}
                    {selectedApplicationDetails.clientPhone && (
                      <div className="flex justify-between gap-2">
                        <span className="text-slate-500">Телефон:</span>
                        <span className="font-mono text-slate-700 text-right">{selectedApplicationDetails.clientPhone}</span>
                      </div>
                    )}
                    <div className="flex justify-between gap-2 pt-1.5 border-t border-slate-200">
                      <span className="text-slate-500">Тур:</span>
                      <span className="font-semibold text-slate-900 text-right">{selectedApplicationDetails.tourTitle}</span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-500">Сумма:</span>
                      <span className="font-bold text-slate-900">{selectedApplicationDetails.totalPrice}</span>
                    </div>
                  </div>

                  <div>
                    <h4 className="font-semibold text-xs text-slate-500 uppercase tracking-wider mb-2">
                      Туристы ({(selectedApplicationDetails.tourists || []).length})
                    </h4>
                    <div className="space-y-2">
                      {(selectedApplicationDetails.tourists || []).map((t, index) => (
                        <div key={t.id || index} className="border border-slate-200/80 p-3 rounded-xl text-xs bg-slate-50/70">
                          <p className="font-semibold text-slate-900">{index + 1}. {t.fullName}</p>
                          <p className="text-slate-500 mt-0.5">
                            Паспорт: {t.passportNumber || '—'} · ДР: {t.birthDate || '—'}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>

                  <BookingDocumentsBlock
                    reservation={selectedApplicationDetails}
                    tourists={selectedApplicationDetails.tourists || []}
                  />

                  {showRejectInput && (
                    <div className="bg-rose-50 p-3.5 rounded-xl border border-rose-200 space-y-2">
                      <label className="block text-xs font-semibold text-rose-800">Причина отклонения:</label>
                      <textarea
                        rows="2"
                        value={rejectReason}
                        onChange={(e) => setRejectReason(e.target.value)}
                        placeholder="Укажите причину отклонения..."
                        className="w-full border border-rose-200 p-2 rounded-lg text-xs bg-white text-slate-900 outline-none"
                      />
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setShowRejectInput(false)}
                          className="px-3 py-1.5 text-xs text-slate-600 bg-white border border-slate-200 hover:bg-slate-100 rounded-lg cursor-pointer"
                        >
                          Отмена
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRejectApplication(selectedApplicationDetails.id)}
                          className="px-3 py-1.5 text-xs bg-rose-600 hover:bg-rose-700 text-white rounded-lg font-semibold cursor-pointer"
                        >
                          Отклонить
                        </button>
                      </div>
                    </div>
                  )}
                </SideDetailPanel>
              )}
            </div>
          ) : activeTab === 'clients' ? (
            <div className="flex flex-col lg:flex-row gap-5 items-start">
              <div className="flex-1 min-w-0 w-full bg-white rounded-2xl border border-slate-200/80 shadow-xs p-5 sm:p-6">
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-5 gap-3">
                  <div>
                    <h2 className="text-xl font-bold text-slate-900">Клиенты</h2>
                    <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                      База клиентов агентства и оформление бронирований
                    </p>
                  </div>
                  <div className="flex items-center gap-2 w-full sm:w-auto">
                    <input
                      type="text"
                      placeholder="Поиск по имени, email..."
                      value={clientSearch}
                      onChange={(e) => setClientSearch(e.target.value)}
                      className="border border-slate-200 px-3 py-2 rounded-xl text-sm bg-slate-50/70 focus:bg-white text-slate-900 outline-none focus:border-blue-500 w-full sm:w-60"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        setClientForm({ firstName: '', lastName: '', email: '', phone: '' });
                        setShowAddClientModal(true);
                      }}
                      className="bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm px-4 py-2 rounded-xl font-semibold shadow-xs transition whitespace-nowrap cursor-pointer"
                    >
                      + Добавить
                    </button>
                  </div>
                </div>

                {filteredClients.length === 0 ? (
                  <div className="py-12 text-center border border-dashed border-slate-200 rounded-xl bg-slate-50/40 text-sm text-slate-500">
                    Клиенты не найдены.
                  </div>
                ) : (
                  <div className="overflow-x-auto border border-slate-200/80 rounded-xl">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-slate-50 text-slate-500 uppercase text-[11px] font-semibold tracking-wider border-b border-slate-200/80">
                          <th className="py-3 px-4">ФИО</th>
                          <th className="py-3 px-4">Email</th>
                          <th className="py-3 px-4 hidden md:table-cell">Телефон</th>
                          <th className="py-3 px-4 text-center">Бронирования</th>
                          <th className="py-3 px-4 text-right">Действие</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 text-sm">
                        {filteredClients.map((client) => {
                          const clientAppsCount = applications.filter((a) => a.clientId === client.id).length;
                          const isSelected = selectedClientDetails?.id === client.id;
                          const initial = (client.firstName || client.email || 'К').charAt(0).toUpperCase();
                          return (
                            <tr
                              key={client.id}
                              onClick={() => openClientPanel(client, 'bookings')}
                              className={`cursor-pointer transition ${
                                isSelected ? 'bg-blue-50/70' : 'hover:bg-slate-50/80'
                              }`}
                            >
                              <td className="py-3.5 px-4">
                                <div className="flex items-center gap-2.5">
                                  <div className="w-8 h-8 rounded-full bg-blue-50 border border-blue-100 text-blue-700 text-xs font-bold flex items-center justify-center shrink-0">
                                    {initial}
                                  </div>
                                  <span className="font-semibold text-slate-900">
                                    {client.firstName} {client.lastName}
                                  </span>
                                </div>
                              </td>
                              <td className="py-3.5 px-4 text-slate-600 text-xs sm:text-sm">{client.email}</td>
                              <td className="py-3.5 px-4 font-mono text-xs text-slate-600 hidden md:table-cell">
                                {client.phone || '—'}
                              </td>
                              <td className="py-3.5 px-4 text-center">
                                <span className="inline-flex items-center justify-center px-2.5 py-0.5 rounded-md text-xs font-semibold bg-slate-100 text-slate-700">
                                  {clientAppsCount}
                                </span>
                              </td>
                              <td className="py-3.5 px-4 text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                                <button
                                  type="button"
                                  onClick={() => openClientPanel(client, 'bookings')}
                                  className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-xs font-medium text-slate-700 transition cursor-pointer"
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

              {selectedClientDetails && (() => {
                const clientBookings = applications.filter((a) => a.clientId === selectedClientDetails.id);
                const clientInitial = (selectedClientDetails.firstName || selectedClientDetails.email || 'К').charAt(0).toUpperCase();
                return (
                  <SideDetailPanel
                    open={Boolean(selectedClientDetails)}
                    title={`${selectedClientDetails.firstName} ${selectedClientDetails.lastName}`}
                    subtitle={selectedClientDetails.email}
                    onClose={() => setSelectedClientDetails(null)}
                    footer={
                      <div className="flex flex-col gap-2">
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => openBookingModalForClient(selectedClientDetails, false)}
                            className="flex-1 bg-blue-600 hover:bg-blue-700 text-white text-xs px-4 py-2.5 rounded-xl font-semibold transition shadow-2xs cursor-pointer"
                          >
                            Забронировать тур
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setClientDetailTab('messages');
                              loadClientConversation(selectedClientDetails.id);
                            }}
                            className="flex-1 bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 text-xs px-4 py-2.5 rounded-xl font-semibold transition cursor-pointer"
                          >
                            Написать сообщение
                          </button>
                        </div>
                        {profile.role === 'ADMIN' && (
                          <button
                            type="button"
                            onClick={() =>
                              setDeleteConfirmModal({
                                show: true,
                                type: 'client',
                                id: selectedClientDetails.id,
                                name: `${selectedClientDetails.firstName} ${selectedClientDetails.lastName}`,
                                callback: async () => {
                                  await deleteWithCheck(`${API_BASE}/users/${selectedClientDetails.id}`);
                                  setSelectedClientDetails(null);
                                },
                              })
                            }
                            className="w-full bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 text-xs px-3.5 py-2 rounded-xl font-semibold transition cursor-pointer"
                          >
                            Удалить клиента
                          </button>
                        )}
                      </div>
                    }
                  >
                    <div className="bg-slate-50/90 border border-slate-200/80 rounded-2xl p-4 flex items-center gap-3.5">
                      <div className="w-11 h-11 rounded-full bg-blue-600 text-white font-bold text-sm flex items-center justify-center shrink-0">
                        {clientInitial}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-bold text-slate-900 truncate">
                          {selectedClientDetails.firstName} {selectedClientDetails.lastName}
                        </p>
                        <p className="text-xs text-slate-500 truncate">{selectedClientDetails.email}</p>
                        <p className="text-xs font-mono text-slate-600 mt-0.5">{selectedClientDetails.phone || 'Телефон не указан'}</p>
                      </div>
                    </div>

                    <div className="flex border-b border-slate-100 gap-4 text-xs font-semibold">
                      <button
                        type="button"
                        onClick={() => setClientDetailTab('bookings')}
                        className={`pb-2.5 border-b-2 transition cursor-pointer ${
                          clientDetailTab === 'bookings'
                            ? 'border-blue-600 text-blue-600'
                            : 'border-transparent text-slate-500 hover:text-slate-800'
                        }`}
                      >
                        Бронирования ({clientBookings.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => setClientDetailTab('profile')}
                        className={`pb-2.5 border-b-2 transition cursor-pointer ${
                          clientDetailTab === 'profile'
                            ? 'border-blue-600 text-blue-600'
                            : 'border-transparent text-slate-500 hover:text-slate-800'
                        }`}
                      >
                        Профиль
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setClientDetailTab('messages');
                          loadClientConversation(selectedClientDetails.id);
                        }}
                        className={`pb-2.5 border-b-2 transition cursor-pointer ${
                          clientDetailTab === 'messages'
                            ? 'border-blue-600 text-blue-600'
                            : 'border-transparent text-slate-500 hover:text-slate-800'
                        }`}
                      >
                        Сообщения ({clientConversation.length})
                      </button>
                    </div>

                    {clientDetailTab === 'bookings' ? (
                      <div className="space-y-2.5">
                        {clientBookings.length === 0 ? (
                          <div className="text-xs text-slate-400 py-6 text-center border border-dashed border-slate-200 rounded-xl bg-slate-50/40">
                            У клиента пока нет заявок.
                          </div>
                        ) : (
                          clientBookings.map((b) => (
                            <button
                              key={b.id}
                              type="button"
                              onClick={() => {
                                setSelectedApplicationDetails(b);
                                setShowRejectInput(false);
                                setActiveTab('applications');
                              }}
                              className="w-full text-left p-3.5 rounded-xl border border-slate-200/80 bg-slate-50/70 hover:bg-white hover:border-blue-300 transition cursor-pointer"
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0">
                                  <p className="text-xs font-semibold text-slate-900 truncate">
                                    #{b.id} · {b.tourTitle}
                                  </p>
                                  <p className="text-[11px] text-slate-500 mt-0.5">{b.date || '—'}</p>
                                </div>
                                <StatusBadge status={b.status} cancelledLabel="Отклонена" compact />
                              </div>
                              <p className="text-xs font-bold text-slate-800 mt-2">{b.totalPrice}</p>
                            </button>
                          ))
                        )}
                      </div>
                    ) : clientDetailTab === 'profile' ? (
                      <div className="space-y-3 text-xs">
                        <div className="bg-slate-50 p-4 rounded-xl border border-slate-200/80 space-y-2.5">
                          <div className="flex justify-between gap-2">
                            <span className="text-slate-500">ФИО:</span>
                            <span className="font-semibold text-slate-900">
                              {selectedClientDetails.firstName} {selectedClientDetails.lastName}
                            </span>
                          </div>
                          <div className="flex justify-between gap-2">
                            <span className="text-slate-500">Email:</span>
                            <span className="text-slate-800">{selectedClientDetails.email}</span>
                          </div>
                          <div className="flex justify-between gap-2">
                            <span className="text-slate-500">Телефон:</span>
                            <span className="font-mono text-slate-800">{selectedClientDetails.phone || '—'}</span>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingClient(selectedClientDetails);
                            setClientForm(selectedClientDetails);
                          }}
                          className="w-full py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-semibold text-xs transition cursor-pointer"
                        >
                          Редактировать профиль
                        </button>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        <div className="max-h-60 overflow-y-auto space-y-2 pr-1">
                          {loadingConversation ? (
                            <p className="text-xs text-slate-400 text-center py-4">Загрузка переписки...</p>
                          ) : clientConversation.length === 0 ? (
                            <p className="text-xs text-slate-400 text-center py-4 border border-dashed border-slate-200 rounded-xl bg-slate-50/40">
                              Сообщений пока нет. Отправьте первое уведомление клиенту ниже.
                            </p>
                          ) : (
                            clientConversation.map((m) => {
                              const isFromClient = m.senderRole === 'CLIENT';
                              return (
                                <div
                                  key={m.id}
                                  className={`p-3 rounded-xl border text-xs ${
                                    isFromClient
                                      ? 'bg-slate-50 border-slate-200/80 mr-4'
                                      : 'bg-blue-50/70 border-blue-200/80 ml-4'
                                  }`}
                                >
                                  <div className="flex items-center justify-between gap-2 mb-1">
                                    <span className="font-semibold text-slate-900">
                                      {m.senderName} ({isFromClient ? 'Клиент' : 'Менеджер'})
                                    </span>
                                    <span className="text-[10px] text-slate-400">
                                      {m.createdAt ? m.createdAt.replace('T', ' ').slice(0, 16) : ''}
                                    </span>
                                  </div>
                                  <p className="text-slate-700 whitespace-pre-wrap leading-relaxed">{m.message}</p>
                                  {(m.reservationId || m.tourTitle) && (
                                    <div className="flex flex-wrap gap-1.5 mt-2">
                                      {m.reservationId && (
                                        <span className="px-2 py-0.5 rounded bg-white border border-slate-200 text-[10px] font-medium text-slate-600">
                                          Заявка #{m.reservationId}
                                        </span>
                                      )}
                                      {m.tourTitle && (
                                        <span className="px-2 py-0.5 rounded bg-white border border-slate-200 text-[10px] font-medium text-slate-600">
                                          Тур: {m.tourTitle}
                                        </span>
                                      )}
                                    </div>
                                  )}
                                </div>
                              );
                            })
                          )}
                        </div>

                        {clientMsgError && (
                          <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs">
                            {clientMsgError}
                          </div>
                        )}

                        <form
                          onSubmit={(e) => handleSendMessageToClient(e, selectedClientDetails.id)}
                          className="space-y-2.5 bg-slate-50 p-3.5 rounded-xl border border-slate-200/80"
                        >
                          <select
                            value={clientMsgContext}
                            onChange={(e) => setClientMsgContext(e.target.value)}
                            className="w-full border border-slate-200 rounded-lg px-2.5 py-2 text-xs bg-white text-slate-700 outline-none focus:border-blue-500"
                          >
                            <option value="">Без привязки к заявке/туру</option>
                            {clientBookings.map((b) => (
                              <option key={`res-${b.id}`} value={`res:${b.id}`}>
                                Заявка #{b.id} — {b.tourTitle}
                              </option>
                            ))}
                            {tours.map((t) => (
                              <option key={`tour-${t.id}`} value={`tour:${t.id}`}>
                                Тур: {t.title}
                              </option>
                            ))}
                          </select>
                          <textarea
                            rows="3"
                            required
                            placeholder="Текст уведомления для клиента..."
                            value={clientMsgText}
                            onChange={(e) => setClientMsgText(e.target.value)}
                            className="w-full border border-slate-200 rounded-lg p-2.5 text-xs bg-white text-slate-900 outline-none focus:border-blue-500"
                          />
                          <button
                            type="submit"
                            disabled={sendingClientMsg}
                            className="w-full bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-xs font-semibold py-2 rounded-xl transition cursor-pointer"
                          >
                            {sendingClientMsg ? 'Отправка...' : 'Отправить сообщение'}
                          </button>
                        </form>
                      </div>
                    )}
                  </SideDetailPanel>
                );
              })()}
            </div>
          ) : (
            <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-5 sm:p-6">

          {activeTab === 'tours' && (
            <div>
              <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-4 gap-3">
                <div>
                  <h2 className="text-xl font-bold text-slate-900">Каталог туров</h2>
                  <p className="text-slate-500 text-xs sm:text-sm mt-0.5">
                    Управление турами, активностью, участниками и пакетными действиями ({filteredTours.length})
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
                  <input
                    type="text"
                    placeholder="Поиск по названию..."
                    value={tourSearch}
                    onChange={(e) => setTourSearch(e.target.value)}
                    className="border border-slate-200 px-3 py-2 rounded-xl text-sm bg-slate-50/70 focus:bg-white text-slate-900 outline-none focus:border-blue-500 w-full md:w-56"
                  />
                  <button
                    type="button"
                    onClick={() => setShowTourFilterModal(true)}
                    className="bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs sm:text-sm px-3.5 py-2 rounded-xl font-medium transition flex items-center gap-1.5 cursor-pointer"
                  >
                    <svg className="w-4 h-4 text-slate-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z" />
                    </svg>
                    <span>Фильтр</span>
                    {(tourFilters.destination || tourFilters.minPrice || tourFilters.maxPrice || tourFilters.visaRequired !== '' || tourFilters.minSeats || tourFilters.startDate || tourFilters.maxStartDate || tourFilters.endDate || tourFilters.hotelStars || tourFilters.mealType || tourFilters.transportType) && <span className="w-2 h-2 bg-blue-600 rounded-full"></span>}
                  </button>
                  <button
                    type="button"
                    onClick={() => { resetTourForm(); setShowAddTourModal(true); }}
                    className="bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm px-4 py-2 rounded-xl font-semibold shadow-2xs transition whitespace-nowrap cursor-pointer"
                  >
                    + Добавить тур
                  </button>
                </div>
              </div>

              {/* Multi-tour selection bar for Employees */}
              {filteredTours.length > 0 && (
                <div className="mb-4 px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200/80 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-3">
                    <label className="inline-flex items-center gap-2 font-medium text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={filteredTours.length > 0 && selectedTourIds.length === filteredTours.length}
                        onChange={(e) =>
                          setSelectedTourIds(e.target.checked ? filteredTours.map((t) => t.id) : [])
                        }
                        className="rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
                      />
                      <span>Выбрать все ({filteredTours.length})</span>
                    </label>
                    {selectedTourIds.length > 0 && (
                      <span className="text-slate-500">Выбрано: {selectedTourIds.length}</span>
                    )}
                  </div>
                  {selectedTourIds.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleBatchTourActive(true)}
                        className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-medium cursor-pointer"
                      >
                        Активировать
                      </button>
                      <button
                        type="button"
                        onClick={() => handleBatchTourActive(false)}
                        className="px-3 py-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 font-medium cursor-pointer"
                      >
                        Деактивировать
                      </button>
                      <button
                        type="button"
                        onClick={handleBatchDeleteTours}
                        className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-medium cursor-pointer"
                      >
                        Удалить ({selectedTourIds.length})
                      </button>
                    </div>
                  )}
                </div>
              )}

              {tourFilters.maxStartDate && (
                <div className="mb-4 flex items-center justify-between bg-slate-50 border border-slate-200 text-slate-700 text-xs px-3.5 py-2 rounded-xl">
                  <span>Показаны туры с ближайшим отправлением ({tourFilters.startDate} — {tourFilters.maxStartDate})</span>
                  <button
                    type="button"
                    onClick={() => setTourFilters(emptyTourFilters)}
                    className="font-semibold text-blue-600 hover:text-blue-700 cursor-pointer"
                  >
                    Сбросить фильтр ✕
                  </button>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {filteredTours.map((tour) => {
                  const photoIdx = tourPhotoIndices[tour.id] || 0;
                  const photosLen = tour.photos?.length || 0;

                  return (
                    <StaffTourCard
                      key={tour.id}
                      tour={tour}
                      photoIdx={photoIdx}
                      participantsCount={tourParticipantsMap[tour.id]?.length || 0}
                      selectable
                      selected={selectedTourIds.includes(tour.id)}
                      onToggleSelect={(checked) =>
                        setSelectedTourIds((prev) =>
                          checked ? [...prev, tour.id] : prev.filter((id) => id !== tour.id)
                        )
                      }
                      onPrevPhoto={() => photosLen > 1 && handlePrevPhoto(tour.id, photosLen)}
                      onNextPhoto={() => photosLen > 1 && handleNextPhoto(tour.id, photosLen)}
                      onOpenParticipants={() => setSelectedTourParticipants(tour)}
                      onToggleActive={() => handleToggleTourActive(tour)}
                      onEdit={() => {
                        setEditingTour(tour);
                        setTourForm({
                          ...tour,
                          isActive: tour.isActive !== false,
                          visaRequired: Boolean(tour.visaRequired),
                          hotel: tour.hotel ? {
                            id: tour.hotel.id || null,
                            name: tour.hotel.name || '',
                            stars: tour.hotel.stars || 4,
                            city: tour.hotel.city || '',
                            country: tour.hotel.country || ''
                          } : { name: '', stars: 4, city: '', country: '' },
                          mealType: typeof tour.mealType === 'object' ? (tour.mealType?.code || 'BB') : (tour.mealType || 'BB'),
                          transportType: typeof tour.transportType === 'object' ? (tour.transportType?.code || 'FLIGHT') : (tour.transportType || 'FLIGHT')
                        });
                        setShowAddTourModal(true);
                      }}
                      onDelete={() =>
                        setDeleteConfirmModal({
                          show: true,
                          type: 'tour',
                          id: tour.id,
                          name: tour.title,
                          title: 'Подтверждение удаления',
                          confirmLabel: 'Удалить',
                          callback: async () => {
                            await deleteWithCheck(`${API_BASE}/tours/${tour.id}`);
                          }
                        })
                      }
                    />
                  );
                })}
              </div>
            </div>
          )}

          {activeTab === 'notifications' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-7">
                <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
                  <div>
                    <h2 className="text-xl font-bold text-slate-900 mb-0.5">Центр уведомлений</h2>
                    <p className="text-slate-500 text-xs sm:text-sm">Нажмите на уведомление, чтобы открыть диалог и отметить прочитанным.</p>
                  </div>
                  {unreadNotificationsCount > 0 && (
                    <button
                      type="button"
                      onClick={handleMarkAllNotificationsRead}
                      className="px-3.5 py-2 bg-blue-50 hover:bg-blue-100 text-blue-700 rounded-xl text-xs font-semibold transition cursor-pointer"
                    >
                      Отметить все прочитанными
                    </button>
                  )}
                </div>

                <div className="space-y-3">
                  {notifications.length === 0 ? (
                    <p className="text-sm text-slate-400 py-8 text-center border border-dashed border-slate-200 rounded-xl bg-slate-50/40">
                      Нет новых уведомлений.
                    </p>
                  ) : (
                    notifications.map((n) => {
                      const isRead = n.isRead ?? n.read ?? false;
                      const createdLabel = n.createdAt ? n.createdAt.replace('T', ' ').slice(0, 16) : (n.date || '');
                      return (
                        <div
                          key={n.id}
                          onClick={() => handleOpenNotification(n)}
                          className={`p-4 rounded-xl border flex flex-wrap justify-between items-start gap-3 cursor-pointer transition ${
                            isRead ? 'bg-slate-50/70 border-slate-200/80 hover:bg-slate-100/70' : 'bg-blue-50/60 border-blue-200 hover:bg-blue-50'
                          }`}
                        >
                          <div className="flex items-start gap-3">
                            <span className={`mt-1.5 w-2 h-2 rounded-full shrink-0 ${isRead ? 'bg-slate-300' : 'bg-blue-600'}`} />
                            <div className="space-y-1">
                              <div className="flex flex-wrap items-center gap-2">
                                {n.senderName && n.senderRole !== 'SYSTEM' && (
                                  <span className="text-xs font-semibold text-slate-900">{n.senderName}</span>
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
                              {n.title && <h4 className="font-bold text-slate-900 text-sm">{n.title}</h4>}
                              <p className="text-sm text-slate-800 font-medium">{n.message || n.text}</p>
                              {createdLabel && <span className="text-xs text-slate-400 block">{createdLabel}</span>}
                            </div>
                          </div>
                          {(n.clientId || n.senderId || n.reservationId) && (
                            <span className="text-xs font-medium text-blue-600 shrink-0">
                              Открыть →
                            </span>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              </div>

              {/* Staff Peer Messaging (Employee <-> Employee / Admin) */}
              <div className="lg:col-span-5 bg-slate-50/80 border border-slate-200/80 rounded-2xl p-5 space-y-4">
                <div>
                  <h3 className="text-base font-bold text-slate-900">Переписка с коллегами</h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Служебные сообщения сотрудникам и администраторам
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Собеседник</label>
                  <select
                    value={selectedPeerUserId}
                    onChange={(e) => {
                      const val = e.target.value;
                      setSelectedPeerUserId(val);
                      loadPeerConversation(val);
                    }}
                    className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs sm:text-sm bg-white text-slate-900 outline-none focus:border-blue-500"
                  >
                    <option value="">Выберите сотрудника или администратора...</option>
                    {staffUsers.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.firstName} {u.lastName} ({u.role === 'ADMIN' ? 'Администратор' : 'Сотрудник'}) — {u.email}
                      </option>
                    ))}
                  </select>
                </div>

                {selectedPeerUserId && (
                  <>
                    <div className="max-h-64 overflow-y-auto space-y-2 pr-1">
                      {loadingPeerConv ? (
                        <p className="text-xs text-slate-400 text-center py-4">Загрузка переписки...</p>
                      ) : peerConversation.length === 0 ? (
                        <p className="text-xs text-slate-400 text-center py-4 border border-dashed border-slate-200 rounded-xl bg-white">
                          Переписка с выбранным коллегой пока пуста.
                        </p>
                      ) : (
                        peerConversation.map((m) => {
                          const isMine = m.senderId === Number(localStorage.getItem('userId'));
                          return (
                            <div
                              key={m.id}
                              className={`p-3 rounded-xl border text-xs ${
                                isMine ? 'bg-blue-50/70 border-blue-200/80 ml-5' : 'bg-white border-slate-200/80 mr-5'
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
                              <p className="text-slate-700 whitespace-pre-wrap">{m.message}</p>
                            </div>
                          );
                        })
                      )}
                    </div>

                    {peerMsgError && (
                      <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs">
                        {peerMsgError}
                      </div>
                    )}

                    <form onSubmit={handleSendPeerMessage} className="space-y-2.5">
                      <textarea
                        rows="3"
                        required
                        placeholder="Напишите сообщение коллеге..."
                        value={peerMsgText}
                        onChange={(e) => setPeerMsgText(e.target.value)}
                        className="w-full border border-slate-200 rounded-xl p-2.5 text-xs bg-white text-slate-900 outline-none focus:border-blue-500"
                      />
                      <button
                        type="submit"
                        disabled={sendingPeerMsg}
                        className="w-full bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-xs font-semibold py-2 rounded-xl transition cursor-pointer"
                      >
                        {sendingPeerMsg ? 'Отправка...' : 'Отправить сообщение'}
                      </button>
                    </form>
                  </>
                )}
              </div>
            </div>
          )}

          {activeTab === 'payments' && (
            <PaymentControlSection
              payments={payments}
              reservations={applications}
              openCreateRequest={paymentModalRequest}
              onRefresh={fetchAllData}
              onNotify={showNotify}
            />
          )}

          {activeTab === 'profile' && (
            <div className="max-w-2xl mx-auto py-2">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 mb-6 border-b border-slate-100">
                <div className="flex items-center gap-4">
                  <div className="w-16 h-16 rounded-2xl bg-blue-600 text-white flex items-center justify-center text-xl font-bold shadow-xs shrink-0">
                    {employeeInitials || 'С'}
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-xl font-bold text-slate-900">{employeeDisplayName}</h2>
                      <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200/80">
                        {profile.role === 'ADMIN' ? 'Администратор' : 'Менеджер'}
                      </span>
                    </div>
                    <p className="text-sm text-slate-500 mt-0.5">{profile.email || 'Email не указан'}</p>
                    {profile.phone && (
                      <p className="text-xs text-slate-400 mt-0.5">{profile.phone}</p>
                    )}
                  </div>
                </div>
              </div>

              {profileFeedback.text && (
                <div
                  className={`mb-5 px-4 py-3 rounded-xl border text-sm ${
                    profileFeedback.type === 'success'
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                      : 'bg-rose-50 border-rose-200 text-rose-800'
                  }`}
                >
                  {profileFeedback.text}
                </div>
              )}

              <form onSubmit={handleProfileSave} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1.5">Имя</label>
                    <input
                      type="text"
                      value={profile.firstName}
                      onChange={(e) => setProfile({ ...profile, firstName: e.target.value })}
                      className="w-full border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 bg-slate-50/70 focus:bg-white outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1.5">Фамилия</label>
                    <input
                      type="text"
                      value={profile.lastName}
                      onChange={(e) => setProfile({ ...profile, lastName: e.target.value })}
                      className="w-full border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 bg-slate-50/70 focus:bg-white outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1.5">Email</label>
                    <input
                      type="email"
                      value={profile.email}
                      onChange={(e) => setProfile({ ...profile, email: e.target.value })}
                      className="w-full border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 bg-slate-50/70 focus:bg-white outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1.5">Телефон</label>
                    <input
                      type="text"
                      value={profile.phone}
                      onChange={(e) => setProfile({ ...profile, phone: e.target.value })}
                      placeholder="+375..."
                      className="w-full border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 bg-slate-50/70 focus:bg-white outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition"
                    />
                  </div>
                </div>

                <div className="pt-2 flex justify-end">
                  <button
                    type="submit"
                    disabled={savingProfile}
                    className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm rounded-xl font-semibold transition shadow-xs cursor-pointer"
                  >
                    {savingProfile ? 'Сохранение...' : 'Сохранить изменения'}
                  </button>
                </div>
              </form>
            </div>
          )}
            </div>
          )}
        </main>
      </div>

      {/* МОДАЛЬНОЕ ОКНО: Расширенные фильтры туров */}
      {showTourFilterModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl max-w-lg w-full p-6 shadow-xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center border-b pb-3">
              <h3 className="text-lg font-bold text-gray-900">Фильтры туров</h3>
              <button onClick={() => setShowTourFilterModal(false)} className="text-gray-400 hover:text-gray-700 text-xl font-bold">✕</button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-gray-700 mb-1">Направление</label>
                <input
                  type="text"
                  placeholder="Например: Минск, Турция..."
                  value={tourFilters.destination}
                  onChange={(e) => setTourFilters({ ...tourFilters, destination: e.target.value })}
                  className="w-full border border-gray-300 p-2 rounded-lg text-sm bg-white text-gray-900"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">Мин. цена (BYN)</label>
                  <input
                    type="number"
                    placeholder="0"
                    value={tourFilters.minPrice}
                    onChange={(e) => setTourFilters({ ...tourFilters, minPrice: e.target.value })}
                    className="w-full border border-gray-300 p-2 rounded-lg text-sm bg-white text-gray-900"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">Макс. цена (BYN)</label>
                  <input
                    type="number"
                    placeholder="10000"
                    value={tourFilters.maxPrice}
                    onChange={(e) => setTourFilters({ ...tourFilters, maxPrice: e.target.value })}
                    className="w-full border border-gray-300 p-2 rounded-lg text-sm bg-white text-gray-900"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">Дата с</label>
                  <input
                    type="date"
                    value={tourFilters.startDate}
                    onChange={(e) => setTourFilters({ ...tourFilters, startDate: e.target.value })}
                    className="w-full border border-gray-300 p-2 rounded-lg text-sm bg-white text-gray-900"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">Дата по</label>
                  <input
                    type="date"
                    value={tourFilters.endDate}
                    onChange={(e) => setTourFilters({ ...tourFilters, endDate: e.target.value })}
                    className="w-full border border-gray-300 p-2 rounded-lg text-sm bg-white text-gray-900"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">Мин. свободных мест</label>
                  <input
                    type="number"
                    min="1"
                    placeholder="1"
                    value={tourFilters.minSeats}
                    onChange={(e) => setTourFilters({ ...tourFilters, minSeats: e.target.value })}
                    className="w-full border border-gray-300 p-2 rounded-lg text-sm bg-white text-gray-900"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">Звезды отеля</label>
                  <select
                    value={tourFilters.hotelStars}
                    onChange={(e) => setTourFilters({ ...tourFilters, hotelStars: e.target.value })}
                    className="w-full border border-gray-300 p-2 rounded-lg text-sm bg-white text-gray-900"
                  >
                    <option value="">Любые звезды</option>
                    <option value="1">1 звезда</option>
                    <option value="2">2 звезды</option>
                    <option value="3">3 звезды</option>
                    <option value="4">4 звезды</option>
                    <option value="5">5 звезд</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">Тип питания</label>
                  <select
                    value={tourFilters.mealType}
                    onChange={(e) => setTourFilters({ ...tourFilters, mealType: e.target.value })}
                    className="w-full border border-gray-300 p-2 rounded-lg text-sm bg-white text-gray-900"
                  >
                    <option value="">Любое питание</option>
                    {mealTypes.map(meal => (
                      <option key={meal.id} value={meal.code}>{meal.name} ({meal.code})</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">Транспорт</label>
                  <select
                    value={tourFilters.transportType}
                    onChange={(e) => setTourFilters({ ...tourFilters, transportType: e.target.value })}
                    className="w-full border border-gray-300 p-2 rounded-lg text-sm bg-white text-gray-900"
                  >
                    <option value="">Любой транспорт</option>
                    {transportTypes.map(trans => (
                      <option key={trans.id} value={trans.code}>{trans.name} ({trans.code})</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-gray-700 mb-1">Визовый режим</label>
                <select
                  value={tourFilters.visaRequired}
                  onChange={(e) => setTourFilters({ ...tourFilters, visaRequired: e.target.value })}
                  className="w-full border border-gray-300 p-2 rounded-lg text-sm bg-white text-gray-900"
                >
                  <option value="">Все</option>
                  <option value="true">Нужна виза</option>
                  <option value="false">Без визы</option>
                </select>
              </div>
            </div>

            <div className="flex justify-between items-center pt-3 border-t">
              <button
                onClick={() => setTourFilters(emptyTourFilters)}
                className="px-4 py-2 text-sm text-red-600 hover:bg-red-50 rounded-lg font-medium"
              >
                Удалить фильтры
              </button>
              <div className="space-x-2">
                <button onClick={() => setShowTourFilterModal(false)} className="px-4 py-2 text-sm text-gray-600 hover:bg-gray-100 rounded-lg">Закрыть</button>
                <button onClick={() => setShowTourFilterModal(false)} className="px-4 py-2 text-sm bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg font-medium">Применить</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* МОДАЛЬНОЕ ОКНО: Список участников по выбранному туру */}
      {selectedTourParticipants && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl max-w-2xl w-full shadow-2xl max-h-[90vh] flex flex-col overflow-hidden">
            <div className="sticky top-0 bg-white z-10 px-6 py-4 border-b flex justify-between items-center">
              <div>
                <h3 className="text-xl font-bold text-gray-900">Участники тура</h3>
                <p className="text-sm text-indigo-600 font-medium">{selectedTourParticipants.title}</p>
              </div>
              <button onClick={() => { setSelectedTourParticipants(null); setEditingParticipant(null); }} className="text-gray-400 hover:text-gray-700 text-xl font-bold">✕</button>
            </div>

            <div className="p-6 overflow-y-auto space-y-3">
              {editingParticipant && (
                <form onSubmit={handleSaveParticipant} className="bg-indigo-50/50 p-4 rounded-xl border border-indigo-200 mb-4 space-y-3">
                  <h4 className="font-bold text-sm text-indigo-900">Редактирование туриста: {editingParticipant.fullName}</h4>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      placeholder="Имя"
                      value={participantForm.firstName}
                      onChange={(e) => setParticipantForm({ ...participantForm, firstName: e.target.value })}
                      className="border border-gray-300 p-2 rounded text-xs bg-white text-gray-900"
                      required
                    />
                    <input
                      type="text"
                      placeholder="Фамилия"
                      value={participantForm.lastName}
                      onChange={(e) => setParticipantForm({ ...participantForm, lastName: e.target.value })}
                      className="border border-gray-300 p-2 rounded text-xs bg-white text-gray-900"
                      required
                    />
                    <input
                      type="text"
                      placeholder="Паспорт"
                      value={participantForm.passportNumber}
                      onChange={(e) => setParticipantForm({ ...participantForm, passportNumber: e.target.value })}
                      className="border border-gray-300 p-2 rounded text-xs bg-white text-gray-900 uppercase"
                      required
                    />
                    <input
                      type="date"
                      value={participantForm.birthDate}
                      onChange={(e) => setParticipantForm({ ...participantForm, birthDate: e.target.value })}
                      className="border border-gray-300 p-2 rounded text-xs bg-white text-gray-900"
                      required
                    />
                  </div>
                  <div className="flex justify-end space-x-2">
                    <button type="button" onClick={() => setEditingParticipant(null)} className="px-3 py-1 text-xs text-gray-600 bg-gray-100 hover:bg-gray-200 rounded">Отмена</button>
                    <button type="submit" className="px-3 py-1 text-xs bg-indigo-600 hover:bg-indigo-700 text-white rounded font-medium">Сохранить</button>
                  </div>
                </form>
              )}

              {(tourParticipantsMap[selectedTourParticipants.id] || []).length === 0 ? (
                <p className="text-sm text-gray-500 py-4 text-center">На этот тур пока нет забронированных участников.</p>
              ) : (
                (tourParticipantsMap[selectedTourParticipants.id] || []).map((t, index) => {
                  const matchingApp = applications.find(a =>
                    a.id === t.reservationId ||
                    (a.tourId === selectedTourParticipants.id && a.tourists?.some(tourist => tourist.id === t.id || tourist.passportNumber === t.passportNumber))
                  );
                  const clientPhone = matchingApp?.clientPhone || 'Телефон не указан';

                  return (
                    <div key={t.id || index} className="border p-3 rounded-lg text-sm bg-gray-50 flex justify-between items-center gap-2">
                      <div>
                        <p className="font-bold text-gray-900">{index + 1}. {t.fullName}</p>
                        <p className="text-xs text-gray-500">Паспорт: {t.passportNumber} | ДР: {t.birthDate}</p>
                      </div>
                      <div className="flex items-center space-x-2">
                        <span className="inline-flex items-center gap-1 text-xs bg-blue-50 text-blue-700 px-2.5 py-1 rounded-lg font-mono font-medium">
                          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
                          </svg>
                          {clientPhone}
                        </span>
                        <button
                          onClick={() => handleEditParticipant(t)}
                          className="bg-blue-50 text-blue-600 hover:bg-blue-100 text-xs px-2.5 py-1 rounded-lg font-medium inline-flex items-center gap-1 cursor-pointer"
                          title="Редактировать"
                        >
                          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                          </svg>
                        </button>
                        <button
                          onClick={() => handleDeleteParticipant(t)}
                          className="bg-rose-50 text-rose-600 hover:bg-rose-100 text-xs px-2.5 py-1 rounded-lg font-medium inline-flex items-center gap-1 cursor-pointer"
                          title="Удалить"
                        >
                          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                          </svg>
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* МОДАЛЬНОЕ ОКНО: Оформление бронирования тура */}
      {selectedClientForBooking && (
        <div className="fixed inset-0 bg-slate-900/45 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-4xl w-full shadow-2xl max-h-[90vh] flex flex-col overflow-hidden text-slate-900">
            <div className="sticky top-0 bg-white z-10 px-6 py-4 border-b border-slate-100 flex flex-wrap justify-between items-center gap-3">
              <div>
                <h3 className="text-lg sm:text-xl font-bold tracking-tight text-slate-900">
                  {showBookingMessageStep
                    ? 'Сообщение клиенту'
                    : selectedTour
                    ? 'Оформление бронирования'
                    : 'Выбор тура для бронирования'}
                </h3>
                {clients.length > 0 ? (
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-xs">
                    <span className="text-slate-500 font-medium">Клиент:</span>
                    <select
                      value={selectedClientForBooking?.id || ''}
                      onChange={(e) => {
                        const chosen = clients.find((c) => Number(c.id) === Number(e.target.value));
                        if (chosen) {
                          setSelectedClientForBooking(chosen);
                          setBookingError('');
                        }
                      }}
                      className="border border-slate-200 rounded-lg px-2.5 py-1 text-xs font-semibold text-blue-700 bg-blue-50/60 focus:bg-white outline-none focus:border-blue-500 cursor-pointer max-w-sm"
                    >
                      <option value="">Выберите клиента...</option>
                      {clients.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.firstName} {c.lastName} ({c.email})
                        </option>
                      ))}
                    </select>
                  </div>
                ) : (
                  <p className="text-xs sm:text-sm text-blue-600 font-medium mt-0.5">
                    Клиент: {selectedClientForBooking.firstName} {selectedClientForBooking.lastName}
                    {selectedClientForBooking.email ? ` · ${selectedClientForBooking.email}` : ''}
                  </p>
                )}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedClientForBooking(null);
                    setSelectedTour(null);
                    setShowBookingMessageStep(false);
                  }}
                  className="w-8 h-8 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 flex items-center justify-center font-bold text-sm transition cursor-pointer"
                  aria-label="Закрыть окно"
                >
                  ✕
                </button>
              </div>
            </div>

            {/* Workflow step options bar */}
            <div className="px-6 py-2.5 bg-slate-50/80 border-b border-slate-100 flex flex-wrap items-center gap-2 text-xs">
              <button
                type="button"
                onClick={() => {
                  setShowBookingMessageStep(false);
                  setSelectedTour(null);
                }}
                className={`px-3 py-1.5 rounded-lg font-semibold transition cursor-pointer ${
                  !showBookingMessageStep && !selectedTour
                    ? 'bg-blue-600 text-white shadow-2xs'
                    : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
                }`}
              >
                1. Выбор тура
              </button>
              <button
                type="button"
                disabled={!selectedTour}
                onClick={() => setShowBookingMessageStep(false)}
                className={`px-3 py-1.5 rounded-lg font-semibold transition ${
                  !showBookingMessageStep && selectedTour
                    ? 'bg-blue-600 text-white shadow-2xs cursor-pointer'
                    : selectedTour
                    ? 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100 cursor-pointer'
                    : 'bg-slate-100 text-slate-400 cursor-not-allowed'
                }`}
              >
                2. Туристы и оформление
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowBookingMessageStep(true);
                  loadClientConversation(selectedClientForBooking.id);
                }}
                className={`px-3 py-1.5 rounded-lg font-semibold transition cursor-pointer ${
                  showBookingMessageStep
                    ? 'bg-blue-600 text-white shadow-2xs'
                    : 'bg-white text-slate-700 border border-slate-200 hover:bg-blue-50 hover:text-blue-700 hover:border-blue-200'
                }`}
              >
                3. Написать сообщение
              </button>
            </div>

            <div className="p-6 overflow-y-auto">
              {showBookingMessageStep ? (
                <div className="space-y-4">
                  <div className="bg-slate-50/90 border border-slate-200/80 rounded-xl p-4 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div>
                      <p className="font-semibold text-slate-900">
                        Уведомление для клиента: {selectedClientForBooking.firstName} {selectedClientForBooking.lastName}
                      </p>
                      <p className="text-slate-500 mt-0.5">
                        {selectedTour
                          ? `Контекст тура: ${selectedTour.title} (${selectedTour.startDate} — ${selectedTour.endDate})`
                          : 'Сообщение будет доставлено в центр уведомлений клиента'}
                      </p>
                    </div>
                    {selectedTour && (
                      <button
                        type="button"
                        onClick={() => setShowBookingMessageStep(false)}
                        className="text-blue-600 hover:underline font-semibold cursor-pointer"
                      >
                        ← Вернуться к оформлению
                      </button>
                    )}
                  </div>

                  <div className="max-h-60 overflow-y-auto space-y-2 pr-1">
                    {loadingConversation ? (
                      <p className="text-xs text-slate-400 py-4 text-center">Загрузка переписки...</p>
                    ) : clientConversation.length === 0 ? (
                      <p className="text-xs text-slate-400 py-4 text-center border border-dashed border-slate-200 rounded-xl bg-slate-50/40">
                        История переписки с этим клиентом пока пуста.
                      </p>
                    ) : (
                      clientConversation.map((m) => {
                        const isFromClient = m.senderRole === 'CLIENT';
                        return (
                          <div
                            key={m.id}
                            className={`p-3 rounded-xl border text-xs ${
                              isFromClient
                                ? 'bg-slate-50 border-slate-200/80 mr-6'
                                : 'bg-blue-50/70 border-blue-200/80 ml-6'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2 mb-1">
                              <span className="font-semibold text-slate-900">
                                {m.senderName} ({isFromClient ? 'Клиент' : 'Менеджер'})
                              </span>
                              <span className="text-[10px] text-slate-400">
                                {m.createdAt ? m.createdAt.replace('T', ' ').slice(0, 16) : ''}
                              </span>
                            </div>
                            <p className="text-slate-700 whitespace-pre-wrap">{m.message}</p>
                            {(m.reservationId || m.tourTitle) && (
                              <div className="flex flex-wrap gap-1.5 mt-1.5">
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
                      })
                    )}
                  </div>

                  {clientMsgError && (
                    <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs">
                      {clientMsgError}
                    </div>
                  )}

                  <form
                    onSubmit={(e) =>
                      handleSendMessageToClient(e, selectedClientForBooking.id, selectedTour?.id || null)
                    }
                    className="bg-slate-50 p-4 rounded-xl border border-slate-200/80 space-y-3"
                  >
                    {!selectedTour && (
                      <div>
                        <label className="block text-xs font-semibold text-slate-600 mb-1">
                          Контекст (заявка или тур)
                        </label>
                        <select
                          value={clientMsgContext}
                          onChange={(e) => setClientMsgContext(e.target.value)}
                          className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs bg-white text-slate-800 outline-none focus:border-blue-500"
                        >
                          <option value="">Без привязки к заявке/туру</option>
                          {applications
                            .filter((a) => a.clientId === selectedClientForBooking.id)
                            .map((b) => (
                              <option key={`bmod-res-${b.id}`} value={`res:${b.id}`}>
                                Заявка #{b.id} — {b.tourTitle}
                              </option>
                            ))}
                          {tours.map((t) => (
                            <option key={`bmod-tour-${t.id}`} value={`tour:${t.id}`}>
                              Тур: {t.title}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1">
                        Сообщение для клиента
                      </label>
                      <textarea
                        rows="3"
                        required
                        placeholder="Введите сообщение..."
                        value={clientMsgText}
                        onChange={(e) => setClientMsgText(e.target.value)}
                        className="w-full border border-slate-200 rounded-xl p-3 text-sm bg-white text-slate-900 outline-none focus:border-blue-500"
                      />
                    </div>
                    <div className="flex justify-end gap-2">
                      <button
                        type="submit"
                        disabled={sendingClientMsg}
                        className="bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-xs sm:text-sm px-5 py-2.5 rounded-xl font-semibold shadow-2xs transition cursor-pointer"
                      >
                        {sendingClientMsg ? 'Отправка...' : 'Отправить сообщение'}
                      </button>
                    </div>
                  </form>
                </div>
              ) : !selectedTour ? (
                <div className="space-y-4">
                  <TourSelectionPicker
                    tours={tours}
                    onSelectTour={handleSelectTourForBooking}
                  />
                  <div className="flex justify-end pt-3 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => {
                        setShowBookingMessageStep(true);
                        loadClientConversation(selectedClientForBooking.id);
                      }}
                      className="px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold transition cursor-pointer"
                    >
                      Написать сообщение
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-5">
                  <div className="bg-slate-50 p-4 sm:p-5 rounded-2xl border border-slate-200/80 space-y-4">
                    <div className="flex flex-wrap justify-between items-start gap-2">
                      <div>
                        <h4 className="font-bold text-slate-900 text-lg">{selectedTour.title}</h4>
                        <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                          {selectedTour.destination} · {selectedTour.startDate} — {selectedTour.endDate}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setSelectedTour(null)}
                        className="text-xs text-blue-600 hover:underline font-semibold cursor-pointer"
                      >
                        ← Назад к выбору
                      </button>
                    </div>

                    {selectedTour.photos && selectedTour.photos.length > 0 && (
                      <div className="relative w-full h-56 sm:h-64 rounded-xl overflow-hidden bg-slate-200">
                        <img src={selectedTour.photos[modalPhotoIndex]} alt="" className="w-full h-full object-cover" />
                        {selectedTour.photos.length > 1 && (
                          <>
                            <button
                              type="button"
                              onClick={() => setModalPhotoIndex((modalPhotoIndex - 1 + selectedTour.photos.length) % selectedTour.photos.length)}
                              className="absolute left-3 top-1/2 -translate-y-1/2 bg-white/90 text-slate-800 w-9 h-9 rounded-full text-sm shadow hover:bg-white transition flex items-center justify-center cursor-pointer"
                            >
                              ❮
                            </button>
                            <button
                              type="button"
                              onClick={() => setModalPhotoIndex((modalPhotoIndex + 1) % selectedTour.photos.length)}
                              className="absolute right-3 top-1/2 -translate-y-1/2 bg-white/90 text-slate-800 w-9 h-9 rounded-full text-sm shadow hover:bg-white transition flex items-center justify-center cursor-pointer"
                            >
                              ❯
                            </button>
                            <span className="absolute bottom-3 right-3 bg-slate-900/75 text-white text-xs px-2.5 py-1 rounded-full font-mono">
                              {modalPhotoIndex + 1} / {selectedTour.photos.length}
                            </span>
                          </>
                        )}
                      </div>
                    )}

                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs text-slate-700 bg-white p-4 rounded-xl border border-slate-200/80">
                      <div>
                        <span className="text-slate-400 block mb-0.5">Отель</span>
                        <p className="font-semibold text-slate-900">{selectedTour.hotel?.name || 'Не указан'} ({'★'.repeat(selectedTour.hotel?.stars || 0)})</p>
                      </div>
                      <div>
                        <span className="text-slate-400 block mb-0.5">Питание</span>
                        <p className="font-semibold text-slate-900">{selectedTour.mealType?.name || selectedTour.mealType?.code || selectedTour.mealType || 'Не указано'}</p>
                      </div>
                      <div>
                        <span className="text-slate-400 block mb-0.5">Транспорт</span>
                        <p className="font-semibold text-slate-900">{selectedTour.transportType?.name || selectedTour.transportType?.code || selectedTour.transportType || 'Не указан'}</p>
                      </div>
                      <div>
                        <span className="text-slate-400 block mb-0.5">Визовый режим</span>
                        <p className="font-semibold text-slate-900">{selectedTour.visaRequired ? 'Нужна виза' : 'Без визы'}</p>
                      </div>
                      <div>
                        <span className="text-slate-400 block mb-0.5">Свободно мест</span>
                        <p className="font-semibold text-emerald-700">{selectedTour.availableSeats} / {selectedTour.totalSeats}</p>
                      </div>
                      <div>
                        <span className="text-slate-400 block mb-0.5">Цена за 1 чел.</span>
                        <p className="font-bold text-blue-600">{Number(selectedTour.price || 0).toLocaleString()} BYN</p>
                      </div>
                    </div>

                    {selectedTour.description && (
                      <div className="bg-white p-4 rounded-xl border border-slate-200/80">
                        <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block mb-1">Описание программы</span>
                        <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">{selectedTour.description}</p>
                      </div>
                    )}
                  </div>

                  <div className="border-t border-slate-100 pt-4">
                    <h4 className="font-bold text-sm text-slate-900 mb-3">Туристы в заявке</h4>
                    {bookingTourists.length > 0 && (
                      <div className="space-y-2 mb-4">
                        {bookingTourists.map((tourist, index) => (
                          <div key={index} className="bg-slate-50 rounded-xl p-3 flex justify-between items-center border border-slate-200/80">
                            <div>
                              <p className="font-semibold text-sm text-slate-900">{index + 1}. {tourist.fullName}</p>
                              <p className="text-xs text-slate-500">Паспорт: {tourist.passportNumber} · ДР: {tourist.birthDate}</p>
                            </div>
                            <button
                              type="button"
                              onClick={() => setBookingTourists(prev => prev.filter((_, i) => i !== index))}
                              className="text-rose-600 hover:underline text-xs font-semibold cursor-pointer"
                            >
                              Удалить
                            </button>
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="bg-slate-50 rounded-xl p-4 border border-slate-200/80 space-y-3">
                      <h5 className="font-semibold text-xs text-slate-600 uppercase tracking-wider">Добавить туриста</h5>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                        <div>
                          <label className="block text-[11px] font-medium text-slate-500 mb-1">Имя</label>
                          <input
                            type="text"
                            placeholder="Иван"
                            value={tempTourist.firstName}
                            onChange={(e) => setTempTourist({ ...tempTourist, firstName: e.target.value })}
                            className="w-full border border-slate-200 p-2.5 rounded-xl text-xs sm:text-sm bg-white text-slate-900 outline-none focus:border-blue-500"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-medium text-slate-500 mb-1">Фамилия</label>
                          <input
                            type="text"
                            placeholder="Иванов"
                            value={tempTourist.lastName}
                            onChange={(e) => setTempTourist({ ...tempTourist, lastName: e.target.value })}
                            className="w-full border border-slate-200 p-2.5 rounded-xl text-xs sm:text-sm bg-white text-slate-900 outline-none focus:border-blue-500"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-medium text-slate-500 mb-1">Паспорт (AB1234567)</label>
                          <input
                            type="text"
                            placeholder="AB1234567"
                            value={tempTourist.passportNumber}
                            onChange={(e) => setTempTourist({ ...tempTourist, passportNumber: e.target.value })}
                            className="w-full border border-slate-200 p-2.5 rounded-xl text-xs sm:text-sm bg-white text-slate-900 outline-none focus:border-blue-500 uppercase"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-medium text-slate-500 mb-1">Дата рождения</label>
                          <input
                            type="date"
                            value={tempTourist.birthDate}
                            onChange={(e) => setTempTourist({ ...tempTourist, birthDate: e.target.value })}
                            className="w-full border border-slate-200 p-2.5 rounded-xl text-xs sm:text-sm bg-white text-slate-900 outline-none focus:border-blue-500"
                          />
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={handleAddTourist}
                        className="bg-slate-900 hover:bg-slate-800 text-white text-xs px-4 py-2 rounded-xl font-semibold transition cursor-pointer"
                      >
                        + Добавить туриста
                      </button>
                    </div>
                  </div>

                  {bookingError && <p className="text-xs text-rose-700 bg-rose-50 p-3 rounded-xl border border-rose-200">{bookingError}</p>}

                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-slate-100 pt-4">
                    <div>
                      <p className="text-xs text-slate-500">Занимаем мест: <span className="font-bold text-slate-900">{bookingTourists.length}</span></p>
                      <p className="text-base font-bold text-slate-900">
                        Итоговая сумма: {(Number(selectedTour.price || 0) * bookingTourists.length).toLocaleString()} BYN
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setShowBookingMessageStep(true);
                          loadClientConversation(selectedClientForBooking.id);
                        }}
                        className="px-4 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs sm:text-sm font-semibold transition cursor-pointer"
                      >
                        Написать сообщение
                      </button>
                      <button
                        type="button"
                        onClick={handleConfirmBooking}
                        disabled={bookingTourists.length === 0 || !selectedClientForBooking?.id}
                        className="bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 text-white text-xs sm:text-sm px-6 py-2.5 rounded-xl font-semibold transition shadow-xs cursor-pointer"
                      >
                        Подтвердить оформление
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* МОДАЛЬНОЕ ОКНО: Добавление / Редактирование клиента */}
      {(showAddClientModal || editingClient) && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl max-w-md w-full p-6 shadow-xl">
            <h3 className="text-lg font-bold text-gray-900 mb-4">{editingClient ? 'Редактировать клиента' : 'Новый клиент'}</h3>
            <form onSubmit={handleSaveClient} className="space-y-3">
              <input
                type="text"
                placeholder="Имя"
                value={clientForm.firstName}
                onChange={(e) => setClientForm({ ...clientForm, firstName: e.target.value })}
                className="w-full border border-gray-300 p-2.5 rounded-lg text-sm text-gray-900 bg-white outline-none"
                required
              />
              <input
                type="text"
                placeholder="Фамилия"
                value={clientForm.lastName}
                onChange={(e) => setClientForm({ ...clientForm, lastName: e.target.value })}
                className="w-full border border-gray-300 p-2.5 rounded-lg text-sm text-gray-900 bg-white outline-none"
                required
              />
              <input
                type="email"
                placeholder="Email"
                value={clientForm.email}
                onChange={(e) => setClientForm({ ...clientForm, email: e.target.value })}
                className="w-full border border-gray-300 p-2.5 rounded-lg text-sm text-gray-900 bg-white outline-none"
                required
              />
              <input
                type="text"
                placeholder="Телефон (+375...)"
                value={clientForm.phone}
                onChange={(e) => setClientForm({ ...clientForm, phone: e.target.value })}
                className="w-full border border-gray-300 p-2.5 rounded-lg text-sm text-gray-900 bg-white outline-none"
              />
              <div className="flex justify-end space-x-2 pt-2">
                <button type="button" onClick={() => { setShowAddClientModal(false); setEditingClient(null); }} className="px-4 py-2 text-sm text-gray-600 hover:bg-gray-100 rounded-lg">Отмена</button>
                <button type="submit" className="px-4 py-2 text-sm bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg font-medium">Сохранить</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* МОДАЛЬНОЕ ОКНО: Создание / Редактирование тура */}
      {(showAddTourModal || editingTour) && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl max-w-2xl w-full shadow-xl max-h-[90vh] flex flex-col overflow-hidden">
            <div className="sticky top-0 bg-white z-10 px-6 py-4 border-b flex justify-between items-center">
              <h3 className="text-lg font-bold text-gray-900">{editingTour ? 'Редактировать тур' : 'Новый тур'}</h3>
              <button type="button" onClick={() => { setShowAddTourModal(false); setEditingTour(null); }} className="text-gray-400 hover:text-gray-700 text-xl font-bold">✕</button>
            </div>

            <form onSubmit={handleSaveTour} className="p-6 overflow-y-auto space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Название тура</label>
                  <input
                    type="text"
                    value={tourForm.title}
                    onChange={(e) => setTourForm({ ...tourForm, title: e.target.value })}
                    className="w-full border border-gray-300 p-2.5 rounded-lg text-sm text-gray-900 bg-white outline-none"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Направление</label>
                  <input
                    type="text"
                    value={tourForm.destination}
                    onChange={(e) => setTourForm({ ...tourForm, destination: e.target.value })}
                    className="w-full border border-gray-300 p-2.5 rounded-lg text-sm text-gray-900 bg-white outline-none"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Цена (BYN)</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={tourForm.price}
                    onChange={(e) => setTourForm({ ...tourForm, price: e.target.value })}
                    className="w-full border border-gray-300 p-2.5 rounded-lg text-sm text-gray-900 bg-white outline-none"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Всего мест</label>
                  <input
                    type="number"
                    min="1"
                    value={tourForm.totalSeats}
                    onChange={(e) => setTourForm({ ...tourForm, totalSeats: e.target.value })}
                    className="w-full border border-gray-300 p-2.5 rounded-lg text-sm text-gray-900 bg-white outline-none"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Дата начала</label>
                  <input
                    type="date"
                    value={tourForm.startDate}
                    onChange={(e) => setTourForm({ ...tourForm, startDate: e.target.value })}
                    className="w-full border border-gray-300 p-2.5 rounded-lg text-sm text-gray-900 bg-white outline-none"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Дата конца</label>
                  <input
                    type="date"
                    min={tourForm.startDate}
                    value={tourForm.endDate}
                    onChange={(e) => setTourForm({ ...tourForm, endDate: e.target.value })}
                    className="w-full border border-gray-300 p-2.5 rounded-lg text-sm text-gray-900 bg-white outline-none"
                    required
                  />
                </div>
              </div>

              <div className="bg-gray-50 p-3 rounded-xl border space-y-3">
                <h4 className="text-xs font-bold text-gray-700 uppercase">Отель</h4>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                  <input
                    type="text"
                    placeholder="Название отеля"
                    value={tourForm.hotel?.name || ''}
                    onChange={(e) => setTourForm({ ...tourForm, hotel: { ...tourForm.hotel, name: e.target.value } })}
                    className="border border-gray-300 p-2 rounded-lg text-sm bg-white text-gray-900"
                  />
                  <select
                    value={tourForm.hotel?.stars || 4}
                    onChange={(e) => setTourForm({ ...tourForm, hotel: { ...tourForm.hotel, stars: Number(e.target.value) } })}
                    className="border border-gray-300 p-2 rounded-lg text-sm bg-white text-gray-900"
                  >
                    <option value={1}>1 звезда ★</option>
                    <option value={2}>2 звезды ★★</option>
                    <option value={3}>3 звезды ★★★</option>
                    <option value={4}>4 звезды ★★★★</option>
                    <option value={5}>5 звезд ★★★★★</option>
                  </select>
                  <input
                    type="text"
                    placeholder="Город"
                    value={tourForm.hotel?.city || ''}
                    onChange={(e) => setTourForm({ ...tourForm, hotel: { ...tourForm.hotel, city: e.target.value } })}
                    className="border border-gray-300 p-2 rounded-lg text-sm bg-white text-gray-900"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs text-gray-600 mb-1">Тип питания</label>
                <select
                  value={tourForm.mealType?.code || tourForm.mealType || ''}
                  onChange={(e) => setTourForm({ ...tourForm, mealType: { code: e.target.value } })}
                  className="w-full border border-gray-300 p-2 rounded-lg text-sm bg-white text-gray-900 outline-none"
                >
                  <option value="">Выберите питание...</option>
                  {mealTypes.map((meal) => (
                    <option key={meal.id} value={meal.code}>
                      {meal.name} ({meal.code})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs text-gray-600 mb-1">Транспорт</label>
                <select
                  value={tourForm.transportType?.code || tourForm.transportType || ''}
                  onChange={(e) => setTourForm({ ...tourForm, transportType: { code: e.target.value } })}
                  className="w-full border border-gray-300 p-2 rounded-lg text-sm bg-white text-gray-900 outline-none"
                >
                  <option value="">Выберите транспорт...</option>
                  {transportTypes.map((transport) => (
                    <option key={transport.id} value={transport.code}>
                      {transport.name} ({transport.code})
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-semibold text-gray-700">Фотографии тура</label>

                {tourForm.photos && tourForm.photos.length > 0 && (
                  <div className="grid grid-cols-4 gap-2 mb-2">
                    {tourForm.photos.map((photoUrl, index) => (
                      <div key={index} className="relative group border rounded-lg overflow-hidden h-20 bg-gray-100 flex items-center justify-center">
                        <img src={photoUrl} alt={`Фото ${index + 1}`} className="w-full h-full object-cover" />
                        <button
                          type="button"
                          onClick={() => {
                            const updatedPhotos = tourForm.photos.filter((_, i) => i !== index);
                            setTourForm({ ...tourForm, photos: updatedPhotos });
                          }}
                          className="absolute top-1 right-1 bg-red-600 text-white rounded-full w-5 h-5 flex items-center justify-center text-xs opacity-80 hover:opacity-100 transition-opacity"
                          title="Удалить фото"
                        >
                          ✕
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                <input
                  type="file"
                  multiple
                  accept="image/*"
                  onChange={handleMultiplePhotoUpload}
                  className="w-full text-xs text-gray-500 file:mr-3 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-indigo-50 file:text-indigo-700 hover:file:bg-indigo-100 cursor-pointer"
                />
                <p className="text-[10px] text-gray-500">
                  {tourForm.photos?.length > 0 ? `Загружено фото: ${tourForm.photos.length}` : 'Файлы не выбраны'}
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Описание</label>
                <textarea
                  rows="3"
                  value={tourForm.description}
                  onChange={(e) => setTourForm({ ...tourForm, description: e.target.value })}
                  className="w-full border border-gray-300 p-2.5 rounded-lg text-sm text-gray-900 bg-white outline-none"
                ></textarea>
              </div>

              <div className="flex flex-wrap gap-6 pt-1">
                <label className="inline-flex items-center gap-2 text-xs font-medium text-gray-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(tourForm.visaRequired)}
                    onChange={(e) => setTourForm({ ...tourForm, visaRequired: e.target.checked })}
                    className="rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
                  />
                  <span>Требуется виза</span>
                </label>
              </div>

              <div className="flex justify-end space-x-2 pt-2 border-t">
                <button type="button" onClick={() => { setShowAddTourModal(false); setEditingTour(null); }} className="px-4 py-2 text-sm text-gray-600 hover:bg-gray-100 rounded-lg">Отмена</button>
                <button type="submit" className="px-4 py-2 text-sm bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg font-medium">Сохранить</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* МОДАЛЬНОЕ ОКНО: Подтверждение действия / удаления */}
      {deleteConfirmModal.show && (
        <div className="fixed inset-0 bg-slate-900/45 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 shadow-2xl text-center">
            <h3 className="text-lg font-bold text-slate-900 mb-2">
              {deleteConfirmModal.title || 'Подтверждение удаления'}
            </h3>
            <p className="text-sm text-slate-600 mb-6">
              {deleteConfirmModal.message || `Вы точно хотите удалить «${deleteConfirmModal.name}»?`}
            </p>
            <div className="flex justify-center gap-2.5">
              <button
                type="button"
                onClick={() => setDeleteConfirmModal({ show: false, type: null, id: null, name: '', callback: null })}
                className="flex-1 px-4 py-2 text-sm text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl font-medium cursor-pointer"
              >
                Отмена
              </button>
              <button
                type="button"
                onClick={confirmDelete}
                className="flex-1 px-4 py-2 text-sm text-white bg-rose-600 hover:bg-rose-700 rounded-xl font-semibold cursor-pointer"
              >
                {deleteConfirmModal.confirmLabel || 'Удалить'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* МОДАЛЬНОЕ ОКНО: Уведомления */}
      {notificationModal.show && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl max-w-sm w-full p-6 shadow-2xl text-center">
            <h3 className="text-lg font-bold text-gray-900 mb-2">{notificationModal.title}</h3>
            <p className="text-sm text-gray-600 mb-6 whitespace-pre-line">{notificationModal.message}</p>
            <button onClick={() => setNotificationModal({ show: false, title: '', message: '' })} className="w-full py-2 text-sm text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg font-medium">ОК</button>
          </div>
        </div>
      )}
    </div>
  );
}