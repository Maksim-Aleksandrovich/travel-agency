import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
const Icon = ({ className = 'w-4 h-4', children }) => (
  <svg className={className} fill="none" stroke="currentColor" strokeWidth="1.9" viewBox="0 0 24 24">
    {children}
  </svg>
);
const UtensilsCrossed = ({ className }) => (
  <Icon className={className}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M4 3v7a2 2 0 002 2h0a2 2 0 002-2V3M6 3v18M15 3v18M19 3c-2 2.5-2 6 0 8.5V21" />
  </Icon>
);
const Bus = ({ className }) => (
  <Icon className={className}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M4 6a2 2 0 012-2h12a2 2 0 012 2v10a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM4 11h16M7 18v2M17 18v2M8 14h.01M16 14h.01" />
  </Icon>
);
const Plus = ({ className }) => (
  <Icon className={className}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M12 5v14M5 12h14" />
  </Icon>
);
const Pencil = ({ className }) => (
  <Icon className={className}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M16.862 3.487a2.1 2.1 0 112.97 2.97L7.5 18.79 3 20l1.21-4.5L16.862 3.487z" />
  </Icon>
);
const Trash2 = ({ className }) => (
  <Icon className={className}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M3 6h18M8 6V4h8v2M6 6l1 14a2 2 0 002 2h6a2 2 0 002-2l1-14M10 11v6M14 11v6" />
  </Icon>
);
const MessageSquare = ({ className }) => (
  <Icon className={className}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2v10z" />
  </Icon>
);
const Send = ({ className }) => (
  <Icon className={className}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M22 2L11 13M22 2l-7 20-4-9-9-4 20-7z" />
  </Icon>
);
const Check = ({ className }) => (
  <Icon className={className}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
  </Icon>
);
const X = ({ className }) => (
  <Icon className={className}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
  </Icon>
);
const CreditCard = ({ className }) => (
  <Icon className={className}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M3 7a2 2 0 012-2h14a2 2 0 012 2v10a2 2 0 01-2 2H5a2 2 0 01-2-2V7zM3 10h18M7 15h4" />
  </Icon>
);
const Download = ({ className }) => (
  <Icon className={className}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v12m0 0l-4-4m4 4l4-4M4 17v2a2 2 0 002 2h12a2 2 0 002-2v-2" />
  </Icon>
);
import apiClient from '../api/apiClient';
import { userApi } from '../api/userApi';
import { tourApi } from '../api/tourApi';
import { reservationApi } from '../api/reservationApi';
import { touristApi } from '../api/touristApi';
import { hotelApi } from '../api/hotelApi';
import { referenceApi } from '../api/referenceApi';
import { paymentApi } from '../api/paymentApi';
import AdminOverview from '../components/admin/AdminOverview';
import AdminReports from '../components/admin/AdminReports';
import TourSelectionPicker from '../components/TourSelectionPicker';
import { StatusBadge, RoleBadge } from '../components/ui/StatusBadge';
import SideDetailPanel from '../components/ui/SideDetailPanel';
import StaffTourCard from '../components/ui/StaffTourCard';
import PaymentControlSection from '../components/shared/PaymentControlSection';
import BookingDocumentsBlock from '../components/shared/BookingDocumentsBlock';
import { generateTemporaryPassword } from '../utils/temporaryPassword';

const SIDEBAR_TRAVEL_IMAGE =
  'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=700&q=80';

const formatByn = (val) => `${Number(val || 0).toLocaleString('ru-RU')} BYN`;

export default function AdminDashboard() {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('overview');
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [sidebarImgError, setSidebarImgError] = useState(false);
  const [globalSearch, setGlobalSearch] = useState('');
  const [showNotifPopover, setShowNotifPopover] = useState(false);
  const [loadingData, setLoadingData] = useState(true);
  const [loadError, setLoadError] = useState('');

  // Profile
  const [profile, setProfile] = useState({
    id: null,
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    role: 'ADMIN',
  });
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileFeedback, setProfileFeedback] = useState({ type: '', text: '' });

  // Core Data
  const [reservations, setReservations] = useState([]);
  const [users, setUsers] = useState([]);
  const [tours, setTours] = useState([]);
  const [hotels, setHotels] = useState([]);
  const [mealTypes, setMealTypes] = useState([]);
  const [transportTypes, setTransportTypes] = useState([]);
  const [payments, setPayments] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [tourParticipantsMap, setTourParticipantsMap] = useState({});

  // Batch selections
  const [selectedReservationIds, setSelectedReservationIds] = useState([]);
  const [selectedClientIds, setSelectedClientIds] = useState([]);
  const [selectedEmployeeIds, setSelectedEmployeeIds] = useState([]);
  const [selectedTourIds, setSelectedTourIds] = useState([]);

  // Side panels / selections
  const [selectedApplicationDetails, setSelectedApplicationDetails] = useState(null);
  const [showRejectInput, setShowRejectInput] = useState(false);
  const [rejectReason, setRejectReason] = useState('');
  const [selectedClientDetails, setSelectedClientDetails] = useState(null);
  const [clientDetailTab, setClientDetailTab] = useState('bookings');
  const [selectedEmployeeDetails, setSelectedEmployeeDetails] = useState(null);
  const [employeeDetailTab, setEmployeeDetailTab] = useState('profile');
  const [selectedHotelDetails, setSelectedHotelDetails] = useState(null);
  const [paymentModalRequest, setPaymentModalRequest] = useState(null);

  // Client & Peer Conversations
  const [clientConvMessages, setClientConvMessages] = useState([]);
  const [loadingClientConv, setLoadingClientConv] = useState(false);
  const [clientConvInput, setClientConvInput] = useState('');
  const [sendingClientConv, setSendingClientConv] = useState(false);

  const [peerConvMessages, setPeerConvMessages] = useState([]);
  const [loadingPeerConv, setLoadingPeerConv] = useState(false);
  const [peerConvInput, setPeerConvInput] = useState('');
  const [sendingPeerConv, setSendingPeerConv] = useState(false);

  // Notifications composer / threads
  const [notifMode, setNotifMode] = useState('list');
  const [activeNotifClientId, setActiveNotifClientId] = useState('');
  const [activeNotifPeerId, setActiveNotifPeerId] = useState('');
  const [notifTargetUserId, setNotifTargetUserId] = useState('');
  const [notifMessageInput, setNotifMessageInput] = useState('');
  const [sendingNotif, setSendingNotif] = useState(false);

  // Modals
  const [deleteConfirmModal, setDeleteConfirmModal] = useState({
    show: false,
    title: '',
    name: '',
    message: '',
    confirmLabel: 'Удалить',
    successMessage: 'Запись успешно удалена.',
    variant: 'danger',
    callback: null,
  });
  const [reassignModal, setReassignModal] = useState({
    show: false,
    title: '',
    entityType: '',
    targetId: null,
    linkedCount: 0,
    options: [],
    selectedReplacementId: '',
  });
  const [notificationModal, setNotificationModal] = useState({
    show: false,
    title: '',
    message: '',
  });

  const [selectedTourParticipants, setSelectedTourParticipants] = useState(null);
  const [showUserModal, setShowUserModal] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [userModalRoleType, setUserModalRoleType] = useState('CLIENT');
  const [userForm, setUserForm] = useState({
    email: '',
    firstName: '',
    lastName: '',
    phone: '',
    role: 'CLIENT',
  });
  const [formError, setFormError] = useState('');

  // Client Booking Modal
  const [selectedClientForBooking, setSelectedClientForBooking] = useState(null);
  const [selectedTourForBooking, setSelectedTourForBooking] = useState(null);
  const [bookingTourists, setBookingTourists] = useState([]);
  const [tempTourist, setTempTourist] = useState({
    firstName: '',
    lastName: '',
    passportNumber: '',
    birthDate: '',
  });
  const [bookingError, setBookingError] = useState('');

  // Tour Modal & Filters
  const [tourPhotoIndices, setTourPhotoIndices] = useState({});
  const [showTourModal, setShowTourModal] = useState(false);
  const [editingTour, setEditingTour] = useState(null);
  const [tourForm, setTourForm] = useState({
    title: '',
    destination: '',
    price: '',
    startDate: '',
    endDate: '',
    totalSeats: 15,
    visaRequired: false,
    isActive: true,
    description: '',
    hotel: null,
    mealType: 'BB',
    transportType: 'FLIGHT',
    photos: [],
  });
  const [tourSearch, setTourSearch] = useState('');
  const [showTourFilterModal, setShowTourFilterModal] = useState(false);
  const [tourFilters, setTourFilters] = useState({
    destination: '',
    minPrice: '',
    maxPrice: '',
    startDate: '',
    endDate: '',
    minSeats: '',
    stars: '',
    mealType: '',
    transportType: '',
    visaRequired: '',
  });

  // Hotel Modal
  const [showHotelModal, setShowHotelModal] = useState(false);
  const [editingHotel, setEditingHotel] = useState(null);
  const [hotelForm, setHotelForm] = useState({
    name: '',
    stars: 4,
    city: '',
    country: '',
    description: '',
  });

  // Reference forms
  const [mealForm, setMealForm] = useState({ code: '', name: '' });
  const [editingMeal, setEditingMeal] = useState(null);
  const [transportForm, setTransportForm] = useState({ code: '', name: '' });
  const [editingTransport, setEditingTransport] = useState(null);

  // Searches / Filters
  const [appFilters, setAppFilters] = useState({
    id: '',
    client: '',
    tour: '',
    date: '',
    price: '',
    status: '',
  });
  const [clientSearch, setClientSearch] = useState('');
  const [employeeSearch, setEmployeeSearch] = useState('');
  const [hotelSearch, setHotelSearch] = useState('');

  const showNotify = (title, message) => {
    setNotificationModal({ show: true, title, message });
  };

  const buildTourParticipants = (toursList, appsList) => {
    const map = {};
    for (const tour of toursList) {
      const tourApps = appsList.filter(
        (a) => Number(a.tourId) === Number(tour.id) && a.status !== 'CANCELLED' && a.status !== 'CANCELED'
      );
      const participants = [];
      for (const app of tourApps) {
        if (Array.isArray(app.tourists)) {
          app.tourists.forEach((t) => {
            participants.push({
              ...t,
              reservationId: app.id,
              clientPhone: app.clientPhone || '',
            });
          });
        }
      }
      map[tour.id] = participants;
    }
    setTourParticipantsMap(map);
  };

  const fetchData = async () => {
    setLoadingData(true);
    setLoadError('');
    try {
      const [
        toursRes,
        appsRes,
        usersRes,
        hotelsRes,
        mealsRes,
        transRes,
        paymentsRes,
        notifsRes,
      ] = await Promise.allSettled([
        tourApi.getAllTours(),
        reservationApi.getAllReservations(),
        userApi.getAllUsers(),
        hotelApi.getAllHotels(),
        referenceApi.getMealTypes(),
        referenceApi.getTransportTypes(),
        paymentApi.getAllPayments(),
        referenceApi.getMyNotifications(),
      ]);

      let fetchedTours = [];
      if (toursRes.status === 'fulfilled' && Array.isArray(toursRes.value)) {
        fetchedTours = [...toursRes.value].sort((a, b) => b.id - a.id);
        setTours(fetchedTours);
      }

      if (appsRes.status === 'fulfilled' && Array.isArray(appsRes.value)) {
        const mappedApps = appsRes.value
          .filter((a) => a.isActive !== false)
          .map((app) => {
            const firstName = app.clientFirstName ?? app.client?.firstName ?? '';
            const lastName = app.clientLastName ?? app.client?.lastName ?? '';
            const dateTimeStr = app.createdAt ? app.createdAt.replace('T', ' ') : '';
            return {
              id: app.id,
              tourId: app.tourId ?? app.tour?.id,
              clientId: app.clientId ?? app.client?.id,
              clientName: firstName || lastName ? `${firstName} ${lastName}`.trim() : 'Клиент',
              clientEmail: app.clientEmail ?? app.client?.email ?? '',
              clientPhone: app.clientPhone ?? app.client?.phone ?? '',
              tourTitle: app.tourTitle ?? app.tour?.title ?? 'Тур',
              status: app.status,
              date: dateTimeStr.substring(0, 10),
              dateTime: dateTimeStr.substring(0, 16),
              createdAt: app.createdAt || '',
              totalPrice: `${app.totalPrice} BYN`,
              rawPrice: Number(app.totalPrice || 0),
              tourists: Array.isArray(app.tourists)
                ? app.tourists.map((t) => ({ ...t, reservationId: app.id }))
                : [],
            };
          })
          .sort((a, b) => b.id - a.id);

        setReservations(mappedApps);
        buildTourParticipants(fetchedTours, mappedApps);

        setSelectedApplicationDetails((prev) =>
          prev ? mappedApps.find((a) => a.id === prev.id) || null : null
        );
      }

      if (usersRes.status === 'fulfilled' && Array.isArray(usersRes.value)) {
        const activeUsers = usersRes.value
          .filter((u) => u.isActive !== false)
          .sort((a, b) => b.id - a.id);
        setUsers(activeUsers);
        setSelectedClientDetails((prev) =>
          prev ? activeUsers.find((u) => u.id === prev.id) || null : null
        );
        setSelectedEmployeeDetails((prev) =>
          prev ? activeUsers.find((u) => u.id === prev.id) || null : null
        );
      }

      if (hotelsRes.status === 'fulfilled' && Array.isArray(hotelsRes.value)) {
        const activeHotels = hotelsRes.value.filter((h) => h.isActive !== false);
        setHotels(activeHotels);
        setSelectedHotelDetails((prev) =>
          prev ? activeHotels.find((h) => h.id === prev.id) || null : null
        );
      }

      if (mealsRes.status === 'fulfilled' && Array.isArray(mealsRes.value)) {
        setMealTypes(mealsRes.value);
      }
      if (transRes.status === 'fulfilled' && Array.isArray(transRes.value)) {
        setTransportTypes(transRes.value);
      }
      if (paymentsRes.status === 'fulfilled' && Array.isArray(paymentsRes.value)) {
        const sortedPayments = [...paymentsRes.value].sort((a, b) => b.id - a.id);
        setPayments(sortedPayments);
      }
      if (notifsRes.status === 'fulfilled' && Array.isArray(notifsRes.value)) {
        const sortedNotifs = [...notifsRes.value].sort((a, b) => b.id - a.id);
        setNotifications(sortedNotifs);
      }

      if (toursRes.status === 'rejected' && appsRes.status === 'rejected') {
        setLoadError('Не удалось загрузить данные панели администратора. Проверьте соединение с сервером.');
      }
    } catch (err) {
      setLoadError(err?.message || 'Ошибка загрузки данных панели администратора');
    } finally {
      setLoadingData(false);
    }
  };

  useEffect(() => {
    const token = localStorage.getItem('token');
    const userId = localStorage.getItem('userId');
    if (!token || !userId) {
      navigate('/login');
      return;
    }

    const loadProfile = async () => {
      try {
        const userData = await userApi.getMe();
        if (userData) {
          setProfile({
            id: userData.id,
            firstName: userData.firstName || '',
            lastName: userData.lastName || '',
            email: userData.email || '',
            phone: userData.phone || '',
            role: userData.role || 'ADMIN',
          });
        }
      } catch (e) {
        console.error('Ошибка загрузки профиля администратора', e);
      }
    };

    loadProfile();
    fetchData();
  }, [navigate]);

  const handleLogout = () => {
    localStorage.clear();
    navigate('/login');
  };

  const confirmDelete = async () => {
    const customSuccess = deleteConfirmModal.successMessage || 'Запись успешно удалена.';
    try {
      if (deleteConfirmModal.callback) {
        await deleteConfirmModal.callback();
      }
      setDeleteConfirmModal({
        show: false,
        title: '',
        name: '',
        message: '',
        confirmLabel: 'Удалить',
        successMessage: 'Запись успешно удалена.',
        variant: 'danger',
        callback: null,
      });
      await fetchData();
      showNotify('Успешно', customSuccess);
    } catch (err) {
      setDeleteConfirmModal({
        show: false,
        title: '',
        name: '',
        message: '',
        confirmLabel: 'Удалить',
        successMessage: 'Запись успешно удалена.',
        variant: 'danger',
        callback: null,
      });
      showNotify('Ошибка', err?.message || 'Не удалось выполнить действие.');
    }
  };

  // --- Batch deletes ---
  const handleBatchDeleteReservations = () => {
    if (selectedReservationIds.length === 0) return;
    setDeleteConfirmModal({
      show: true,
      name: `выбранные заявки (${selectedReservationIds.length} шт.)`,
      callback: async () => {
        for (const id of selectedReservationIds) {
          await reservationApi.deleteReservation(id);
        }
        setSelectedReservationIds([]);
      },
    });
  };

  const handleBatchDeleteClients = () => {
    if (selectedClientIds.length === 0) return;
    setDeleteConfirmModal({
      show: true,
      name: `выбранных клиентов (${selectedClientIds.length} шт.)`,
      callback: async () => {
        for (const id of selectedClientIds) {
          await userApi.deleteUser(id);
        }
        setSelectedClientIds([]);
      },
    });
  };

  const handleBatchDeleteEmployees = () => {
    if (selectedEmployeeIds.length === 0) return;
    const selectedAdminsCount = users.filter(
      (u) => selectedEmployeeIds.includes(u.id) && u.role === 'ADMIN'
    ).length;
    if (adminCount - selectedAdminsCount < 1) {
      showNotify('Отмена', 'Нельзя удалить единственного администратора системы!');
      return;
    }
    setDeleteConfirmModal({
      show: true,
      name: `выбранных сотрудников (${selectedEmployeeIds.length} шт.)`,
      callback: async () => {
        for (const id of selectedEmployeeIds) {
          await userApi.deleteUser(id);
        }
        setSelectedEmployeeIds([]);
      },
    });
  };

  const handleBatchDeleteTours = () => {
    if (selectedTourIds.length === 0) return;
    setDeleteConfirmModal({
      show: true,
      title: 'Подтверждение удаления',
      name: `выбранные туры (${selectedTourIds.length} шт.)`,
      message: '',
      confirmLabel: 'Удалить',
      successMessage: 'Выбранные туры удалены.',
      variant: 'danger',
      callback: async () => {
        for (const id of selectedTourIds) {
          await tourApi.deleteTour(id);
        }
        setSelectedTourIds([]);
      },
    });
  };

  const handleToggleTourActive = async (tour) => {
    const currentlyActive = tour.isActive !== false && tour.active !== false;
    if (currentlyActive) {
      setDeleteConfirmModal({
        show: true,
        title: 'Деактивировать тур?',
        name: `тур "${tour.title}"`,
        message: `Деактивировать тур «${tour.title}»? Он будет скрыт от клиентов в каталоге, но его данные и история бронирований сохранятся.`,
        confirmLabel: 'Деактивировать',
        successMessage: `Тур «${tour.title}» деактивирован.`,
        variant: 'amber',
        callback: async () => {
          await tourApi.setActive(tour.id, false);
        },
      });
      return;
    }
    try {
      await tourApi.setActive(tour.id, true);
      await fetchData();
      showNotify('Успешно', `Тур «${tour.title}» снова активен и доступен клиентам.`);
    } catch (err) {
      showNotify('Ошибка', err?.message || 'Не удалось активировать тур.');
    }
  };

  const handleBatchTourActive = async (targetActive) => {
    if (selectedTourIds.length === 0) return;
    if (!targetActive) {
      setDeleteConfirmModal({
        show: true,
        title: 'Деактивировать выбранные туры?',
        name: `выбранные туры (${selectedTourIds.length} шт.)`,
        message: `Деактивировать выбранные туры (${selectedTourIds.length} шт.)? Они станут недоступны клиентам для нового бронирования, но останутся в системе.`,
        confirmLabel: 'Деактивировать',
        successMessage: 'Выбранные туры деактивированы.',
        variant: 'amber',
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
      await fetchData();
      showNotify('Успешно', 'Выбранные туры активированы.');
    } catch (err) {
      showNotify('Ошибка', err?.message || 'Не удалось активировать выбранные туры.');
    }
  };

  // --- Reassignment deletions ---
  const handleDeleteHotel = (hotel) => {
    const linkedTours = tours.filter((t) => t.hotel?.id === hotel.id);
    const otherHotels = hotels.filter((h) => h.id !== hotel.id);
    if (linkedTours.length > 0) {
      setReassignModal({
        show: true,
        title: `Удаление отеля "${hotel.name}"`,
        entityType: 'hotel',
        targetId: hotel.id,
        linkedCount: linkedTours.length,
        options: otherHotels,
        selectedReplacementId: otherHotels[0]?.id || '',
      });
    } else {
      setDeleteConfirmModal({
        show: true,
        name: `отель "${hotel.name}"`,
        callback: async () => {
          await hotelApi.deleteHotel(hotel.id);
          setSelectedHotelDetails(null);
        },
      });
    }
  };

  const handleDeleteMeal = (meal) => {
    const linkedTours = tours.filter(
      (t) => t.mealType?.id === meal.id || t.mealType?.code === meal.code
    );
    const otherMeals = mealTypes.filter((m) => m.id !== meal.id);
    if (linkedTours.length > 0) {
      setReassignModal({
        show: true,
        title: `Удаление типа питания "${meal.name} (${meal.code})"`,
        entityType: 'meal',
        targetId: meal.id,
        linkedCount: linkedTours.length,
        options: otherMeals,
        selectedReplacementId: otherMeals[0]?.id || '',
      });
    } else {
      setDeleteConfirmModal({
        show: true,
        name: `тип питания "${meal.name}"`,
        callback: async () => {
          await referenceApi.deleteMealType(meal.id);
        },
      });
    }
  };

  const handleDeleteTransport = (transport) => {
    const linkedTours = tours.filter(
      (t) => t.transportType?.id === transport.id || t.transportType?.code === transport.code
    );
    const otherTransports = transportTypes.filter((tr) => tr.id !== transport.id);
    if (linkedTours.length > 0) {
      setReassignModal({
        show: true,
        title: `Удаление транспорта "${transport.name} (${transport.code})"`,
        entityType: 'transport',
        targetId: transport.id,
        linkedCount: linkedTours.length,
        options: otherTransports,
        selectedReplacementId: otherTransports[0]?.id || '',
      });
    } else {
      setDeleteConfirmModal({
        show: true,
        name: `транспорт "${transport.name}"`,
        callback: async () => {
          await referenceApi.deleteTransportType(transport.id);
        },
      });
    }
  };

  const handleConfirmReassignDelete = async () => {
    const { entityType, targetId, selectedReplacementId } = reassignModal;
    try {
      if (entityType === 'hotel') {
        await hotelApi.deleteHotel(targetId, selectedReplacementId || undefined);
        setSelectedHotelDetails(null);
      } else if (entityType === 'meal') {
        await referenceApi.deleteMealType(targetId, selectedReplacementId || undefined);
      } else if (entityType === 'transport') {
        await referenceApi.deleteTransportType(targetId, selectedReplacementId || undefined);
      }
      showNotify('Успешно', 'Запись удалена, связанные туры перепривязаны.');
    } catch (err) {
      showNotify('Ошибка', err?.message || 'Не удалось удалить запись со связями.');
    } finally {
      setReassignModal({
        show: false,
        title: '',
        entityType: '',
        targetId: null,
        linkedCount: 0,
        options: [],
        selectedReplacementId: '',
      });
      fetchData();
    }
  };

  // --- Users ---
  const adminCount = users.filter((u) => u.role === 'ADMIN').length;

  const handleOpenUserModal = (roleType, user = null) => {
    setUserModalRoleType(roleType);
    setEditingUser(user);
    setFormError('');
    if (user) {
      setUserForm({
        email: user.email || '',
        firstName: user.firstName || '',
        lastName: user.lastName || '',
        phone: user.phone || '',
        role: user.role || roleType,
      });
    } else {
      setUserForm({
        email: '',
        firstName: '',
        lastName: '',
        phone: '',
        role: roleType === 'CLIENT' ? 'CLIENT' : 'EMPLOYEE',
      });
    }
    setShowUserModal(true);
  };

  const handleSaveUser = async (e) => {
    e.preventDefault();
    setFormError('');

    if (
      editingUser &&
      editingUser.role === 'ADMIN' &&
      userForm.role !== 'ADMIN' &&
      adminCount <= 1
    ) {
      setFormError('Нельзя изменить роль у единственного администратора в системе!');
      return;
    }

    try {
      if (editingUser) {
        await userApi.updateUser(editingUser.id, { ...userForm });
        showNotify('Успешно', 'Данные пользователя обновлены.');
        setShowUserModal(false);
        setEditingUser(null);
        fetchData();
      } else {
        const generatedPassword = generateTemporaryPassword();
        const payload = { ...userForm, password: generatedPassword };
        await userApi.createUser(payload);
        showNotify('Пользователь создан', `Пользователь успешно зарегистрирован. Временный пароль: ${generatedPassword}. Передайте его пользователю лично.`);
        setShowUserModal(false);
        fetchData();
      }
    } catch (err) {
      setFormError(err?.message || 'Не удалось сохранить пользователя');
    }
  };

  const handleDeleteUser = (user) => {
    if (user.role === 'ADMIN' && adminCount <= 1) {
      showNotify('Отмена', 'Нельзя удалить единственного администратора системы!');
      return;
    }
    setDeleteConfirmModal({
      show: true,
      name: `пользователя ${user.firstName} ${user.lastName}`,
      callback: async () => {
        await userApi.deleteUser(user.id);
        setSelectedClientDetails(null);
        setSelectedEmployeeDetails(null);
      },
    });
  };

  // --- Booking for client ---
  const handleSelectTourForBooking = (tour) => {
    if (Number(tour.availableSeats) <= 0) {
      showNotify('Мест нет', 'На данный тур свободные места закончились.');
      return;
    }
    setSelectedTourForBooking(tour);
    setBookingTourists([]);
    setTempTourist({ firstName: '', lastName: '', passportNumber: '', birthDate: '' });
    setBookingError('');
  };

  const handleAddTouristToBooking = () => {
    setBookingError('');
    if (
      !tempTourist.firstName.trim() ||
      !tempTourist.lastName.trim() ||
      !tempTourist.passportNumber.trim() ||
      !tempTourist.birthDate
    ) {
      setBookingError('Заполните все данные туриста (Имя, Фамилию, Паспорт, Дату рождения)');
      return;
    }
    const cleanPassport = tempTourist.passportNumber.trim().toUpperCase();
    if (!/^[A-Z]{2}\d{7}$/.test(cleanPassport)) {
      setBookingError('Неверный формат паспорта (2 заглавные латинские буквы и 7 цифр)');
      return;
    }
    if (bookingTourists.length >= Number(selectedTourForBooking.availableSeats)) {
      setBookingError(`Превышено количество доступных мест (${selectedTourForBooking.availableSeats})`);
      return;
    }
    if (bookingTourists.some((t) => t.passportNumber === cleanPassport)) {
      setBookingError('Турист с таким паспортом уже добавлен');
      return;
    }
    setBookingTourists((prev) => [
      ...prev,
      {
        firstName: tempTourist.firstName.trim(),
        lastName: tempTourist.lastName.trim(),
        fullName: `${tempTourist.firstName.trim()} ${tempTourist.lastName.trim()}`,
        passportNumber: cleanPassport,
        birthDate: tempTourist.birthDate,
      },
    ]);
    setTempTourist({ firstName: '', lastName: '', passportNumber: '', birthDate: '' });
  };

  const handleConfirmBooking = async () => {
    if (!selectedClientForBooking?.id) {
      setBookingError('Выберите клиента из списка');
      return;
    }
    if (!selectedTourForBooking?.id) {
      setBookingError('Выберите тур');
      return;
    }
    if (bookingTourists.length === 0) {
      setBookingError('Добавьте хотя бы одного туриста');
      return;
    }
    setBookingError('');
    try {
      const created = await reservationApi.createReservation({
        clientId: Number(selectedClientForBooking.id),
        tourId: Number(selectedTourForBooking.id),
        changeRequestNotes: 'Оформлено администратором',
        tourists: bookingTourists.map((t) => ({
          fullName: t.fullName,
          firstName: t.firstName,
          lastName: t.lastName,
          passportNumber: t.passportNumber,
          birthDate: t.birthDate,
        })),
      });

      showNotify(
        'Успешно',
        `Заявка #${created.id} оформлена для клиента ${selectedClientForBooking.firstName}.`
      );
      setSelectedTourForBooking(null);
      setSelectedClientForBooking(null);
      setBookingTourists([]);
      fetchData();
    } catch (err) {
      setBookingError(err?.message || 'Ошибка создания бронирования');
    }
  };

  // --- Tours & Photos ---
  const handleMultiplePhotoUpload = (e) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    const photoUrls = [];
    let loadedCount = 0;

    files.forEach((file) => {
      const reader = new FileReader();
      reader.onload = (ev) => {
        if (typeof ev.target?.result === 'string') {
          photoUrls.push(ev.target.result);
        }
        loadedCount++;
        if (loadedCount === files.length && photoUrls.length > 0) {
          setTourForm((prev) => ({ ...prev, photos: [...(prev.photos || []), ...photoUrls] }));
        }
      };
      reader.readAsDataURL(file);
    });
  };

  const handleSaveTour = async (e) => {
    e.preventDefault();
    try {
      const mealCode =
        typeof tourForm.mealType === 'object' ? tourForm.mealType?.code : tourForm.mealType;
      const transportCode =
        typeof tourForm.transportType === 'object'
          ? tourForm.transportType?.code
          : tourForm.transportType;
      const matchedMeal = mealTypes.find(
        (m) => m.id === tourForm.mealType?.id || m.code === mealCode
      );
      const matchedTransport = transportTypes.find(
        (t) => t.id === tourForm.transportType?.id || t.code === transportCode
      );
      const matchedHotel = tourForm.hotel?.id
        ? hotels.find((h) => h.id === Number(tourForm.hotel.id))
        : hotels.find((h) => h.name?.toLowerCase() === tourForm.hotel?.name?.trim().toLowerCase());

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

      if (editingTour) {
        await tourApi.updateTour(editingTour.id, payload);
        showNotify('Успешно', 'Тур обновлен.');
      } else {
        await tourApi.createTour(payload);
        showNotify('Успешно', 'Тур создан.');
      }
      setShowTourModal(false);
      setEditingTour(null);
      fetchData();
    } catch (err) {
      showNotify('Ошибка', err?.message || 'Не удалось сохранить тур');
    }
  };

  // --- Hotels & References ---
  const handleOpenHotelEditPanel = (hotel) => {
    setSelectedHotelDetails(hotel);
    setEditingHotel(hotel);
    setHotelForm({
      name: hotel.name || '',
      stars: hotel.stars || 4,
      city: hotel.city || '',
      country: hotel.country || '',
      description: hotel.description || '',
    });
  };

  const handleSaveHotel = async (e) => {
    e.preventDefault();
    try {
      const payload = { ...hotelForm, stars: Number(hotelForm.stars || 4) };
      let saved;
      if (editingHotel) {
        saved = await hotelApi.updateHotel(editingHotel.id, payload);
        if (selectedHotelDetails?.id === editingHotel.id) {
          setSelectedHotelDetails(saved || { ...editingHotel, ...payload });
          setEditingHotel(saved || { ...editingHotel, ...payload });
        }
      } else {
        saved = await hotelApi.createHotel(payload);
      }
      showNotify('Успешно', 'Отель сохранен.');
      setShowHotelModal(false);
      if (!selectedHotelDetails) {
        setEditingHotel(null);
        setHotelForm({ name: '', stars: 4, city: '', country: '', description: '' });
      }
      fetchData();
    } catch (err) {
      showNotify('Ошибка', err?.message || 'Не удалось сохранить отель');
    }
  };

  const handleSaveMeal = async (e) => {
    e.preventDefault();
    try {
      if (editingMeal) {
        await referenceApi.updateMealType(editingMeal.id, mealForm);
      } else {
        await referenceApi.createMealType(mealForm);
      }
      setEditingMeal(null);
      setMealForm({ code: '', name: '' });
      fetchData();
    } catch (err) {
      showNotify('Ошибка', err?.message || 'Не удалось сохранить тип питания');
    }
  };

  const handleSaveTransport = async (e) => {
    e.preventDefault();
    try {
      if (editingTransport) {
        await referenceApi.updateTransportType(editingTransport.id, transportForm);
      } else {
        await referenceApi.createTransportType(transportForm);
      }
      setEditingTransport(null);
      setTransportForm({ code: '', name: '' });
      fetchData();
    } catch (err) {
      showNotify('Ошибка', err?.message || 'Не удалось сохранить тип транспорта');
    }
  };

  // --- Reservation status transitions ---
  const handleUpdateReservationStatus = async (resId, newStatus) => {
    try {
      await reservationApi.updateStatus(resId, newStatus);
      showNotify('Успешно', 'Статус заявки обновлен.');
      fetchData();
    } catch (err) {
      showNotify('Ошибка', err?.message || 'Не удалось обновить статус заявки');
    }
  };

  const handleCancelReservation = async (resId) => {
    const trimmed = rejectReason.trim();
    if (!trimmed) {
      showNotify('Внимание', 'Пожалуйста, укажите причину отклонения заявки.');
      return;
    }
    try {
      await reservationApi.cancelReservation(resId, trimmed);
      showNotify('Отклонено', 'Заявка отклонена, клиенту отправлено уведомление с причиной.');
      setShowRejectInput(false);
      setRejectReason('');
      setSelectedApplicationDetails(null);
      fetchData();
    } catch (err) {
      showNotify('Ошибка', err?.message || 'Не удалось отклонить заявку');
    }
  };

  // --- Notifications & Conversations ---
  const unreadNotificationsCount = notifications.filter(
    (n) => n.isRead === false || n.read === false
  ).length;

  const loadClientConversation = async (clientId) => {
    if (!clientId) return;
    setLoadingClientConv(true);
    try {
      const data = await referenceApi.getClientConversation(clientId);
      setClientConvMessages(Array.isArray(data) ? data : []);
    } catch {
      setClientConvMessages([]);
    } finally {
      setLoadingClientConv(false);
    }
  };

  const handleSendClientMessage = async (clientId, messageText, reservationId = null) => {
    if (!clientId || !messageText?.trim()) return;
    setSendingClientConv(true);
    try {
      await referenceApi.sendNotificationMessage({
        userId: Number(clientId),
        reservationId: reservationId ? Number(reservationId) : null,
        message: messageText.trim(),
      });
      setClientConvInput('');
      await Promise.all([loadClientConversation(clientId), fetchData()]);
    } catch (err) {
      showNotify('Ошибка', err?.message || 'Не удалось отправить сообщение клиенту.');
    } finally {
      setSendingClientConv(false);
    }
  };

  const loadPeerConversation = async (peerUserId) => {
    if (!peerUserId) return;
    setLoadingPeerConv(true);
    try {
      const data = await referenceApi.getPeerConversation(peerUserId);
      setPeerConvMessages(Array.isArray(data) ? data : []);
    } catch {
      setPeerConvMessages([]);
    } finally {
      setLoadingPeerConv(false);
    }
  };

  const handleSendPeerMessage = async (peerUserId, messageText) => {
    if (!peerUserId || !messageText?.trim()) return;
    setSendingPeerConv(true);
    try {
      await referenceApi.sendNotificationMessage({
        userId: Number(peerUserId),
        message: messageText.trim(),
      });
      setPeerConvInput('');
      await Promise.all([loadPeerConversation(peerUserId), fetchData()]);
    } catch (err) {
      showNotify('Ошибка', err?.message || 'Не удалось отправить сообщение сотруднику.');
    } finally {
      setSendingPeerConv(false);
    }
  };

  const handleMarkNotificationRead = async (notifId) => {
    try {
      await referenceApi.markNotificationRead(notifId);
      setNotifications((prev) =>
        prev.map((n) => (n.id === notifId ? { ...n, isRead: true, read: true } : n))
      );
    } catch (e) {
      console.error('Не удалось отметить уведомление прочитанным', e);
    }
  };

  const handleMarkAllNotificationsRead = async () => {
    try {
      await referenceApi.markAllNotificationsRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true, read: true })));
    } catch (e) {
      console.error('Не удалось отметить все уведомления прочитанными', e);
    }
  };

  const handleOpenNotification = async (notif) => {
    if (!notif) return;
    const isRead = notif.isRead === true || notif.read === true;
    if (!isRead && notif.id) {
      await handleMarkNotificationRead(notif.id);
    }
    setShowNotifPopover(false);

    if (notif.clientId) {
      const clientObj = clientsList.find((c) => Number(c.id) === Number(notif.clientId));
      if (clientObj) {
        setSelectedClientDetails(clientObj);
        setClientDetailTab('messages');
        setActiveTab('clients');
        await loadClientConversation(clientObj.id);
        return;
      }
      setActiveTab('notifications');
      setNotifMode('client');
      setActiveNotifClientId(String(notif.clientId));
      await loadClientConversation(notif.clientId);
      return;
    }

    const peerId =
      notif.senderId && Number(notif.senderId) !== Number(profile.id)
        ? Number(notif.senderId)
        : notif.userId && Number(notif.userId) !== Number(profile.id)
        ? Number(notif.userId)
        : null;
    if (peerId) {
      const empObj = employeesList.find((e) => Number(e.id) === Number(peerId));
      if (empObj) {
        setSelectedEmployeeDetails(empObj);
        setEmployeeDetailTab('messages');
        setActiveTab('employees');
        await loadPeerConversation(empObj.id);
        return;
      }
    }

    if (notif.reservationId) {
      const resObj = reservations.find((r) => Number(r.id) === Number(notif.reservationId));
      if (resObj) {
        setSelectedApplicationDetails(resObj);
        setActiveTab('reservations');
        return;
      }
    }

    setActiveTab('notifications');
  };

  const handleSendNotification = async (e) => {
    e.preventDefault();
    if (!notifTargetUserId || !notifMessageInput.trim()) {
      showNotify('Внимание', 'Выберите получателя и введите текст уведомления.');
      return;
    }
    setSendingNotif(true);
    try {
      await referenceApi.sendNotificationMessage({
        userId: Number(notifTargetUserId),
        message: notifMessageInput.trim(),
      });
      setNotifMessageInput('');
      showNotify('Отправлено', 'Сообщение успешно доставлено.');
      await fetchData();
      if (notifMode === 'client' && activeNotifClientId) {
        await loadClientConversation(activeNotifClientId);
      } else if (notifMode === 'peer' && activeNotifPeerId) {
        await loadPeerConversation(activeNotifPeerId);
      }
    } catch (err) {
      showNotify('Ошибка', err?.message || 'Не удалось отправить уведомление');
    } finally {
      setSendingNotif(false);
    }
  };

  // --- Profile save ---
  const handleProfileSave = async (e) => {
    e.preventDefault();
    setProfileFeedback({ type: '', text: '' });

    const trimmedEmail = profile.email.trim();
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setProfileFeedback({ type: 'error', text: 'Введите корректный адрес электронной почты.' });
      return;
    }
    if (!profile.firstName.trim()) {
      setProfileFeedback({ type: 'error', text: 'Имя не может быть пустым.' });
      return;
    }

    setSavingProfile(true);
    try {
      const payload = {
        firstName: profile.firstName.trim(),
        lastName: profile.lastName.trim(),
        email: trimmedEmail,
        phone: profile.phone.trim(),
      };
      const updatedUser = await userApi.updateMe(payload);
      if (updatedUser?.token) {
        localStorage.setItem('token', updatedUser.token);
      }
      const { token: _ignoredToken, ...userFields } = updatedUser || {};
      const nextProfile = {
        id: userFields.id ?? profile.id,
        firstName: userFields.firstName ?? payload.firstName,
        lastName: userFields.lastName ?? payload.lastName,
        email: userFields.email ?? payload.email,
        phone: userFields.phone ?? payload.phone,
        role: userFields.role || profile.role,
      };
      setProfile(nextProfile);

      const savedUser = JSON.parse(localStorage.getItem('user') || '{}');
      localStorage.setItem('user', JSON.stringify({ ...savedUser, ...userFields, ...payload }));
      setProfileFeedback({ type: 'success', text: 'Профиль администратора успешно обновлён.' });
      fetchData();
    } catch (err) {
      setProfileFeedback({
        type: 'error',
        text: err?.message || 'Не удалось сохранить изменения профиля.',
      });
    } finally {
      setSavingProfile(false);
    }
  };

  // --- Derived lists ---
  const clientsList = useMemo(() => users.filter((u) => u.role === 'CLIENT'), [users]);
  const employeesList = useMemo(
    () => users.filter((u) => u.role === 'EMPLOYEE' || u.role === 'ADMIN'),
    [users]
  );

  const searchLower = globalSearch.trim().toLowerCase();

  const filteredReservations = reservations.filter((app) => {
    const matchGlobal = searchLower
      ? `${app.id} ${app.clientName} ${app.tourTitle}`.toLowerCase().includes(searchLower)
      : true;
    const matchId = appFilters.id ? app.id.toString().includes(appFilters.id.trim()) : true;
    const matchClient = app.clientName.toLowerCase().includes(appFilters.client.toLowerCase());
    const matchTour = app.tourTitle.toLowerCase().includes(appFilters.tour.toLowerCase());
    const matchDate = appFilters.date ? app.date.includes(appFilters.date) : true;
    const matchPrice = appFilters.price
      ? String(app.rawPrice || '').includes(appFilters.price)
      : true;
    const matchStatus = appFilters.status ? app.status === appFilters.status : true;
    return (
      matchGlobal &&
      matchId &&
      matchClient &&
      matchTour &&
      matchDate &&
      matchPrice &&
      matchStatus
    );
  });

  const filteredClients = clientsList.filter((c) => {
    const str = `${c.firstName} ${c.lastName} ${c.email} ${c.phone}`.toLowerCase();
    return (
      str.includes(clientSearch.toLowerCase()) && (searchLower ? str.includes(searchLower) : true)
    );
  });

  const filteredEmployees = employeesList.filter((emp) => {
    const str = `${emp.firstName} ${emp.lastName} ${emp.email} ${emp.role} ${emp.phone}`.toLowerCase();
    return (
      str.includes(employeeSearch.toLowerCase()) &&
      (searchLower ? str.includes(searchLower) : true)
    );
  });

  const filteredHotels = hotels.filter((h) => {
    const str = `${h.name} ${h.city} ${h.country}`.toLowerCase();
    return (
      str.includes(hotelSearch.toLowerCase()) && (searchLower ? str.includes(searchLower) : true)
    );
  });

  const filteredTours = tours.filter((t) => {
    const matchSearch =
      t.title.toLowerCase().includes(tourSearch.toLowerCase()) &&
      (searchLower ? `${t.title} ${t.destination}`.toLowerCase().includes(searchLower) : true);
    const matchDest = tourFilters.destination
      ? t.destination.toLowerCase().includes(tourFilters.destination.toLowerCase())
      : true;
    const matchMinP = tourFilters.minPrice ? Number(t.price) >= Number(tourFilters.minPrice) : true;
    const matchMaxP = tourFilters.maxPrice ? Number(t.price) <= Number(tourFilters.maxPrice) : true;
    const matchStart = tourFilters.startDate ? t.startDate >= tourFilters.startDate : true;
    const matchEnd = tourFilters.endDate ? t.endDate <= tourFilters.endDate : true;
    const matchSeats = tourFilters.minSeats
      ? Number(t.availableSeats) >= Number(tourFilters.minSeats)
      : true;
    const matchStars = tourFilters.stars ? t.hotel?.stars === Number(tourFilters.stars) : true;
    const matchMeal = tourFilters.mealType
      ? t.mealType?.code === tourFilters.mealType || t.mealType === tourFilters.mealType
      : true;
    const matchTrans = tourFilters.transportType
      ? t.transportType?.code === tourFilters.transportType ||
        t.transportType === tourFilters.transportType
      : true;
    const matchVisa =
      tourFilters.visaRequired !== ''
        ? String(Boolean(t.visaRequired)) === tourFilters.visaRequired
        : true;
    return (
      matchSearch &&
      matchDest &&
      matchMinP &&
      matchMaxP &&
      matchStart &&
      matchEnd &&
      matchSeats &&
      matchStars &&
      matchMeal &&
      matchTrans &&
      matchVisa
    );
  });

  const navItems = [
    {
      id: 'overview',
      label: 'Обзор',
      icon: (
        <svg className="w-[18px] h-[18px]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.9" d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
        </svg>
      ),
    },
    {
      id: 'reservations',
      label: 'Заявки',
      icon: (
        <svg className="w-[18px] h-[18px]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.9" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01" />
        </svg>
      ),
    },
    {
      id: 'clients',
      label: 'Клиенты',
      icon: (
        <svg className="w-[18px] h-[18px]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.9" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
        </svg>
      ),
    },
    {
      id: 'employees',
      label: 'Сотрудники',
      icon: (
        <svg className="w-[18px] h-[18px]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.9" d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
        </svg>
      ),
    },
    {
      id: 'tours',
      label: 'Туры',
      icon: (
        <svg className="w-[18px] h-[18px]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.9" d="M3.055 11H5a2 2 0 012 2v1a2 2 0 002 2 2 2 0 012 2v2.945M8 3.935V5.5A2.5 2.5 0 0010.5 8h.5a2 2 0 012 2 2 2 0 104 0 2 2 0 012-2h1.064M15 20.488V18a2 2 0 012-2h3.064M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
      ),
    },
    {
      id: 'hotels',
      label: 'Отели',
      icon: (
        <svg className="w-[18px] h-[18px]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.9" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
        </svg>
      ),
    },
    {
      id: 'payments',
      label: 'Контроль оплат',
      icon: (
        <svg className="w-[18px] h-[18px]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.9" d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" />
        </svg>
      ),
    },
    {
      id: 'notifications',
      label: 'Уведомления',
      badge: unreadNotificationsCount > 0 ? unreadNotificationsCount : null,
      icon: (
        <svg className="w-[18px] h-[18px]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.9" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
        </svg>
      ),
    },
    {
      id: 'reports',
      label: 'Отчёты',
      icon: (
        <svg className="w-[18px] h-[18px]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.9" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
        </svg>
      ),
    },
    {
      id: 'references',
      label: 'Справочники',
      icon: (
        <svg className="w-[18px] h-[18px]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.9" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
        </svg>
      ),
    },
    {
      id: 'profile',
      label: 'Мой профиль',
      icon: (
        <svg className="w-[18px] h-[18px]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.9" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
        </svg>
      ),
    },
  ];

  const handleSelectNav = (tabId, options = {}) => {
    setActiveTab(tabId);
    setIsSidebarOpen(false);
    if (options.status !== undefined) {
      setAppFilters((prev) => ({ ...prev, status: options.status }));
    }
    if (options.selectApp) {
      setSelectedApplicationDetails(options.selectApp);
    }
  };

  const avatarInitials =
    `${(profile.firstName || 'А')[0]}${(profile.lastName || 'А')[0]}`.toUpperCase();
  const displayName =
    [profile.firstName, profile.lastName].filter(Boolean).join(' ') || 'Администратор';

  const SidebarContent = () => (
    <div className="flex flex-col h-full bg-white border-r border-slate-200/80 select-none">
      <div className="relative h-32 w-full overflow-hidden bg-gradient-to-br from-slate-800 via-blue-900 to-indigo-900 shrink-0">
        {!sidebarImgError && (
          <img
            src={SIDEBAR_TRAVEL_IMAGE}
            alt="Travel Pro"
            onError={() => setSidebarImgError(true)}
            className="w-full h-full object-cover opacity-55"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-slate-900/80 via-slate-900/35 to-transparent" />
        <div className="absolute inset-0 flex flex-col justify-between p-4">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-2 text-white font-bold text-base tracking-tight">
              Travel Pro
            </span>
            <span className="px-2 py-0.5 rounded-md bg-white/15 border border-white/25 text-[10px] font-semibold uppercase tracking-wider text-white">
              Admin
            </span>
          </div>
          <p className="text-[11px] text-slate-200 font-medium">Панель администратора</p>
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto p-3 space-y-1">
        {navItems.map((item) => {
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelectNav(item.id)}
              className={`w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-xl text-[13px] font-medium transition cursor-pointer ${
                isActive
                  ? 'bg-blue-50 text-blue-700 font-semibold border border-blue-100'
                  : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900 border border-transparent'
              }`}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <span className={isActive ? 'text-blue-600' : 'text-slate-400'}>{item.icon}</span>
                <span className="truncate">{item.label}</span>
              </span>
              {item.badge != null && (
                <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-blue-600 text-white min-w-[18px] text-center">
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="p-3 border-t border-slate-100 space-y-2 shrink-0">
        <button
          type="button"
          onClick={() => handleSelectNav('profile')}
          className="w-full flex items-center gap-2.5 p-2 rounded-xl hover:bg-slate-50 transition text-left cursor-pointer"
        >
          <div className="w-9 h-9 rounded-full bg-slate-900 text-white text-xs font-bold flex items-center justify-center shrink-0">
            {avatarInitials}
          </div>
          <div className="min-w-0">
            <p className="text-xs font-semibold text-slate-900 truncate">{displayName}</p>
            <p className="text-[11px] text-slate-500 truncate">Администратор</p>
          </div>
        </button>

        <button
          type="button"
          onClick={handleLogout}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-rose-50 hover:border-rose-200 text-slate-600 hover:text-rose-600 text-xs font-semibold transition cursor-pointer"
        >
          Выйти из системы
        </button>
      </div>
    </div>
  );

  const hasActiveTourFilters = Boolean(
    tourFilters.destination ||
      tourFilters.minPrice ||
      tourFilters.maxPrice ||
      tourFilters.startDate ||
      tourFilters.endDate ||
      tourFilters.minSeats ||
      tourFilters.stars ||
      tourFilters.mealType ||
      tourFilters.transportType ||
      tourFilters.visaRequired !== ''
  );

  return (
    <div className="min-h-screen bg-[#EEF2F9] text-slate-900 flex font-sans">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-[248px] shrink-0 sticky top-0 h-screen">
        <SidebarContent />
      </aside>

      {/* Mobile Drawer */}
      {isSidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs"
            onClick={() => setIsSidebarOpen(false)}
          />
          <div className="relative z-10 w-64 h-full shadow-2xl">
            <SidebarContent />
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Topbar */}
        <header className="sticky top-0 z-30 bg-[#EEF2F9]/90 backdrop-blur-md border-b border-slate-200/70 px-4 sm:px-6 lg:px-8 py-3.5">
          <div className="max-w-[1440px] mx-auto flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 flex-1 min-w-0">
              <button
                type="button"
                onClick={() => setIsSidebarOpen(true)}
                className="lg:hidden p-2 rounded-xl bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 cursor-pointer"
                aria-label="Открыть меню"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 6h16M4 12h16M4 18h16" />
                </svg>
              </button>

              <div className="relative flex-1 max-w-md">
                <svg
                  className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2"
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
                  placeholder="Быстрый поиск по заявкам, клиентам, турам..."
                  className="w-full pl-10 pr-8 py-2 rounded-xl bg-white border border-slate-200/80 text-xs sm:text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-blue-500 shadow-2xs"
                />
                {globalSearch && (
                  <button
                    type="button"
                    onClick={() => setGlobalSearch('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 text-xs cursor-pointer"
                  >
                    ✕
                  </button>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={fetchData}
                title="Обновить данные"
                className="p-2 rounded-xl bg-white border border-slate-200/80 text-slate-600 hover:text-slate-900 hover:bg-slate-50 shadow-2xs transition cursor-pointer"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                </svg>
              </button>

              <div className="relative">
                <button
                  type="button"
                  onClick={() => setShowNotifPopover((v) => !v)}
                  className="relative p-2 rounded-xl bg-white border border-slate-200/80 text-slate-600 hover:text-slate-900 hover:bg-slate-50 shadow-2xs transition cursor-pointer"
                  aria-label="Уведомления"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
                  </svg>
                  {unreadNotificationsCount > 0 && (
                    <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-rose-600 text-white text-[10px] font-bold flex items-center justify-center">
                      {unreadNotificationsCount}
                    </span>
                  )}
                </button>

                {showNotifPopover && (
                  <div className="absolute right-0 mt-2 w-80 bg-white border border-slate-200 rounded-2xl shadow-xl z-40 overflow-hidden">
                    <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-900">Уведомления</span>
                      {unreadNotificationsCount > 0 && (
                        <button
                          type="button"
                          onClick={handleMarkAllNotificationsRead}
                          className="text-[11px] font-semibold text-blue-600 hover:underline cursor-pointer"
                        >
                          Прочитать все
                        </button>
                      )}
                    </div>
                    <div className="max-h-64 overflow-y-auto divide-y divide-slate-100">
                      {notifications.length === 0 ? (
                        <p className="text-xs text-slate-400 p-4 text-center">Уведомлений нет</p>
                      ) : (
                        notifications.slice(0, 6).map((n) => {
                          const isRead = n.isRead ?? n.read;
                          return (
                            <button
                              type="button"
                              key={n.id}
                              onClick={() => handleOpenNotification(n)}
                              className={`w-full text-left p-3 text-xs cursor-pointer hover:bg-slate-50 transition ${
                                isRead ? 'text-slate-500' : 'bg-blue-50/50 text-slate-900 font-medium'
                              }`}
                            >
                              <div className="flex items-start justify-between gap-2">
                                <p className="line-clamp-2">{n.message}</p>
                                {!isRead && (
                                  <span className="w-2 h-2 rounded-full bg-blue-600 shrink-0 mt-1" />
                                )}
                              </div>
                              <p className="text-[10px] text-slate-400 mt-1">
                                {n.senderName ? `${n.senderName} · ` : ''}
                                {n.createdAt ? n.createdAt.replace('T', ' ').slice(0, 16) : ''}
                              </p>
                            </button>
                          );
                        })
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setShowNotifPopover(false);
                        setActiveTab('notifications');
                      }}
                      className="w-full py-2.5 text-center text-xs font-semibold text-blue-600 bg-slate-50 hover:bg-slate-100 border-t border-slate-100 cursor-pointer"
                    >
                      Открыть центр уведомлений
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </header>

        {/* Body */}
        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6">
          <div className="max-w-[1440px] mx-auto">
            {activeTab === 'overview' ? (
              <AdminOverview
                applications={reservations}
                payments={payments}
                tours={tours}
                clients={clientsList}
                employees={employeesList}
                hotels={hotels}
                mealTypes={mealTypes}
                transportTypes={transportTypes}
                loading={loadingData}
                error={loadError}
                onRetry={fetchData}
                onNavigateTab={handleSelectNav}
              />
            ) : activeTab === 'reports' ? (
              <AdminReports
                applications={reservations}
                payments={payments}
                tours={tours}
                clients={clientsList}
                employees={employeesList}
                hotels={hotels}
                loading={loadingData}
                error={loadError}
                onRetry={fetchData}
              />
            ) : activeTab === 'reservations' ? (
              <div className="flex flex-col lg:flex-row gap-5 items-start">
                <div className="flex-1 min-w-0 w-full bg-white rounded-2xl border border-slate-200/80 shadow-xs p-5 sm:p-6">
                  <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
                    <div>
                      <h2 className="text-xl font-bold text-slate-900">Реестр заявок</h2>
                      <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                        Контроль статусов, подтверждение и отмена бронирований ({filteredReservations.length})
                      </p>
                    </div>
                    {selectedReservationIds.length > 0 && (
                      <button
                        type="button"
                        onClick={handleBatchDeleteReservations}
                        className="bg-rose-600 hover:bg-rose-700 text-white text-xs px-3.5 py-2 rounded-xl font-semibold shadow-2xs transition cursor-pointer"
                      >
                        Удалить выбранные ({selectedReservationIds.length})
                      </button>
                    )}
                  </div>

                  <div className="bg-slate-50/80 p-3 rounded-xl border border-slate-200/80 mb-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2 text-xs">
                    <input
                      type="text"
                      placeholder="ID"
                      value={appFilters.id}
                      onChange={(e) => setAppFilters({ ...appFilters, id: e.target.value })}
                      className="border border-slate-200 p-2 rounded-lg bg-white text-slate-900 outline-none focus:border-blue-500"
                    />
                    <input
                      type="text"
                      placeholder="Клиент..."
                      value={appFilters.client}
                      onChange={(e) => setAppFilters({ ...appFilters, client: e.target.value })}
                      className="border border-slate-200 p-2 rounded-lg bg-white text-slate-900 outline-none focus:border-blue-500"
                    />
                    <input
                      type="text"
                      placeholder="Тур..."
                      value={appFilters.tour}
                      onChange={(e) => setAppFilters({ ...appFilters, tour: e.target.value })}
                      className="border border-slate-200 p-2 rounded-lg bg-white text-slate-900 outline-none focus:border-blue-500"
                    />
                    <input
                      type="date"
                      value={appFilters.date}
                      onChange={(e) => setAppFilters({ ...appFilters, date: e.target.value })}
                      className="border border-slate-200 p-2 rounded-lg bg-white text-slate-900 outline-none focus:border-blue-500"
                    />
                    <select
                      value={appFilters.status}
                      onChange={(e) => setAppFilters({ ...appFilters, status: e.target.value })}
                      className="border border-slate-200 p-2 rounded-lg bg-white text-slate-900 outline-none focus:border-blue-500 cursor-pointer"
                    >
                      <option value="">Все статусы</option>
                      <option value="PENDING">В обработке</option>
                      <option value="CONFIRMED">Подтверждена</option>
                      <option value="PAID">Оплачена</option>
                      <option value="COMPLETED">Завершена</option>
                      <option value="CANCELLED">Отменена</option>
                    </select>
                    <button
                      type="button"
                      onClick={() =>
                        setAppFilters({ id: '', client: '', tour: '', date: '', price: '', status: '' })
                      }
                      className="bg-slate-200 hover:bg-slate-300 text-slate-700 px-3 py-2 rounded-lg font-semibold cursor-pointer"
                    >
                      Сбросить
                    </button>
                  </div>

                  {filteredReservations.length === 0 ? (
                    <div className="py-12 text-center border border-dashed border-slate-200 rounded-xl bg-slate-50/40 text-sm text-slate-500">
                      Заявки не найдены.
                    </div>
                  ) : (
                    <div className="overflow-x-auto border border-slate-200/80 rounded-xl">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="bg-slate-50 text-slate-500 uppercase text-[11px] font-semibold tracking-wider border-b border-slate-200/80">
                            <th className="py-3 px-3 w-8">
                              <input
                                type="checkbox"
                                checked={
                                  filteredReservations.length > 0 &&
                                  selectedReservationIds.length === filteredReservations.length
                                }
                                onChange={(e) =>
                                  setSelectedReservationIds(
                                    e.target.checked ? filteredReservations.map((r) => r.id) : []
                                  )
                                }
                                className="rounded border-slate-300"
                              />
                            </th>
                            <th className="py-3 px-3">ID</th>
                            <th className="py-3 px-3">Клиент</th>
                            <th className="py-3 px-3">Тур</th>
                            <th className="py-3 px-3 hidden md:table-cell">Дата</th>
                            <th className="py-3 px-3 text-right">Сумма</th>
                            <th className="py-3 px-3">Статус</th>
                            <th className="py-3 px-3 text-right">Действие</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 text-sm">
                          {filteredReservations.map((res) => {
                            const isSelected = selectedApplicationDetails?.id === res.id;
                            return (
                              <tr
                                key={res.id}
                                onClick={() => {
                                  setShowRejectInput(false);
                                  setRejectReason('');
                                  setSelectedApplicationDetails(res);
                                }}
                                className={`cursor-pointer transition ${
                                  isSelected ? 'bg-blue-50/70' : 'hover:bg-slate-50/80'
                                }`}
                              >
                                <td className="py-3.5 px-3" onClick={(e) => e.stopPropagation()}>
                                  <input
                                    type="checkbox"
                                    checked={selectedReservationIds.includes(res.id)}
                                    onChange={(e) =>
                                      setSelectedReservationIds((prev) =>
                                        e.target.checked
                                          ? [...prev, res.id]
                                          : prev.filter((id) => id !== res.id)
                                      )
                                    }
                                    className="rounded border-slate-300"
                                  />
                                </td>
                                <td className="py-3.5 px-3 font-mono text-xs font-semibold text-slate-600">
                                  #{res.id}
                                </td>
                                <td className="py-3.5 px-3">
                                  <div className="font-semibold text-slate-900">{res.clientName}</div>
                                  {res.clientEmail && (
                                    <div className="text-xs text-slate-400 truncate max-w-[160px]">
                                      {res.clientEmail}
                                    </div>
                                  )}
                                </td>
                                <td className="py-3.5 px-3 text-slate-700 font-medium">
                                  <div className="line-clamp-1">{res.tourTitle}</div>
                                  <div className="text-xs text-slate-400">
                                    {(res.tourists || []).length} туриста
                                  </div>
                                </td>
                                <td className="py-3.5 px-3 text-xs text-slate-500 whitespace-nowrap hidden md:table-cell">
                                  {res.dateTime || '—'}
                                </td>
                                <td className="py-3.5 px-3 text-right font-semibold text-slate-900 whitespace-nowrap">
                                  {formatByn(res.rawPrice)}
                                </td>
                                <td className="py-3.5 px-3 whitespace-nowrap">
                                  <StatusBadge status={res.status} />
                                </td>
                                <td
                                  className="py-3.5 px-3 text-right whitespace-nowrap"
                                  onClick={(e) => e.stopPropagation()}
                                >
                                  <button
                                    type="button"
                                    onClick={() => {
                                  setShowRejectInput(false);
                                  setRejectReason('');
                                  setSelectedApplicationDetails(res);
                                }}
                                    className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-xs font-medium text-slate-700 transition cursor-pointer"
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

                {selectedApplicationDetails && (
                  <SideDetailPanel
                    open={Boolean(selectedApplicationDetails)}
                    title={`Заявка #${selectedApplicationDetails.id}`}
                    subtitle={`${selectedApplicationDetails.clientName} · ${selectedApplicationDetails.dateTime || '—'}`}
                    onClose={() => {
                      setShowRejectInput(false);
                      setRejectReason('');
                      setSelectedApplicationDetails(null);
                    }}
                    footer={
                      <div className="flex flex-wrap gap-2">
                        {selectedApplicationDetails.status === 'PENDING' && !showRejectInput && (
                          <>
                            <button
                              type="button"
                              onClick={() =>
                                handleUpdateReservationStatus(
                                  selectedApplicationDetails.id,
                                  'CONFIRMED'
                                )
                              }
                              className="flex-1 bg-blue-600 hover:bg-blue-700 text-white text-xs px-3.5 py-2 rounded-xl font-semibold transition cursor-pointer"
                            >
                              Подтвердить
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setRejectReason('');
                                setShowRejectInput(true);
                              }}
                              className="bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-xs px-3.5 py-2 rounded-xl font-semibold transition cursor-pointer"
                            >
                              Отклонить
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
                            className="flex-1 bg-blue-600 hover:bg-blue-700 text-white text-xs px-3.5 py-2 rounded-xl font-semibold transition cursor-pointer"
                          >
                            Перейти к оплате
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            setDeleteConfirmModal({
                              show: true,
                              name: `заявку #${selectedApplicationDetails.id}`,
                              callback: async () => {
                                await reservationApi.deleteReservation(
                                  selectedApplicationDetails.id
                                );
                                setSelectedApplicationDetails(null);
                              },
                            })
                          }
                          className="bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 text-xs px-3.5 py-2 rounded-xl font-semibold transition cursor-pointer"
                        >
                          Удалить
                        </button>
                      </div>
                    }
                  >
                    <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200/80 space-y-2 text-xs">
                      <div className="flex justify-between gap-2">
                        <span className="text-slate-500">Клиент:</span>
                        <span className="font-semibold text-slate-900">
                          {selectedApplicationDetails.clientName}
                        </span>
                      </div>
                      {selectedApplicationDetails.clientEmail && (
                        <div className="flex justify-between gap-2">
                          <span className="text-slate-500">Email:</span>
                          <span className="text-slate-700">{selectedApplicationDetails.clientEmail}</span>
                        </div>
                      )}
                      {selectedApplicationDetails.clientPhone && (
                        <div className="flex justify-between gap-2">
                          <span className="text-slate-500">Телефон:</span>
                          <span className="font-mono text-slate-700">
                            {selectedApplicationDetails.clientPhone}
                          </span>
                        </div>
                      )}
                      <div className="flex justify-between gap-2 pt-1.5 border-t border-slate-200">
                        <span className="text-slate-500">Тур:</span>
                        <span className="font-semibold text-slate-900 text-right">
                          {selectedApplicationDetails.tourTitle}
                        </span>
                      </div>
                      <div className="flex justify-between gap-2">
                        <span className="text-slate-500">Стоимость:</span>
                        <span className="font-bold text-slate-900">
                          {formatByn(selectedApplicationDetails.rawPrice)}
                        </span>
                      </div>
                    </div>

                    <div>
                      <h4 className="font-semibold text-xs text-slate-500 uppercase tracking-wider mb-2">
                        Туристы ({(selectedApplicationDetails.tourists || []).length})
                      </h4>
                      <div className="space-y-2">
                        {(selectedApplicationDetails.tourists || []).length === 0 ? (
                          <p className="text-xs text-slate-400 italic">Список туристов пуст.</p>
                        ) : (
                          selectedApplicationDetails.tourists.map((t, index) => (
                            <div
                              key={t.id || index}
                              className="border border-slate-200/80 p-3 rounded-xl text-xs bg-slate-50/70"
                            >
                              <p className="font-semibold text-slate-900">
                                {index + 1}. {t.fullName}
                              </p>
                              <p className="text-slate-500 mt-0.5">
                                Паспорт: {t.passportNumber || '—'} · ДР: {t.birthDate || '—'}
                              </p>
                            </div>
                          ))
                        )}
                      </div>
                    </div>

                    <BookingDocumentsBlock
                      reservation={selectedApplicationDetails}
                      tourists={selectedApplicationDetails.tourists || []}
                    />

                    {showRejectInput && (
                      <div className="bg-rose-50 p-3.5 rounded-xl border border-rose-200 space-y-2">
                        <label className="block text-xs font-semibold text-rose-800">
                          Причина отклонения заявки:
                        </label>
                        <textarea
                          rows="2"
                          value={rejectReason}
                          onChange={(e) => setRejectReason(e.target.value)}
                          placeholder="Укажите причину отклонения (будет отправлена клиенту)..."
                          className="w-full border border-rose-200 p-2 rounded-lg text-xs bg-white text-slate-900 outline-none"
                        />
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setShowRejectInput(false);
                              setRejectReason('');
                            }}
                            className="px-3 py-1.5 text-xs text-slate-600 bg-white border border-slate-200 hover:bg-slate-100 rounded-lg cursor-pointer"
                          >
                            Отмена
                          </button>
                          <button
                            type="button"
                            onClick={() => handleCancelReservation(selectedApplicationDetails.id)}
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
                  <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 mb-5">
                    <div>
                      <h2 className="text-xl font-bold text-slate-900">Клиенты</h2>
                      <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                        База клиентов агентства и оформление туров
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                      {selectedClientIds.length > 0 && (
                        <button
                          type="button"
                          onClick={handleBatchDeleteClients}
                          className="bg-rose-600 hover:bg-rose-700 text-white text-xs px-3 py-2 rounded-xl font-semibold cursor-pointer"
                        >
                          Удалить ({selectedClientIds.length})
                        </button>
                      )}
                      <input
                        type="text"
                        placeholder="Поиск по имени, email..."
                        value={clientSearch}
                        onChange={(e) => setClientSearch(e.target.value)}
                        className="border border-slate-200 px-3 py-2 rounded-xl text-sm bg-slate-50/70 focus:bg-white text-slate-900 outline-none focus:border-blue-500 flex-1 sm:w-56"
                      />
                      <button
                        type="button"
                        onClick={() => handleOpenUserModal('CLIENT')}
                        className="bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm px-4 py-2 rounded-xl font-semibold shadow-2xs transition cursor-pointer"
                      >
                        + Добавить
                      </button>
                    </div>
                  </div>

                  <div className="overflow-x-auto border border-slate-200/80 rounded-xl">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-slate-50 text-slate-500 uppercase text-[11px] font-semibold tracking-wider border-b border-slate-200/80">
                          <th className="py-3 px-3 w-8">
                            <input
                              type="checkbox"
                              checked={
                                filteredClients.length > 0 &&
                                selectedClientIds.length === filteredClients.length
                              }
                              onChange={(e) =>
                                setSelectedClientIds(
                                  e.target.checked ? filteredClients.map((c) => c.id) : []
                                )
                              }
                              className="rounded border-slate-300"
                            />
                          </th>
                          <th className="py-3 px-3">ФИО</th>
                          <th className="py-3 px-3">Email</th>
                          <th className="py-3 px-3 hidden md:table-cell">Телефон</th>
                          <th className="py-3 px-3 text-center">Заявки</th>
                          <th className="py-3 px-3 text-right">Действие</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 text-sm">
                        {filteredClients.map((client) => {
                          const clientAppsCount = reservations.filter(
                            (r) => r.clientId === client.id
                          ).length;
                          const isSelected = selectedClientDetails?.id === client.id;
                          return (
                            <tr
                              key={client.id}
                              onClick={() => {
                                setSelectedClientDetails(client);
                                setClientDetailTab('bookings');
                              }}
                              className={`cursor-pointer transition ${
                                isSelected ? 'bg-blue-50/70' : 'hover:bg-slate-50/80'
                              }`}
                            >
                              <td className="py-3.5 px-3" onClick={(e) => e.stopPropagation()}>
                                <input
                                  type="checkbox"
                                  checked={selectedClientIds.includes(client.id)}
                                  onChange={(e) =>
                                    setSelectedClientIds((prev) =>
                                      e.target.checked
                                        ? [...prev, client.id]
                                        : prev.filter((id) => id !== client.id)
                                    )
                                  }
                                  className="rounded border-slate-300"
                                />
                              </td>
                              <td className="py-3.5 px-3 font-semibold text-slate-900">
                                {client.firstName} {client.lastName}
                              </td>
                              <td className="py-3.5 px-3 text-slate-600 text-xs sm:text-sm">
                                {client.email}
                              </td>
                              <td className="py-3.5 px-3 font-mono text-xs text-slate-600 hidden md:table-cell">
                                {client.phone || '—'}
                              </td>
                              <td className="py-3.5 px-3 text-center">
                                <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-700">
                                  {clientAppsCount}
                                </span>
                              </td>
                              <td
                                className="py-3.5 px-3 text-right whitespace-nowrap"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedClientDetails(client);
                                    setClientDetailTab('bookings');
                                  }}
                                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-xs font-medium text-slate-700 transition cursor-pointer"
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
                </div>

                {selectedClientDetails && (() => {
                  const clientBookings = reservations.filter(
                    (r) => r.clientId === selectedClientDetails.id
                  );
                  return (
                    <SideDetailPanel
                      open={Boolean(selectedClientDetails)}
                      title={`${selectedClientDetails.firstName} ${selectedClientDetails.lastName}`}
                      subtitle={selectedClientDetails.email}
                      onClose={() => setSelectedClientDetails(null)}
                      footer={
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => setSelectedClientForBooking(selectedClientDetails)}
                            className="flex-1 bg-blue-600 hover:bg-blue-700 text-white text-xs px-3.5 py-2 rounded-xl font-semibold transition cursor-pointer"
                          >
                            Забронировать тур
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setClientDetailTab('messages');
                              loadClientConversation(selectedClientDetails.id);
                            }}
                            className="bg-slate-900 hover:bg-slate-800 text-white text-xs px-3.5 py-2 rounded-xl font-semibold transition inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <MessageSquare className="w-3.5 h-3.5" />
                            Написать сообщение
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteUser(selectedClientDetails)}
                            className="bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 text-xs px-3 py-2 rounded-xl font-semibold transition cursor-pointer"
                          >
                            Удалить
                          </button>
                        </div>
                      }
                    >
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
                          Сообщения
                        </button>
                      </div>

                      {clientDetailTab === 'bookings' ? (
                        <div className="space-y-2.5">
                          {clientBookings.length === 0 ? (
                            <p className="text-xs text-slate-400 italic py-4 text-center">
                              У клиента пока нет заявок.
                            </p>
                          ) : (
                            clientBookings.map((b) => (
                              <button
                                key={b.id}
                                type="button"
                                onClick={() => {
                                  setSelectedApplicationDetails(b);
                                  setActiveTab('reservations');
                                }}
                                className="w-full text-left p-3 rounded-xl border border-slate-200/80 bg-slate-50/70 hover:bg-white hover:border-blue-300 transition cursor-pointer"
                              >
                                <div className="flex items-start justify-between gap-2">
                                  <div className="min-w-0">
                                    <p className="text-xs font-semibold text-slate-900 truncate">
                                      #{b.id} · {b.tourTitle}
                                    </p>
                                    <p className="text-[11px] text-slate-500 mt-0.5">
                                      {b.date || '—'}
                                    </p>
                                  </div>
                                  <StatusBadge status={b.status} compact />
                                </div>
                                <p className="text-xs font-bold text-slate-800 mt-2">
                                  {formatByn(b.rawPrice)}
                                </p>
                              </button>
                            ))
                          )}
                        </div>
                      ) : clientDetailTab === 'profile' ? (
                        <div className="space-y-3 text-xs">
                          <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200/80 space-y-2">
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
                              <span className="font-mono text-slate-800">
                                {selectedClientDetails.phone || '—'}
                              </span>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleOpenUserModal('CLIENT', selectedClientDetails)}
                            className="w-full py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-semibold text-xs transition cursor-pointer"
                          >
                            Редактировать данные клиента
                          </button>
                        </div>
                      ) : (
                        <div className="space-y-3">
                          <div className="max-h-72 overflow-y-auto space-y-2 pr-1">
                            {loadingClientConv ? (
                              <p className="text-xs text-slate-400 py-4 text-center">Загрузка переписки...</p>
                            ) : clientConvMessages.length === 0 ? (
                              <p className="text-xs text-slate-400 italic py-4 text-center">
                                История переписки с клиентом пуста. Отправьте первое сообщение ниже.
                              </p>
                            ) : (
                              clientConvMessages.map((msg) => {
                                const isClientSender = Number(msg.senderId) === Number(selectedClientDetails.id);
                                return (
                                  <div
                                    key={msg.id}
                                    className={`p-2.5 rounded-xl text-xs border ${
                                      isClientSender
                                        ? 'bg-slate-50 border-slate-200/80 text-slate-800'
                                        : 'bg-blue-50/70 border-blue-200/70 text-slate-900'
                                    }`}
                                  >
                                    <div className="flex items-center justify-between gap-2 text-[10px] text-slate-500 mb-1">
                                      <span className="font-semibold">
                                        {msg.senderName || (isClientSender ? selectedClientDetails.firstName : 'Сотрудник')}
                                      </span>
                                      <span>
                                        {msg.createdAt ? msg.createdAt.replace('T', ' ').slice(0, 16) : ''}
                                      </span>
                                    </div>
                                    <p className="leading-relaxed whitespace-pre-wrap">{msg.message}</p>
                                  </div>
                                );
                              })
                            )}
                          </div>
                          <form
                            onSubmit={(e) => {
                              e.preventDefault();
                              handleSendClientMessage(selectedClientDetails.id, clientConvInput);
                            }}
                            className="space-y-2 pt-2 border-t border-slate-100"
                          >
                            <textarea
                              rows={3}
                              placeholder="Написать сообщение клиенту..."
                              value={clientConvInput}
                              onChange={(e) => setClientConvInput(e.target.value)}
                              className="w-full border border-slate-200 px-3 py-2 rounded-xl text-xs bg-slate-50 focus:bg-white text-slate-900 outline-none focus:border-blue-500"
                            />
                            <button
                              type="submit"
                              disabled={sendingClientConv || !clientConvInput.trim()}
                              className="w-full inline-flex items-center justify-center gap-1.5 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 text-white text-xs py-2 rounded-xl font-semibold transition cursor-pointer"
                            >
                              <Send className="w-3.5 h-3.5" />
                              {sendingClientConv ? 'Отправка...' : 'Отправить клиенту'}
                            </button>
                          </form>
                        </div>
                      )}
                    </SideDetailPanel>
                  );
                })()}
              </div>
            ) : activeTab === 'employees' ? (
              <div className="flex flex-col lg:flex-row gap-5 items-start">
                <div className="flex-1 min-w-0 w-full bg-white rounded-2xl border border-slate-200/80 shadow-xs p-5 sm:p-6">
                  <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 mb-5">
                    <div>
                      <h2 className="text-xl font-bold text-slate-900">Сотрудники и права</h2>
                      <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                        Персонал, менеджеры и администраторы системы
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                      {selectedEmployeeIds.length > 0 && (
                        <button
                          type="button"
                          onClick={handleBatchDeleteEmployees}
                          className="bg-rose-600 hover:bg-rose-700 text-white text-xs px-3 py-2 rounded-xl font-semibold cursor-pointer"
                        >
                          Удалить ({selectedEmployeeIds.length})
                        </button>
                      )}
                      <input
                        type="text"
                        placeholder="Поиск сотрудников..."
                        value={employeeSearch}
                        onChange={(e) => setEmployeeSearch(e.target.value)}
                        className="border border-slate-200 px-3 py-2 rounded-xl text-sm bg-slate-50/70 focus:bg-white text-slate-900 outline-none focus:border-blue-500 flex-1 sm:w-56"
                      />
                      <button
                        type="button"
                        onClick={() => handleOpenUserModal('EMPLOYEE')}
                        className="bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm px-4 py-2 rounded-xl font-semibold shadow-2xs transition cursor-pointer"
                      >
                        + Добавить
                      </button>
                    </div>
                  </div>

                  <div className="overflow-x-auto border border-slate-200/80 rounded-xl">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-slate-50 text-slate-500 uppercase text-[11px] font-semibold tracking-wider border-b border-slate-200/80">
                          <th className="py-3 px-3 w-8">
                            <input
                              type="checkbox"
                              checked={
                                filteredEmployees.length > 0 &&
                                selectedEmployeeIds.length === filteredEmployees.length
                              }
                              onChange={(e) =>
                                setSelectedEmployeeIds(
                                  e.target.checked ? filteredEmployees.map((emp) => emp.id) : []
                                )
                              }
                              className="rounded border-slate-300"
                            />
                          </th>
                          <th className="py-3 px-3">ФИО</th>
                          <th className="py-3 px-3">Email</th>
                          <th className="py-3 px-3 hidden md:table-cell">Телефон</th>
                          <th className="py-3 px-3">Роль</th>
                          <th className="py-3 px-3 text-right">Действие</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 text-sm">
                        {filteredEmployees.map((emp) => {
                          const isSelected = selectedEmployeeDetails?.id === emp.id;
                          return (
                            <tr
                              key={emp.id}
                              onClick={() => setSelectedEmployeeDetails(emp)}
                              className={`cursor-pointer transition ${
                                isSelected ? 'bg-blue-50/70' : 'hover:bg-slate-50/80'
                              }`}
                            >
                              <td className="py-3.5 px-3" onClick={(e) => e.stopPropagation()}>
                                <input
                                  type="checkbox"
                                  checked={selectedEmployeeIds.includes(emp.id)}
                                  onChange={(e) =>
                                    setSelectedEmployeeIds((prev) =>
                                      e.target.checked
                                        ? [...prev, emp.id]
                                        : prev.filter((id) => id !== emp.id)
                                    )
                                  }
                                  className="rounded border-slate-300"
                                />
                              </td>
                              <td className="py-3.5 px-3 font-semibold text-slate-900">
                                {emp.firstName} {emp.lastName}
                              </td>
                              <td className="py-3.5 px-3 text-slate-600 text-xs sm:text-sm">
                                {emp.email}
                              </td>
                              <td className="py-3.5 px-3 font-mono text-xs text-slate-600 hidden md:table-cell">
                                {emp.phone || '—'}
                              </td>
                              <td className="py-3.5 px-3">
                                <RoleBadge role={emp.role} />
                              </td>
                              <td
                                className="py-3.5 px-3 text-right whitespace-nowrap"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <button
                                  type="button"
                                  onClick={() => setSelectedEmployeeDetails(emp)}
                                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-xs font-medium text-slate-700 transition cursor-pointer"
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
                </div>

                {selectedEmployeeDetails && (
                  <SideDetailPanel
                    open={Boolean(selectedEmployeeDetails)}
                    title={`${selectedEmployeeDetails.firstName} ${selectedEmployeeDetails.lastName}`}
                    subtitle={selectedEmployeeDetails.email}
                    onClose={() => setSelectedEmployeeDetails(null)}
                    footer={
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => handleOpenUserModal('EMPLOYEE', selectedEmployeeDetails)}
                          className="flex-1 bg-blue-600 hover:bg-blue-700 text-white text-xs px-3.5 py-2 rounded-xl font-semibold transition cursor-pointer"
                        >
                          Редактировать
                        </button>
                        {Number(selectedEmployeeDetails.id) !== Number(profile.id) && (
                          <button
                            type="button"
                            onClick={() => {
                              setEmployeeDetailTab('messages');
                              loadPeerConversation(selectedEmployeeDetails.id);
                            }}
                            className="bg-slate-900 hover:bg-slate-800 text-white text-xs px-3.5 py-2 rounded-xl font-semibold transition inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <MessageSquare className="w-3.5 h-3.5" />
                            Написать сообщение
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleDeleteUser(selectedEmployeeDetails)}
                          className="bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 text-xs px-3 py-2 rounded-xl font-semibold transition cursor-pointer"
                        >
                          Удалить
                        </button>
                      </div>
                    }
                  >
                    {Number(selectedEmployeeDetails.id) !== Number(profile.id) && (
                      <div className="flex border-b border-slate-100 gap-4 text-xs font-semibold mb-3">
                        <button
                          type="button"
                          onClick={() => setEmployeeDetailTab('profile')}
                          className={`pb-2.5 border-b-2 transition cursor-pointer ${
                            employeeDetailTab === 'profile'
                              ? 'border-blue-600 text-blue-600'
                              : 'border-transparent text-slate-500 hover:text-slate-800'
                          }`}
                        >
                          Профиль
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEmployeeDetailTab('messages');
                            loadPeerConversation(selectedEmployeeDetails.id);
                          }}
                          className={`pb-2.5 border-b-2 transition cursor-pointer ${
                            employeeDetailTab === 'messages'
                              ? 'border-blue-600 text-blue-600'
                              : 'border-transparent text-slate-500 hover:text-slate-800'
                          }`}
                        >
                          Сообщения
                        </button>
                      </div>
                    )}

                    {employeeDetailTab === 'messages' &&
                    Number(selectedEmployeeDetails.id) !== Number(profile.id) ? (
                      <div className="space-y-3">
                        <div className="max-h-72 overflow-y-auto space-y-2 pr-1">
                          {loadingPeerConv ? (
                            <p className="text-xs text-slate-400 py-4 text-center">Загрузка переписки...</p>
                          ) : peerConvMessages.length === 0 ? (
                            <p className="text-xs text-slate-400 italic py-4 text-center">
                              Переписки с сотрудником пока нет. Отправьте сообщение ниже.
                            </p>
                          ) : (
                            peerConvMessages.map((msg) => {
                              const isMine = Number(msg.senderId) === Number(profile.id);
                              return (
                                <div
                                  key={msg.id}
                                  className={`p-2.5 rounded-xl text-xs border ${
                                    isMine
                                      ? 'bg-blue-50/70 border-blue-200/70 text-slate-900'
                                      : 'bg-slate-50 border-slate-200/80 text-slate-800'
                                  }`}
                                >
                                  <div className="flex items-center justify-between gap-2 text-[10px] text-slate-500 mb-1">
                                    <span className="font-semibold">
                                      {isMine ? 'Вы' : msg.senderName || selectedEmployeeDetails.firstName}
                                    </span>
                                    <span>
                                      {msg.createdAt ? msg.createdAt.replace('T', ' ').slice(0, 16) : ''}
                                    </span>
                                  </div>
                                  <p className="leading-relaxed whitespace-pre-wrap">{msg.message}</p>
                                </div>
                              );
                            })
                          )}
                        </div>
                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            handleSendPeerMessage(selectedEmployeeDetails.id, peerConvInput);
                          }}
                          className="space-y-2 pt-2 border-t border-slate-100"
                        >
                          <textarea
                            rows={3}
                            placeholder={`Сообщение для ${selectedEmployeeDetails.firstName}...`}
                            value={peerConvInput}
                            onChange={(e) => setPeerConvInput(e.target.value)}
                            className="w-full border border-slate-200 px-3 py-2 rounded-xl text-xs bg-slate-50 focus:bg-white text-slate-900 outline-none focus:border-blue-500"
                          />
                          <button
                            type="submit"
                            disabled={sendingPeerConv || !peerConvInput.trim()}
                            className="w-full inline-flex items-center justify-center gap-1.5 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 text-white text-xs py-2 rounded-xl font-semibold transition cursor-pointer"
                          >
                            <Send className="w-3.5 h-3.5" />
                            {sendingPeerConv ? 'Отправка...' : 'Отправить сообщение'}
                          </button>
                        </form>
                      </div>
                    ) : (
                      <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200/80 space-y-2.5 text-xs">
                        <div className="flex justify-between gap-2">
                          <span className="text-slate-500">ID:</span>
                          <span className="font-mono text-slate-700">#{selectedEmployeeDetails.id}</span>
                        </div>
                        <div className="flex justify-between gap-2">
                          <span className="text-slate-500">Роль:</span>
                          <RoleBadge role={selectedEmployeeDetails.role} />
                        </div>
                        <div className="flex justify-between gap-2">
                          <span className="text-slate-500">Email:</span>
                          <span className="text-slate-800">{selectedEmployeeDetails.email}</span>
                        </div>
                        <div className="flex justify-between gap-2">
                          <span className="text-slate-500">Телефон:</span>
                          <span className="font-mono text-slate-800">
                            {selectedEmployeeDetails.phone || '—'}
                          </span>
                        </div>
                      </div>
                    )}
                  </SideDetailPanel>
                )}
              </div>
            ) : activeTab === 'tours' ? (
              <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-5 sm:p-6">
                <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-3 mb-5">
                  <div>
                    <h2 className="text-xl font-bold text-slate-900">Каталог туров</h2>
                    <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                      Управление активными и скрытыми турами агентства ({filteredTours.length})
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
                    {selectedTourIds.length > 0 && (
                      <>
                        <button
                          type="button"
                          onClick={() => handleBatchTourActive(true)}
                          className="bg-slate-800 hover:bg-slate-900 text-white text-xs px-3 py-2 rounded-xl font-semibold cursor-pointer"
                        >
                          Активировать ({selectedTourIds.length})
                        </button>
                        <button
                          type="button"
                          onClick={() => handleBatchTourActive(false)}
                          className="bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-xs px-3 py-2 rounded-xl font-semibold cursor-pointer"
                        >
                          Деактивировать ({selectedTourIds.length})
                        </button>
                        <button
                          type="button"
                          onClick={handleBatchDeleteTours}
                          className="bg-rose-600 hover:bg-rose-700 text-white text-xs px-3 py-2 rounded-xl font-semibold cursor-pointer"
                        >
                          Удалить ({selectedTourIds.length})
                        </button>
                      </>
                    )}
                    <input
                      type="text"
                      placeholder="Поиск туров..."
                      value={tourSearch}
                      onChange={(e) => setTourSearch(e.target.value)}
                      className="border border-slate-200 px-3 py-2 rounded-xl text-sm bg-slate-50/70 focus:bg-white text-slate-900 outline-none focus:border-blue-500 flex-1 sm:w-52"
                    />
                    <button
                      type="button"
                      onClick={() => setShowTourFilterModal(true)}
                      className="bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs sm:text-sm px-3.5 py-2 rounded-xl font-medium transition flex items-center gap-1.5 cursor-pointer"
                    >
                      <span>Фильтр</span>
                      {hasActiveTourFilters && (
                        <span className="w-2 h-2 bg-blue-600 rounded-full" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingTour(null);
                        setTourForm({
                          title: '',
                          destination: '',
                          price: '',
                          startDate: '',
                          endDate: '',
                          totalSeats: 15,
                          visaRequired: false,
                          isActive: true,
                          description: '',
                          hotel: hotels[0] || null,
                          mealType: mealTypes[0]?.code || 'BB',
                          transportType: transportTypes[0]?.code || 'FLIGHT',
                          photos: [],
                        });
                        setShowTourModal(true);
                      }}
                      className="bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm px-4 py-2 rounded-xl font-semibold shadow-2xs transition cursor-pointer"
                    >
                      + Добавить тур
                    </button>
                  </div>
                </div>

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
                        onPrevPhoto={() =>
                          photosLen > 1 &&
                          setTourPhotoIndices((p) => ({
                            ...p,
                            [tour.id]: ((p[tour.id] || 0) - 1 + photosLen) % photosLen,
                          }))
                        }
                        onNextPhoto={() =>
                          photosLen > 1 &&
                          setTourPhotoIndices((p) => ({
                            ...p,
                            [tour.id]: ((p[tour.id] || 0) + 1) % photosLen,
                          }))
                        }
                        onOpenParticipants={() => setSelectedTourParticipants(tour)}
                        onEdit={() => {
                          setEditingTour(tour);
                          setTourForm({
                            ...tour,
                            isActive: tour.isActive !== false,
                            visaRequired: Boolean(tour.visaRequired),
                            mealType:
                              typeof tour.mealType === 'object'
                                ? tour.mealType?.code || 'BB'
                                : tour.mealType || 'BB',
                            transportType:
                              typeof tour.transportType === 'object'
                                ? tour.transportType?.code || 'FLIGHT'
                                : tour.transportType || 'FLIGHT',
                          });
                          setShowTourModal(true);
                        }}
                        onToggleActive={() => handleToggleTourActive(tour)}
                        onDelete={() =>
                          setDeleteConfirmModal({
                            show: true,
                            title: 'Подтверждение удаления',
                            name: `тур "${tour.title}"`,
                            message: '',
                            confirmLabel: 'Удалить',
                            successMessage: `Тур «${tour.title}» удалён.`,
                            variant: 'danger',
                            callback: async () => {
                              await tourApi.deleteTour(tour.id);
                            },
                          })
                        }
                      />
                    );
                  })}
                </div>
              </div>
            ) : activeTab === 'hotels' ? (
              <div className="flex flex-col lg:flex-row gap-5 items-start">
                <div className="flex-1 min-w-0 w-full bg-white rounded-2xl border border-slate-200/80 shadow-xs p-5 sm:p-6">
                  <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 mb-5">
                    <div>
                      <h2 className="text-xl font-bold text-slate-900">Отели</h2>
                      <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                        Справочник отелей и объектов размещения ({filteredHotels.length})
                      </p>
                    </div>
                    <div className="flex items-center gap-2 w-full sm:w-auto">
                      <input
                        type="text"
                        placeholder="Поиск по названию, городу..."
                        value={hotelSearch}
                        onChange={(e) => setHotelSearch(e.target.value)}
                        className="border border-slate-200 px-3 py-2 rounded-xl text-sm bg-slate-50/70 focus:bg-white text-slate-900 outline-none focus:border-blue-500 flex-1 sm:w-56"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          setEditingHotel(null);
                          setHotelForm({ name: '', stars: 4, city: '', country: '', description: '' });
                          setShowHotelModal(true);
                        }}
                        className="bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm px-4 py-2 rounded-xl font-semibold shadow-2xs transition cursor-pointer"
                      >
                        + Добавить
                      </button>
                    </div>
                  </div>

                  <div className="overflow-x-auto border border-slate-200/80 rounded-xl">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-slate-50 text-slate-500 uppercase text-[11px] font-semibold tracking-wider border-b border-slate-200/80">
                          <th className="py-3 px-4">ID</th>
                          <th className="py-3 px-4">Отель</th>
                          <th className="py-3 px-4">Категория</th>
                          <th className="py-3 px-4 hidden sm:table-cell">Локация</th>
                          <th className="py-3 px-4 text-right">Действие</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 text-sm">
                        {filteredHotels.map((h) => {
                          const isSelected = selectedHotelDetails?.id === h.id;
                          return (
                            <tr
                              key={h.id}
                              onClick={() => handleOpenHotelEditPanel(h)}
                              className={`cursor-pointer transition ${
                                isSelected ? 'bg-blue-50/70' : 'hover:bg-slate-50/80'
                              }`}
                            >
                              <td className="py-3.5 px-4 font-mono text-xs text-slate-500">#{h.id}</td>
                              <td className="py-3.5 px-4 font-semibold text-slate-900">{h.name}</td>
                              <td className="py-3.5 px-4 text-amber-500 text-xs font-semibold">
                                {'★'.repeat(h.stars || 0)}
                              </td>
                              <td className="py-3.5 px-4 text-slate-600 text-xs sm:text-sm hidden sm:table-cell">
                                {h.city || '—'}
                                {h.country ? `, ${h.country}` : ''}
                              </td>
                              <td
                                className="py-3.5 px-4 text-right whitespace-nowrap"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <button
                                  type="button"
                                  onClick={() => handleOpenHotelEditPanel(h)}
                                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-xs font-medium text-slate-700 transition cursor-pointer"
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
                </div>

                {selectedHotelDetails && (
                  <SideDetailPanel
                    open={Boolean(selectedHotelDetails)}
                    title={`Редактирование: ${selectedHotelDetails.name}`}
                    subtitle={`${selectedHotelDetails.city || ''}${
                      selectedHotelDetails.country ? `, ${selectedHotelDetails.country}` : ''
                    }`}
                    onClose={() => {
                      setSelectedHotelDetails(null);
                      setEditingHotel(null);
                    }}
                  >
                    <div className="bg-slate-50 p-3 rounded-xl border border-slate-200/80 flex items-center justify-between text-xs mb-3">
                      <span className="text-slate-500">Связанных туров в каталоге</span>
                      <span className="font-semibold text-slate-900">
                        {tours.filter((t) => t.hotel?.id === selectedHotelDetails.id).length}
                      </span>
                    </div>

                    <form onSubmit={handleSaveHotel} className="space-y-3 text-xs">
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                          Название отеля *
                        </label>
                        <input
                          type="text"
                          required
                          value={hotelForm.name}
                          onChange={(e) => setHotelForm({ ...hotelForm, name: e.target.value })}
                          className="w-full border border-slate-200 p-2.5 rounded-xl bg-white text-slate-900 outline-none focus:border-blue-500"
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-2.5">
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                            Страна *
                          </label>
                          <input
                            type="text"
                            required
                            value={hotelForm.country}
                            onChange={(e) => setHotelForm({ ...hotelForm, country: e.target.value })}
                            className="w-full border border-slate-200 p-2.5 rounded-xl bg-white text-slate-900 outline-none focus:border-blue-500"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                            Город *
                          </label>
                          <input
                            type="text"
                            required
                            value={hotelForm.city}
                            onChange={(e) => setHotelForm({ ...hotelForm, city: e.target.value })}
                            className="w-full border border-slate-200 p-2.5 rounded-xl bg-white text-slate-900 outline-none focus:border-blue-500"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                          Звёздность
                        </label>
                        <select
                          value={hotelForm.stars}
                          onChange={(e) =>
                            setHotelForm({ ...hotelForm, stars: Number(e.target.value) })
                          }
                          className="w-full border border-slate-200 p-2.5 rounded-xl bg-white text-slate-900 outline-none focus:border-blue-500"
                        >
                          {[1, 2, 3, 4, 5].map((s) => (
                            <option key={s} value={s}>
                              {s} {'★'.repeat(s)}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                          Описание
                        </label>
                        <textarea
                          rows={4}
                          value={hotelForm.description}
                          onChange={(e) =>
                            setHotelForm({ ...hotelForm, description: e.target.value })
                          }
                          placeholder="Краткое описание отеля, расположения и удобств..."
                          className="w-full border border-slate-200 p-2.5 rounded-xl bg-white text-slate-900 outline-none focus:border-blue-500"
                        />
                      </div>

                      <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100">
                        <button
                          type="submit"
                          className="flex-1 bg-blue-600 hover:bg-blue-700 text-white text-xs px-4 py-2.5 rounded-xl font-semibold transition cursor-pointer"
                        >
                          Сохранить изменения
                        </button>
                        <button
                          type="button"
                          onClick={() => handleOpenHotelEditPanel(selectedHotelDetails)}
                          className="bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs px-3 py-2.5 rounded-xl font-semibold transition cursor-pointer"
                        >
                          Сбросить
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteHotel(selectedHotelDetails)}
                          className="bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 text-xs px-3 py-2.5 rounded-xl font-semibold transition cursor-pointer"
                        >
                          Удалить
                        </button>
                      </div>
                    </form>
                  </SideDetailPanel>
                )}
              </div>
            ) : activeTab === 'payments' ? (
              <PaymentControlSection
                payments={payments}
                reservations={reservations}
                openCreateRequest={paymentModalRequest}
                onRefresh={fetchData}
                onNotify={showNotify}
              />
            ) : activeTab === 'notifications' ? (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200/80 shadow-xs p-5 sm:p-6">
                  <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
                    <div>
                      <h2 className="text-xl font-bold text-slate-900">Входящие уведомления</h2>
                      <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                        Системные события и оповещения администратора ({unreadNotificationsCount} непрочитано)
                      </p>
                    </div>
                    {unreadNotificationsCount > 0 && (
                      <button
                        type="button"
                        onClick={handleMarkAllNotificationsRead}
                        className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition cursor-pointer"
                      >
                        Отметить все прочитанными
                      </button>
                    )}
                  </div>

                  {notifications.length === 0 ? (
                    <div className="py-10 text-center border border-dashed border-slate-200 rounded-xl bg-slate-50/40 text-sm text-slate-500">
                      Уведомлений пока нет.
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {notifications.map((n) => {
                        const isRead = n.isRead ?? n.read;
                        return (
                          <button
                            type="button"
                            key={n.id}
                            onClick={() => handleOpenNotification(n)}
                            className={`w-full text-left p-4 rounded-xl border transition flex items-start justify-between gap-3 cursor-pointer ${
                              isRead
                                ? 'bg-slate-50/60 border-slate-200/80 hover:bg-slate-100/70'
                                : 'bg-blue-50/60 border-blue-200 hover:bg-blue-100/60'
                            }`}
                          >
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-2 mb-1">
                                {!isRead && (
                                  <span className="w-2 h-2 rounded-full bg-blue-600 shrink-0" />
                                )}
                                <span className="text-xs font-semibold text-slate-700 truncate">
                                  {n.senderName || 'Системное уведомление'}
                                </span>
                                {n.reservationId && (
                                  <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 font-mono text-[10px]">
                                    #{n.reservationId}
                                  </span>
                                )}
                              </div>
                              <p className="text-sm font-medium text-slate-900">{n.message}</p>
                              <p className="text-xs text-slate-400 mt-1">
                                {n.createdAt ? n.createdAt.replace('T', ' ').slice(0, 16) : ''} · Нажмите, чтобы открыть переписку
                              </p>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200/80 shadow-xs p-5 sm:p-6">
                  <h3 className="text-base font-bold text-slate-900 mb-1">
                    Отправить сообщение
                  </h3>
                  <p className="text-xs text-slate-500 mb-4">
                    Администратор может писать клиентам и сотрудникам через систему уведомлений
                  </p>
                  <form onSubmit={handleSendNotification} className="space-y-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1">
                        Получатель (клиент или сотрудник)
                      </label>
                      <select
                        required
                        value={notifTargetUserId}
                        onChange={(e) => setNotifTargetUserId(e.target.value)}
                        className="w-full border border-slate-200 rounded-xl p-2.5 text-sm bg-white text-slate-900 outline-none focus:border-blue-500"
                      >
                        <option value="">Выберите пользователя...</option>
                        {users
                          .filter((u) => Number(u.id) !== Number(profile.id))
                          .map((u) => (
                            <option key={u.id} value={u.id}>
                              {u.firstName} {u.lastName} ({u.role}) — {u.email}
                            </option>
                          ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1">
                        Текст сообщения
                      </label>
                      <textarea
                        rows="4"
                        required
                        placeholder="Введите текст сообщения..."
                        value={notifMessageInput}
                        onChange={(e) => setNotifMessageInput(e.target.value)}
                        className="w-full border border-slate-200 rounded-xl p-2.5 text-sm bg-white text-slate-900 outline-none focus:border-blue-500"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={sendingNotif}
                      className="w-full inline-flex items-center justify-center gap-1.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-xs sm:text-sm font-semibold py-2.5 rounded-xl transition cursor-pointer"
                    >
                      <Send className="w-4 h-4" />
                      {sendingNotif ? 'Отправка...' : 'Отправить сообщение'}
                    </button>
                  </form>
                </div>
              </div>
            ) : activeTab === 'references' ? (
              <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-5 sm:p-6">
                <div className="mb-5">
                  <h2 className="text-xl font-bold text-slate-900">Справочники агентства</h2>
                  <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                    Типы питания и транспорта с защищённой перепривязкой связанных туров
                  </p>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  {/* Meal Types */}
                  <div className="bg-slate-50/70 p-4 sm:p-5 rounded-2xl border border-slate-200/80">
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <div className="flex items-center gap-2">
                        <span className="w-8 h-8 rounded-xl bg-white border border-slate-200 flex items-center justify-center text-slate-700">
                          <UtensilsCrossed className="w-4 h-4" />
                        </span>
                        <div>
                          <h3 className="text-base font-bold text-slate-900">Типы питания</h3>
                          <p className="text-[11px] text-slate-500">Позиций: {mealTypes.length}</p>
                        </div>
                      </div>
                    </div>
                    <form onSubmit={handleSaveMeal} className="flex flex-wrap items-end gap-2 mb-4 bg-white p-3 rounded-xl border border-slate-200/80">
                      <div className="w-24">
                        <label className="block text-[10px] font-semibold uppercase text-slate-500 mb-1">
                          Код
                        </label>
                        <input
                          type="text"
                          placeholder="AI"
                          required
                          value={mealForm.code}
                          onChange={(e) =>
                            setMealForm({ ...mealForm, code: e.target.value.toUpperCase() })
                          }
                          className="w-full border border-slate-200 p-2 rounded-lg text-xs bg-slate-50/60 focus:bg-white text-slate-900 outline-none focus:border-blue-500 font-mono"
                        />
                      </div>
                      <div className="flex-1 min-w-[140px]">
                        <label className="block text-[10px] font-semibold uppercase text-slate-500 mb-1">
                          Название
                        </label>
                        <input
                          type="text"
                          placeholder="Всё включено"
                          required
                          value={mealForm.name}
                          onChange={(e) => setMealForm({ ...mealForm, name: e.target.value })}
                          className="w-full border border-slate-200 p-2 rounded-lg text-xs bg-slate-50/60 focus:bg-white text-slate-900 outline-none focus:border-blue-500"
                        />
                      </div>
                      <button
                        type="submit"
                        className="inline-flex items-center gap-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs px-3.5 py-2 rounded-lg font-semibold transition cursor-pointer"
                      >
                        {editingMeal ? (
                          <>
                            <Check className="w-3.5 h-3.5" />
                            Сохранить
                          </>
                        ) : (
                          <>
                            <Plus className="w-3.5 h-3.5" />
                            Добавить
                          </>
                        )}
                      </button>
                      {editingMeal && (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingMeal(null);
                            setMealForm({ code: '', name: '' });
                          }}
                          className="inline-flex items-center gap-1 text-xs text-slate-600 hover:bg-slate-100 px-2.5 py-2 rounded-lg border border-slate-200 bg-white transition cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                          Отмена
                        </button>
                      )}
                    </form>

                    <div className="overflow-x-auto border border-slate-200 rounded-xl bg-white">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-slate-50 text-slate-500 uppercase border-b border-slate-200">
                          <tr>
                            <th className="py-2.5 px-3">Код</th>
                            <th className="py-2.5 px-3">Название</th>
                            <th className="py-2.5 px-3 text-right">Действия</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {mealTypes.map((m) => (
                            <tr key={m.id} className={editingMeal?.id === m.id ? 'bg-blue-50/50' : ''}>
                              <td className="py-2.5 px-3 font-mono font-bold text-slate-900">{m.code}</td>
                              <td className="py-2.5 px-3 text-slate-700">{m.name}</td>
                              <td className="py-2.5 px-3 text-right whitespace-nowrap">
                                <div className="inline-flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setEditingMeal(m);
                                      setMealForm({ code: m.code, name: m.name });
                                    }}
                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 font-semibold transition cursor-pointer"
                                  >
                                    <Pencil className="w-3 h-3" />
                                    Изменить
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteMeal(m)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 font-semibold transition cursor-pointer"
                                  >
                                    <Trash2 className="w-3 h-3" />
                                    Удалить
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* Transport Types */}
                  <div className="bg-slate-50/70 p-4 sm:p-5 rounded-2xl border border-slate-200/80">
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <div className="flex items-center gap-2">
                        <span className="w-8 h-8 rounded-xl bg-white border border-slate-200 flex items-center justify-center text-slate-700">
                          <Bus className="w-4 h-4" />
                        </span>
                        <div>
                          <h3 className="text-base font-bold text-slate-900">Типы транспорта</h3>
                          <p className="text-[11px] text-slate-500">Позиций: {transportTypes.length}</p>
                        </div>
                      </div>
                    </div>
                    <form onSubmit={handleSaveTransport} className="flex flex-wrap items-end gap-2 mb-4 bg-white p-3 rounded-xl border border-slate-200/80">
                      <div className="w-28">
                        <label className="block text-[10px] font-semibold uppercase text-slate-500 mb-1">
                          Код
                        </label>
                        <input
                          type="text"
                          placeholder="FLIGHT"
                          required
                          value={transportForm.code}
                          onChange={(e) =>
                            setTransportForm({
                              ...transportForm,
                              code: e.target.value.toUpperCase(),
                            })
                          }
                          className="w-full border border-slate-200 p-2 rounded-lg text-xs bg-slate-50/60 focus:bg-white text-slate-900 outline-none focus:border-blue-500 font-mono"
                        />
                      </div>
                      <div className="flex-1 min-w-[140px]">
                        <label className="block text-[10px] font-semibold uppercase text-slate-500 mb-1">
                          Название
                        </label>
                        <input
                          type="text"
                          placeholder="Авиаперелёт"
                          required
                          value={transportForm.name}
                          onChange={(e) =>
                            setTransportForm({ ...transportForm, name: e.target.value })
                          }
                          className="w-full border border-slate-200 p-2 rounded-lg text-xs bg-slate-50/60 focus:bg-white text-slate-900 outline-none focus:border-blue-500"
                        />
                      </div>
                      <button
                        type="submit"
                        className="inline-flex items-center gap-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs px-3.5 py-2 rounded-lg font-semibold transition cursor-pointer"
                      >
                        {editingTransport ? (
                          <>
                            <Check className="w-3.5 h-3.5" />
                            Сохранить
                          </>
                        ) : (
                          <>
                            <Plus className="w-3.5 h-3.5" />
                            Добавить
                          </>
                        )}
                      </button>
                      {editingTransport && (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingTransport(null);
                            setTransportForm({ code: '', name: '' });
                          }}
                          className="inline-flex items-center gap-1 text-xs text-slate-600 hover:bg-slate-100 px-2.5 py-2 rounded-lg border border-slate-200 bg-white transition cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                          Отмена
                        </button>
                      )}
                    </form>

                    <div className="overflow-x-auto border border-slate-200 rounded-xl bg-white">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-slate-50 text-slate-500 uppercase border-b border-slate-200">
                          <tr>
                            <th className="py-2.5 px-3">Код</th>
                            <th className="py-2.5 px-3">Название</th>
                            <th className="py-2.5 px-3 text-right">Действия</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {transportTypes.map((tr) => (
                            <tr key={tr.id} className={editingTransport?.id === tr.id ? 'bg-blue-50/50' : ''}>
                              <td className="py-2.5 px-3 font-mono font-bold text-slate-900">
                                {tr.code}
                              </td>
                              <td className="py-2.5 px-3 text-slate-700">{tr.name}</td>
                              <td className="py-2.5 px-3 text-right whitespace-nowrap">
                                <div className="inline-flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setEditingTransport(tr);
                                      setTransportForm({ code: tr.code, name: tr.name });
                                    }}
                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 font-semibold transition cursor-pointer"
                                  >
                                    <Pencil className="w-3 h-3" />
                                    Изменить
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteTransport(tr)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 font-semibold transition cursor-pointer"
                                  >
                                    <Trash2 className="w-3 h-3" />
                                    Удалить
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              /* PROFILE TAB */
              <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-5 sm:p-8 max-w-2xl mx-auto">
                <div className="flex items-center gap-4 pb-6 mb-6 border-b border-slate-100">
                  <div className="w-16 h-16 rounded-2xl bg-slate-900 text-white text-xl font-bold flex items-center justify-center shrink-0">
                    {avatarInitials}
                  </div>
                  <div>
                    <h2 className="text-xl font-bold text-slate-900">{displayName}</h2>
                    <p className="text-sm text-slate-500">{profile.email}</p>
                    <div className="mt-1.5">
                      <RoleBadge role={profile.role} />
                    </div>
                  </div>
                </div>

                {profileFeedback.text && (
                  <div
                    className={`mb-5 p-3.5 rounded-xl text-xs font-medium border ${
                      profileFeedback.type === 'success'
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                        : 'bg-rose-50 border-rose-200 text-rose-700'
                    }`}
                  >
                    {profileFeedback.text}
                  </div>
                )}

                <form onSubmit={handleProfileSave} className="space-y-4 text-sm">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                        Имя *
                      </label>
                      <input
                        type="text"
                        required
                        value={profile.firstName}
                        onChange={(e) => setProfile({ ...profile, firstName: e.target.value })}
                        className="w-full border border-slate-200 rounded-xl p-2.5 text-slate-900 bg-white outline-none focus:border-blue-500"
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
                        className="w-full border border-slate-200 rounded-xl p-2.5 text-slate-900 bg-white outline-none focus:border-blue-500"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                      Email (логин для входа) *
                    </label>
                    <input
                      type="email"
                      required
                      value={profile.email}
                      onChange={(e) => setProfile({ ...profile, email: e.target.value })}
                      className="w-full border border-slate-200 rounded-xl p-2.5 text-slate-900 bg-white outline-none focus:border-blue-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                      Телефон
                    </label>
                    <input
                      type="text"
                      value={profile.phone}
                      onChange={(e) => setProfile({ ...profile, phone: e.target.value })}
                      className="w-full border border-slate-200 rounded-xl p-2.5 text-slate-900 bg-white outline-none focus:border-blue-500"
                    />
                  </div>

                  <div className="pt-2 flex justify-end">
                    <button
                      type="submit"
                      disabled={savingProfile}
                      className="px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-semibold shadow-2xs transition cursor-pointer"
                    >
                      {savingProfile ? 'Сохранение...' : 'Сохранить изменения'}
                    </button>
                  </div>
                </form>
              </div>
            )}
          </div>
        </main>
      </div>

      {/* REASSIGN MODAL (Hotels / Meals / Transport) */}
      {reassignModal.show && (
        <div className="fixed inset-0 bg-slate-900/45 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl text-slate-900">
            <h3 className="text-lg font-bold text-slate-900 mb-2">{reassignModal.title}</h3>
            <p className="text-xs text-amber-800 bg-amber-50 p-3 rounded-xl border border-amber-200 mb-4 leading-relaxed">
              На эту запись ссылаются <strong>{reassignModal.linkedCount} туров</strong>. Выберите
              замену перед удалением, чтобы перепривязать связанные туры.
            </p>
            {reassignModal.options.length > 0 ? (
              <div className="mb-5">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Заменить на:
                </label>
                <select
                  value={reassignModal.selectedReplacementId}
                  onChange={(e) =>
                    setReassignModal({ ...reassignModal, selectedReplacementId: e.target.value })
                  }
                  className="w-full border border-slate-200 p-2.5 rounded-xl text-sm bg-white text-slate-900 outline-none focus:border-blue-500"
                >
                  {reassignModal.options.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.name} {opt.code ? `(${opt.code})` : opt.stars ? `(${opt.stars}★)` : ''}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <p className="text-xs text-rose-600 mb-4 font-semibold">
                Нет доступной замены. Пожалуйста, сначала создайте альтернативную запись.
              </p>
            )}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() =>
                  setReassignModal({
                    show: false,
                    title: '',
                    entityType: '',
                    targetId: null,
                    linkedCount: 0,
                    options: [],
                    selectedReplacementId: '',
                  })
                }
                className="px-4 py-2 text-xs text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl font-medium cursor-pointer"
              >
                Отмена
              </button>
              <button
                type="button"
                disabled={reassignModal.options.length === 0}
                onClick={handleConfirmReassignDelete}
                className="px-4 py-2 text-xs text-white bg-rose-600 hover:bg-rose-700 disabled:bg-slate-300 rounded-xl font-semibold cursor-pointer"
              >
                Заменить и удалить
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TOUR PARTICIPANTS MODAL */}
      {selectedTourParticipants && (
        <div className="fixed inset-0 bg-slate-900/45 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-2xl w-full shadow-2xl max-h-[90vh] flex flex-col overflow-hidden text-slate-900">
            <div className="sticky top-0 bg-white z-10 px-6 py-4 border-b border-slate-100 flex justify-between items-center">
              <div>
                <h3 className="text-lg font-bold text-slate-900">Участники тура</h3>
                <p className="text-xs text-blue-600 font-medium">{selectedTourParticipants.title}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedTourParticipants(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 text-sm font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-2.5">
              {(tourParticipantsMap[selectedTourParticipants.id] || []).length === 0 ? (
                <p className="text-sm text-slate-500 py-6 text-center">
                  На этот тур пока нет забронированных участников.
                </p>
              ) : (
                (tourParticipantsMap[selectedTourParticipants.id] || []).map((t, index) => (
                  <div
                    key={t.id || index}
                    className="border border-slate-200 p-3 rounded-xl text-sm bg-slate-50 flex justify-between items-center gap-2"
                  >
                    <div>
                      <p className="font-semibold text-slate-900">
                        {index + 1}. {t.fullName}
                      </p>
                      <p className="text-xs text-slate-500">
                        Паспорт: {t.passportNumber || '—'} · ДР: {t.birthDate || '—'}
                      </p>
                    </div>
                    <span className="text-xs bg-blue-50 text-blue-700 border border-blue-100 px-2.5 py-1 rounded-lg font-mono font-medium">
                      {t.clientPhone || '—'}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* USER CREATE / EDIT MODAL */}
      {showUserModal && (
        <div className="fixed inset-0 bg-slate-900/45 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-md w-full shadow-2xl p-6 text-slate-900">
            <div className="flex justify-between items-center mb-4 border-b border-slate-100 pb-3">
              <h3 className="text-lg font-bold text-slate-900">
                {editingUser
                  ? 'Редактировать пользователя'
                  : userModalRoleType === 'CLIENT'
                  ? 'Новый клиент'
                  : 'Новый сотрудник'}
              </h3>
              <button
                type="button"
                onClick={() => setShowUserModal(false)}
                className="text-slate-400 hover:text-slate-700 text-sm font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>
            {formError && (
              <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 p-2.5 rounded-xl mb-3">
                {formError}
              </p>
            )}
            <form onSubmit={handleSaveUser} className="space-y-3 text-xs">
              <input
                type="email"
                placeholder="Email *"
                required
                value={userForm.email}
                onChange={(e) => setUserForm({ ...userForm, email: e.target.value })}
                className="w-full border border-slate-200 p-2.5 rounded-xl bg-white text-slate-900 outline-none focus:border-blue-500"
              />
              <div className="grid grid-cols-2 gap-2.5">
                <input
                  type="text"
                  placeholder="Имя *"
                  required
                  value={userForm.firstName}
                  onChange={(e) => setUserForm({ ...userForm, firstName: e.target.value })}
                  className="w-full border border-slate-200 p-2.5 rounded-xl bg-white text-slate-900 outline-none focus:border-blue-500"
                />
                <input
                  type="text"
                  placeholder="Фамилия *"
                  required
                  value={userForm.lastName}
                  onChange={(e) => setUserForm({ ...userForm, lastName: e.target.value })}
                  className="w-full border border-slate-200 p-2.5 rounded-xl bg-white text-slate-900 outline-none focus:border-blue-500"
                />
              </div>
              <input
                type="text"
                placeholder="Телефон (+375...)"
                value={userForm.phone}
                onChange={(e) => setUserForm({ ...userForm, phone: e.target.value })}
                className="w-full border border-slate-200 p-2.5 rounded-xl bg-white text-slate-900 outline-none focus:border-blue-500"
              />
              {!editingUser && (
                <p className="text-[11px] text-slate-500 bg-slate-50 p-2.5 rounded-xl border border-slate-200">
                  Временный пароль генерируется автоматически при регистрации.
                </p>
              )}
              {userModalRoleType === 'EMPLOYEE' && (
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Роль:</label>
                  <select
                    value={userForm.role}
                    onChange={(e) => setUserForm({ ...userForm, role: e.target.value })}
                    className="w-full border border-slate-200 p-2.5 rounded-xl bg-white text-slate-900 outline-none focus:border-blue-500"
                  >
                    <option value="EMPLOYEE">Сотрудник</option>
                    <option value="ADMIN">Администратор</option>
                  </select>
                </div>
              )}
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowUserModal(false)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 rounded-xl text-slate-700 font-medium cursor-pointer"
                >
                  Отмена
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-semibold cursor-pointer"
                >
                  Сохранить
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CLIENT BOOKING MODAL */}
      {selectedClientForBooking && (
        <div className="fixed inset-0 bg-slate-900/45 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-4xl w-full shadow-2xl max-h-[90vh] flex flex-col overflow-hidden text-slate-900">
            <div className="sticky top-0 bg-white z-10 px-6 py-4 border-b border-slate-100 flex justify-between items-center">
              <div>
                <h3 className="text-lg font-bold text-slate-900">Оформление бронирования</h3>
                <p className="text-xs text-blue-600 font-medium">
                  Клиент: {selectedClientForBooking.firstName} {selectedClientForBooking.lastName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSelectedClientForBooking(null);
                  setSelectedTourForBooking(null);
                }}
                className="text-slate-400 hover:text-slate-700 text-sm font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="p-6 overflow-y-auto">
              {!selectedTourForBooking ? (
                <TourSelectionPicker
                  tours={tours.filter((t) => t.isActive !== false)}
                  onSelectTour={handleSelectTourForBooking}
                />
              ) : (
                <div className="space-y-5">
                  <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-3">
                    <div className="flex justify-between items-start gap-3">
                      <div>
                        <h4 className="font-bold text-slate-900 text-base">
                          {selectedTourForBooking.title}
                        </h4>
                        <p className="text-xs text-slate-600 mt-0.5">
                          {selectedTourForBooking.destination} · {selectedTourForBooking.startDate} —{' '}
                          {selectedTourForBooking.endDate}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setSelectedTourForBooking(null)}
                        className="text-xs text-blue-600 hover:underline font-semibold cursor-pointer"
                      >
                        ← К выбору туров
                      </button>
                    </div>

                    <div className="grid grid-cols-2 md:grid-cols-3 gap-3 text-xs bg-white p-3.5 rounded-xl border border-slate-200">
                      <div>
                        <span className="text-slate-400 block">Отель</span>
                        <span className="font-semibold text-slate-800">
                          {selectedTourForBooking.hotel?.name || 'Не указан'} (
                          {'★'.repeat(selectedTourForBooking.hotel?.stars || 0)})
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-400 block">Питание</span>
                        <span className="font-semibold text-slate-800">
                          {selectedTourForBooking.mealType?.name ||
                            selectedTourForBooking.mealType?.code ||
                            selectedTourForBooking.mealType ||
                            '—'}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-400 block">Транспорт</span>
                        <span className="font-semibold text-slate-800">
                          {selectedTourForBooking.transportType?.name ||
                            selectedTourForBooking.transportType?.code ||
                            selectedTourForBooking.transportType ||
                            '—'}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-400 block">Визовый режим</span>
                        <span className="font-semibold text-slate-800">
                          {selectedTourForBooking.visaRequired ? 'Нужна виза' : 'Без визы'}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-400 block">Свободно мест</span>
                        <span className="font-semibold text-emerald-700">
                          {selectedTourForBooking.availableSeats} / {selectedTourForBooking.totalSeats}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-400 block">Цена за 1 чел.</span>
                        <span className="font-bold text-slate-900">
                          {formatByn(selectedTourForBooking.price)}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div>
                    <h4 className="font-bold text-sm text-slate-900 mb-2.5">Туристы в заявке</h4>
                    {bookingTourists.length > 0 && (
                      <div className="space-y-2 mb-3">
                        {bookingTourists.map((tourist, index) => (
                          <div
                            key={index}
                            className="bg-slate-50 rounded-xl p-3 flex justify-between items-center border border-slate-200"
                          >
                            <div>
                              <p className="font-semibold text-sm text-slate-900">
                                {index + 1}. {tourist.fullName}
                              </p>
                              <p className="text-xs text-slate-500">
                                Паспорт: {tourist.passportNumber} · ДР: {tourist.birthDate}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() =>
                                setBookingTourists((prev) => prev.filter((_, i) => i !== index))
                              }
                              className="text-rose-600 hover:underline text-xs font-semibold cursor-pointer"
                            >
                              Удалить
                            </button>
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="bg-slate-50 rounded-xl p-4 border border-slate-200 space-y-3">
                      <h5 className="font-semibold text-xs text-slate-700 uppercase tracking-wider">
                        Добавить туриста
                      </h5>
                      <div className="grid grid-cols-1 md:grid-cols-4 gap-2">
                        <input
                          type="text"
                          placeholder="Имя"
                          value={tempTourist.firstName}
                          onChange={(e) =>
                            setTempTourist({ ...tempTourist, firstName: e.target.value })
                          }
                          className="border border-slate-200 p-2 rounded-lg text-xs bg-white text-slate-900 outline-none"
                        />
                        <input
                          type="text"
                          placeholder="Фамилия"
                          value={tempTourist.lastName}
                          onChange={(e) =>
                            setTempTourist({ ...tempTourist, lastName: e.target.value })
                          }
                          className="border border-slate-200 p-2 rounded-lg text-xs bg-white text-slate-900 outline-none"
                        />
                        <input
                          type="text"
                          placeholder="Паспорт AB1234567"
                          value={tempTourist.passportNumber}
                          onChange={(e) =>
                            setTempTourist({ ...tempTourist, passportNumber: e.target.value })
                          }
                          className="border border-slate-200 p-2 rounded-lg text-xs bg-white text-slate-900 uppercase outline-none"
                        />
                        <input
                          type="date"
                          value={tempTourist.birthDate}
                          onChange={(e) =>
                            setTempTourist({ ...tempTourist, birthDate: e.target.value })
                          }
                          className="border border-slate-200 p-2 rounded-lg text-xs bg-white text-slate-900 outline-none"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={handleAddTouristToBooking}
                        className="bg-slate-800 hover:bg-slate-900 text-white text-xs px-4 py-2 rounded-xl font-semibold transition cursor-pointer"
                      >
                        + Добавить туриста
                      </button>
                    </div>
                  </div>

                  {bookingError && (
                    <p className="text-xs text-rose-700 bg-rose-50 p-3 rounded-xl border border-rose-200">
                      {bookingError}
                    </p>
                  )}

                  <div className="flex justify-between items-center border-t border-slate-100 pt-4">
                    <div>
                      <p className="text-xs text-slate-500">
                        Занимаем мест:{' '}
                        <span className="font-bold text-slate-900">{bookingTourists.length}</span>
                      </p>
                      <p className="text-base font-bold text-slate-900">
                        Итоговая сумма:{' '}
                        {formatByn(Number(selectedTourForBooking.price) * bookingTourists.length)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleConfirmBooking}
                      disabled={bookingTourists.length === 0}
                      className="bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 text-white text-xs sm:text-sm px-5 py-2.5 rounded-xl font-semibold transition cursor-pointer"
                    >
                      Подтвердить оформление
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TOUR FILTER MODAL */}
      {showTourFilterModal && (
        <div className="fixed inset-0 bg-slate-900/45 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-md w-full shadow-2xl p-6 text-slate-900 space-y-4">
            <div className="flex justify-between items-center border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-900">Фильтр туров</h3>
              <button
                type="button"
                onClick={() => setShowTourFilterModal(false)}
                className="text-slate-400 hover:text-slate-700 text-sm font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>
            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-600 mb-1">Направление</label>
                <input
                  type="text"
                  placeholder="Страна или курорт"
                  value={tourFilters.destination}
                  onChange={(e) => setTourFilters({ ...tourFilters, destination: e.target.value })}
                  className="w-full border border-slate-200 p-2 rounded-xl bg-white"
                />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Цена от</label>
                  <input
                    type="number"
                    min="0"
                    value={tourFilters.minPrice}
                    onChange={(e) => setTourFilters({ ...tourFilters, minPrice: e.target.value })}
                    className="w-full border border-slate-200 p-2 rounded-xl bg-white"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Цена до</label>
                  <input
                    type="number"
                    min="0"
                    value={tourFilters.maxPrice}
                    onChange={(e) => setTourFilters({ ...tourFilters, maxPrice: e.target.value })}
                    className="w-full border border-slate-200 p-2 rounded-xl bg-white"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Дата вылета от</label>
                  <input
                    type="date"
                    value={tourFilters.startDate}
                    onChange={(e) => setTourFilters({ ...tourFilters, startDate: e.target.value })}
                    className="w-full border border-slate-200 p-2 rounded-xl bg-white"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Возврат до</label>
                  <input
                    type="date"
                    value={tourFilters.endDate}
                    onChange={(e) => setTourFilters({ ...tourFilters, endDate: e.target.value })}
                    className="w-full border border-slate-200 p-2 rounded-xl bg-white"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Мест не менее</label>
                  <input
                    type="number"
                    min="1"
                    value={tourFilters.minSeats}
                    onChange={(e) => setTourFilters({ ...tourFilters, minSeats: e.target.value })}
                    className="w-full border border-slate-200 p-2 rounded-xl bg-white"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Звёзды отеля</label>
                  <select
                    value={tourFilters.stars}
                    onChange={(e) => setTourFilters({ ...tourFilters, stars: e.target.value })}
                    className="w-full border border-slate-200 p-2 rounded-xl bg-white"
                  >
                    <option value="">Любые</option>
                    {[3, 4, 5].map((s) => (
                      <option key={s} value={s}>
                        {s}★
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Питание</label>
                  <select
                    value={tourFilters.mealType}
                    onChange={(e) => setTourFilters({ ...tourFilters, mealType: e.target.value })}
                    className="w-full border border-slate-200 p-2 rounded-xl bg-white"
                  >
                    <option value="">Любое</option>
                    {mealTypes.map((m) => (
                      <option key={m.id} value={m.code}>
                        {m.name} ({m.code})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Транспорт</label>
                  <select
                    value={tourFilters.transportType}
                    onChange={(e) =>
                      setTourFilters({ ...tourFilters, transportType: e.target.value })
                    }
                    className="w-full border border-slate-200 p-2 rounded-xl bg-white"
                  >
                    <option value="">Любой</option>
                    {transportTypes.map((t) => (
                      <option key={t.id} value={t.code}>
                        {t.name} ({t.code})
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="block font-semibold text-slate-600 mb-1">Виза</label>
                <select
                  value={tourFilters.visaRequired}
                  onChange={(e) =>
                    setTourFilters({ ...tourFilters, visaRequired: e.target.value })
                  }
                  className="w-full border border-slate-200 p-2 rounded-xl bg-white"
                >
                  <option value="">Все</option>
                  <option value="true">Нужна виза</option>
                  <option value="false">Без визы</option>
                </select>
              </div>
            </div>
            <div className="flex justify-between items-center pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() =>
                  setTourFilters({
                    destination: '',
                    minPrice: '',
                    maxPrice: '',
                    startDate: '',
                    endDate: '',
                    minSeats: '',
                    stars: '',
                    mealType: '',
                    transportType: '',
                    visaRequired: '',
                  })
                }
                className="text-xs text-rose-600 font-semibold hover:underline cursor-pointer"
              >
                Сбросить фильтры
              </button>
              <button
                type="button"
                onClick={() => setShowTourFilterModal(false)}
                className="px-4 py-2 text-xs bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-semibold cursor-pointer"
              >
                Применить
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TOUR CREATE / EDIT MODAL */}
      {(showTourModal || editingTour) && (
        <div className="fixed inset-0 bg-slate-900/45 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-2xl w-full shadow-2xl max-h-[90vh] flex flex-col overflow-hidden text-slate-900">
            <div className="sticky top-0 bg-white z-10 px-6 py-4 border-b border-slate-100 flex justify-between items-center">
              <h3 className="text-lg font-bold text-slate-900">
                {editingTour ? 'Редактировать тур' : 'Новый тур'}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setShowTourModal(false);
                  setEditingTour(null);
                }}
                className="text-slate-400 hover:text-slate-700 text-sm font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleSaveTour} className="p-6 overflow-y-auto space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  placeholder="Название тура *"
                  required
                  value={tourForm.title}
                  onChange={(e) => setTourForm({ ...tourForm, title: e.target.value })}
                  className="border border-slate-200 p-2.5 rounded-xl bg-white text-slate-900 outline-none focus:border-blue-500"
                />
                <input
                  type="text"
                  placeholder="Направление *"
                  required
                  value={tourForm.destination}
                  onChange={(e) => setTourForm({ ...tourForm, destination: e.target.value })}
                  className="border border-slate-200 p-2.5 rounded-xl bg-white text-slate-900 outline-none focus:border-blue-500"
                />
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <input
                  type="number"
                  placeholder="Цена (BYN) *"
                  required
                  value={tourForm.price}
                  onChange={(e) => setTourForm({ ...tourForm, price: e.target.value })}
                  className="border border-slate-200 p-2.5 rounded-xl bg-white text-slate-900 outline-none focus:border-blue-500"
                />
                <input
                  type="number"
                  placeholder="Места *"
                  required
                  min="1"
                  value={tourForm.totalSeats}
                  onChange={(e) => setTourForm({ ...tourForm, totalSeats: e.target.value })}
                  className="border border-slate-200 p-2.5 rounded-xl bg-white text-slate-900 outline-none focus:border-blue-500"
                />
                <input
                  type="date"
                  required
                  value={tourForm.startDate}
                  onChange={(e) => setTourForm({ ...tourForm, startDate: e.target.value })}
                  className="border border-slate-200 p-2.5 rounded-xl bg-white text-slate-900 outline-none focus:border-blue-500"
                />
                <input
                  type="date"
                  required
                  min={tourForm.startDate}
                  value={tourForm.endDate}
                  onChange={(e) => setTourForm({ ...tourForm, endDate: e.target.value })}
                  className="border border-slate-200 p-2.5 rounded-xl bg-white text-slate-900 outline-none focus:border-blue-500"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <select
                  value={tourForm.hotel?.id || ''}
                  onChange={(e) =>
                    setTourForm({
                      ...tourForm,
                      hotel: hotels.find((h) => h.id === Number(e.target.value)) || null,
                    })
                  }
                  className="border border-slate-200 p-2.5 rounded-xl bg-white text-slate-900 outline-none focus:border-blue-500"
                >
                  <option value="">Выберите отель...</option>
                  {hotels.map((h) => (
                    <option key={h.id} value={h.id}>
                      {h.name} ({h.stars}★)
                    </option>
                  ))}
                </select>
                <select
                  value={tourForm.mealType}
                  onChange={(e) => setTourForm({ ...tourForm, mealType: e.target.value })}
                  className="border border-slate-200 p-2.5 rounded-xl bg-white text-slate-900 outline-none focus:border-blue-500"
                >
                  {mealTypes.map((m) => (
                    <option key={m.id} value={m.code}>
                      {m.name} ({m.code})
                    </option>
                  ))}
                </select>
                <select
                  value={tourForm.transportType}
                  onChange={(e) => setTourForm({ ...tourForm, transportType: e.target.value })}
                  className="border border-slate-200 p-2.5 rounded-xl bg-white text-slate-900 outline-none focus:border-blue-500"
                >
                  {transportTypes.map((t) => (
                    <option key={t.id} value={t.code}>
                      {t.name} ({t.code})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold mb-1.5 text-slate-600">
                  Фотографии тура
                </label>
                <input
                  type="file"
                  multiple
                  accept="image/*"
                  onChange={handleMultiplePhotoUpload}
                  className="border border-slate-200 p-2 rounded-xl w-full bg-slate-50 text-slate-700"
                />
                {tourForm.photos?.length > 0 && (
                  <div className="flex gap-2 mt-2 flex-wrap">
                    {tourForm.photos.map((p, i) => (
                      <div
                        key={i}
                        className="relative w-16 h-16 border border-slate-200 rounded-lg overflow-hidden bg-slate-100"
                      >
                        <img src={p} alt="" className="w-full h-full object-cover" />
                        <button
                          type="button"
                          onClick={() =>
                            setTourForm({
                              ...tourForm,
                              photos: tourForm.photos.filter((_, idx) => idx !== i),
                            })
                          }
                          className="absolute top-0.5 right-0.5 bg-rose-600 text-white rounded-full w-4 h-4 flex items-center justify-center text-[10px] cursor-pointer"
                        >
                          ✕
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              <textarea
                rows="3"
                placeholder="Описание программы тура"
                value={tourForm.description || ''}
                onChange={(e) => setTourForm({ ...tourForm, description: e.target.value })}
                className="w-full border border-slate-200 p-2.5 rounded-xl bg-white text-slate-900 outline-none focus:border-blue-500"
              />
              <div className="flex flex-wrap gap-6 pt-1">
                <label className="inline-flex items-center gap-2 font-medium text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(tourForm.visaRequired)}
                    onChange={(e) =>
                      setTourForm({ ...tourForm, visaRequired: e.target.checked })
                    }
                    className="rounded border-slate-300 text-blue-600"
                  />
                  <span>Требуется виза</span>
                </label>
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => {
                    setShowTourModal(false);
                    setEditingTour(null);
                  }}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 rounded-xl text-slate-700 font-medium cursor-pointer"
                >
                  Отмена
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-semibold cursor-pointer"
                >
                  Сохранить
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* HOTEL CREATE / EDIT MODAL */}
      {showHotelModal && (
        <div className="fixed inset-0 bg-slate-900/45 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl text-slate-900">
            <h3 className="text-lg font-bold text-slate-900 mb-4">
              {editingHotel ? 'Редактировать отель' : 'Новый отель'}
            </h3>
            <form onSubmit={handleSaveHotel} className="space-y-3 text-xs">
              <input
                type="text"
                placeholder="Название отеля *"
                required
                value={hotelForm.name}
                onChange={(e) => setHotelForm({ ...hotelForm, name: e.target.value })}
                className="w-full border border-slate-200 p-2.5 rounded-xl bg-white text-slate-900 outline-none focus:border-blue-500"
              />
              <div className="grid grid-cols-2 gap-2.5">
                <select
                  value={hotelForm.stars}
                  onChange={(e) =>
                    setHotelForm({ ...hotelForm, stars: Number(e.target.value) })
                  }
                  className="border border-slate-200 p-2.5 rounded-xl bg-white text-slate-900 outline-none focus:border-blue-500"
                >
                  {[1, 2, 3, 4, 5].map((s) => (
                    <option key={s} value={s}>
                      {s} ★
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  placeholder="Страна"
                  value={hotelForm.country}
                  onChange={(e) => setHotelForm({ ...hotelForm, country: e.target.value })}
                  className="border border-slate-200 p-2.5 rounded-xl bg-white text-slate-900 outline-none focus:border-blue-500"
                />
              </div>
              <input
                type="text"
                placeholder="Город"
                value={hotelForm.city}
                onChange={(e) => setHotelForm({ ...hotelForm, city: e.target.value })}
                className="w-full border border-slate-200 p-2.5 rounded-xl bg-white text-slate-900 outline-none focus:border-blue-500"
              />
              <textarea
                rows="3"
                placeholder="Описание отеля"
                value={hotelForm.description}
                onChange={(e) => setHotelForm({ ...hotelForm, description: e.target.value })}
                className="w-full border border-slate-200 p-2.5 rounded-xl bg-white text-slate-900 outline-none focus:border-blue-500"
              />
              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowHotelModal(false)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 rounded-xl text-slate-700 font-medium cursor-pointer"
                >
                  Отмена
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-semibold cursor-pointer"
                >
                  Сохранить
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* DELETE / DEACTIVATE CONFIRM MODAL */}
      {deleteConfirmModal.show && (
        <div className="fixed inset-0 bg-slate-900/45 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 shadow-2xl text-center">
            <h3 className="text-base font-bold text-slate-900 mb-2">
              {deleteConfirmModal.title || 'Подтверждение удаления'}
            </h3>
            <p className="text-xs text-slate-600 mb-5">
              {deleteConfirmModal.message ||
                `Вы точно хотите удалить «${deleteConfirmModal.name}»? Это действие необратимо.`}
            </p>
            <div className="flex justify-center gap-2.5">
              <button
                type="button"
                onClick={() =>
                  setDeleteConfirmModal({
                    show: false,
                    title: '',
                    name: '',
                    message: '',
                    confirmLabel: 'Удалить',
                    successMessage: 'Запись успешно удалена.',
                    variant: 'danger',
                    callback: null,
                  })
                }
                className="flex-1 px-4 py-2 text-xs text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl font-medium cursor-pointer"
              >
                Отмена
              </button>
              <button
                type="button"
                onClick={confirmDelete}
                className={`flex-1 px-4 py-2 text-xs text-white rounded-xl font-semibold cursor-pointer ${
                  deleteConfirmModal.variant === 'amber'
                    ? 'bg-amber-600 hover:bg-amber-700'
                    : 'bg-rose-600 hover:bg-rose-700'
                }`}
              >
                {deleteConfirmModal.confirmLabel || 'Удалить'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* NOTIFICATION MODAL */}
      {notificationModal.show && (
        <div className="fixed inset-0 bg-slate-900/45 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 shadow-2xl text-center">
            <h3 className="text-base font-bold text-slate-900 mb-2">{notificationModal.title}</h3>
            <p className="text-xs text-slate-600 mb-5 whitespace-pre-line">
              {notificationModal.message}
            </p>
            <button
              type="button"
              onClick={() => setNotificationModal({ show: false, title: '', message: '' })}
              className="w-full py-2 text-xs text-white bg-blue-600 hover:bg-blue-700 rounded-xl font-semibold cursor-pointer"
            >
              Понятно
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
