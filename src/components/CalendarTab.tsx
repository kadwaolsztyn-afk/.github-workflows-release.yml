/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo } from 'react';
import { CalendarEvent, Vehicle, BlacklistEntry } from '../types';
import { 
  Calendar, Clock, Plus, ChevronLeft, ChevronRight, User, 
  Phone, Car, FileText, Trash2, CheckCircle, XCircle, 
  AlertCircle, Wrench, Search, MapPin, Eye, Volume2, ShieldAlert, Mail,
  Settings, Send, Check, X, Info, BellRing
} from 'lucide-react';
import { formatDate, matchSearchQuery, playReminderSound, sendUnifiedEmail } from '../utils';

interface CalendarTabProps {
  events: CalendarEvent[];
  vehicles: Vehicle[];
  blacklist?: BlacklistEntry[];
  userEmail?: string;
  selectedEventId?: string;
  onClearSelectedEventId?: () => void;
  onAddEvent: (event: Omit<CalendarEvent, 'id' | 'createdAt'>) => void;
  onUpdateEvent: (event: CalendarEvent) => void;
  onDeleteEvent: (id: string) => void;
  isExpired?: boolean;
}

const MONTHS_PL = [
  'Styczeń', 'Luty', 'Marzec', 'Kwiecień', 'Maj', 'Czerwiec',
  'Lipiec', 'Sierpień', 'Wrzesień', 'Październik', 'Listopad', 'Grudzień'
];

const DAYS_SHORT_PL = ['Pn', 'Wt', 'Śr', 'Cz', 'Pt', 'Sb', 'Nd'];

export default function CalendarTab({
  events,
  vehicles,
  blacklist = [],
  userEmail,
  selectedEventId,
  onClearSelectedEventId,
  onAddEvent,
  onUpdateEvent,
  onDeleteEvent,
  isExpired = false
}: CalendarTabProps) {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedDateStr, setSelectedDateStr] = useState<string | null>(null);
  
  // Modals state
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);
  const [selectedEvent, setSelectedEvent] = useState<CalendarEvent | null>(null);

  // Form state
  const [eventTitle, setEventTitle] = useState('');
  const [eventDesc, setEventDesc] = useState('');
  const [eventTime, setEventTime] = useState('08:00');
  const [eventDate, setEventDate] = useState('');
  const [clientName, setClientName] = useState('');
  const [clientPhone, setClientPhone] = useState('');
  const [vehicleInfo, setVehicleInfo] = useState('');
  const [licensePlate, setLicensePlate] = useState('');
  const [eventStatus, setEventStatus] = useState<CalendarEvent['status']>('Oczekuje');
  const [selectedVehicleId, setSelectedVehicleId] = useState('');
  const [reminder1, setReminder1] = useState('at_time');
  const [reminder2, setReminder2] = useState('');
  const [sendEmailReminder, setSendEmailReminder] = useState(true);

  // Email Notification Settings Modal State
  const [isSettingsModalOpen, setIsSettingsModalOpen] = useState(false);
  const [calendarEmail, setCalendarEmail] = useState(() => {
    return localStorage.getItem('moto_calendar_custom_email') || userEmail || 'kadwaolsztyn@gmail.com';
  });
  const [digestEnabled, setDigestEnabled] = useState(() => {
    return localStorage.getItem('moto_calendar_email_enabled') !== 'false';
  });
  const [digestTriggerMode, setDigestTriggerMode] = useState<'scheduled' | 'on_close'>(() => {
    return (localStorage.getItem('moto_calendar_digest_mode') as 'scheduled' | 'on_close') || 'scheduled';
  });
  const [digestTime, setDigestTime] = useState<string>(() => {
    const saved = localStorage.getItem('moto_calendar_digest_time') || localStorage.getItem('moto_calendar_digest_hour');
    if (!saved) return '21:00';
    return saved.includes(':') ? saved : `${String(saved).padStart(2, '0')}:00`;
  });
  const [digestCloseMinTime, setDigestCloseMinTime] = useState<string>(() => {
    return localStorage.getItem('moto_calendar_close_min_time') || '17:00';
  });
  const [testSending, setTestSending] = useState(false);
  const [testStatus, setTestStatus] = useState<{ message: string; isError?: boolean } | null>(null);

  // SMTP Configuration State
  const [smtpEnabled, setSmtpEnabled] = useState(() => {
    return localStorage.getItem('moto_use_smtp') === 'true';
  });
  const [smtpHost, setSmtpHost] = useState(() => {
    const cfg = localStorage.getItem('moto_smtp_config');
    if (cfg) { try { return JSON.parse(cfg).host || ''; } catch (e) {} }
    return '';
  });
  const [smtpPort, setSmtpPort] = useState(() => {
    const cfg = localStorage.getItem('moto_smtp_config');
    if (cfg) { try { return JSON.parse(cfg).port || '465'; } catch (e) {} }
    return '465';
  });
  const [smtpUser, setSmtpUser] = useState(() => {
    const cfg = localStorage.getItem('moto_smtp_config');
    if (cfg) { try { return JSON.parse(cfg).auth?.user || ''; } catch (e) {} }
    return '';
  });
  const [smtpPass, setSmtpPass] = useState(() => {
    const cfg = localStorage.getItem('moto_smtp_config');
    if (cfg) { try { return JSON.parse(cfg).auth?.pass || ''; } catch (e) {} }
    return '';
  });
  const [showSmtpPass, setShowSmtpPass] = useState(false);

  // Helper for applying SMTP presets
  const applySmtpPreset = (provider: 'wp' | 'onet' | 'gmail' | 'interia') => {
    setSmtpEnabled(true);
    if (provider === 'wp') {
      setSmtpHost('smtp.wp.pl');
      setSmtpPort('465');
    } else if (provider === 'onet') {
      setSmtpHost('smtp.onet.pl');
      setSmtpPort('465');
    } else if (provider === 'gmail') {
      setSmtpHost('smtp.gmail.com');
      setSmtpPort('587');
    } else if (provider === 'interia') {
      setSmtpHost('poczta.interia.pl');
      setSmtpPort('465');
    }
  };

  // Save Email & SMTP Settings
  const handleSaveEmailSettings = () => {
    const trimmed = calendarEmail.trim();
    if (!trimmed || !trimmed.includes('@')) {
      setTestStatus({ message: 'Wprowadź prawidłowy adres e-mail odbiorcy!', isError: true });
      return;
    }

    if (smtpEnabled) {
      if (!smtpHost.trim() || !smtpUser.trim() || !smtpPass) {
        setTestStatus({ message: 'Wypełnij pola serwera SMTP (Serwer, Użytkownik, Hasło)!', isError: true });
        return;
      }
      const smtpConfig = {
        host: smtpHost.trim(),
        port: smtpPort.trim() || '465',
        auth: { user: smtpUser.trim(), pass: smtpPass },
        senderName: 'MOTO-KARTOTEKA'
      };
      localStorage.setItem('moto_smtp_config', JSON.stringify(smtpConfig));
      localStorage.setItem('moto_use_smtp', 'true');
    } else {
      localStorage.setItem('moto_use_smtp', 'false');
    }

    setCalendarEmail(trimmed);
    localStorage.setItem('moto_calendar_custom_email', trimmed);
    localStorage.setItem('moto_calendar_email_enabled', digestEnabled ? 'true' : 'false');
    localStorage.setItem('moto_calendar_digest_mode', digestTriggerMode);
    localStorage.setItem('moto_calendar_digest_time', digestTime);
    const [h] = digestTime.split(':').map(Number);
    localStorage.setItem('moto_calendar_digest_hour', (isNaN(h) ? 21 : h).toString());
    localStorage.setItem('moto_calendar_close_min_time', digestCloseMinTime);
    localStorage.setItem('moto_calendar_digest_close_min_time', digestCloseMinTime);

    const modeText = digestTriggerMode === 'on_close' 
      ? `przy zamykaniu programu (od godz. ${digestCloseMinTime})` 
      : `o ustalonej godzinie (${digestTime})`;
    setTestStatus({ message: `Ustawienia powiadomień zostały zapisane! Moment wysyłki: ${modeText}.` });
    setTimeout(() => setTestStatus(null), 4000);
  };

  // Send Test Email
  const handleSendTestEmail = async () => {
    const trimmed = calendarEmail.trim();
    if (!trimmed || !trimmed.includes('@')) {
      setTestStatus({ message: 'Podaj prawidłowy adres e-mail przed wysłaniem testu!', isError: true });
      return;
    }

    setTestSending(true);
    setTestStatus(null);

    const targetTimeDisplay = digestTriggerMode === 'on_close' ? digestCloseMinTime : digestTime;
    const now = new Date();
    const testSubject = `[MOTO-KARTOTEKA TEST] Test powiadomienia e-mail z terminarza`;
    const testBody = [
      `Dzień dobry!`,
      ``,
      `To jest wiadomość testowa z Twojego programu Moto-Kartoteka.`,
      `Powiadomienia e-mail z terminarza na adres: ${trimmed} są poprawne i gotowe do użycia!`,
      ``,
      `Automatyczny raport ze zbiorczym zestawieniem wizyt wysyłany jest codziennie (${digestTriggerMode === 'on_close' ? `przy wyjściu po godz. ${digestCloseMinTime}` : `o godz. ${digestTime}`}) na następny dzień.`,
      ``,
      `Aktualna liczba zapisanych wizyt w terminarzu: ${events.length}`,
      `Data i czas wysłania testu: ${now.toLocaleString('pl-PL')}`,
      ``,
      `--------------------------------------------------`,
      `Wiadomość wygenerowana automatycznie przez Moto-Kartoteka.`
    ].join('\n');

    try {
      let smtpConfig = null;
      if (smtpEnabled && smtpHost.trim() && smtpUser.trim() && smtpPass) {
        smtpConfig = {
          host: smtpHost.trim(),
          port: smtpPort.trim() || '465',
          auth: { user: smtpUser.trim(), pass: smtpPass },
          senderName: 'MOTO-KARTOTEKA'
        };
      } else {
        const smtpConfigRaw = localStorage.getItem('moto_smtp_config');
        if (smtpConfigRaw && localStorage.getItem('moto_use_smtp') === 'true') {
          try { smtpConfig = JSON.parse(smtpConfigRaw); } catch (e) {}
        }
      }

      const sendResult = await sendUnifiedEmail({
        subject: testSubject,
        body: testBody,
        toEmail: trimmed,
        smtpConfig
      });

      if (sendResult.success) {
        setTestStatus({ message: sendResult.message || `Wiadomość testowa została pomyślnie wysłana na adres ${trimmed}! Sprawdź skrzynkę odbiorczą oraz folder Spam.` });
      } else {
        setTestStatus({ message: `Błąd wysyłki testowej: ${sendResult.error || 'Nieznany błąd.'}`, isError: true });
      }
    } catch (err: any) {
      setTestStatus({ message: `Wystąpił błąd podczas wysyłania: ${err.message || 'Brak połączenia'}`, isError: true });
    } finally {
      setTestSending(false);
    }
  };

  // Real-time Blacklist Check for active form input
  const matchedBlacklistEntry = useMemo(() => {
    if (!blacklist || blacklist.length === 0 || !clientPhone) return null;
    const cleanInput = clientPhone.replace(/\D/g, '');
    if (!cleanInput || cleanInput.length < 5) return null;

    return blacklist.find(entry => {
      const cleanEntryPhone = (entry.phoneNumber || '').replace(/\D/g, '');
      if (!cleanEntryPhone) return false;
      return (
        cleanEntryPhone === cleanInput ||
        (cleanEntryPhone.length >= 6 && cleanInput.includes(cleanEntryPhone)) ||
        (cleanInput.length >= 6 && cleanEntryPhone.includes(cleanInput))
      );
    }) || null;
  }, [blacklist, clientPhone]);

  // Precalculated set of blacklisted phones for O(1) cell/card lookups
  const blacklistedPhonesSet = useMemo(() => {
    const set = new Set<string>();
    if (!blacklist) return set;
    for (let i = 0; i < blacklist.length; i++) {
      if (blacklist[i].phoneNumber) {
        const clean = blacklist[i].phoneNumber.replace(/\D/g, '');
        if (clean.length >= 5) set.add(clean);
      }
    }
    return set;
  }, [blacklist]);

  const isEventBlacklisted = (evtPhone?: string) => {
    if (!evtPhone) return false;
    const clean = evtPhone.replace(/\D/g, '');
    if (!clean || clean.length < 5) return false;
    return blacklistedPhonesSet.has(clean);
  };

  // Search/Filter state
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');

  // Calendar calculations
  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();

  // First day of the month (0 = Sunday, ..., 6 = Saturday)
  const firstDayIndex = new Date(year, month, 1).getDay();
  // Adjust to make Monday index 0 (0 = Monday, ..., 6 = Sunday)
  const adjustedFirstDay = firstDayIndex === 0 ? 6 : firstDayIndex - 1;

  const totalDaysInMonth = new Date(year, month + 1, 0).getDate();
  const prevMonthTotalDays = new Date(year, month, 0).getDate();

  const handlePrevMonth = () => {
    setCurrentDate(new Date(year, month - 1, 1));
  };

  const handleNextMonth = () => {
    setCurrentDate(new Date(year, month + 1, 1));
  };

  const handleToday = () => {
    setCurrentDate(new Date());
  };

  // Format Date to YYYY-MM-DD
  const formatDateString = (y: number, m: number, d: number) => {
    const mm = String(m + 1).padStart(2, '0');
    const dd = String(d).padStart(2, '0');
    return `${y}-${mm}-${dd}`;
  };

  // Helper to handle registered vehicle selection in form
  const handleVehicleSelect = (id: string) => {
    setSelectedVehicleId(id);
    if (!id) {
      setClientName('');
      setClientPhone('');
      setVehicleInfo('');
      setLicensePlate('');
      return;
    }
    const veh = vehicles.find(v => v.id === id);
    if (veh) {
      setClientName(veh.ownerName || '');
      setClientPhone(veh.ownerPhone || '');
      setVehicleInfo(`${veh.brand} ${veh.model} ${veh.engine ? `(${veh.engine})` : ''}`.trim());
      setLicensePlate(veh.licensePlate || '');
      setEventTitle(`Wizyta serwisowa - ${veh.brand} ${veh.model}`);
    }
  };

  // Handle Add Submit
  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!eventTitle.trim()) return;

    onAddEvent({
      title: eventTitle.trim(),
      description: eventDesc.trim(),
      date: eventDate,
      time: eventTime,
      clientName: clientName.trim(),
      clientPhone: clientPhone.trim(),
      vehicleInfo: vehicleInfo.trim(),
      licensePlate: licensePlate.toUpperCase().trim(),
      status: eventStatus,
      reminder1,
      reminder2,
      sendEmailReminder
    });

    setIsAddModalOpen(false);
    resetForm();
  };

  // Handle Update Submit
  const handleUpdateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedEvent) return;

    // Clear any acknowledged keys in localStorage for this event ID so edited events trigger reminders again
    try {
      const saved = localStorage.getItem('moto_acknowledged_reminders');
      if (saved) {
        const keys: string[] = JSON.parse(saved);
        const filtered = keys.filter(k => !k.includes(`_${selectedEvent.id}_`));
        localStorage.setItem('moto_acknowledged_reminders', JSON.stringify(filtered));
      }
    } catch (err) {
      console.warn(err);
    }

    onUpdateEvent({
      ...selectedEvent,
      title: eventTitle.trim(),
      description: eventDesc.trim(),
      date: eventDate,
      time: eventTime,
      clientName: clientName.trim(),
      clientPhone: clientPhone.trim(),
      vehicleInfo: vehicleInfo.trim(),
      licensePlate: licensePlate.toUpperCase().trim(),
      status: eventStatus,
      reminder1,
      reminder2,
      sendEmailReminder
    });

    closeDetailModal();
  };

  const closeDetailModal = () => {
    setIsDetailModalOpen(false);
    setSelectedEvent(null);
    resetForm();
    if (onClearSelectedEventId) {
      onClearSelectedEventId();
    }
  };

  const resetForm = () => {
    setEventTitle('');
    setEventDesc('');
    setEventTime('08:00');
    setEventDate('');
    setClientName('');
    setClientPhone('');
    setVehicleInfo('');
    setLicensePlate('');
    setEventStatus('Oczekuje');
    setSelectedVehicleId('');
    setReminder1('at_time');
    setReminder2('');
    setSendEmailReminder(true);
  };

  const openAddModalForDay = (day: number) => {
    const dateStr = formatDateString(year, month, day);
    resetForm();
    setEventDate(dateStr);
    setIsAddModalOpen(true);
  };

  const openDetailModal = (event: CalendarEvent) => {
    setSelectedEvent(event);
    setEventTitle(event.title);
    setEventDesc(event.description || '');
    setEventDate(event.date);
    setEventTime(event.time || '08:00');
    setClientName(event.clientName);
    setClientPhone(event.clientPhone);
    setVehicleInfo(event.vehicleInfo || '');
    setLicensePlate(event.licensePlate || '');
    setEventStatus(event.status);
    setReminder1(event.reminder1 || 'at_time');
    setReminder2(event.reminder2 || '');
    setSendEmailReminder(event.sendEmailReminder ?? true);
    
    // Check if matching vehicle exists
    const matchedVeh = vehicles.find(v => v.licensePlate.toUpperCase().trim() === event.licensePlate.toUpperCase().trim());
    if (matchedVeh) {
      setSelectedVehicleId(matchedVeh.id);
    } else {
      setSelectedVehicleId('');
    }

    setIsDetailModalOpen(true);
  };

  useEffect(() => {
    if (selectedEventId && events.length > 0) {
      const target = events.find(e => e.id === selectedEventId);
      if (target) {
        openDetailModal(target);
        if (target.date) {
          const parts = target.date.split('-').map(Number);
          if (parts.length === 3 && !isNaN(parts[0]) && !isNaN(parts[1])) {
            setCurrentDate(new Date(parts[0], parts[1] - 1, 1));
            setSelectedDateStr(target.date);
          }
        }
      }
    }
  }, [selectedEventId, events]);

  const handleDeleteClick = (id: string) => {
    onDeleteEvent(id);
    closeDetailModal();
  };

  // Filter events
  const filteredEvents = useMemo(() => {
    return events.filter(evt => {
      const matchesStatus = statusFilter === 'all' || evt.status === statusFilter;
      if (!matchesStatus) return false;

      if (!searchQuery || !searchQuery.trim()) return true;

      return matchSearchQuery({
        text: [evt.title, evt.clientName, evt.vehicleInfo, evt.description],
        codes: [evt.clientPhone, evt.licensePlate, evt.date, evt.time]
      }, searchQuery);
    });
  }, [events, searchQuery, statusFilter]);

  // Today string
  const todayStr = useMemo(() => {
    const todayObj = new Date();
    return formatDateString(todayObj.getFullYear(), todayObj.getMonth(), todayObj.getDate());
  }, []);

  // Generate days to display in grid
  const daysArray = useMemo(() => {
    const arr: Array<{ day: number; currentMonth: boolean; dateStr: string }> = [];

    // Add previous month filler days
    for (let i = adjustedFirstDay - 1; i >= 0; i--) {
      const d = prevMonthTotalDays - i;
      const prevMonthDate = new Date(year, month - 1, d);
      const dateStr = formatDateString(prevMonthDate.getFullYear(), prevMonthDate.getMonth(), d);
      arr.push({ day: d, currentMonth: false, dateStr });
    }

    // Add current month days
    for (let d = 1; d <= totalDaysInMonth; d++) {
      const dateStr = formatDateString(year, month, d);
      arr.push({ day: d, currentMonth: true, dateStr });
    }

    // Add next month filler days
    const remainingSlots = 42 - arr.length; // 6 rows of 7 days
    for (let d = 1; d <= remainingSlots; d++) {
      const nextMonthDate = new Date(year, month + 1, d);
      const dateStr = formatDateString(nextMonthDate.getFullYear(), nextMonthDate.getMonth(), d);
      arr.push({ day: d, currentMonth: false, dateStr });
    }
    return arr;
  }, [adjustedFirstDay, prevMonthTotalDays, year, month, totalDaysInMonth]);

  // Group events by date for quick access
  const eventsByDate = useMemo(() => {
    const groups: Record<string, CalendarEvent[]> = {};
    filteredEvents.forEach(evt => {
      if (!groups[evt.date]) {
        groups[evt.date] = [];
      }
      groups[evt.date].push(evt);
    });
    return groups;
  }, [filteredEvents]);

  // Polish days / sorted events for today and future
  const upcomingEvents = useMemo(() => {
    return [...events]
      .filter(evt => evt.date >= todayStr)
      .sort((a, b) => `${a.date}T${a.time}`.localeCompare(`${b.date}T${b.time}`))
      .slice(0, 10);
  }, [events, todayStr]);

  const stats = useMemo(() => {
    let pending = 0;
    let inProgress = 0;
    events.forEach(e => {
      if (e.status === 'Oczekuje') pending++;
      else if (e.status === 'W trakcie') inProgress++;
    });
    return { pending, inProgress };
  }, [events]);

  const getStatusColor = (status: CalendarEvent['status']) => {
    switch (status) {
      case 'Oczekuje': return 'bg-amber-500/10 border-amber-500/30 text-amber-500';
      case 'W trakcie': return 'bg-blue-500/10 border-blue-500/30 text-blue-400';
      case 'Zakończone': return 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400';
      case 'Anulowane': return 'bg-red-500/10 border-red-500/30 text-red-400';
      default: return 'bg-slate-800 border-slate-700 text-slate-300';
    }
  };

  const getStatusBadge = (status: CalendarEvent['status']) => {
    switch (status) {
      case 'Oczekuje':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/10 border border-amber-500/30 text-amber-500">
            <Clock className="w-3 h-3" /> Oczekuje
          </span>
        );
      case 'W trakcie':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-500/10 border border-blue-500/30 text-blue-400">
            <Wrench className="w-3 h-3 animate-pulse" /> W trakcie
          </span>
        );
      case 'Zakończone':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/10 border border-emerald-500/30 text-emerald-400">
            <CheckCircle className="w-3 h-3" /> Zakończone
          </span>
        );
      case 'Anulowane':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-red-500/10 border border-red-500/30 text-red-400">
            <XCircle className="w-3 h-3" /> Anulowane
          </span>
        );
    }
  };

  return (
    <div id="calendar-tab-root" className="space-y-6 text-slate-100 font-sans">
      
      {/* 1. Header and Filters */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 bg-slate-900 border border-slate-850 p-5 rounded-2xl shadow-sm">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 bg-amber-500/10 border border-amber-500/20 rounded-xl flex items-center justify-center text-amber-500 shadow-xs shrink-0">
            <Calendar className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-lg font-black text-white tracking-tight uppercase leading-none">Terminarz Warsztatowy</h2>
            <p className="text-[11px] text-slate-400 mt-1 font-medium">Harmonogram wizyt serwisowych, rezerwacji terminów i planowania pracy mechaników</p>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
          {/* Search */}
          <div className="relative flex-1 sm:w-64">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              placeholder="Szukaj wizyty..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-4 py-2 bg-slate-950 border border-slate-800 focus:border-amber-500 rounded-xl text-xs text-white font-bold placeholder-slate-400 outline-hidden transition-all shadow-inner"
            />
          </div>

          {/* Sound Alarm Test Button */}
          <button
            type="button"
            onClick={() => playReminderSound()}
            className="flex items-center justify-center gap-1.5 px-3 py-2 bg-slate-950 hover:bg-slate-800 text-amber-400 border border-slate-800 hover:border-amber-500/50 rounded-xl text-xs font-bold transition-all cursor-pointer"
            title="Kliknij, aby sprawdzić dźwięk przypomnienia alarmowego"
          >
            <Volume2 className="w-4 h-4 text-amber-500 animate-pulse" />
            <span className="hidden sm:inline">Testuj dźwięk</span>
          </button>

          {/* Configure Notifications Button */}
          <button
            type="button"
            onClick={() => setIsSettingsModalOpen(true)}
            className="flex items-center justify-center gap-1.5 px-3 py-2 bg-slate-950 hover:bg-slate-800 text-amber-400 border border-amber-500/40 hover:border-amber-500/80 rounded-xl text-xs font-extrabold transition-all cursor-pointer shadow-sm hover:scale-[1.02]"
            title="Konfiguruj powiadomienia e-mail i automatyczne raporty z terminarza"
          >
            <Settings className="w-4 h-4 text-amber-400" />
            <span className="hidden sm:inline">Konfiguruj powiadomienia</span>
          </button>

          {/* Quick Add Appointment Button */}
          <button
            onClick={() => {
              resetForm();
              setEventDate(todayStr);
              setIsAddModalOpen(true);
            }}
            disabled={isExpired}
            className="flex items-center justify-center gap-1.5 px-4 py-2 bg-amber-600 hover:bg-amber-500 disabled:opacity-50 text-white font-extrabold text-xs rounded-xl uppercase tracking-wider shadow-sm hover:scale-[1.02] active:scale-[0.98] transition-all cursor-pointer border border-amber-500"
          >
            <Plus className="w-4 h-4" />
            <span>Nowa wizyta</span>
          </button>
        </div>
      </div>

      {/* 2. Main Calendar Workspace Grid & Sidebar */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 items-start">
        
        {/* LEFT 3 COLS: Monthly Calendar Card */}
        <div className="lg:col-span-3 bg-slate-900 border border-slate-850 rounded-2xl overflow-hidden shadow-sm flex flex-col">
          
          {/* Month Controller Head */}
          <div className="p-5 bg-slate-950/60 border-b border-slate-850 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <h3 className="text-base sm:text-lg font-black text-white tracking-tight uppercase">
                {MONTHS_PL[month]} <span className="text-amber-500 font-mono">{year}</span>
              </h3>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                onClick={handlePrevMonth}
                className="p-2 bg-slate-900 hover:bg-slate-800 border border-slate-800 rounded-lg text-slate-400 hover:text-white transition-all cursor-pointer"
                title="Poprzedni miesiąc"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                onClick={handleToday}
                className="px-3 py-2 bg-slate-900 hover:bg-slate-800 border border-slate-800 rounded-lg text-xs font-bold text-slate-300 hover:text-white transition-all cursor-pointer"
              >
                Dziś
              </button>
              <button
                onClick={handleNextMonth}
                className="p-2 bg-slate-900 hover:bg-slate-800 border border-slate-800 rounded-lg text-slate-400 hover:text-white transition-all cursor-pointer"
                title="Następny miesiąc"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Calendar Day Titles */}
          <div className="grid grid-cols-7 border-b border-slate-850 bg-slate-950/20 text-center text-slate-400 text-xs font-bold py-2.5">
            {DAYS_SHORT_PL.map((dayName, idx) => (
              <div key={idx} className={idx >= 5 ? 'text-amber-500/80' : 'text-slate-400'}>
                {dayName}
              </div>
            ))}
          </div>

          {/* Calendar Grid Cells */}
          <div className="grid grid-cols-7 bg-slate-950/40 divide-x divide-y divide-slate-800/80 border-b border-slate-800/80">
            {daysArray.map((dayObj, index) => {
              const isToday = dayObj.dateStr === todayStr;
              const cellEvents = eventsByDate[dayObj.dateStr] || [];
              const hasEvents = cellEvents.length > 0;

              return (
                <div
                  key={index}
                  className={`min-h-[110px] sm:min-h-[130px] p-2 flex flex-col justify-between transition-all relative group ${
                    dayObj.currentMonth 
                      ? 'bg-slate-900/40 hover:bg-slate-850/50 text-slate-100' 
                      : 'bg-slate-950/20 text-slate-600/50'
                  }`}
                >
                  {/* Top day number and add button */}
                  <div className="flex items-center justify-between mb-2">
                    <span 
                      className={`text-xs font-black font-mono px-2 py-0.5 rounded-md ${
                        isToday 
                          ? 'bg-amber-500 text-slate-950 font-black shadow-lg scale-105' 
                          : dayObj.currentMonth 
                          ? 'text-white' 
                          : 'text-slate-500 font-medium'
                      }`}
                    >
                      {dayObj.day}
                    </span>
                    {dayObj.currentMonth && !isExpired && (
                      <button
                        onClick={() => openAddModalForDay(dayObj.day)}
                        className="opacity-0 group-hover:opacity-100 p-1 bg-slate-800 hover:bg-amber-500 border border-slate-700 hover:border-amber-400 rounded-md text-white transition-all cursor-pointer absolute right-2 top-2 shadow-md hover:scale-105"
                        title="Dodaj wizytę na ten dzień"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  {/* Events Stack list */}
                  <div className="flex-1 flex flex-col gap-1 overflow-y-auto max-h-[75px] sm:max-h-[90px] scrollbar-thin pr-0.5">
                    {cellEvents.slice(0, 3).map((evt) => {
                      const isBlacklisted = isEventBlacklisted(evt.clientPhone);
                      return (
                        <button
                          key={evt.id}
                          onClick={() => openDetailModal(evt)}
                          className={`w-full text-left p-1.5 rounded-lg text-[10px] font-bold border truncate transition-all ${
                            isBlacklisted
                              ? 'bg-red-950/80 text-red-200 border-red-600/80'
                              : getStatusColor(evt.status)
                          } cursor-pointer shadow-xs hover:scale-[1.02]`}
                          title={`${evt.time} - ${evt.title} (${evt.clientName})${isBlacklisted ? ' - [CZARNA LISTA!]' : ''}`}
                        >
                          <div className="flex items-center gap-1 truncate font-bold">
                            <span className="font-mono text-[9px] font-black tracking-tight shrink-0 bg-slate-950/40 px-1 py-0.2 rounded-sm">{evt.time}</span>
                            <span className="truncate text-white">{evt.title}</span>
                            {isBlacklisted && (
                              <ShieldAlert className="w-3 h-3 text-red-400 shrink-0 ml-auto stroke-[2.5]" />
                            )}
                          </div>
                        </button>
                      );
                    })}
                    
                    {cellEvents.length > 3 && (
                      <div className="text-[9px] text-amber-400 font-black px-1 mt-0.5 flex items-center gap-0.5 animate-pulse">
                        + {cellEvents.length - 3} kolejne...
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Legend footer */}
          <div className="p-4 bg-slate-950/40 border-t border-slate-850 flex flex-wrap gap-4 text-[10px] sm:text-xs font-medium text-slate-400">
            <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded bg-amber-500/10 border border-amber-500/30" /> Oczekuje na przyjazd</span>
            <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded bg-blue-500/10 border border-blue-500/30" /> Pojazd w trakcie prac</span>
            <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded bg-emerald-500/10 border border-emerald-500/30" /> Wizyta zakończona</span>
            <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded bg-red-500/10 border border-red-500/30" /> Wizyta anulowana</span>
          </div>

        </div>

        {/* RIGHT 1 COL: Upcoming appointments, stats & calendar details */}
        <div className="space-y-6">
          
           {/* Stats quick card */}
          <div className="bg-slate-900 border border-slate-850 p-5 rounded-2xl shadow-sm space-y-4">
            <h3 className="text-xs font-black text-slate-400 uppercase tracking-wider">Statystyki wizyt</h3>
            <div className="grid grid-cols-2 gap-3 text-center">
              <div className="p-3 bg-slate-950/40 border border-slate-850 rounded-xl">
                <span className="block text-xl font-mono font-black text-amber-500">{stats.pending}</span>
                <span className="text-[10px] text-slate-400 font-medium">Oczekuje</span>
              </div>
              <div className="p-3 bg-slate-950/40 border border-slate-850 rounded-xl">
                <span className="block text-xl font-mono font-black text-blue-400">{stats.inProgress}</span>
                <span className="text-[10px] text-slate-400 font-medium">W naprawie</span>
              </div>
            </div>
          </div>

          {/* Upcoming visits card */}
          <div className="bg-slate-900 border border-slate-850 p-5 rounded-2xl shadow-sm flex flex-col max-h-[460px]">
            <div className="flex items-center justify-between mb-4 shrink-0">
              <h3 className="text-xs font-black text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                <Clock className="w-4 h-4 text-amber-500" /> Nadchodzące wizyty
              </h3>
              <span className="text-[10px] font-mono bg-slate-950 text-slate-400 border border-slate-850 px-2 py-0.5 rounded-full font-bold">
                {upcomingEvents.length}
              </span>
            </div>

            <div className="flex-1 overflow-y-auto space-y-2.5 pr-1 scrollbar-thin">
              {upcomingEvents.length === 0 ? (
                <div className="py-12 text-center text-xs text-slate-500 space-y-2">
                  <Calendar className="w-8 h-8 text-slate-700 mx-auto" />
                  <p>Brak zaplanowanych wizyt</p>
                </div>
              ) : (
                upcomingEvents.map((evt) => {
                  const isEventToday = evt.date === todayStr;
                  return (
                    <button
                      key={evt.id}
                      onClick={() => openDetailModal(evt)}
                      className="w-full text-left p-3 bg-slate-950/40 hover:bg-slate-950 border border-slate-850 hover:border-amber-500/30 rounded-xl transition-all cursor-pointer group flex flex-col gap-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className={`text-[9px] font-extrabold px-1.5 py-0.5 rounded-full ${
                          isEventToday ? 'bg-amber-600 text-white animate-pulse' : 'bg-slate-900 text-slate-400 border border-slate-800'
                        }`}>
                          {isEventToday ? 'DZIŚ' : formatDate(evt.date)}
                        </span>
                        <span className="text-[10px] font-mono font-bold text-slate-400">{evt.time}</span>
                      </div>

                      <h4 className="text-xs font-extrabold text-slate-200 group-hover:text-amber-500 transition-colors leading-tight truncate">
                        {evt.title}
                      </h4>

                      <div className="flex flex-col gap-0.5 text-[10px] text-slate-400 leading-normal">
                        <span className="flex items-center gap-1 truncate">
                          <User className="w-3 h-3 text-slate-500 shrink-0" /> {evt.clientName}
                          {isEventBlacklisted(evt.clientPhone) && (
                            <span className="bg-red-950 text-red-300 border border-red-700/80 font-extrabold px-1.5 py-0.5 rounded text-[9px] flex items-center gap-1 ml-1 shrink-0">
                              <ShieldAlert className="w-3 h-3 text-red-400 stroke-[2.5]" /> CZARNA LISTA
                            </span>
                          )}
                        </span>
                        {evt.vehicleInfo && (
                          <span className="flex items-center gap-1 truncate"><Car className="w-3 h-3 text-slate-500 shrink-0" /> {evt.vehicleInfo}</span>
                        )}
                        {evt.licensePlate && (
                          <span className="font-mono text-slate-400 tracking-wider">[{evt.licensePlate}]</span>
                        )}
                      </div>

                      <div className="mt-1 flex items-center justify-between">
                        {getStatusBadge(evt.status)}
                        <span className="text-[9px] font-mono text-slate-600 group-hover:text-slate-400 transition-colors flex items-center gap-0.5">
                          Szczegóły <Eye className="w-3 h-3" />
                        </span>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>

        </div>

      </div>

      {/* 3. MODAL: ADD NEW APPOINTMENT */}
      {isAddModalOpen && (
        <div id="add-appointment-modal" className="fixed inset-0 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-lg overflow-hidden shadow-2xl flex flex-col max-h-[90vh]">
            
            {/* Header */}
            <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between bg-slate-950">
              <div className="flex items-center gap-2">
                <Calendar className="w-4.5 h-4.5 text-amber-500" />
                <h3 className="text-sm font-black text-white tracking-tight uppercase">Umów Nową Wizytę Serwisową</h3>
              </div>
              <button 
                onClick={() => setIsAddModalOpen(false)}
                className="text-slate-400 hover:text-white transition-colors cursor-pointer text-xs uppercase font-bold"
              >
                Anuluj
              </button>
            </div>

            {/* Form */}
            <form onSubmit={handleAddSubmit} className="flex-1 overflow-y-auto p-5 space-y-4 text-xs font-medium">
              
              {/* Select Registered Vehicle (ZINTEGROWANA WYSZUKIWARKA) */}
              <div className="space-y-1">
                <label className="text-white font-bold uppercase tracking-wider text-[10px]">Powiąż z zarejestrowanym pojazdem (Opcjonalnie)</label>
                <select
                  value={selectedVehicleId}
                  onChange={(e) => handleVehicleSelect(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 focus:border-amber-500 rounded-xl text-white outline-hidden transition-all text-xs font-semibold"
                >
                  <option value="" className="text-slate-400">-- Wpisz dane ręcznie lub wybierz pojazd --</option>
                  {vehicles.map((v) => (
                    <option key={v.id} value={v.id} className="text-white bg-slate-905">
                      {v.brand} {v.model} ({v.licensePlate}) - {v.ownerName}
                    </option>
                  ))}
                </select>
                <p className="text-[10px] text-slate-300 italic mt-0.5">Wybranie pojazdu z bazy automatycznie uzupełni dane klienta, numer rejestracyjny oraz markę/model.</p>
              </div>

              {/* Title & Description */}
              <div className="grid grid-cols-1 gap-4">
                <div className="space-y-1">
                  <label className="text-white font-bold uppercase tracking-wider text-[10px]">Tytuł wizyty / Cel przyjazdu *</label>
                  <input
                    type="text"
                    required
                    placeholder="np. Wymiana filtrów i oleju silnikowego, Diagnostyka zawieszenia"
                    value={eventTitle}
                    onChange={(e) => setEventTitle(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 focus:border-amber-500 rounded-xl text-white placeholder-slate-600 outline-hidden transition-all text-xs font-bold"
                  />
                </div>
              </div>

              {/* Date and Time row */}
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-white font-bold uppercase tracking-wider text-[10px]">Data Wizyty *</label>
                  <input
                    type="date"
                    required
                    value={eventDate}
                    onChange={(e) => setEventDate(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 focus:border-amber-500 rounded-xl text-white outline-hidden transition-all text-xs font-bold"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-white font-bold uppercase tracking-wider text-[10px]">Godzina Wizyty *</label>
                  <input
                    type="time"
                    required
                    value={eventTime}
                    onChange={(e) => setEventTime(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 focus:border-amber-500 rounded-xl text-white outline-hidden transition-all text-xs font-bold"
                  />
                </div>
              </div>

              {/* Vehicle parameters */}
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-white font-bold uppercase tracking-wider text-[10px]">Pojazd (Marka i model)</label>
                  <input
                    type="text"
                    placeholder="np. Ford Focus MK3"
                    value={vehicleInfo}
                    onChange={(e) => setVehicleInfo(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 focus:border-amber-500 rounded-xl text-white placeholder-slate-600 outline-hidden transition-all text-xs font-bold"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-white font-bold uppercase tracking-wider text-[10px]">Numer Rejestracyjny</label>
                  <input
                    type="text"
                    placeholder="np. EL991CC"
                    value={licensePlate}
                    onChange={(e) => setLicensePlate(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 focus:border-amber-500 rounded-xl text-white placeholder-slate-600 outline-hidden transition-all uppercase text-xs font-bold"
                  />
                </div>
              </div>

              {/* Client parameters */}
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-white font-bold uppercase tracking-wider text-[10px]">Imię i Nazwisko Klienta *</label>
                  <input
                    type="text"
                    required
                    placeholder="np. Marek Nowak"
                    value={clientName}
                    onChange={(e) => setClientName(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 focus:border-amber-500 rounded-xl text-white placeholder-slate-600 outline-hidden transition-all text-xs font-bold"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-white font-bold uppercase tracking-wider text-[10px]">Telefon Klienta *</label>
                  <input
                    type="tel"
                    required
                    placeholder="np. 501202303"
                    value={clientPhone}
                    onChange={(e) => setClientPhone(e.target.value)}
                    className={`w-full px-3.5 py-2.5 bg-slate-950 border rounded-xl text-white placeholder-slate-600 outline-hidden transition-all text-xs font-bold ${
                      matchedBlacklistEntry 
                        ? 'border-red-500 bg-red-950/40 text-red-100 focus:border-red-400 font-mono ring-2 ring-red-500/30' 
                        : 'border-slate-800 focus:border-amber-500'
                    }`}
                  />
                </div>
              </div>

              {/* Real-time Blacklist Alert */}
              {matchedBlacklistEntry && (
                <div className="p-3.5 bg-red-950/90 border-2 border-red-600 rounded-xl space-y-1.5 text-xs text-red-100 animate-pulse shadow-xl">
                  <div className="flex items-center gap-2 font-black text-red-300 uppercase tracking-wider text-[11px]">
                    <ShieldAlert className="w-4.5 h-4.5 text-red-400 shrink-0 stroke-[2.5]" />
                    <span>OSTRZEŻENIE! KLIENT ZNAJDUJE SIĘ NA CZARNEJ LIŚCIE!</span>
                  </div>
                  <div className="text-[11px] font-semibold text-red-200">
                    Osoba: <strong className="text-white font-bold">{matchedBlacklistEntry.clientName}</strong> ({matchedBlacklistEntry.phoneNumber})
                  </div>
                  {matchedBlacklistEntry.reason && (
                    <div className="text-[11px] text-red-300">
                      Powód wpisu: <span className="font-extrabold text-white">{matchedBlacklistEntry.reason}</span>
                    </div>
                  )}
                  {matchedBlacklistEntry.description && (
                    <div className="text-[11px] italic text-red-200/90 bg-red-900/60 p-2 rounded-lg border border-red-700/80 mt-1">
                      "{matchedBlacklistEntry.description}"
                    </div>
                  )}
                </div>
              )}

              {/* Notes / Description */}
              <div className="space-y-1">
                <label className="text-white font-bold uppercase tracking-wider text-[10px]">Szczegóły usterki / Uwagi dodatkowe</label>
                <textarea
                  placeholder="Dodatkowe informacje, zgłoszone usterki, spis części klienta..."
                  rows={2}
                  value={eventDesc}
                  onChange={(e) => setEventDesc(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 focus:border-amber-500 rounded-xl text-white placeholder-slate-650 outline-hidden transition-all resize-none text-xs font-semibold"
                />
              </div>

              {/* Reminder 1 & Reminder 2 (PRZYPOMNIENIA DŹWIĘKOWE Z CZASEM) */}
              <div className="space-y-2 bg-slate-950/40 p-3 rounded-xl border border-slate-800">
                <div className="flex items-center justify-between">
                  <span className="text-amber-400 font-bold uppercase tracking-wider text-[10px] flex items-center gap-1">
                    <Volume2 className="w-3.5 h-3.5" /> Przypomnienia Dźwiękowe (Alarm)
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => playReminderSound()}
                      className="px-2 py-0.5 bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 font-bold text-[10px] rounded border border-amber-500/40 transition-colors flex items-center gap-1 cursor-pointer"
                    >
                      <Volume2 className="w-3 h-3" /> Testuj dźwięk
                    </button>
                    <button
                      type="button"
                      onClick={() => window.dispatchEvent(new CustomEvent('test-calendar-reminder'))}
                      className="px-2 py-0.5 bg-indigo-500/20 hover:bg-indigo-500/30 text-indigo-300 font-bold text-[10px] rounded border border-indigo-500/40 transition-colors flex items-center gap-1 cursor-pointer"
                      title="Kliknij, aby przetestować wyskakujące okienko przypomnienia"
                    >
                      <BellRing className="w-3 h-3" /> Testuj okienko
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-white font-bold uppercase tracking-wider text-[10px] flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-amber-500"></span> Przypomnienie 1
                    </label>
                    <select
                      value={reminder1}
                      onChange={(e) => setReminder1(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-900 border border-slate-800 focus:border-amber-500 rounded-lg text-white outline-hidden text-xs font-bold"
                    >
                      <option value="" className="text-slate-400">Brak przypomnienia</option>
                      <option value="at_time">🔔 W momencie wydarzenia</option>
                      <option value="5m">🔔 5 minut przed wydarzeniem</option>
                      <option value="10m">🔔 10 minut przed wydarzeniem</option>
                      <option value="15m">🔔 15 minut przed wydarzeniem</option>
                      <option value="30m">🔔 30 minut przed wydarzeniem</option>
                      <option value="45m">🔔 45 minut przed wydarzeniem</option>
                      <option value="1h">🔔 1 godzina przed wydarzeniem</option>
                      <option value="2h">🔔 2 godziny przed wydarzeniem</option>
                      <option value="3h">🔔 3 godziny przed wydarzeniem</option>
                      <option value="12h">🔔 12 godzin przed wydarzeniem</option>
                      <option value="24h">🔔 24 godziny (1 dzień) przed</option>
                      <option value="48h">🔔 48 godzin (2 dni) przed</option>
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-white font-bold uppercase tracking-wider text-[10px] flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-amber-500"></span> Przypomnienie 2
                    </label>
                    <select
                      value={reminder2}
                      onChange={(e) => setReminder2(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-900 border border-slate-800 focus:border-amber-500 rounded-lg text-white outline-hidden text-xs font-bold"
                    >
                      <option value="" className="text-slate-400">Brak przypomnienia</option>
                      <option value="at_time">🔔 W momencie wydarzenia</option>
                      <option value="5m">🔔 5 minut przed wydarzeniem</option>
                      <option value="10m">🔔 10 minut przed wydarzeniem</option>
                      <option value="15m">🔔 15 minut przed wydarzeniem</option>
                      <option value="30m">🔔 30 minut przed wydarzeniem</option>
                      <option value="45m">🔔 45 minut przed wydarzeniem</option>
                      <option value="1h">🔔 1 godzina przed wydarzeniem</option>
                      <option value="2h">🔔 2 godziny przed wydarzeniem</option>
                      <option value="3h">🔔 3 godziny przed wydarzeniem</option>
                      <option value="12h">🔔 12 godzin przed wydarzeniem</option>
                      <option value="24h">🔔 24 godziny (1 dzień) przed</option>
                      <option value="48h">🔔 48 godzin (2 dni) przed</option>
                    </select>
                  </div>
                </div>

                {/* Checkbox: Email Reminder */}
                <div className="mt-3 pt-3 border-t border-slate-800/80">
                  <label className="flex items-start gap-2.5 bg-slate-950/80 p-2.5 rounded-xl border border-slate-800 hover:border-amber-500/50 transition-colors cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={sendEmailReminder}
                      onChange={(e) => setSendEmailReminder(e.target.checked)}
                      className="w-4 h-4 mt-0.5 rounded border-amber-500 text-amber-500 focus:ring-amber-500 bg-slate-900 cursor-pointer shrink-0"
                    />
                    <div className="text-xs">
                      <div className="text-amber-400 font-extrabold flex items-center gap-1.5">
                        <Mail className="w-3.5 h-3.5" /> Przypomnienie e-mail w wieczornym raporcie (21:00)
                      </div>
                      <div className="text-slate-400 text-[11px] leading-tight mt-0.5">
                        Uwzględnij tę wizytę w zbiorczej wiadomości e-mail wysyłanej dzień wcześniej o godz. 21:00 na podany e-mail.
                      </div>
                    </div>
                  </label>
                </div>
              </div>

              {/* Status and Action bar */}
              <div className="space-y-1">
                <label className="text-white font-bold uppercase tracking-wider text-[10px]">Status Wizyty</label>
                <div className="grid grid-cols-4 gap-2">
                  {(['Oczekuje', 'W trakcie', 'Zakończone', 'Anulowane'] as const).map((status) => (
                    <button
                      key={status}
                      type="button"
                      onClick={() => setEventStatus(status)}
                      className={`py-2 rounded-xl border text-[10px] font-black uppercase text-center cursor-pointer transition-all ${
                        eventStatus === status
                          ? 'bg-amber-600 text-white border-amber-500 shadow-md scale-[1.02]'
                          : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200 hover:bg-slate-900'
                      }`}
                    >
                      {status}
                    </button>
                  ))}
                </div>
              </div>

              {/* Buttons */}
              <div className="pt-4 border-t border-slate-800 flex justify-end gap-3 shrink-0">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="px-5 py-2.5 bg-slate-800 hover:bg-slate-750 text-slate-300 font-bold rounded-xl transition-all cursor-pointer"
                >
                  Anuluj
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 bg-amber-600 hover:bg-amber-500 text-white font-extrabold rounded-xl uppercase tracking-wider transition-all cursor-pointer border border-amber-500 shadow-md"
                >
                  Zapisz wizytę
                </button>
              </div>

            </form>

          </div>
        </div>
      )}

      {/* 4. MODAL: VIEW / EDIT APPOINTMENT DETAILS */}
      {isDetailModalOpen && selectedEvent && (
        <div id="detail-appointment-modal" className="fixed inset-0 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-lg overflow-hidden shadow-2xl flex flex-col max-h-[90vh]">
            
            {/* Header */}
            <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between bg-slate-950">
              <div className="flex items-center gap-2">
                <Calendar className="w-4.5 h-4.5 text-amber-500" />
                <h3 className="text-sm font-black text-white tracking-tight uppercase">Edycja Wizyty Serwisowej</h3>
              </div>
              <button 
                onClick={closeDetailModal}
                className="text-slate-400 hover:text-white transition-colors cursor-pointer text-xs uppercase font-bold"
              >
                Zamknij
              </button>
            </div>

            {/* Content Form */}
            <form onSubmit={handleUpdateSubmit} className="flex-1 overflow-y-auto p-5 space-y-4 text-xs font-medium">
              
              {/* Top Summary Banner */}
              <div className={`p-4 rounded-xl border flex items-start gap-3 ${
                eventStatus === 'Oczekuje' ? 'bg-amber-950/15 border-amber-500/20 text-amber-400' :
                eventStatus === 'W trakcie' ? 'bg-blue-950/15 border-blue-500/20 text-blue-400' :
                eventStatus === 'Zakończone' ? 'bg-emerald-950/15 border-emerald-500/20 text-emerald-400' :
                'bg-red-950/15 border-red-500/20 text-red-400'
              }`}>
                <div className="flex-1">
                  <div className="text-[10px] font-black uppercase tracking-wider opacity-75">Bieżący status wizyty</div>
                  <div className="text-sm font-black uppercase mt-0.5">{eventStatus}</div>
                  <div className="text-[11px] text-white font-bold mt-1">Umówiono na dzień: <strong className="font-mono text-amber-400">{eventDate}</strong> o godzinie <strong className="font-mono text-amber-400">{eventTime}</strong></div>
                </div>
                <div className="shrink-0 pt-0.5">
                  {getStatusBadge(eventStatus)}
                </div>
              </div>

              {/* Select Registered Vehicle (Link) */}
              <div className="space-y-1">
                <label className="text-white font-bold uppercase tracking-wider text-[10px]">Powiąż z zarejestrowanym pojazdem</label>
                <select
                  value={selectedVehicleId}
                  onChange={(e) => handleVehicleSelect(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 focus:border-amber-500 rounded-xl text-white outline-hidden transition-all text-xs font-semibold"
                >
                  <option value="" className="text-slate-400">-- Wpisz dane ręcznie lub wybierz pojazd --</option>
                  {vehicles.map((v) => (
                    <option key={v.id} value={v.id} className="text-white bg-slate-905">
                      {v.brand} {v.model} ({v.licensePlate}) - {v.ownerName}
                    </option>
                  ))}
                </select>
              </div>

              {/* Title & Description */}
              <div className="space-y-1">
                <label className="text-white font-bold uppercase tracking-wider text-[10px]">Tytuł wizyty / Cel przyjazdu *</label>
                <input
                  type="text"
                  required
                  value={eventTitle}
                  onChange={(e) => setEventTitle(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 focus:border-amber-500 rounded-xl text-white placeholder-slate-600 outline-hidden transition-all text-xs font-bold"
                />
              </div>

              {/* Date and Time row */}
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-white font-bold uppercase tracking-wider text-[10px]">Data Wizyty *</label>
                  <input
                    type="date"
                    required
                    value={eventDate}
                    onChange={(e) => setEventDate(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 focus:border-amber-500 rounded-xl text-white outline-hidden transition-all text-xs font-bold"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-white font-bold uppercase tracking-wider text-[10px]">Godzina Wizyty *</label>
                  <input
                    type="time"
                    required
                    value={eventTime}
                    onChange={(e) => setEventTime(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 focus:border-amber-500 rounded-xl text-white outline-hidden transition-all text-xs font-bold"
                  />
                </div>
              </div>

              {/* Vehicle parameters */}
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-white font-bold uppercase tracking-wider text-[10px]">Pojazd (Marka i model)</label>
                  <input
                    type="text"
                    value={vehicleInfo}
                    onChange={(e) => setVehicleInfo(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 focus:border-amber-500 rounded-xl text-white placeholder-slate-600 outline-hidden transition-all text-xs font-bold"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-white font-bold uppercase tracking-wider text-[10px]">Numer Rejestracyjny</label>
                  <input
                    type="text"
                    value={licensePlate}
                    onChange={(e) => setLicensePlate(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 focus:border-amber-500 rounded-xl text-white placeholder-slate-600 outline-hidden transition-all uppercase text-xs font-bold"
                  />
                </div>
              </div>

              {/* Client parameters */}
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-white font-bold uppercase tracking-wider text-[10px]">Imię i Nazwisko Klienta *</label>
                  <input
                    type="text"
                    required
                    value={clientName}
                    onChange={(e) => setClientName(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 focus:border-amber-500 rounded-xl text-white placeholder-slate-600 outline-hidden transition-all text-xs font-bold"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-white font-bold uppercase tracking-wider text-[10px]">Telefon Klienta *</label>
                  <div className="relative">
                    <input
                      type="tel"
                      required
                      value={clientPhone}
                      onChange={(e) => setClientPhone(e.target.value)}
                      className={`w-full px-3.5 py-2.5 bg-slate-950 border rounded-xl text-white placeholder-slate-600 outline-hidden transition-all text-xs font-bold ${
                        matchedBlacklistEntry 
                          ? 'border-red-500 bg-red-950/40 text-red-100 focus:border-red-400 font-mono ring-2 ring-red-500/30' 
                          : 'border-slate-800 focus:border-amber-500'
                      }`}
                    />
                    <a
                      href={`tel:${clientPhone}`}
                      className="absolute right-3.5 top-1/2 -translate-y-1/2 p-1 text-amber-500 hover:text-amber-400 transition-colors"
                      title="Zadzwoń do klienta"
                    >
                      <Phone className="w-3.5 h-3.5" />
                    </a>
                  </div>
                </div>
              </div>

              {/* Real-time Blacklist Alert */}
              {matchedBlacklistEntry && (
                <div className="p-3.5 bg-red-950/90 border-2 border-red-600 rounded-xl space-y-1.5 text-xs text-red-100 animate-pulse shadow-xl">
                  <div className="flex items-center gap-2 font-black text-red-300 uppercase tracking-wider text-[11px]">
                    <ShieldAlert className="w-4.5 h-4.5 text-red-400 shrink-0 stroke-[2.5]" />
                    <span>OSTRZEŻENIE! KLIENT ZNAJDUJE SIĘ NA CZARNEJ LIŚCIE!</span>
                  </div>
                  <div className="text-[11px] font-semibold text-red-200">
                    Osoba: <strong className="text-white font-bold">{matchedBlacklistEntry.clientName}</strong> ({matchedBlacklistEntry.phoneNumber})
                  </div>
                  {matchedBlacklistEntry.reason && (
                    <div className="text-[11px] text-red-300">
                      Powód wpisu: <span className="font-extrabold text-white">{matchedBlacklistEntry.reason}</span>
                    </div>
                  )}
                  {matchedBlacklistEntry.description && (
                    <div className="text-[11px] italic text-red-200/90 bg-red-900/60 p-2 rounded-lg border border-red-700/80 mt-1">
                      "{matchedBlacklistEntry.description}"
                    </div>
                  )}
                </div>
              )}

              {/* Notes / Description */}
              <div className="space-y-1">
                <label className="text-white font-bold uppercase tracking-wider text-[10px]">Szczegóły usterki / Uwagi dodatkowe</label>
                <textarea
                  rows={2}
                  value={eventDesc}
                  onChange={(e) => setEventDesc(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 focus:border-amber-500 rounded-xl text-white placeholder-slate-650 outline-hidden transition-all resize-none text-xs font-semibold"
                />
              </div>

              {/* Reminder 1 & Reminder 2 (PRZYPOMNIENIA DŹWIĘKOWE Z CZASEM) */}
              <div className="space-y-2 bg-slate-950/40 p-3 rounded-xl border border-slate-800">
                <div className="flex items-center justify-between">
                  <span className="text-amber-400 font-bold uppercase tracking-wider text-[10px] flex items-center gap-1">
                    <Volume2 className="w-3.5 h-3.5" /> Przypomnienia Dźwiękowe (Alarm)
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => playReminderSound()}
                      className="px-2 py-0.5 bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 font-bold text-[10px] rounded border border-amber-500/40 transition-colors flex items-center gap-1 cursor-pointer"
                    >
                      <Volume2 className="w-3 h-3" /> Testuj dźwięk
                    </button>
                    <button
                      type="button"
                      onClick={() => window.dispatchEvent(new CustomEvent('test-calendar-reminder'))}
                      className="px-2 py-0.5 bg-indigo-500/20 hover:bg-indigo-500/30 text-indigo-300 font-bold text-[10px] rounded border border-indigo-500/40 transition-colors flex items-center gap-1 cursor-pointer"
                      title="Kliknij, aby przetestować wyskakujące okienko przypomnienia"
                    >
                      <BellRing className="w-3 h-3" /> Testuj okienko
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-white font-bold uppercase tracking-wider text-[10px] flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-amber-500"></span> Przypomnienie 1
                    </label>
                    <select
                      value={reminder1}
                      onChange={(e) => setReminder1(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-900 border border-slate-800 focus:border-amber-500 rounded-lg text-white outline-hidden text-xs font-bold"
                    >
                      <option value="" className="text-slate-400">Brak przypomnienia</option>
                      <option value="at_time">🔔 W momencie wydarzenia</option>
                      <option value="5m">🔔 5 minut przed wydarzeniem</option>
                      <option value="10m">🔔 10 minut przed wydarzeniem</option>
                      <option value="15m">🔔 15 minut przed wydarzeniem</option>
                      <option value="30m">🔔 30 minut przed wydarzeniem</option>
                      <option value="45m">🔔 45 minut przed wydarzeniem</option>
                      <option value="1h">🔔 1 godzina przed wydarzeniem</option>
                      <option value="2h">🔔 2 godziny przed wydarzeniem</option>
                      <option value="3h">🔔 3 godziny przed wydarzeniem</option>
                      <option value="12h">🔔 12 godzin przed wydarzeniem</option>
                      <option value="24h">🔔 24 godziny (1 dzień) przed</option>
                      <option value="48h">🔔 48 godzin (2 dni) przed</option>
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-white font-bold uppercase tracking-wider text-[10px] flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-amber-500"></span> Przypomnienie 2
                    </label>
                    <select
                      value={reminder2}
                      onChange={(e) => setReminder2(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-900 border border-slate-800 focus:border-amber-500 rounded-lg text-white outline-hidden text-xs font-bold"
                    >
                      <option value="" className="text-slate-400">Brak przypomnienia</option>
                      <option value="at_time">🔔 W momencie wydarzenia</option>
                      <option value="5m">🔔 5 minut przed wydarzeniem</option>
                      <option value="10m">🔔 10 minut przed wydarzeniem</option>
                      <option value="15m">🔔 15 minut przed wydarzeniem</option>
                      <option value="30m">🔔 30 minut przed wydarzeniem</option>
                      <option value="45m">🔔 45 minut przed wydarzeniem</option>
                      <option value="1h">🔔 1 godzina przed wydarzeniem</option>
                      <option value="2h">🔔 2 godziny przed wydarzeniem</option>
                      <option value="3h">🔔 3 godziny przed wydarzeniem</option>
                      <option value="12h">🔔 12 godzin przed wydarzeniem</option>
                      <option value="24h">🔔 24 godziny (1 dzień) przed</option>
                      <option value="48h">🔔 48 godzin (2 dni) przed</option>
                    </select>
                  </div>
                </div>

                {/* Checkbox: Email Reminder */}
                <div className="mt-3 pt-3 border-t border-slate-800/80">
                  <label className="flex items-start gap-2.5 bg-slate-950/80 p-2.5 rounded-xl border border-slate-800 hover:border-amber-500/50 transition-colors cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={sendEmailReminder}
                      onChange={(e) => setSendEmailReminder(e.target.checked)}
                      className="w-4 h-4 mt-0.5 rounded border-amber-500 text-amber-500 focus:ring-amber-500 bg-slate-900 cursor-pointer shrink-0"
                    />
                    <div className="text-xs">
                      <div className="text-amber-400 font-extrabold flex items-center gap-1.5">
                        <Mail className="w-3.5 h-3.5" /> Przypomnienie e-mail w wieczornym raporcie (21:00)
                      </div>
                      <div className="text-slate-400 text-[11px] leading-tight mt-0.5">
                        Uwzględnij tę wizytę w zbiorczej wiadomości e-mail wysyłanej dzień wcześniej o godz. 21:00 na podany e-mail.
                      </div>
                    </div>
                  </label>
                </div>
              </div>

              {/* Status Selector */}
              <div className="space-y-1">
                <label className="text-white font-bold uppercase tracking-wider text-[10px]">Zmień Status Wizyty</label>
                <div className="grid grid-cols-4 gap-2">
                  {(['Oczekuje', 'W trakcie', 'Zakończone', 'Anulowane'] as const).map((status) => (
                    <button
                      key={status}
                      type="button"
                      onClick={() => setEventStatus(status)}
                      className={`py-2 rounded-xl border text-[10px] font-black uppercase text-center cursor-pointer transition-all ${
                        eventStatus === status
                          ? 'bg-amber-600 text-white border-amber-500 shadow-md scale-[1.02]'
                          : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200 hover:bg-slate-900'
                      }`}
                    >
                      {status}
                    </button>
                  ))}
                </div>
              </div>

              {/* Footer Buttons */}
              <div className="pt-4 border-t border-slate-800 flex items-center justify-between shrink-0">
                <button
                  type="button"
                  onClick={() => handleDeleteClick(selectedEvent.id)}
                  disabled={isExpired}
                  className="flex items-center gap-1.5 px-4 py-2.5 bg-red-950/40 hover:bg-red-900 border border-red-900/50 hover:border-red-600 text-red-400 hover:text-white font-bold rounded-xl transition-all cursor-pointer"
                  title="Usuń termin wizyty z kalendarza"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>Usuń wizytę</span>
                </button>

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={closeDetailModal}
                    className="px-5 py-2.5 bg-slate-800 hover:bg-slate-750 text-slate-300 font-bold rounded-xl transition-all cursor-pointer"
                  >
                    Anuluj
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2.5 bg-amber-600 hover:bg-amber-500 text-white font-extrabold rounded-xl uppercase tracking-wider transition-all cursor-pointer border border-amber-500 shadow-md"
                  >
                    Zastosuj zmiany
                  </button>
                </div>
              </div>

            </form>

          </div>
        </div>
      )}

      {/* 5. EMAIL NOTIFICATION SETTINGS MODAL */}
      {isSettingsModalOpen && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl max-w-xl w-full p-6 sm:p-7 space-y-6 shadow-2xl relative max-h-[92vh] overflow-y-auto scrollbar-thin">
            
            {/* Modal Header */}
            <div className="flex items-start justify-between pb-4 border-b border-slate-800">
              <div className="flex items-center gap-3">
                <div className="p-3 bg-amber-500/15 border border-amber-500/40 rounded-2xl text-amber-400">
                  <Settings className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-lg font-black text-white uppercase tracking-tight flex items-center gap-2">
                    Ustawienia Powiadomień E-mail
                  </h3>
                  <p className="text-xs text-slate-400 font-medium mt-0.5">
                    Konfiguracja zbiorczego raportu dziennego i testowej wysyłki
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setIsSettingsModalOpen(false);
                  setTestStatus(null);
                }}
                className="p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-xl transition-all cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Notification Toggle Switch & Mode Selector */}
            <div className="p-4 bg-slate-950/80 border border-slate-800 rounded-2xl space-y-3.5">
              <div className="flex items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <div className="text-sm font-extrabold text-white flex items-center gap-2">
                    <Mail className="w-4 h-4 text-amber-400" /> Automatyczny Zbiorczy Raport Wizyt z Terminarza
                  </div>
                  <div className="text-xs text-slate-400 font-medium">
                    Wysyłaj zbiorczą wiadomość e-mail z zestawieniem wizyt według ustalonych reguł
                  </div>
                </div>

                <label className="relative inline-flex items-center cursor-pointer shrink-0">
                  <input
                    type="checkbox"
                    checked={digestEnabled}
                    onChange={(e) => setDigestEnabled(e.target.checked)}
                    className="sr-only peer"
                  />
                  <div className="w-11 h-6 bg-slate-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-amber-600"></div>
                </label>
              </div>

              {digestEnabled && (
                <div className="pt-3 border-t border-slate-850 space-y-2.5 animate-fade-in">
                  <div className="text-xs font-extrabold uppercase tracking-wider text-amber-400 flex items-center gap-2">
                    <Clock className="w-4 h-4 text-amber-500" /> Wybierz Moment Wysyłania Powiadomienia:
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {/* Option 1: O ustalonej godzinie */}
                    <div
                      onClick={() => setDigestTriggerMode('scheduled')}
                      className={`p-3.5 rounded-xl border cursor-pointer transition-all flex flex-col justify-between gap-2.5 ${
                        digestTriggerMode === 'scheduled'
                          ? 'bg-amber-500/10 border-amber-500/60 ring-1 ring-amber-500/50 shadow-md'
                          : 'bg-slate-900 border-slate-800 hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <input
                            type="radio"
                            name="digest_mode"
                            checked={digestTriggerMode === 'scheduled'}
                            onChange={() => setDigestTriggerMode('scheduled')}
                            className="text-amber-500 focus:ring-amber-500 accent-amber-500"
                          />
                          <span className="text-xs font-bold text-white">O ustalonej godzinie</span>
                        </div>
                        <span className="px-2 py-0.5 text-[10px] font-extrabold bg-amber-500/20 text-amber-300 border border-amber-500/30 rounded-md">
                          Codziennie {digestTime}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-400 font-medium leading-relaxed">
                        Powiadomienie wysyła się automatycznie każdego dnia o wybranej godzinie ({digestTime}) z zestawieniem wizyt na kolejny dzień.
                      </p>
                    </div>

                    {/* Option 2: Przy zamykaniu programu */}
                    <div
                      onClick={() => setDigestTriggerMode('on_close')}
                      className={`p-3.5 rounded-xl border cursor-pointer transition-all flex flex-col justify-between gap-2.5 ${
                        digestTriggerMode === 'on_close'
                          ? 'bg-amber-500/10 border-amber-500/60 ring-1 ring-amber-500/50 shadow-md'
                          : 'bg-slate-900 border-slate-800 hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <input
                            type="radio"
                            name="digest_mode"
                            checked={digestTriggerMode === 'on_close'}
                            onChange={() => setDigestTriggerMode('on_close')}
                            className="text-amber-500 focus:ring-amber-500 accent-amber-500"
                          />
                          <span className="text-xs font-bold text-white">Przy zamykaniu programu</span>
                        </div>
                        <span className="px-2 py-0.5 text-[10px] font-extrabold bg-amber-500/20 text-amber-300 border border-amber-500/30 rounded-md">
                          W tle po {digestCloseMinTime}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-400 font-medium leading-relaxed">
                        Raport wysyła się przy wyjściu z programu, ale dopiero po ustalonej godzinie (np. po {digestCloseMinTime}).
                      </p>
                    </div>
                  </div>

                  {/* Editable Time Selector for Scheduled Mode */}
                  {digestTriggerMode === 'scheduled' && (
                    <div className="mt-2 p-3 bg-slate-900/90 border border-amber-500/30 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-fade-in">
                      <div className="flex items-center gap-2">
                        <Clock className="w-4 h-4 text-amber-400 shrink-0" />
                        <div>
                          <div className="text-xs font-bold text-slate-200">Godzina automatycznej wysyłki raportu:</div>
                          <div className="text-[11px] text-slate-400">Możesz wpisać lub wybrać dokładną godzinę i minutę (np. 17:50, 21:00)</div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <input
                          type="time"
                          value={digestTime}
                          onChange={(e) => setDigestTime(e.target.value || '21:00')}
                          className="px-3 py-1.5 bg-slate-950 border border-amber-500/50 text-white font-extrabold rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-amber-500 cursor-pointer shadow-inner [color-scheme:dark]"
                        />
                      </div>
                    </div>
                  )}

                  {/* Editable Time Threshold Selector for On-Close Mode */}
                  {digestTriggerMode === 'on_close' && (
                    <div className="mt-2 p-3 bg-slate-900/90 border border-amber-500/30 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-fade-in">
                      <div className="flex items-center gap-2">
                        <Clock className="w-4 h-4 text-amber-400 shrink-0" />
                        <div>
                          <div className="text-xs font-bold text-slate-200">Wysyłaj przy zamykaniu dopiero po godzinie:</div>
                          <div className="text-[11px] text-slate-400">Podsumowanie wyśle się przy wyjściu z programu tylko po tej godzinie (np. 17:50)</div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <input
                          type="time"
                          value={digestCloseMinTime}
                          onChange={(e) => setDigestCloseMinTime(e.target.value || '17:00')}
                          className="px-3 py-1.5 bg-slate-950 border border-amber-500/50 text-white font-extrabold rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-amber-500 cursor-pointer shadow-inner [color-scheme:dark]"
                        />
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* E-mail Input Field */}
            <div className="space-y-2">
              <label className="text-xs font-extrabold uppercase tracking-wider text-slate-300 flex items-center gap-2">
                <Mail className="w-4 h-4 text-amber-500" /> Adres E-mail Odbiorcy Powiadomień
              </label>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="email"
                  value={calendarEmail}
                  onChange={(e) => setCalendarEmail(e.target.value)}
                  placeholder="np. warsztat@gmail.com"
                  className="flex-1 px-4 py-3 bg-slate-950 border border-slate-800 focus:border-amber-500 rounded-xl text-xs font-bold text-white placeholder-slate-600 outline-hidden transition-all"
                />
                <button
                  type="button"
                  onClick={handleSaveEmailSettings}
                  className="px-5 py-3 bg-amber-600 hover:bg-amber-500 text-white font-extrabold text-xs rounded-xl uppercase tracking-wider transition-all cursor-pointer shadow-md shrink-0 border border-amber-500 flex items-center justify-center gap-1.5"
                >
                  <Check className="w-4 h-4" /> Zapisz Ustawienia
                </button>
              </div>
              <p className="text-[11px] text-slate-400 font-medium">
                Domyślnie podany e-mail rejestracyjny konta. Zapisana zmiana będzie obowiązywać dla wszystkich powiadomień z terminarza.
              </p>
            </div>

            {/* SMTP Server Configuration Box */}
            <div className="p-4 bg-slate-950/90 border border-slate-800 rounded-2xl space-y-4">
              <div className="flex items-center justify-between gap-3 border-b border-slate-850 pb-3">
                <div className="space-y-0.5">
                  <div className="text-xs font-extrabold text-amber-400 uppercase tracking-wider flex items-center gap-2">
                    <Wrench className="w-4 h-4 text-amber-500" /> Własny Serwer Pocztowy SMTP (Zalecane)
                  </div>
                  <div className="text-[11px] text-slate-400 font-medium">
                    Skonfiguruj własną pocztę (WP, Onet, Gmail, Interia, własna domena) dla 100% natychmiastowego dostarczania bez aktywacji
                  </div>
                </div>

                <label className="relative inline-flex items-center cursor-pointer shrink-0">
                  <input
                    type="checkbox"
                    checked={smtpEnabled}
                    onChange={(e) => setSmtpEnabled(e.target.checked)}
                    className="sr-only peer"
                  />
                  <div className="w-11 h-6 bg-slate-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-amber-600"></div>
                </label>
              </div>

              {smtpEnabled && (
                <div className="space-y-3.5 pt-1 animate-fade-in">
                  {/* Presets */}
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                      Szybkie ustawienia dostawców (1-kliknięcie):
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => applySmtpPreset('wp')}
                        className="px-3 py-1.5 bg-slate-900 hover:bg-slate-800 border border-slate-700 rounded-lg text-xs font-bold text-amber-300 transition-all cursor-pointer"
                      >
                        Wirtualna Polska (WP.pl)
                      </button>
                      <button
                        type="button"
                        onClick={() => applySmtpPreset('onet')}
                        className="px-3 py-1.5 bg-slate-900 hover:bg-slate-800 border border-slate-700 rounded-lg text-xs font-bold text-amber-300 transition-all cursor-pointer"
                      >
                        Onet.pl
                      </button>
                      <button
                        type="button"
                        onClick={() => applySmtpPreset('gmail')}
                        className="px-3 py-1.5 bg-slate-900 hover:bg-slate-800 border border-slate-700 rounded-lg text-xs font-bold text-amber-300 transition-all cursor-pointer"
                      >
                        Gmail.com
                      </button>
                      <button
                        type="button"
                        onClick={() => applySmtpPreset('interia')}
                        className="px-3 py-1.5 bg-slate-900 hover:bg-slate-800 border border-slate-700 rounded-lg text-xs font-bold text-amber-300 transition-all cursor-pointer"
                      >
                        Interia.pl
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="sm:col-span-2 space-y-1">
                      <label className="text-[11px] font-extrabold text-slate-300 uppercase">Serwer SMTP</label>
                      <input
                        type="text"
                        value={smtpHost}
                        onChange={(e) => setSmtpHost(e.target.value)}
                        placeholder="np. smtp.wp.pl lub smtp.gmail.com"
                        className="w-full px-3.5 py-2.5 bg-slate-900 border border-slate-800 focus:border-amber-500 rounded-xl text-xs font-bold text-white placeholder-slate-600 outline-hidden"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-extrabold text-slate-300 uppercase">Port</label>
                      <input
                        type="text"
                        value={smtpPort}
                        onChange={(e) => setSmtpPort(e.target.value)}
                        placeholder="465 lub 587"
                        className="w-full px-3.5 py-2.5 bg-slate-900 border border-slate-800 focus:border-amber-500 rounded-xl text-xs font-bold text-white placeholder-slate-600 outline-hidden"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-[11px] font-extrabold text-slate-300 uppercase">Użytkownik / Login e-mail</label>
                      <input
                        type="text"
                        value={smtpUser}
                        onChange={(e) => setSmtpUser(e.target.value)}
                        placeholder="np. warsztat@wp.pl"
                        className="w-full px-3.5 py-2.5 bg-slate-900 border border-slate-800 focus:border-amber-500 rounded-xl text-xs font-bold text-white placeholder-slate-600 outline-hidden"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-extrabold text-slate-300 uppercase">Hasło / Hasło aplikacji</label>
                      <div className="relative">
                        <input
                          type={showSmtpPass ? 'text' : 'password'}
                          value={smtpPass}
                          onChange={(e) => setSmtpPass(e.target.value)}
                          placeholder="••••••••••••"
                          className="w-full px-3.5 py-2.5 pr-10 bg-slate-900 border border-slate-800 focus:border-amber-500 rounded-xl text-xs font-bold text-white placeholder-slate-600 outline-hidden"
                        />
                        <button
                          type="button"
                          onClick={() => setShowSmtpPass(!showSmtpPass)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-amber-400"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>

                  <p className="text-[11px] text-amber-400/90 font-medium bg-amber-500/10 p-2.5 rounded-xl border border-amber-500/20 leading-relaxed">
                    💡 <strong>Wskazówka:</strong> Dla konta Gmail włącz weryfikację dwuetapową i użyj „Hasła aplikacji”. Dla WP.pl/Onet/Interia włącz dostęp zewnętrzny IMAP/SMTP w panelu poczty.
                  </p>
                </div>
              )}
            </div>

            {/* Test Email Button Section */}
            <div className="p-4 bg-amber-500/10 border border-amber-500/30 rounded-2xl space-y-3">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <div className="text-xs font-extrabold text-amber-300 uppercase tracking-wider flex items-center gap-1.5">
                    <Send className="w-4 h-4 text-amber-400" /> Testowe Wysyłanie Wiadomości
                  </div>
                  <div className="text-xs text-slate-300">
                    Kliknij poniższy przycisk, aby natychmiast wygenerować i wysłać testowy e-mail i sprawdzić poprawność działania.
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleSendTestEmail}
                  disabled={testSending}
                  className="w-full sm:w-auto px-4 py-2.5 bg-slate-950 hover:bg-slate-800 disabled:opacity-50 text-amber-400 border border-amber-500/50 hover:border-amber-400 font-extrabold text-xs rounded-xl transition-all cursor-pointer shrink-0 flex items-center justify-center gap-2 shadow-sm"
                >
                  <Send className={`w-4 h-4 ${testSending ? 'animate-bounce' : ''}`} />
                  <span>{testSending ? 'Wysyłanie testu...' : 'Wyślij e-mail testowy'}</span>
                </button>
              </div>
            </div>

            {/* Status Alert */}
            {testStatus && (
              <div className={`p-3.5 rounded-xl border text-xs font-bold flex items-start gap-2.5 ${
                testStatus.isError 
                  ? 'bg-red-950/80 border-red-700 text-red-200' 
                  : 'bg-emerald-950/80 border-emerald-700 text-emerald-200'
              }`}>
                {testStatus.isError ? (
                  <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                ) : (
                  <CheckCircle className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                )}
                <span className="leading-relaxed">{testStatus.message}</span>
              </div>
            )}

            {/* Rules / Explanation Section */}
            <div className="p-4 bg-slate-950 border border-slate-850 rounded-2xl space-y-2.5 text-xs">
              <div className="font-extrabold text-slate-200 uppercase tracking-wider text-[11px] flex items-center gap-1.5">
                <Info className="w-4 h-4 text-amber-400" /> Zasady Działania Raportu {digestTriggerMode === 'on_close' ? `(przy zamykaniu po ${digestCloseMinTime})` : `(${digestTime})`}
              </div>
              <ul className="space-y-2 text-slate-300 font-medium text-[11px] leading-relaxed list-disc list-inside">
                {digestTriggerMode === 'on_close' ? (
                  <li><strong className="text-amber-300">Wysyłka przy wyjściu (od godz. {digestCloseMinTime}):</strong> Gdy zamykasz program po godzinie {digestCloseMinTime}, system automatycznie wyśle zbiorczy e-mail z wizytami. Zamknięcie programu przed tą godziną nie spowoduje wysłania wiadomości.</li>
                ) : (
                  <li><strong className="text-amber-300">Godzina {digestTime}:</strong> Codziennie o ustalonej godzinie {digestTime} system przygotowuje 1 zbiorczy e-mail ze wszystkimi zaplanowanymi klientami na następny dzień.</li>
                )}
                <li><strong className="text-amber-300">Brak wizyt:</strong> Jeśli w kalendarzu na kolejny dzień nie ma żadnych zapisanych rezerwacji, wiadomość e-mail nie jest wysyłana.</li>
                {digestTriggerMode === 'scheduled' && (
                  <li><strong className="text-amber-300">Niezawodna wysyłka przy uruchomieniu:</strong> Jeśli program był wyłączony o godzinie {digestTime}, wysyłka raportu następuje automatycznie przy pierwszej możliwej okazji po włączeniu oprogramowania.</li>
                )}
                <li><strong className="text-amber-300">Wybór przy wpisie:</strong> Przy dodawaniu wizyty możesz zaznaczyć/odznaczyć pole „Przypomnienie e-mail w raporcie”, aby wykluczyć konkretnego klienta z powiadomienia.</li>
              </ul>
            </div>

            {/* Modal Footer */}
            <div className="pt-2 flex justify-end">
              <button
                type="button"
                onClick={() => {
                  handleSaveEmailSettings();
                  setIsSettingsModalOpen(false);
                }}
                className="px-6 py-2.5 bg-amber-600 hover:bg-amber-500 text-white font-extrabold rounded-xl uppercase tracking-wider text-xs transition-all cursor-pointer border border-amber-500 shadow-md"
              >
                Zamknij i Zapisz
              </button>
            </div>

          </div>
        </div>
      )}

    </div>
  );
}
