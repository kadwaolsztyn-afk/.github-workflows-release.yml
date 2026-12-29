/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Vehicle, Repair, Part, BlacklistEntry, RepairStatus, CalendarEvent } from './types';
import {
  INITIAL_VEHICLES, INITIAL_REPAIRS, INITIAL_PARTS, INITIAL_BLACKLIST,
  getSavedData, saveData
} from './mockData';
import DashboardTab from './components/DashboardTab';
import RepairsTab from './components/RepairsTab';
import RepairsListTab from './components/RepairsListTab';
import WarehouseTab from './components/WarehouseTab';
import BlacklistTab from './components/BlacklistTab';
import CalendarTab from './components/CalendarTab';
import { CalendarReminderManager } from './components/CalendarReminderManager';
import {
  Wrench, Car, Package, ShieldAlert, Download, Upload, Clock,
  Database, ShieldCheck, AlertCircle, RefreshCw, Building2,
  Sparkles, Cpu, MessageSquare, LogOut, Settings, Calendar, X, Power, Mail,
  Minus, Square
} from 'lucide-react';
import { Logo } from './components/Logo';
import { LandingScreen } from './components/LandingScreen';
import { isTrialExpired, getDetailedTrialStatus, TrialStatus, sendUnifiedEmail, normalizeDateStr, formatLogoSrc } from './utils';
import FeedbackModal from './components/FeedbackModal';

declare global {
  interface Window {
    electronAPI?: {
      getBackupPath: () => Promise<string>;
      saveBackup: (data: any) => Promise<{ success: boolean; path?: string; error?: string }>;
      selectAndReadBackup: () => Promise<{ success: boolean; data?: any; path?: string; error?: string; canceled?: boolean }>;
      getAppVersion?: () => Promise<string>;
      checkForUpdates?: (options?: { silent?: boolean }) => Promise<{
        success: boolean;
        currentVersion?: string;
        latestVersion?: string;
        isNewAvailable?: boolean;
        changelog?: string[];
        files?: any[];
        error?: string;
      }>;
      startDownloadUpdate?: (updateInfo?: any) => Promise<void>;
      sendEmail?: (data: { subject: string; body?: string; clientFields?: Record<string, string>; smtpConfig?: any; toEmail?: string }) => Promise<{ success: boolean; message?: string; error?: string; provider?: string }>;
      onUpdateStatus?: (callback: (data: any) => void) => () => void;
      onAppWillClose?: (callback: () => void) => () => void;
      confirmClose?: () => Promise<void>;
      saveCompanyData?: (data: any) => Promise<{ success: boolean; error?: string }>;
      getCompanyData?: () => Promise<{ success: boolean; data?: any; logo?: string | null; error?: string }>;
      readAutoBackup?: () => Promise<{ success: boolean; data?: any; error?: string }>;
      minimize?: () => void;
      maximize?: () => void;
      close?: () => void;
    };
  }
}

function ClockDisplay() {
  const [time, setTime] = useState(new Date());

  useEffect(() => {
    const timer = setInterval(() => {
      setTime(new Date());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  return (
    <div className="hidden lg:flex items-center gap-1 text-slate-200 text-[11px] bg-slate-900 border border-slate-800 px-2 py-1 rounded-lg font-medium shadow-xs shrink-0">
      <Clock className="w-3.5 h-3.5 text-amber-500" />
      <span className="font-mono font-bold">
        {time.toLocaleString('pl-PL', {
          year: 'numeric',
          month: 'numeric',
          day: 'numeric',
          hour: '2-digit',
          minute: '2-digit'
        })}
      </span>
    </div>
  );
}

// Globalna funkcja pomocnicza do czyszczenia i porównywania wersji
const cleanVersionString = (v: string | number): string => {
  if (!v) return '';
  const match = String(v).match(/\d+(?:\.\d+)*[a-zA-Z]*/);
  if (!match) return '';
  const numPart = match[0].match(/^\d+(?:\.\d+)*/)?.[0] || '';
  const suffixPart = match[0].slice(numPart.length).toUpperCase();
  return `${numPart}${suffixPart}`;
};

const parseVersionParts = (v: string) => {
  const cleaned = cleanVersionString(v);
  const numMatch = cleaned.match(/^\d+(?:\.\d+)*/);
  const nums = numMatch ? numMatch[0].split('.').map(p => parseInt(p, 10) || 0) : [];
  const suffix = numMatch ? cleaned.slice(numMatch[0].length) : '';
  return { nums, suffix };
};

const isVersionNewerGlobal = (latest: string, current: string): boolean => {
  const cleanLatest = cleanVersionString(latest);
  const cleanCurrent = cleanVersionString(current);
  if (!cleanLatest || !cleanCurrent) return false;
  if (cleanLatest === cleanCurrent) return false;

  const latestParsed = parseVersionParts(cleanLatest);
  const currentParsed = parseVersionParts(cleanCurrent);

  const maxLength = Math.max(latestParsed.nums.length, currentParsed.nums.length);
  for (let i = 0; i < maxLength; i++) {
    const l = latestParsed.nums[i] || 0;
    const c = currentParsed.nums[i] || 0;
    if (l > c) return true;
    if (l < c) return false;
  }

  if (latestParsed.suffix === currentParsed.suffix) return false;
  if (!latestParsed.suffix && currentParsed.suffix) return false;
  if (latestParsed.suffix && !currentParsed.suffix) return true;
  if (latestParsed.suffix.length !== currentParsed.suffix.length) {
    return latestParsed.suffix.length > currentParsed.suffix.length;
  }
  return latestParsed.suffix > currentParsed.suffix;
};

const INITIAL_CALENDAR_EVENTS: CalendarEvent[] = [
  {
    id: 'ce-1',
    title: 'Wymiana oleju i filtrów',
    description: 'Wymiana oleju silnikowego Motul 5W30, filtr oleju i kabinowy Mann.',
    date: (() => {
      const d = new Date();
      d.setDate(d.getDate() + 1); // jutro
      return d.toISOString().split('T')[0];
    })(),
    time: '09:00',
    clientName: 'Jan Kowalski',
    clientPhone: '501202303',
    vehicleInfo: 'Volkswagen Passat B6',
    licensePlate: 'NE 45890',
    status: 'Oczekuje',
    reminder1: 'at_time',
    createdAt: new Date().toISOString()
  },
  {
    id: 'ce-2',
    title: 'Przegląd okresowy i serwis klimatyzacji',
    description: 'Napełnienie czynnika, odgrzybianie ozonem, wymiana filtra pyłkowego.',
    date: (() => {
      const d = new Date();
      d.setDate(d.getDate() + 3); // za 3 dni
      return d.toISOString().split('T')[0];
    })(),
    time: '11:30',
    clientName: 'Marek Nowak',
    clientPhone: '602303404',
    vehicleInfo: 'Audi A4 B8 Avant',
    licensePlate: 'GD 772XW',
    status: 'Oczekuje',
    reminder1: 'at_time',
    createdAt: new Date().toISOString()
  },
  {
    id: 'ce-3',
    title: 'Diagnostyka stuków w zawieszeniu',
    description: 'Klient zgłasza dziwne stuki z przodu z prawej strony przy pokonywaniu nierówności.',
    date: new Date().toISOString().split('T')[0], // dzisiaj
    time: '08:30',
    clientName: 'Tomasz Wiśniewski',
    clientPhone: '730880990',
    vehicleInfo: 'BMW X3 F25',
    licensePlate: 'EL 991CC',
    status: 'W trakcie',
    reminder1: 'at_time',
    createdAt: new Date().toISOString()
  }
];

export default function App() {
  const [activeTab, setActiveTab] = useState('pulpit');
  const [selectedVehicleId, setSelectedVehicleId] = useState('');
  const [selectedRepairId, setSelectedRepairId] = useState('');
  const [selectedPartId, setSelectedPartId] = useState('');
  const [selectedCalendarEventId, setSelectedCalendarEventId] = useState('');

  // Onboarding / License state
  const [setupData, setSetupData] = useState<{
    tier: 'demo' | 'professional';
    companyName: string;
    nip: string;
    address: string;
    companyPhone: string;
    companyEmail?: string;
    customLogo: string | null;
    licenseKey: string;
    isCompleted: boolean;
    reqEmail?: string;
    reqPhone?: string;
  }>(() => {
    let setupObj: any = {};
    const saved = localStorage.getItem('moto_setup_data');
    if (saved) {
      try {
        setupObj = JSON.parse(saved);
      } catch (e) {}
    }

    let permObj: any = {};
    try {
      const rawPerm = localStorage.getItem('moto_permanent_company_data');
      if (rawPerm) permObj = JSON.parse(rawPerm);
    } catch (e) {}

    const companyName = setupObj.companyName || permObj.companyName || localStorage.getItem('moto_companyName') || '';
    const nip = setupObj.nip || permObj.nip || localStorage.getItem('moto_nip') || '';
    const address = setupObj.address || permObj.address || localStorage.getItem('moto_address') || '';
    const companyPhone = setupObj.companyPhone || permObj.companyPhone || localStorage.getItem('moto_companyPhone') || '';
    const companyEmail = setupObj.companyEmail || permObj.companyEmail || localStorage.getItem('moto_companyEmail') || setupObj.reqEmail || permObj.reqEmail || localStorage.getItem('moto_reqEmail') || '';
    const licenseKey = setupObj.licenseKey || permObj.licenseKey || localStorage.getItem('moto_licenseKey') || '';
    const rawLogo = setupObj.customLogo || permObj.customLogo || localStorage.getItem('moto_customLogo') || null;
    const customLogo = formatLogoSrc(rawLogo);
    const reqEmail = setupObj.reqEmail || permObj.reqEmail || localStorage.getItem('moto_reqEmail') || companyEmail;
    const reqPhone = setupObj.reqPhone || permObj.reqPhone || localStorage.getItem('moto_reqPhone') || '';
    const tier = setupObj.tier || permObj.tier || 'demo';
    const isCompleted = setupObj.isCompleted ?? false;

    return {
      tier,
      companyName,
      nip,
      address,
      companyPhone,
      companyEmail,
      customLogo,
      licenseKey,
      isCompleted,
      reqEmail,
      reqPhone,
    };
  });

  const [trialStatus, setTrialStatus] = useState<TrialStatus>(getDetailedTrialStatus());

  useEffect(() => {
    if (setupData.tier === 'demo') {
      const interval = setInterval(() => {
        setTrialStatus(getDetailedTrialStatus());
      }, 1000);
      return () => clearInterval(interval);
    }
  }, [setupData.tier]);

  // Check if trial has expired (resilient system checks)
  const isExpired = setupData.isCompleted && setupData.tier === 'demo' && (isTrialExpired() || trialStatus.isExpired);

  const handleSetupComplete = (data: {
    tier: 'demo' | 'professional';
    companyName: string;
    nip: string;
    address: string;
    companyPhone: string;
    companyEmail?: string;
    customLogo: string | null;
    licenseKey: string;
    reqEmail?: string;
    reqPhone?: string;
  }) => {
    const logoToSave = data.customLogo || localStorage.getItem('moto_customLogo') || setupData?.customLogo || null;
    const newSetupData = { ...data, customLogo: logoToSave, isCompleted: true };
    setSetupData(newSetupData);

    // Save to all local persistence stores synchronously
    localStorage.setItem('moto_setup_data', JSON.stringify(newSetupData));
    localStorage.setItem('moto_companyName', data.companyName);
    localStorage.setItem('moto_nip', data.nip);
    localStorage.setItem('moto_address', data.address);
    localStorage.setItem('moto_companyPhone', data.companyPhone);
    if (data.companyEmail) localStorage.setItem('moto_companyEmail', data.companyEmail);
    localStorage.setItem('moto_licenseKey', data.licenseKey);
    if (data.reqEmail) localStorage.setItem('moto_reqEmail', data.reqEmail);
    if (data.reqPhone) localStorage.setItem('moto_reqPhone', data.reqPhone);
    if (logoToSave) localStorage.setItem('moto_customLogo', logoToSave);

    if (window.electronAPI?.saveCompanyData) {
      window.electronAPI.saveCompanyData(newSetupData);
    }

    try {
      const permData = {
        companyName: data.companyName,
        nip: data.nip,
        address: data.address,
        companyPhone: data.companyPhone,
        companyEmail: data.companyEmail,
        customLogo: logoToSave,
        licenseKey: data.licenseKey,
        reqEmail: data.reqEmail,
        reqPhone: data.reqPhone,
        tier: data.tier,
      };
      localStorage.setItem('moto_permanent_company_data', JSON.stringify(permData));
    } catch {}

    showToast(
      data.tier === 'professional'
        ? `Aktywowano wersję profesjonalną dla firmy: ${data.companyName}`
        : 'Uruchomiono 14-dniowy bezpłatny okres próbny.',
      'success'
    );
  };

  // Core Data States
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [repairs, setRepairs] = useState<Repair[]>([]);
  const [parts, setParts] = useState<Part[]>([]);
  const [blacklist, setBlacklist] = useState<BlacklistEntry[]>([]);
  const [calendarEvents, setCalendarEvents] = useState<CalendarEvent[]>([]);

  // Program Update State (GitHub Integration)
  const [appVersion, setAppVersion] = useState(() => {
    if (typeof window !== 'undefined' && window.electronAPI?.getAppVersion) {
      return '26.12.26A';
    }
    const saved = localStorage.getItem('moto_app_version');
    const cleanedSaved = cleanVersionString(saved || '');
    if (!cleanedSaved || isVersionNewerGlobal('26.12.26A', cleanedSaved)) {
      localStorage.setItem('moto_app_version', '26.12.26A');
      return '26.12.26A';
    }
    return cleanedSaved;
  });

  useEffect(() => {
    if (window.electronAPI?.getAppVersion) {
      window.electronAPI.getAppVersion().then((ver) => {
        const cleaned = cleanVersionString(ver || '');
        if (cleaned) {
          setAppVersion(cleaned);
          localStorage.setItem('moto_app_version', cleaned);
        }
      }).catch(() => {});
    }
  }, []);
  const [isUpdateModalOpen, setIsUpdateModalOpen] = useState(false);
  const [autoUpdateNotice, setAutoUpdateNotice] = useState<{ version: string; releaseNotes?: string[] } | null>(null);
  const [isFeedbackModalOpen, setIsFeedbackModalOpen] = useState(false);
  const [isLogoutConfirmOpen, setIsLogoutConfirmOpen] = useState(false);
  const [isTabSettingsOpen, setIsTabSettingsOpen] = useState(false);

  // Auto-hiding Titlebar state & ref with hover delay
  const [isTitlebarVisible, setIsTitlebarVisible] = useState(false);
  const titlebarTimerRef = useRef<NodeJS.Timeout | null>(null);

  const handleTitlebarTriggerMouseEnter = () => {
    if (titlebarTimerRef.current) clearTimeout(titlebarTimerRef.current);
    titlebarTimerRef.current = setTimeout(() => {
      setIsTitlebarVisible(true);
    }, 350); // 350ms delay so passing mouse across top edge never triggers it
  };

  const handleTitlebarTriggerMouseLeave = () => {
    if (titlebarTimerRef.current) clearTimeout(titlebarTimerRef.current);
    titlebarTimerRef.current = setTimeout(() => {
      setIsTitlebarVisible(false);
    }, 200); // 200ms grace period on exit
  };

  const handleTitlebarContentMouseEnter = () => {
    if (titlebarTimerRef.current) clearTimeout(titlebarTimerRef.current);
    setIsTitlebarVisible(true);
  };

  const [visibleTabs, setVisibleTabs] = useState<Record<string, boolean>>(() => {
    const saved = localStorage.getItem('moto_visible_tabs');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (parsed.pojazdy === undefined) {
          parsed.pojazdy = parsed.naprawy !== false;
        }
        return parsed;
      } catch (e) {
        // ignore
      }
    }
    return {
      pulpit: true,
      pojazdy: true,
      naprawy: true,
      magazyn: true,
      czarna_lista: true,
      kalendarz: true,
    };
  });

  const handleToggleTabVisibility = (tabKey: string) => {
    setVisibleTabs(prev => {
      const updated = { ...prev, [tabKey]: !prev[tabKey] };
      const anyVisible = Object.values(updated).some(v => v);
      if (!anyVisible) {
        showToast('Przynajmniej jedna zakładka musi być widoczna!', 'warning');
        return prev;
      }
      localStorage.setItem('moto_visible_tabs', JSON.stringify(updated));
      return updated;
    });
  };

  useEffect(() => {
    if (!visibleTabs[activeTab]) {
      const firstAvailable = Object.keys(visibleTabs).find(k => visibleTabs[k]);
      if (firstAvailable) {
        setActiveTab(firstAvailable);
      }
    }
  }, [visibleTabs, activeTab]);

  const [settingsSubTab, setSettingsSubTab] = useState<'tiles' | 'repairs'>('tiles');
  const [repairHourlyRate, setRepairHourlyRate] = useState<string>(() => {
    return localStorage.getItem('moto_setting_repair_hourly_rate') || '150';
  });
  const [repairDefaultStatus, setRepairDefaultStatus] = useState<string>(() => {
    return localStorage.getItem('moto_setting_repair_default_status') || 'Oczekuje';
  });
  const [repairVatRate, setRepairVatRate] = useState<string>(() => {
    return localStorage.getItem('moto_setting_repair_vat_rate') || '23';
  });
  const [repairPartsMarkup, setRepairPartsMarkup] = useState<string>(() => {
    return localStorage.getItem('moto_setting_repair_parts_markup') || '10';
  });

  const [useHourlyCalc, setUseHourlyCalc] = useState<boolean>(() => {
    return localStorage.getItem('moto_setting_use_hourly_calc') === 'true';
  });
  const [requireVin, setRequireVin] = useState<boolean>(() => {
    return localStorage.getItem('moto_setting_require_vin') === 'true';
  });
  const [autoReserve, setAutoReserve] = useState<boolean>(() => {
    return localStorage.getItem('moto_setting_auto_reserve') === 'true';
  });
  const [showAiSuggestions, setShowAiSuggestions] = useState<boolean>(() => {
    return localStorage.getItem('moto_setting_show_ai_suggestions') === 'true';
  });

  const handleToggleRepairFeature = (key: 'useHourlyCalc' | 'requireVin' | 'autoReserve' | 'showAiSuggestions') => {
    if (key === 'useHourlyCalc') {
      const nextVal = !useHourlyCalc;
      setUseHourlyCalc(nextVal);
      localStorage.setItem('moto_setting_use_hourly_calc', String(nextVal));
    } else if (key === 'requireVin') {
      const nextVal = !requireVin;
      setRequireVin(nextVal);
      localStorage.setItem('moto_setting_require_vin', String(nextVal));
    } else if (key === 'autoReserve') {
      const nextVal = !autoReserve;
      setAutoReserve(nextVal);
      localStorage.setItem('moto_setting_auto_reserve', String(nextVal));
    } else if (key === 'showAiSuggestions') {
      const nextVal = !showAiSuggestions;
      setShowAiSuggestions(nextVal);
      localStorage.setItem('moto_setting_show_ai_suggestions', String(nextVal));
    }
  };

  const handleSaveRepairSetting = (key: string, value: string) => {
    localStorage.setItem(key, value);
    if (key === 'moto_setting_repair_hourly_rate') setRepairHourlyRate(value);
    if (key === 'moto_setting_repair_default_status') setRepairDefaultStatus(value);
    if (key === 'moto_setting_repair_vat_rate') setRepairVatRate(value);
    if (key === 'moto_setting_repair_parts_markup') setRepairPartsMarkup(value);
  };

  const [updateStep, setUpdateStep] = useState<'idle' | 'checking' | 'ready' | 'downloading' | 'installing' | 'success' | 'failed'>('idle');
  const [updateFiles, setUpdateFiles] = useState<Array<{ name: string; size: string; category: string; progress: number; status: 'pending' | 'downloading' | 'completed' }>>([]);
  const [updateLogs, setUpdateLogs] = useState<string[]>([]);
  const [updateChangelog, setUpdateChangelog] = useState<string[]>([]);
  const [downloadSpeed, setDownloadSpeed] = useState<string>('0 KB/s');
  const [latestVer, setLatestVer] = useState<string>('');
  const updateLogsContainerRef = useRef<HTMLDivElement>(null);

  // Auto-scroll update logs terminal to bottom on every log update
  useEffect(() => {
    if (updateLogsContainerRef.current) {
      updateLogsContainerRef.current.scrollTop = updateLogsContainerRef.current.scrollHeight;
    }
  }, [updateLogs, isUpdateModalOpen]);

  const addUpdateLog = (msg: string) => {
    const now = new Date();
    const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`;
    setUpdateLogs(prev => [...prev, `[${timeStr}] ${msg}`]);
  };

  useEffect(() => {
    if (window.electronAPI?.onUpdateStatus) {
      const unsubscribe = window.electronAPI.onUpdateStatus((data: any) => {
        const effectiveCurrent = cleanVersionString(data.currentVersion || '') || appVersion;
        if (data.currentVersion) {
          const cleanedCurrent = cleanVersionString(data.currentVersion);
          if (cleanedCurrent && cleanedCurrent !== appVersion) {
            setAppVersion(cleanedCurrent);
            localStorage.setItem('moto_app_version', cleanedCurrent);
          }
        }
        if (data.version) setLatestVer(data.version);
        if (data.changelog) setUpdateChangelog(data.changelog);
        if (data.files && Array.isArray(data.files) && data.files.length > 0) {
          setUpdateFiles(data.files.map((f: any) => ({
            ...f,
            progress: f.progress ?? 0,
            status: f.status ?? 'pending'
          })));
        }

        if (data.step) {
          if (data.step === 'ready' && data.version && !isVersionNewerGlobal(data.version, effectiveCurrent)) {
            setUpdateStep('success');
            addUpdateLog(`SYSTEM: Posiadasz najnowszą wersję oprogramowania (${effectiveCurrent}). Brak nowych wydań.`);
          } else {
            setUpdateStep(data.step);
          }
        }
        if (data.log) addUpdateLog(data.log);
        if (data.progress !== undefined) {
          setUpdateFiles(prev => {
            if (prev.length === 0 && data.version) {
              return [{ name: `Moto-Kartoteka-Setup-${data.version}.exe`, size: 'Zależna od wersji', category: 'Aplikacja (EXE)', progress: data.progress, status: data.progress === 100 ? 'completed' : 'downloading' }];
            }
            return prev.map(f => ({ ...f, progress: data.progress, status: data.progress === 100 ? 'completed' : 'downloading' }));
          });
        }
        if (data.speed) setDownloadSpeed(data.speed);

        if (data.isNewAvailable && data.version && isVersionNewerGlobal(data.version, effectiveCurrent)) {
          setAutoUpdateNotice({
            version: data.version,
            releaseNotes: data.changelog
          });
        } else if (data.version && !isVersionNewerGlobal(data.version, effectiveCurrent)) {
          setAutoUpdateNotice(null);
        }
      });
      return () => unsubscribe();
    }
  }, [appVersion]);

  // Ciche, automatyczne sprawdzanie aktualizacji w tle po uruchomieniu programu oraz okresowo co 30 min
  useEffect(() => {
    let isMounted = true;

    const checkSilently = async () => {
      if (!isMounted) return;
      if (window.electronAPI?.checkForUpdates) {
        try {
          const result = await window.electronAPI.checkForUpdates({ silent: true });
          if (!isMounted || !result) return;
          const currentVer = cleanVersionString(result.currentVersion || '') || appVersion;
          if (result.latestVersion && isVersionNewerGlobal(result.latestVersion, currentVer)) {
            setAutoUpdateNotice({
              version: result.latestVersion,
              releaseNotes: result.changelog
            });
            setLatestVer(result.latestVersion);
            setUpdateChangelog(result.changelog || []);
            if (result.files) {
              setUpdateFiles(result.files.map((f: any) => ({ ...f, progress: 0, status: 'pending' as const })));
            }
          }
        } catch {
          // Ciche przechwycenie błędu
        }
        return;
      }

      try {
        const res = await fetch('/api/check-program-update', { cache: 'no-store' });
        if (!res.ok || !isMounted) return;
        const data = await res.json();
        if (!data.success) return;
        const currentVer = cleanVersionString(data.currentVersion || '') || appVersion;
        if (data.latestVersion && isVersionNewerGlobal(data.latestVersion, currentVer)) {
          setAutoUpdateNotice({
            version: data.latestVersion,
            releaseNotes: data.changelog
          });
          setLatestVer(data.latestVersion);
          setUpdateChangelog(data.changelog || []);
          if (data.files) {
            setUpdateFiles(data.files.map((f: any) => ({ ...f, progress: 0, status: 'pending' as const })));
          }
        }
      } catch {
        // Ciche przechwycenie błędu
      }
    };

    const initialTimer = setTimeout(() => {
      checkSilently();
    }, 2000);

    const periodicTimer = setInterval(() => {
      checkSilently();
    }, 30 * 60 * 1000);

    const handleOnline = () => {
      checkSilently();
    };
    window.addEventListener('online', handleOnline);

    return () => {
      isMounted = false;
      clearTimeout(initialTimer);
      clearInterval(periodicTimer);
      window.removeEventListener('online', handleOnline);
    };
  }, [appVersion]);

  const checkProgramUpdate = async () => {
    setIsUpdateModalOpen(true);
    setUpdateStep('checking');
    setUpdateLogs([]);
    
    addUpdateLog('SYSTEM: Inicjalizacja menedżera aktualizacji oprogramowania Moto-Kartoteka...');
    await new Promise(r => setTimeout(r, 300));

    if (window.electronAPI?.checkForUpdates) {
      addUpdateLog('SYSTEM: Wykryto środowisko desktopowe Electron. Sprawdzanie wydań GitHub...');
      try {
        const result = await Promise.race([
          window.electronAPI.checkForUpdates({ silent: false }),
          new Promise<never>((_, reject) => setTimeout(() => reject(new Error('Przekroczono czas oczekiwania na odpowiedź GitHub (15s).')), 15000))
        ]);
        if (result && result.success) {
          const currentVer = cleanVersionString(result.currentVersion || '') || appVersion;
          const serverVer = result.latestVersion || currentVer;
          setLatestVer(serverVer);
          setUpdateChangelog(result.changelog || []);
          if (result.files) {
            setUpdateFiles(result.files.map((f: any) => ({ ...f, progress: 0, status: 'pending' as const })));
          }
          if (isVersionNewerGlobal(serverVer, currentVer)) {
            setAutoUpdateNotice({ version: serverVer, releaseNotes: result.changelog });
            setUpdateStep('ready');
          } else {
            setAutoUpdateNotice(null);
            setUpdateStep('success');
          }
        } else if (result && !result.success) {
          addUpdateLog(`ERROR: ${result.error || 'Błąd połączenia z serwerem aktualizacji GitHub.'}`);
          setUpdateStep('failed');
        }
      } catch (err: any) {
        addUpdateLog(`ERROR: ${err?.message || 'Nie udało się pobrać informacji o aktualizacjach z GitHub.'}`);
        setUpdateStep('failed');
      }
      return;
    }
    
    addUpdateLog('NETWORK: Nawiązywanie bezpiecznego szyfrowanego połączenia SSL z serwerem...');
    await new Promise(r => setTimeout(r, 300));

    addUpdateLog('NETWORK: Odpytywanie głównego repozytorium GitHub...');
    await new Promise(r => setTimeout(r, 300));

    try {
      const res = await fetch('/api/check-program-update', { cache: 'no-store' });
      const data = await res.json().catch(() => null);
      if (res.ok && data && data.success !== false) {
        const currentVer = cleanVersionString(data.currentVersion || '') || appVersion;
        if (currentVer && currentVer !== appVersion) {
          setAppVersion(currentVer);
          localStorage.setItem('moto_app_version', currentVer);
        }
        const serverVersion = data.latestVersion || data.version || currentVer;
        setLatestVer(serverVersion);
        setUpdateChangelog(data.changelog || []);
        
        const preparedFiles = (data.files || []).map((f: any) => ({
          ...f,
          progress: 0,
          status: 'pending' as const
        }));
        setUpdateFiles(preparedFiles);
        
        const isNewAvailable = isVersionNewerGlobal(serverVersion, currentVer);

        if (isNewAvailable) {
          addUpdateLog(`NETWORK: Autoryzacja pomyślna. Wykryto nową wersję na serwerze: ${serverVersion}`);
          addUpdateLog(`SYSTEM: Twój bieżący pakiet kompilacji: ${currentVer}`);
          addUpdateLog(`SYSTEM: Do pobrania wytypowano ${preparedFiles.length || 1} plików aktualizacyjnych.`);
          addUpdateLog(`SYSTEM: Gotowy do rozpoczęcia pobierania i instalacji aktualizacji.`);
          setAutoUpdateNotice({
            version: serverVersion,
            releaseNotes: data.changelog || []
          });
          setUpdateStep('ready');
        } else {
          addUpdateLog(`SYSTEM: Posiadasz najnowszą wersję oprogramowania (${currentVer}). Brak nowych wydań.`);
          setAutoUpdateNotice(null);
          setUpdateStep('success');
        }
      } else {
        throw new Error(data?.error || `Błąd serwera (HTTP ${res.status})`);
      }
    } catch (err: any) {
      addUpdateLog(`ERROR: ${err?.message || 'Brak odpowiedzi z serwera dystrybucji (sprawdź połączenie z siecią).'}`);
      setUpdateStep('failed');
    }
  };

  const startProgramDownload = async () => {
    setUpdateStep('downloading');
    addUpdateLog('SYSTEM: Inicjowanie pobierania pakietu aktualizacyjnego z serwera...');

    const exeFile = updateFiles.find((f: any) => f.downloadUrl || f.name.endsWith('.exe'));
    const downloadUrl = (exeFile as any)?.downloadUrl;
    const version = latestVer || appVersion;
    const fileName = exeFile?.name || `Moto-Kartoteka Setup ${version}.exe`;

    if (window.electronAPI?.startDownloadUpdate) {
      addUpdateLog('SYSTEM: Przekazywanie instrukcji pobierania do usługi Electron AutoUpdater...');
      window.electronAPI.startDownloadUpdate({ downloadUrl, version, fileName });
      return;
    }

    // Jeśli uruchomione w przeglądarce internetowej (tryb WWW)
    if (downloadUrl) {
      addUpdateLog(`DOWNLOAD: Pobieranie pliku instalacyjnego w przeglądarce: ${fileName}`);
      try {
        const link = document.createElement('a');
        link.href = downloadUrl;
        link.target = '_blank';
        link.download = fileName;
        document.body.appendChild(link);
        link.click();
        link.remove();
      } catch (err) {
        window.open(downloadUrl, '_blank');
      }
    } else {
      window.open(`https://github.com/kadwaolsztyn-afk/.github-workflows-release.yml/releases/tag/v${version}`, '_blank');
    }

    setDownloadSpeed('Pobieranie w przeglądarce');
    addUpdateLog('INFO: Pobieranie pliku instalatora zostało uruchomione w przeglądarce internetowej.');
    addUpdateLog(`INFO: Po zakończeniu pobierania pliku (${fileName}), uruchom go, aby dokończyć aktualizację.`);
    
    setUpdateStep('installing');
    await new Promise(r => setTimeout(r, 1000));
    setUpdateStep('success');
  };

  // Toast / notification state
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' | 'warning' } | null>(null);

  const restoreSetupFromBackup = (parsed: any) => {
    if (parsed) {
      const bSetup = parsed.setupData || {};
      const logo = bSetup.customLogo || parsed.customLogo || parsed.moto_customLogo;
      if (logo) {
        localStorage.setItem('moto_customLogo', logo);
        bSetup.customLogo = logo;
      }
      if (parsed.setupData || logo || bSetup.companyName) {
        localStorage.setItem('moto_setup_data', JSON.stringify(bSetup));
        localStorage.setItem('moto_permanent_company_data', JSON.stringify(bSetup));
        if (bSetup.companyName) localStorage.setItem('moto_companyName', bSetup.companyName);
        if (bSetup.nip) localStorage.setItem('moto_nip', bSetup.nip);
        if (bSetup.address) localStorage.setItem('moto_address', bSetup.address);
        if (bSetup.companyPhone) localStorage.setItem('moto_companyPhone', bSetup.companyPhone);
        if (bSetup.companyEmail) localStorage.setItem('moto_companyEmail', bSetup.companyEmail);
        if (bSetup.reqEmail) localStorage.setItem('moto_reqEmail', bSetup.reqEmail);
        setSetupData(prev => ({ ...prev, ...bSetup, customLogo: logo || prev.customLogo }));
      }
    }
  };

  // Initialize data on load
  useEffect(() => {
    // 1. Sprawdzanie i przywracanie danych firmy oraz logo z dysku w środowisku Electron (Desktop EXE)
    if (window.electronAPI?.getCompanyData) {
      window.electronAPI.getCompanyData().then(res => {
        if (res.success && (res.data || res.logo)) {
          const compData = res.data || {};
          const logoToUse = formatLogoSrc(res.logo || compData.customLogo || localStorage.getItem('moto_customLogo'));
          if (logoToUse) {
            localStorage.setItem('moto_customLogo', logoToUse);
            compData.customLogo = logoToUse;
          }
          if (compData.companyName) localStorage.setItem('moto_companyName', compData.companyName);
          if (compData.nip) localStorage.setItem('moto_nip', compData.nip);
          if (compData.address) localStorage.setItem('moto_address', compData.address);
          if (compData.companyPhone) localStorage.setItem('moto_companyPhone', compData.companyPhone);
          if (compData.companyEmail) localStorage.setItem('moto_companyEmail', compData.companyEmail);
          
          setSetupData(prev => {
            const updated = {
              ...prev,
              ...compData,
              customLogo: logoToUse || prev.customLogo,
              isCompleted: compData.isCompleted ?? true
            };
            localStorage.setItem('moto_setup_data', JSON.stringify(updated));
            localStorage.setItem('moto_permanent_company_data', JSON.stringify(updated));
            return updated;
          });
        }
      }).catch(err => console.warn('Błąd wczytywania danych firmy z dysku:', err));
    }

    const hasLocalVehicles = localStorage.getItem('workshop_vehicles');
    const hasLocalRepairs = localStorage.getItem('workshop_repairs');
    const hasLocalParts = localStorage.getItem('workshop_parts');
    const hasLocalBlacklist = localStorage.getItem('workshop_blacklist');
    const hasLocalCalendar = localStorage.getItem('workshop_calendar_events');

    const isCompletelyEmpty = !hasLocalVehicles && !hasLocalRepairs && !hasLocalParts && !hasLocalBlacklist && !hasLocalCalendar;

    if (isCompletelyEmpty) {
      if (window.electronAPI?.readAutoBackup) {
        // Środowisko Electron: automatyczne przywracanie z fizycznego pliku backupu w Dokumentach
        window.electronAPI.readAutoBackup().then(res => {
          if (res.success && res.data) {
            const parsed = res.data;
            restoreSetupFromBackup(parsed);
            const loadedVehicles = parsed.vehicles || INITIAL_VEHICLES;
            const loadedRepairs = parsed.repairs || INITIAL_REPAIRS;
            const loadedParts = parsed.parts || INITIAL_PARTS;
            const loadedBlacklist = parsed.blacklist || INITIAL_BLACKLIST;
            const loadedEvents = parsed.calendarEvents || INITIAL_CALENDAR_EVENTS;

            setVehicles(loadedVehicles);
            setRepairs(loadedRepairs);
            setParts(loadedParts);
            setBlacklist(loadedBlacklist);
            setCalendarEvents(loadedEvents);

            saveData('workshop_vehicles', loadedVehicles);
            saveData('workshop_repairs', loadedRepairs);
            saveData('workshop_parts', loadedParts);
            saveData('workshop_blacklist', loadedBlacklist);
            saveData('workshop_calendar_events', loadedEvents);
          } else {
            setVehicles(getSavedData<Vehicle[]>('workshop_vehicles', INITIAL_VEHICLES));
            setRepairs(getSavedData<Repair[]>('workshop_repairs', INITIAL_REPAIRS));
            setParts(getSavedData<Part[]>('workshop_parts', INITIAL_PARTS));
            setBlacklist(getSavedData<BlacklistEntry[]>('workshop_blacklist', INITIAL_BLACKLIST));
            setCalendarEvents(getSavedData<CalendarEvent[]>('workshop_calendar_events', INITIAL_CALENDAR_EVENTS));
          }
        }).catch(() => {
          setVehicles(getSavedData<Vehicle[]>('workshop_vehicles', INITIAL_VEHICLES));
          setRepairs(getSavedData<Repair[]>('workshop_repairs', INITIAL_REPAIRS));
          setParts(getSavedData<Part[]>('workshop_parts', INITIAL_PARTS));
          setBlacklist(getSavedData<BlacklistEntry[]>('workshop_blacklist', INITIAL_BLACKLIST));
          setCalendarEvents(getSavedData<CalendarEvent[]>('workshop_calendar_events', INITIAL_CALENDAR_EVENTS));
        });
      } else {
        // Pobieranie kopii zapasowej z serwera dla wersji Web
        fetch('/api/backup')
          .then(res => res.json())
          .then(result => {
            if (result.success && result.data) {
              const parsed = result.data;
              restoreSetupFromBackup(parsed);
              const loadedVehicles = parsed.vehicles || INITIAL_VEHICLES;
              const loadedRepairs = parsed.repairs || INITIAL_REPAIRS;
              const loadedParts = parsed.parts || INITIAL_PARTS;
              const loadedBlacklist = parsed.blacklist || INITIAL_BLACKLIST;
              const loadedEvents = parsed.calendarEvents || INITIAL_CALENDAR_EVENTS;

              setVehicles(loadedVehicles);
              setRepairs(loadedRepairs);
              setParts(loadedParts);
              setBlacklist(loadedBlacklist);
              setCalendarEvents(loadedEvents);

              saveData('workshop_vehicles', loadedVehicles);
              saveData('workshop_repairs', loadedRepairs);
              saveData('workshop_parts', loadedParts);
              saveData('workshop_blacklist', loadedBlacklist);
              saveData('workshop_calendar_events', loadedEvents);
            } else {
              setVehicles(getSavedData<Vehicle[]>('workshop_vehicles', INITIAL_VEHICLES));
              setRepairs(getSavedData<Repair[]>('workshop_repairs', INITIAL_REPAIRS));
              setParts(getSavedData<Part[]>('workshop_parts', INITIAL_PARTS));
              setBlacklist(getSavedData<BlacklistEntry[]>('workshop_blacklist', INITIAL_BLACKLIST));
              setCalendarEvents(getSavedData<CalendarEvent[]>('workshop_calendar_events', INITIAL_CALENDAR_EVENTS));
            }
          })
          .catch(() => {
            setVehicles(getSavedData<Vehicle[]>('workshop_vehicles', INITIAL_VEHICLES));
            setRepairs(getSavedData<Repair[]>('workshop_repairs', INITIAL_REPAIRS));
            setParts(getSavedData<Part[]>('workshop_parts', INITIAL_PARTS));
            setBlacklist(getSavedData<BlacklistEntry[]>('workshop_blacklist', INITIAL_BLACKLIST));
            setCalendarEvents(getSavedData<CalendarEvent[]>('workshop_calendar_events', INITIAL_CALENDAR_EVENTS));
          });
      }
    } else {
      // Normalne wczytanie z localStorage
      setVehicles(getSavedData<Vehicle[]>('workshop_vehicles', INITIAL_VEHICLES));
      setRepairs(getSavedData<Repair[]>('workshop_repairs', INITIAL_REPAIRS));
      setParts(getSavedData<Part[]>('workshop_parts', INITIAL_PARTS));
      setBlacklist(getSavedData<BlacklistEntry[]>('workshop_blacklist', INITIAL_BLACKLIST));
      setCalendarEvents(getSavedData<CalendarEvent[]>('workshop_calendar_events', INITIAL_CALENDAR_EVENTS));
    }
  }, []);

  // Save to LocalStorage helper
  const showToast = (message: string, type: 'success' | 'error' | 'warning' = 'success') => {
    setToast({ message, type });
    setTimeout(() => {
      setToast(null);
    }, 4000);
  };

  // State update & persist wrappers
  const updateVehicles = (newVehicles: Vehicle[]) => {
    if (isExpired) {
      showToast('Ochrona licencyjna: Twój 14-dniowy okres próbny wygasł. Aktywuj pełną wersję, aby odblokować zapis.', 'error');
      return;
    }
    setVehicles(newVehicles);
    saveData('workshop_vehicles', newVehicles);
  };

  const updateRepairs = (newRepairs: Repair[]) => {
    if (isExpired) {
      showToast('Ochrona licencyjna: Twój 14-dniowy okres próbny wygasł. Aktywuj pełną wersję, aby odblokować zapis.', 'error');
      return;
    }
    setRepairs(newRepairs);
    saveData('workshop_repairs', newRepairs);
  };

  const updateParts = (newParts: Part[]) => {
    if (isExpired) {
      showToast('Ochrona licencyjna: Twój 14-dniowy okres próbny wygasł. Aktywuj pełną wersję, aby odblokować zapis.', 'error');
      return;
    }
    setParts(newParts);
    saveData('workshop_parts', newParts);
  };

  const updateBlacklist = (newBlacklist: BlacklistEntry[]) => {
    if (isExpired) {
      showToast('Ochrona licencyjna: Twój 14-dniowy okres próbny wygasł. Aktywuj pełną wersję, aby odblokować zapis.', 'error');
      return;
    }
    setBlacklist(newBlacklist);
    saveData('workshop_blacklist', newBlacklist);
  };

  // 1. Automatyczna kopia zapasowa zapisywana w tle automatycznie co 5 minut bezpośrednio do pliku fizycznego (lub na serwer)
  const [lastAutoBackupTime, setLastAutoBackupTime] = useState<string | null>(() => 
    localStorage.getItem('workshop_last_auto_backup_time')
  );
  const [autoBackupStatus, setAutoBackupStatus] = useState<'idle' | 'saving' | 'success' | 'error'>('idle');
  const [backupPath, setBackupPath] = useState<string>('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (window.electronAPI) {
      window.electronAPI.getBackupPath().then(path => {
        setBackupPath(path);
      });
    }
  }, []);

  // Przechowujemy referencje do stanów, aby interwał 5-minutowy nie restartował się przy zmianach danych
  const stateRef = useRef({ vehicles, repairs, parts, blacklist, calendarEvents, setupData });
  useEffect(() => {
    stateRef.current = { vehicles, repairs, parts, blacklist, calendarEvents, setupData };
  }, [vehicles, repairs, parts, blacklist, calendarEvents, setupData]);

  const triggerBackup = React.useCallback(async () => {
    setAutoBackupStatus('saving');

    const backupData = {
      vehicles: stateRef.current.vehicles,
      repairs: stateRef.current.repairs,
      parts: stateRef.current.parts,
      blacklist: stateRef.current.blacklist,
      calendarEvents: stateRef.current.calendarEvents,
      setupData: stateRef.current.setupData || setupData,
      version: '1.0.0',
      exportedAt: new Date().toISOString(),
      isAutomatic: true
    };

    // Zawsze zapisujemy też na wszelki wypadek w LocalStorage przeglądarki
    localStorage.setItem('workshop_auto_backup', JSON.stringify(backupData));
    
    const now = new Date();
    const timeString = now.toLocaleTimeString('pl-PL', { hour: '2-digit', minute: '2-digit', second: '2-digit' });

    if (window.electronAPI) {
      // ŚRODOWISKO DESKTOP (ELECTRON) - Zapisujemy fizycznie do Dokumentów użytkownika w tle!
      try {
        const result = await window.electronAPI.saveBackup(backupData);
        if (result.success) {
          localStorage.setItem('workshop_last_auto_backup_time', timeString);
          setLastAutoBackupTime(timeString);
          setAutoBackupStatus('success');
          setTimeout(() => setAutoBackupStatus('idle'), 3000);
        } else {
          console.warn('Błąd fizycznego zapisu autozapisu w Dokumentach:', result.error);
          setAutoBackupStatus('error');
        }
      } catch (err) {
        console.error('Błąd wywołania Electron API przy autozapisie:', err);
        setAutoBackupStatus('error');
      }
    } else {
      // ŚRODOWISKO WEB (VITE/EXPRESS) - Zapisujemy na serwerze w tle (cichy)
      fetch('/api/backup', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(backupData)
      })
      .then(res => res.json())
      .then(result => {
        if (result.success) {
          localStorage.setItem('workshop_last_auto_backup_time', timeString);
          setLastAutoBackupTime(timeString);
          setAutoBackupStatus('success');
          setTimeout(() => setAutoBackupStatus('idle'), 3000);
        } else {
          console.warn('Błąd zapisu autozapisu na serwerze:', result.error);
          setAutoBackupStatus('error');
        }
      })
      .catch(err => {
        console.warn('Cichy błąd zapisu autozapisu na serwerze:', err);
        setAutoBackupStatus('error');
      });
    }
  }, []);

  // Konfiguracja interwału czasowego - dokładnie co 5 minut (300 000 ms)
  useEffect(() => {
    const interval = setInterval(() => {
      triggerBackup();
    }, 5 * 60 * 1000); // Dokładnie 5 minut

    // Pierwszy zapis zaraz po uruchomieniu programu dla natychmiastowego upewnienia się (po 10 sek.)
    const initialTimer = setTimeout(() => {
      triggerBackup();
    }, 10000);

    return () => {
      clearInterval(interval);
      clearTimeout(initialTimer);
    };
  }, [triggerBackup]);

  // Funkcja wysyłająca powiadomienie z terminarza przy zamykaniu programu
  const triggerOnCloseEmailDigest = async () => {
    const isDigestEnabled = localStorage.getItem('moto_calendar_email_enabled') !== 'false';
    const digestMode = localStorage.getItem('moto_calendar_digest_mode') || 'scheduled';

    if (!isDigestEnabled || digestMode !== 'on_close') return;

    const customEmail = localStorage.getItem('moto_calendar_custom_email');
    const targetEmail = (customEmail || setupData.companyEmail || setupData.reqEmail || localStorage.getItem('moto_companyEmail') || localStorage.getItem('moto_reqEmail') || 'kadwaolsztyn@gmail.com').trim();
    const currentEvents = stateRef.current.calendarEvents || calendarEvents || [];
    if (!targetEmail || !currentEvents || currentEvents.length === 0) return;

    const now = new Date();
    const currentHour = now.getHours();

    const tomorrowObj = new Date(now);
    tomorrowObj.setDate(tomorrowObj.getDate() + 1);

    const yearT = tomorrowObj.getFullYear();
    const monthT = String(tomorrowObj.getMonth() + 1).padStart(2, '0');
    const dayT = String(tomorrowObj.getDate()).padStart(2, '0');
    const tomorrowStr = `${yearT}-${monthT}-${dayT}`;

    const yearToday = now.getFullYear();
    const monthToday = String(now.getMonth() + 1).padStart(2, '0');
    const dayToday = String(now.getDate()).padStart(2, '0');
    const todayStr = `${yearToday}-${monthToday}-${dayToday}`;

    // Szukamy aktywnych (nieanulowanych) wydarzeń w terminarzu
    const activeEvents = currentEvents.filter(e => e.status !== 'Anulowane' && e.sendEmailReminder !== false);
    if (activeEvents.length === 0) {
      console.log(`[ON CLOSE EMAIL DIGEST] Brak aktywnych wydarzeń w terminarzu. Pomijam wysyłkę.`);
      return;
    }

    const digestCloseMinTime = localStorage.getItem('moto_calendar_digest_close_min_time') || localStorage.getItem('moto_calendar_close_min_time') || '12:00';
    const [minH, minM] = digestCloseMinTime.includes(':') 
      ? digestCloseMinTime.split(':').map(Number) 
      : [parseInt(digestCloseMinTime, 10) || 12, 0];
    const minTotalMinutes = (isNaN(minH) ? 12 : minH) * 60 + (isNaN(minM) ? 0 : minM);
    const currentTotalMinutes = currentHour * 60 + now.getMinutes();

    if (digestMode === 'on_close' && currentTotalMinutes < minTotalMinutes) {
      console.log(`[ON CLOSE EMAIL DIGEST] Program zamknięto przed wyznaczoną godziną min (${digestCloseMinTime}). Pomijam wysyłkę.`);
      return;
    }

    let targetDateStr = currentTotalMinutes >= minTotalMinutes ? tomorrowStr : todayStr;
    let targetEvents = activeEvents.filter(e => normalizeDateStr(e.date) === targetDateStr);

    if (targetEvents.length === 0) {
      const altStr = targetDateStr === tomorrowStr ? todayStr : tomorrowStr;
      const altEvents = activeEvents.filter(e => normalizeDateStr(e.date) === altStr);
      if (altEvents.length > 0) {
        targetDateStr = altStr;
        targetEvents = altEvents;
      } else {
        // Jeśli brak na dziś/jutro, wybieramy najbliższe nadchodzące wydarzenia od dzisiaj
        targetEvents = activeEvents
          .filter(e => normalizeDateStr(e.date) >= todayStr)
          .sort((a, b) => normalizeDateStr(a.date).localeCompare(normalizeDateStr(b.date)));
        if (targetEvents.length > 0) {
          targetDateStr = normalizeDateStr(targetEvents[0].date);
          targetEvents = targetEvents.filter(e => normalizeDateStr(e.date) === targetDateStr);
        }
      }
    }

    if (targetEvents.length === 0) {
      console.log(`[ON CLOSE EMAIL DIGEST] Brak nadchodzących wydarzeń w terminarzu od dnia ${todayStr}. Skipping.`);
      return;
    }

    targetEvents.sort((a, b) => (a.time || '08:00').localeCompare(b.time || '08:00'));

    const parts = targetDateStr.split('-');
    const formattedDatePL = parts.length === 3 ? `${parts[2]}.${parts[1]}.${parts[0]}` : targetDateStr;

    const subject = `Kalendarz wizyt na dzień ${formattedDatePL} - Moto Kartoteka`;

    const clientFields: Record<string, string> = {};
    targetEvents.forEach((evt, idx) => {
      const client = `${evt.clientName || 'Brak danych'}${evt.clientPhone ? ` (tel. ${evt.clientPhone})` : ''}`;
      const auto = `${evt.vehicleInfo || 'Brak danych'}${evt.licensePlate ? ` [${evt.licensePlate}]` : ''}`;
      const problem = evt.description 
        ? `${evt.title}${evt.title !== evt.description ? ` (${evt.description})` : ''}`
        : (evt.title || 'Brak opisu usterki');

      clientFields[`Wizyta nr ${idx + 1}`] = [
        `Godzina: ${evt.time || '08:00'}`,
        `Klient: ${client}`,
        `Pojazd: ${auto}`,
        `Opis/Usterka: ${problem}`
      ].join('\n');
    });

    const bodyLines = Object.entries(clientFields)
      .map(([key, val]) => `${key}:\n${val}`)
      .join('\n\n--------------------------------------------------\n\n');

    const useSmtp = localStorage.getItem('moto_use_smtp') === 'true';
    const smtpConfigRaw = localStorage.getItem('moto_smtp_config');
    let smtpConfig = null;
    if (useSmtp && smtpConfigRaw) {
      try { smtpConfig = JSON.parse(smtpConfigRaw); } catch (e) {}
    }

    try {
      console.log(`[ON CLOSE EMAIL DIGEST] Wysyłanie podsumowania terminarza (${targetEvents.length} wizyt na ${formattedDatePL}) na adres ${targetEmail}...`);
      const res = await sendUnifiedEmail({
        subject,
        body: bodyLines,
        clientFields,
        toEmail: targetEmail,
        smtpConfig
      });

      if (res.success) {
        localStorage.setItem(`moto_email_digest_sent_${targetDateStr}`, JSON.stringify({ sentAt: now.toISOString(), mode: 'on_close', provider: res.provider }));
        console.log(`[ON CLOSE EMAIL DIGEST] Pomyślnie wysłano raport z terminarza na ${targetDateStr} (${targetEvents.length} wizyt) via ${res.provider}`);
      } else {
        console.warn(`[ON CLOSE EMAIL DIGEST] Nie udało się wysłać e-maila:`, res.error);
      }
    } catch (err) {
      console.warn("Błąd wysyłania e-maila przy zamykaniu:", err);
    }
  };

  // Automatyczny zapis kopii zapasowej i wysyłka powiadomień przy zamykaniu programu (Electron & Browser)
  useEffect(() => {
    // Handling Electron desktop window close event via IPC
    if (typeof window !== 'undefined' && window.electronAPI?.onAppWillClose) {
      const unsubscribe = window.electronAPI.onAppWillClose(async () => {
        console.log('[ELECTRON RENDERER] Sygnał zamykania okna. Wykonywanie wysyłki przy wyjściu i autozapisu...');
        
        // Funkcja z wydłużonym limitem czasu (10 sekund), żeby wysyłka e-maila przez SMTP/API dokończyła się przed wyjściem
        const withTimeout = (promise: Promise<any>, ms: number) =>
          Promise.race([
            promise,
            new Promise(resolve => setTimeout(resolve, ms))
          ]);

        try {
          await withTimeout(triggerOnCloseEmailDigest(), 10000);
        } catch (err) {
          console.warn('[ELECTRON RENDERER] Błąd lub przekroczony czas wysyłki e-mail przy zamykaniu:', err);
        }

        try {
          const backupData = {
            vehicles: stateRef.current.vehicles,
            repairs: stateRef.current.repairs,
            parts: stateRef.current.parts,
            blacklist: stateRef.current.blacklist,
            calendarEvents: stateRef.current.calendarEvents,
            setupData: stateRef.current.setupData || setupData,
            version: '1.0.0',
            exportedAt: new Date().toISOString(),
            isAutomatic: true,
            onClose: true
          };
          localStorage.setItem('workshop_auto_backup', JSON.stringify(backupData));
          localStorage.setItem('workshop_last_close_backup', JSON.stringify(backupData));
          if (window.electronAPI?.saveBackup) {
            await withTimeout(window.electronAPI.saveBackup(backupData), 1500);
          }
        } catch (err) {
          console.warn('[ELECTRON RENDERER] Błąd podczas zapisu kopii przy zamykaniu:', err);
        } finally {
          if (window.electronAPI?.confirmClose) {
            window.electronAPI.confirmClose();
          }
        }
      });
      return () => unsubscribe();
    }

    // Standard browser beforeunload fallback
    const handleBeforeUnload = () => {
      triggerOnCloseEmailDigest();

      const backupData = {
        vehicles: stateRef.current.vehicles,
        repairs: stateRef.current.repairs,
        parts: stateRef.current.parts,
        blacklist: stateRef.current.blacklist,
        calendarEvents: stateRef.current.calendarEvents,
        version: '1.0.0',
        exportedAt: new Date().toISOString(),
        isAutomatic: true,
        onClose: true
      };

      localStorage.setItem('workshop_auto_backup', JSON.stringify(backupData));
      localStorage.setItem('workshop_last_close_backup', JSON.stringify(backupData));
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    window.addEventListener('pagehide', handleBeforeUnload);
    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
      window.removeEventListener('pagehide', handleBeforeUnload);
    };
  }, []);

  // ----------------------------------------------------
  // VEHICLE MUTATORS
  // ----------------------------------------------------
  const handleAddVehicle = (vehicleData: Omit<Vehicle, 'id'>) => {
    const newVehicle: Vehicle = {
      ...vehicleData,
      id: `v-${Date.now()}`,
      createdAt: vehicleData.createdAt || new Date().toISOString()
    };
    const updated = [newVehicle, ...vehicles];
    updateVehicles(updated);
    setSelectedVehicleId(newVehicle.id);
    showToast(`Pojazd ${newVehicle.brand} ${newVehicle.model} został pomyślnie zarejestrowany.`, 'success');
  };

  const handleDeleteVehicle = (id: string) => {
    // Delete vehicle
    const updatedVehicles = vehicles.filter(v => v.id !== id);
    updateVehicles(updatedVehicles);

    // Cascading delete: delete repairs associated with that vehicle
    const updatedRepairs = repairs.filter(r => r.vehicleId !== id);
    updateRepairs(updatedRepairs);

    showToast('Pojazd wraz z historią napraw został usunięty.', 'warning');
  };

  const handleUpdateVehicle = (updatedVehicle: Vehicle) => {
    const updated = vehicles.map(v => v.id === updatedVehicle.id ? updatedVehicle : v);
    updateVehicles(updated);
    showToast(`Dane pojazdu ${updatedVehicle.brand} ${updatedVehicle.model} zostały zaktualizowane.`, 'success');
  };

  // ----------------------------------------------------
  // REPAIR MUTATORS
  // ----------------------------------------------------
  const handleAddRepair = (repairData: Omit<Repair, 'id'>) => {
    let repairNum = repairData.repairNumber?.trim();
    if (!repairNum) {
      const now = repairData.createdAt ? new Date(repairData.createdAt) : new Date();
      const year2 = String(now.getFullYear()).slice(-2);
      const monthInt = now.getMonth() + 1;
      const prefix = `${year2}${monthInt}`;
      let maxSeq = 0;

      repairs.forEach(r => {
        if (!r.repairNumber) return;
        if (r.repairNumber.startsWith(prefix)) {
          const suf = r.repairNumber.slice(prefix.length);
          if (/^\d+$/.test(suf)) {
            const seq = parseInt(suf, 10);
            if (!isNaN(seq) && seq > maxSeq) maxSeq = seq;
          }
        }
      });

      const nextSeq = maxSeq + 1;
      const seqStr = nextSeq < 10 ? String(nextSeq).padStart(2, '0') : String(nextSeq);
      repairNum = `${prefix}${seqStr}`;
    }

    const newRepair: Repair = {
      ...repairData,
      repairNumber: repairNum,
      id: `r-${Date.now()}`
    };
    const updated = [newRepair, ...repairs];
    updateRepairs(updated);
    showToast(`Karta naprawy "${newRepair.title}" (${newRepair.repairNumber}) została zapisana.`, 'success');
  };

  const handleAddMultipleRepairs = (repairsData: Omit<Repair, 'id'>[]) => {
    if (!repairsData || repairsData.length === 0) return;
    if (repairsData.length === 1) {
      handleAddRepair(repairsData[0]);
      return;
    }

    const baseTime = Date.now();
    const newRepairs: Repair[] = [];
    let workingRepairs = [...repairs];

    repairsData.forEach((repairData, idx) => {
      let repairNum = repairData.repairNumber?.trim();
      if (!repairNum) {
        const now = repairData.createdAt ? new Date(repairData.createdAt) : new Date();
        const year2 = String(now.getFullYear()).slice(-2);
        const monthInt = now.getMonth() + 1;
        const prefix = `${year2}${monthInt}`;
        let maxSeq = 0;

        workingRepairs.forEach(r => {
          if (!r.repairNumber) return;
          if (r.repairNumber.startsWith(prefix)) {
            const suf = r.repairNumber.slice(prefix.length);
            if (/^\d+$/.test(suf)) {
              const seq = parseInt(suf, 10);
              if (!isNaN(seq) && seq > maxSeq) maxSeq = seq;
            }
          }
        });

        const nextSeq = maxSeq + 1;
        const seqStr = nextSeq < 10 ? String(nextSeq).padStart(2, '0') : String(nextSeq);
        repairNum = `${prefix}${seqStr}`;
      }

      const newRepair: Repair = {
        ...repairData,
        repairNumber: repairNum,
        id: `r-${baseTime}-${idx}-${Math.random().toString(36).substring(2, 6)}`
      };
      newRepairs.push(newRepair);
      workingRepairs = [newRepair, ...workingRepairs];
    });

    const updated = [...newRepairs, ...repairs];
    updateRepairs(updated);
    const numbersList = newRepairs.map(r => r.repairNumber).join(', ');
    showToast(`Zapisano ${newRepairs.length} karty napraw (${numbersList}).`, 'success');
  };

  const handleUpdateRepairStatus = (id: string, status: RepairStatus) => {
    const updated = repairs.map(r => {
      if (r.id === id) {
        return {
          ...r,
          status,
          completedAt: status === 'Zakończone' ? new Date().toISOString() : r.completedAt
        };
      }
      return r;
    });
    updateRepairs(updated);
    showToast(`Zmieniono status naprawy na: ${status}`, 'success');
  };

  const handleDeleteRepair = (id: string) => {
    const updated = repairs.filter(r => r.id !== id);
    updateRepairs(updated);
    showToast('Karta naprawy została usunięta.', 'warning');
  };

  const handleUpdateRepair = (updatedRepair: Repair): boolean => {
    const originalRepair = repairs.find(r => r.id === updatedRepair.id);
    if (!originalRepair) return false;

    // Reconciliation of parts inventory
    const originalParts = originalRepair.partsUsed || [];
    const updatedParts = updatedRepair.partsUsed || [];

    let currentPartsInventory = [...parts];

    // 1. Give back all original parts
    originalParts.forEach(origPart => {
      currentPartsInventory = currentPartsInventory.map(p => {
        if (p.id === origPart.partId) {
          return { ...p, quantity: p.quantity + origPart.quantity };
        }
        return p;
      });
    });

    // 2. Try to reserve all new parts
    let reservationSuccess = true;
    currentPartsInventory = currentPartsInventory.map(p => {
      const upPart = updatedParts.find(up => up.partId === p.id);
      if (upPart) {
        if (p.quantity >= upPart.quantity) {
          return { ...p, quantity: p.quantity - upPart.quantity };
        } else {
          reservationSuccess = false;
        }
      }
      return p;
    });

    if (!reservationSuccess) {
      alert("Błąd: Niektóre części nie są już dostępne w magazynie w podanej ilości!");
      return false;
    }

    // Save parts inventory
    updateParts(currentPartsInventory);

    // Save updated repair
    const updated = repairs.map(r => r.id === updatedRepair.id ? {
      ...updatedRepair,
      completedAt: updatedRepair.status === 'Zakończone' ? (originalRepair.completedAt || new Date().toISOString()) : undefined
    } : r);
    updateRepairs(updated);
    showToast(`Zaktualizowano kartę naprawy "${updatedRepair.title}".`, 'success');
    return true;
  };

  // ----------------------------------------------------
  // WAREHOUSE PART MUTATORS
  // ----------------------------------------------------
  const handleAddPart = (partData: Omit<Part, 'id'>) => {
    const newPart: Part = {
      ...partData,
      id: `p-${Date.now()}`
    };
    const updated = [newPart, ...parts];
    updateParts(updated);
    showToast(`Część "${newPart.name}" została dodana do magazynu na lokalizację: ${newPart.location}`, 'success');
  };

  const handleUpdatePart = (updatedPart: Part) => {
    const updated = parts.map(p => p.id === updatedPart.id ? updatedPart : p);
    updateParts(updated);
    showToast(`Dane części "${updatedPart.name}" zostały zaktualizowane.`, 'success');
  };

  const handleImportParts = (importedParts: Omit<Part, 'id'>[]) => {
    const newParts: Part[] = importedParts.map((p, index) => ({
      ...p,
      id: `p-${Date.now()}-${index}-${Math.random().toString(36).substring(2, 7)}`
    }));
    const updated = [...newParts, ...parts];
    updateParts(updated);
    showToast(`Pomyślnie zaimportowano ${newParts.length} pozycji do magazynu.`, 'success');
  };

  const handleUpdatePartQuantity = (id: string, newQuantity: number) => {
    const updated = parts.map(p => {
      if (p.id === id) {
        return { ...p, quantity: newQuantity };
      }
      return p;
    });
    updateParts(updated);
  };

  const handleDeletePart = (id: string) => {
    const updated = parts.filter(p => p.id !== id);
    updateParts(updated);
    showToast('Część została usunięta z magazynu.', 'warning');
  };

  // RESERVE/BOOK PART FROM WAREHOUSE ON REPAIR CREATION
  const handleReservePart = (partId: string, qtyToReserve: number): boolean => {
    let success = false;
    const updatedParts = parts.map(p => {
      if (p.id === partId) {
        if (p.quantity >= qtyToReserve) {
          success = true;
          return { ...p, quantity: p.quantity - qtyToReserve };
        }
      }
      return p;
    });

    if (success) {
      updateParts(updatedParts);
    }
    return success;
  };

  // ----------------------------------------------------
  // BLACKLIST MUTATORS
  // ----------------------------------------------------
  const handleAddBlacklist = (phoneNumber: string, description: string) => {
    const newEntry: BlacklistEntry = {
      id: `bl-${Date.now()}`,
      phoneNumber,
      description,
      createdAt: new Date().toISOString()
    };
    const updated = [newEntry, ...blacklist];
    updateBlacklist(updated);
    showToast('Numer został wpisany na czarną listę ostrzeżeń!', 'error');
  };

  const handleRemoveBlacklist = (id: string) => {
    const updated = blacklist.filter(entry => entry.id !== id);
    updateBlacklist(updated);
    showToast('Klient został zdjęty z czarnej listy.', 'success');
  };

  const handleUpdateBlacklist = (id: string, phoneNumber: string, description: string) => {
    const updated = blacklist.map(entry => {
      if (entry.id === id) {
        return {
          ...entry,
          phoneNumber,
          description
        };
      }
      return entry;
    });
    updateBlacklist(updated);
    showToast('Wpis na czarnej liście został zaktualizowany!', 'success');
  };

  // ----------------------------------------------------
  // CALENDAR MUTATORS
  // ----------------------------------------------------
  const updateCalendarEvents = (newEvents: CalendarEvent[]) => {
    if (isExpired) {
      showToast('Ochrona licencyjna: Twój 14-dniowy okres próbny wygasł. Aktywuj pełną wersję, aby odblokować zapis.', 'error');
      return;
    }
    setCalendarEvents(newEvents);
    saveData('workshop_calendar_events', newEvents);
  };

  const handleAddCalendarEvent = (eventData: Omit<CalendarEvent, 'id' | 'createdAt'>) => {
    const newEvent: CalendarEvent = {
      ...eventData,
      id: `ce-${Date.now()}`,
      createdAt: new Date().toISOString()
    };
    const updated = [newEvent, ...calendarEvents];
    updateCalendarEvents(updated);
  };

  const handleUpdateCalendarEvent = (updatedEvent: CalendarEvent) => {
    const updated = calendarEvents.map(evt => evt.id === updatedEvent.id ? updatedEvent : evt);
    updateCalendarEvents(updated);
  };

  const handleDeleteCalendarEvent = (id: string) => {
    const updated = calendarEvents.filter(evt => evt.id !== id);
    updateCalendarEvents(updated);
  };

  // ----------------------------------------------------
  // BACKUP & RESTORE UTILS (Durable Cloud / Save State feel)
  // ----------------------------------------------------
  const handleExportBackup = () => {
    const backupData = {
      vehicles,
      repairs,
      parts,
      blacklist,
      calendarEvents,
      version: '1.0.0',
      exportedAt: new Date().toISOString()
    };

    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(backupData, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute("href", dataStr);
    downloadAnchor.setAttribute("download", `warsztat_backup_${new Date().toISOString().slice(0,10)}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
    showToast('Wyeksportowano kopię bezpieczeństwa warsztatu!', 'success');
  };

  const handleImportBackup = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (isExpired) {
      showToast('Ochrona licencyjna: Twój 14-dniowy okres próbny wygasł. Aktywuj pełną wersję, aby odblokować przywracanie.', 'error');
      return;
    }
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const parsed = JSON.parse(event.target?.result as string);
        restoreSetupFromBackup(parsed);
        const hasValidData = parsed.vehicles || parsed.repairs || parsed.parts || parsed.blacklist || parsed.calendarEvents || parsed.setupData;
        if (hasValidData) {
          if (parsed.vehicles) updateVehicles(parsed.vehicles);
          if (parsed.repairs) updateRepairs(parsed.repairs);
          if (parsed.parts) updateParts(parsed.parts);
          if (parsed.blacklist) updateBlacklist(parsed.blacklist);
          if (parsed.calendarEvents) updateCalendarEvents(parsed.calendarEvents);
          showToast('Kopia bezpieczeństwa (pojazdy, naprawy, magazyn, czarna lista, kalendarz, dane firmy) została przywrócona pomyślnie!', 'success');
        } else {
          showToast('Błędny format pliku kopii zapasowej.', 'error');
        }
      } catch (err) {
        showToast('Nie udało się odczytać pliku backupu.', 'error');
      }
    };
    reader.readAsText(file);
  };

  const handleRestoreClick = async () => {
    if (isExpired) {
      showToast('Ochrona licencyjna: Twój okres próbny wygasł. Aktywuj pełną wersję, aby odblokować przywracanie.', 'error');
      return;
    }

    if (window.electronAPI) {
      try {
        const result = await window.electronAPI.selectAndReadBackup();
        if (result.canceled) {
          return; // Użytkownik zamknął okno bez wyboru
        }
        if (result.success && result.data) {
          const parsed = result.data;
          restoreSetupFromBackup(parsed);
          if (parsed.vehicles) updateVehicles(parsed.vehicles);
          if (parsed.repairs) updateRepairs(parsed.repairs);
          if (parsed.parts) updateParts(parsed.parts);
          if (parsed.blacklist) updateBlacklist(parsed.blacklist);
          if (parsed.calendarEvents) updateCalendarEvents(parsed.calendarEvents);
          showToast('Kopia bezpieczeństwa (pojazdy, naprawy, magazyn, czarna lista, kalendarz, dane firmy) została przywrócona pomyślnie!', 'success');
        } else {
          showToast(`Nie udało się odczytać pliku backupu: ${result.error || 'błąd pliku'}`, 'error');
        }
      } catch (err) {
        console.error('Błąd przywracania z pliku przez Electron API:', err);
        showToast('Nie udało się otworzyć okna wyboru w Dokumentach.', 'error');
      }
    } else {
      // W przeglądarce klikamy ukryty input
      fileInputRef.current?.click();
    }
  };

  const handleRestoreFromServer = () => {
    if (isExpired) {
      showToast('Ochrona licencyjna: Twój okres próbny wygasł. Aktywuj pełną wersję, aby odblokować przywracanie.', 'error');
      return;
    }
    if (window.confirm("Czy na pewno chcesz zastąpić bieżące dane danymi z ostatniej automatycznej kopii zapasowej na serwerze?")) {
      fetch('/api/backup')
        .then(res => res.json())
        .then(result => {
          if (result.success && result.data) {
            const parsed = result.data;
            restoreSetupFromBackup(parsed);
            if (parsed.vehicles) updateVehicles(parsed.vehicles);
            if (parsed.repairs) updateRepairs(parsed.repairs);
            if (parsed.parts) updateParts(parsed.parts);
            if (parsed.blacklist) updateBlacklist(parsed.blacklist);
            if (parsed.calendarEvents) updateCalendarEvents(parsed.calendarEvents);

            showToast('Pomyślnie wczytano fizyczną kopię zapasową (pojazdy, naprawy, magazyn, czarna lista, kalendarz) z serwera!', 'success');
          } else {
            showToast('Nie znaleziono pliku autozapisu na serwerze lub plik jest pusty.', 'error');
          }
        })
        .catch(err => {
          showToast('Nie udało się połączyć z serwerem kopii zapasowych.', 'error');
        });
    }
  };

  // Automated Daily Email Digest Scheduler
  useEffect(() => {
    const checkAndSendEmailDigest = async () => {
      // Check if email digest is enabled by user
      const isDigestEnabled = localStorage.getItem('moto_calendar_email_enabled') !== 'false';
      if (!isDigestEnabled) return;

      // Check moment selection: if 'on_close', do not send via scheduled timer
      const digestMode = localStorage.getItem('moto_calendar_digest_mode') || 'scheduled';
      if (digestMode === 'on_close') return;

      // Read configured send time (default "21:00")
      const digestTimeStr = localStorage.getItem('moto_calendar_digest_time') || localStorage.getItem('moto_calendar_digest_hour') || '21:00';
      const [targetH, targetM] = digestTimeStr.includes(':') 
        ? digestTimeStr.split(':').map(Number) 
        : [parseInt(digestTimeStr, 10) || 21, 0];

      const targetTotalMinutes = (isNaN(targetH) ? 21 : targetH) * 60 + (isNaN(targetM) ? 0 : targetM);

      const customEmail = localStorage.getItem('moto_calendar_custom_email');
      const targetEmail = (customEmail || setupData.companyEmail || setupData.reqEmail || localStorage.getItem('moto_companyEmail') || localStorage.getItem('moto_reqEmail') || 'kadwaolsztyn@gmail.com').trim();
      const currentEvents = stateRef.current.calendarEvents || calendarEvents;
      if (!targetEmail || !currentEvents || currentEvents.length === 0) return;

      const now = new Date();
      const currentTotalMinutes = now.getHours() * 60 + now.getMinutes();

      // Determine target date for digest:
      // If currentTotalMinutes >= targetTotalMinutes, target is TOMORROW.
      // If currentTotalMinutes < targetTotalMinutes, target is TODAY (checking if yesterday's email for today was missed and needs to be sent now).
      const isPastTargetTimeToday = currentTotalMinutes >= targetTotalMinutes;
      const targetDateObj = new Date(now);
      if (isPastTargetTimeToday) {
        targetDateObj.setDate(targetDateObj.getDate() + 1);
      }

      const year = targetDateObj.getFullYear();
      const month = String(targetDateObj.getMonth() + 1).padStart(2, '0');
      const day = String(targetDateObj.getDate()).padStart(2, '0');
      const targetDateStr = `${year}-${month}-${day}`;

      const storageKey = `moto_email_digest_sent_${targetDateStr}`;
      const alreadyProcessed = localStorage.getItem(storageKey);

      // Filter events for targetDateStr with normalized dates
      const targetEvents = currentEvents.filter(e => {
        const norm = normalizeDateStr(e.date);
        return norm === targetDateStr && e.sendEmailReminder !== false && e.status !== 'Anulowane';
      });

      // If already processed with a real sent digest, skip.
      // If marked 'skipped_empty' previously but user added new visits for that date, allow sending!
      if (alreadyProcessed && (alreadyProcessed !== 'skipped_empty' || targetEvents.length === 0)) {
        return;
      }

      // Rule: "jesli nie ma nic w terminarzu to nie wysyłasz wiadonosci"
      if (targetEvents.length === 0) {
        // Only mark skipped if we are past target time for this date
        if (isPastTargetTimeToday) {
          localStorage.setItem(storageKey, 'skipped_empty');
        }
        return;
      }

      // Sort by time
      targetEvents.sort((a, b) => (a.time || '08:00').localeCompare(b.time || '08:00'));

      const formattedDatePL = `${day}.${month}.${year}`;

      const subject = `Kalendarz na dzień ${formattedDatePL} - Moto Kartoteka`;

      const clientFields: Record<string, string> = {};
      targetEvents.forEach((evt, idx) => {
        const client = `${evt.clientName || 'Brak danych'}${evt.clientPhone ? ` (tel. ${evt.clientPhone})` : ''}`;
        const auto = `${evt.vehicleInfo || 'Brak danych'}${evt.licensePlate ? ` [${evt.licensePlate}]` : ''}`;
        const problem = evt.description 
          ? `${evt.title}${evt.title !== evt.description ? ` (${evt.description})` : ''}`
          : (evt.title || 'Brak opisu usterki');

        clientFields[`Klient nr ${idx + 1}`] = [
          `Godzina: ${evt.time || '08:00'}`,
          `Klient: ${client}`,
          `Auto: ${auto}`,
          `Problem: ${problem}`
        ].join('\n');
      });

      const bodyLines = Object.entries(clientFields)
        .map(([key, val]) => `${key}:\n${val}`)
        .join('\n\n--------------------------------------------------\n\n');

      try {
        const useSmtp = localStorage.getItem('moto_use_smtp') === 'true';
        const smtpConfigRaw = localStorage.getItem('moto_smtp_config');
        let smtpConfig = null;
        if (useSmtp && smtpConfigRaw) {
          try { smtpConfig = JSON.parse(smtpConfigRaw); } catch (e) {}
        }

        const sendResult = await sendUnifiedEmail({
          subject,
          body: bodyLines,
          clientFields,
          toEmail: targetEmail,
          smtpConfig
        });

        if (sendResult.success) {
          localStorage.setItem(storageKey, JSON.stringify({ sentAt: now.toISOString(), mode: 'scheduled', provider: sendResult.provider }));
          showToast(`📧 Pomyślnie wysłano zbiorcze przypomnienie e-mail na dzień ${formattedDatePL} (${targetEvents.length} wizyt) na adres ${targetEmail}!`, 'success');
          console.log(`[EMAIL DIGEST] Report sent for ${targetDateStr} to ${targetEmail} via ${sendResult.provider}`);
        } else {
          console.warn(`[EMAIL DIGEST] Could not send email digest:`, sendResult.error);
        }
      } catch (err) {
        console.error("Błąd podczas wysyłania zbiorczego przypomnienia e-mail:", err);
      }
    };

    checkAndSendEmailDigest();
    const interval = setInterval(checkAndSendEmailDigest, 30 * 1000);
    return () => clearInterval(interval);
  }, [calendarEvents, setupData.reqEmail, setupData.companyEmail]);

  // Helpers to switch item selection easily from dashboard or global search click
  const handleSelectVehicleFromDashboard = useCallback((id: string) => {
    setSelectedVehicleId(id);
  }, []);

  const handleSelectRepairFromDashboard = useCallback((id: string) => {
    setSelectedRepairId(id);
  }, []);

  const handleSelectPartFromDashboard = useCallback((id: string) => {
    setSelectedPartId(id);
  }, []);

  if (!setupData.isCompleted) {
    return <LandingScreen onComplete={handleSetupComplete} />;
  }

  return (
    <div id="app-root-shell" className="min-h-screen bg-slate-950 flex flex-col text-slate-100 selection:bg-amber-700 selection:text-white">
      
      {/* 0. AUTO-HIDING SYSTEM WINDOW CONTROL TITLEBAR MATCHING PROGRAM COLOR */}
      <div className="no-print">
        {/* Subtle top edge trigger zone (3px thin zone at absolute top edge) */}
        <div 
          className="fixed top-0 left-0 right-0 h-[3px] z-50 pointer-events-auto"
          onMouseEnter={handleTitlebarTriggerMouseEnter}
          onMouseLeave={handleTitlebarTriggerMouseLeave}
        />

        {/* Sliding Titlebar - Hidden by default, slides down smoothly when intentionally hovered */}
        <div 
          onMouseEnter={handleTitlebarContentMouseEnter}
          onMouseLeave={handleTitlebarTriggerMouseLeave}
          className={`fixed top-0 left-0 right-0 z-50 bg-slate-950 border-b border-slate-800 select-none flex items-center justify-between text-xs text-slate-300 font-sans tracking-wide px-3 py-1.5 shadow-2xl transition-all duration-300 ${
            isTitlebarVisible 
              ? 'translate-y-0 opacity-100 pointer-events-auto' 
              : '-translate-y-full opacity-0 pointer-events-none'
          }`}
          style={{ WebkitAppRegion: 'drag' as any }}
        >
          {/* Title / App Brand */}
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-amber-500 shadow-xs shadow-amber-500/50 animate-pulse" />
            <span className="font-mono text-[11px] font-bold text-slate-200 tracking-wider flex items-center gap-1.5">
              <span className="text-amber-500 font-black">MOTO-KARTOTEKA PRO</span>
              <span className="text-slate-500 text-[10px] hidden sm:inline">| Zarządzanie Warsztatem</span>
            </span>
          </div>

          {/* Window Action Controls (Minimalizacja, Zwiększanie/Zmniejszanie, Zamknięcie) */}
          <div className="flex items-center gap-1" style={{ WebkitAppRegion: 'no-drag' as any, pointerEvents: 'auto' }}>
            {/* Minimalizacja */}
            <button
              type="button"
              onClick={() => {
                if (window.electronAPI?.minimize) {
                  window.electronAPI.minimize();
                } else {
                  showToast('Minimalizacja okna działa w zainstalowanej aplikacji systemowej (.exe).', 'warning');
                }
              }}
              className="p-1 sm:px-2.5 sm:py-1 rounded-md hover:bg-slate-800 text-slate-400 hover:text-white transition-colors flex items-center gap-1 text-[11px] font-semibold cursor-pointer border border-transparent hover:border-slate-700"
              title="Minimalizuj okno"
            >
              <Minus className="w-3.5 h-3.5" />
              <span className="hidden md:inline text-[10px]">Minimalizuj</span>
            </button>

            {/* Zwiększanie / Zmniejszanie (Pełny ekran) */}
            <button
              type="button"
              onClick={() => {
                if (window.electronAPI?.maximize) {
                  window.electronAPI.maximize();
                } else {
                  if (!document.fullscreenElement) {
                    document.documentElement.requestFullscreen().catch(() => {});
                  } else {
                    document.exitFullscreen().catch(() => {});
                  }
                }
              }}
              className="p-1 sm:px-2.5 sm:py-1 rounded-md hover:bg-slate-800 text-slate-400 hover:text-white transition-colors flex items-center gap-1 text-[11px] font-semibold cursor-pointer border border-transparent hover:border-slate-700"
              title="Maksymalizuj / Przywróć okno"
            >
              <Square className="w-3 h-3" />
              <span className="hidden md:inline text-[10px]">Maksymalizuj</span>
            </button>

            {/* Zamknięcie (Przycisk Zamknij z pojedynczą ikoną X) */}
            <button
              type="button"
              onClick={() => {
                if (window.electronAPI?.close) {
                  window.electronAPI.close();
                } else {
                  if (confirm('Czy na pewno chcesz zamknąć program Moto-Kartoteka PRO?')) {
                    window.close();
                  }
                }
              }}
              className="p-1 sm:px-2.5 sm:py-1 rounded-md bg-red-600/20 text-red-400 hover:bg-red-600 hover:text-white border border-red-500/30 hover:border-red-600 font-bold transition-all flex items-center gap-1.5 text-[11px] cursor-pointer shadow-xs ml-1.5 group/close"
              title="Zamknij program"
            >
              <X className="w-3.5 h-3.5 text-red-400 group-hover/close:text-white stroke-[2.5]" />
              <span className="text-[10px] font-semibold">Zamknij</span>
            </button>
          </div>
        </div>
      </div>

      {/* TOP LOCKED NAVIGATION & TOOLBAR WRAPPER */}
      <div className="sticky top-0 z-40 bg-slate-950 no-print shadow-md">
        {/* 1. TOP UTILITY HEADER / NAVIGATION BAR */}
        <header className="bg-slate-950 border-b border-slate-850 text-white">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2 flex flex-col md:flex-row md:items-center md:justify-between gap-2 md:gap-3">
            
            {/* Brand Logo & Name */}
            <div className="flex items-center gap-2 shrink-0 min-w-0">
              <Logo size={36} className="shrink-0 sm:w-[42px] sm:h-[42px]" />
              <div className="min-w-0">
                <div className="text-[7px] sm:text-[8px] font-bold tracking-[0.25em] text-slate-450 uppercase leading-none mb-0.5 flex items-center gap-1 font-mono">
                  <span className="text-slate-400">DYNAMIC</span>
                  <span className="text-amber-500">SOLUTIONS</span>
                </div>
                <h1 className="text-sm xs:text-base sm:text-lg md:text-xl font-black font-sans tracking-tight text-white flex items-center gap-0.5 leading-none whitespace-nowrap shrink-0">
                  <span className="text-slate-100">MOTO</span>
                  <span className="text-amber-500 font-black">-KARTOTEKA</span>
                  <span className="text-[9px] font-mono bg-slate-800 border border-slate-700 text-slate-300 px-1 py-0.5 sm:px-1.5 sm:py-0.5 rounded font-bold tracking-wider ml-1 sm:ml-1.5">
                    PRO {appVersion}
                  </span>
                </h1>
                <p className="text-[9px] sm:text-[10px] text-slate-400 font-medium mt-0.5 leading-tight">
                  Zintegrowany System Zarządzania Warsztatem i Magazynem
                </p>
              </div>
            </div>

            {/* Action Tools & Backups */}
            <div className="flex flex-wrap items-center gap-1.5 md:gap-2 self-start md:self-auto min-w-0">
              
              {/* Compact Backup Engine */}
              <div className="flex items-center gap-1 bg-slate-900 border border-slate-800 p-0.5 sm:p-1 rounded-lg text-xs shrink-0">
                <button
                  id="btn-export-backup"
                  onClick={handleExportBackup}
                  className="flex items-center gap-1 px-1.5 py-1 hover:bg-slate-800 text-slate-300 hover:text-white rounded transition-all cursor-pointer font-semibold text-[10px] sm:text-[11px]"
                  title="Pobierz plik kopii zapasowej warsztatu (.json)"
                >
                  <Download className="w-3 h-3 text-amber-500 sm:w-3.5 sm:h-3.5" />
                  <span>Kopia</span>
                </button>
                
                <div className="h-3 w-px bg-slate-800" />
                
                <button
                  onClick={handleRestoreClick}
                  className="flex items-center gap-1 px-1.5 py-1 hover:bg-slate-800 text-slate-300 hover:text-white rounded transition-all cursor-pointer font-semibold text-[10px] sm:text-[11px] border-0 bg-transparent"
                  title={backupPath ? `Wczytaj plik kopii zapasowej z folderu: ${backupPath}` : "Przywróć dane z pliku kopii zapasowej (.json)"}
                >
                  <Upload className="w-3 h-3 text-emerald-400 sm:w-3.5 sm:h-3.5" />
                  <span>Przywróć</span>
                </button>
                
                {/* Ukryty input dla standardowej przeglądarki */}
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".json"
                  onChange={handleImportBackup}
                  className="hidden"
                />

                {/* Serwer - tylko jako pomocniczy fallback dla przeglądarki */}
                {!window.electronAPI && (
                  <>
                    <div className="h-3 w-px bg-slate-800" />
                    <button
                      onClick={handleRestoreFromServer}
                      className="flex items-center gap-1 px-1.5 py-1 hover:bg-slate-800 text-slate-400 hover:text-white rounded transition-all cursor-pointer text-[10px]"
                      title="Wczytaj ostatnią automatyczną kopię z serwera"
                    >
                      <Database className="w-3 h-3 text-amber-600" />
                      <span>Serwer</span>
                    </button>
                  </>
                )}

                <div className="h-3 w-px bg-slate-800" />

                {/* Status Autozapisu */}
                <div 
                  className="flex items-center gap-1 px-1 py-1 text-[10px] text-slate-400 bg-slate-950/40 rounded cursor-help font-mono"
                  title={backupPath ? `Kopia jest zapisywana automatycznie co 5 minut bezpośrednio do folderu: ${backupPath}` : "Kopia jest zapisywana automatycznie w pamięci podręcznej i na serwerze"}
                >
                  <span className="relative flex h-1.5 w-1.5">
                    {autoBackupStatus === 'saving' ? (
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75"></span>
                    ) : autoBackupStatus === 'error' ? (
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                    ) : (
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                    )}
                    <span className={`relative inline-flex rounded-full h-1.5 w-1.5 ${
                      autoBackupStatus === 'saving' ? 'bg-amber-500' :
                      autoBackupStatus === 'error' ? 'bg-red-500' : 'bg-emerald-500'
                    }`}></span>
                  </span>
                  <span>
                    {autoBackupStatus === 'saving' ? 'Zapis...' :
                     autoBackupStatus === 'error' ? 'Błąd' :
                     lastAutoBackupTime ? lastAutoBackupTime : 'Auto'}
                  </span>
                </div>

              </div>

              {/* License & Company Info settings button */}
              <button
                id="btn-licencja-reopen"
                onClick={() => {
                  setIsLogoutConfirmOpen(true);
                }}
                className={`flex items-center gap-1 px-1.5 sm:px-2 py-1 hover:bg-slate-800 text-slate-200 hover:text-white bg-slate-900 border ${isExpired && setupData.tier === 'demo' ? 'border-red-500/40 bg-red-950/20' : 'border-slate-800'} rounded-lg text-xs font-semibold transition-all cursor-pointer animate-fade-in shrink-0 text-[10px] sm:text-xs`}
                title="Kliknij, aby zmienić dane firmy lub klucz licencyjny"
              >
                <Building2 className={`w-3 h-3 sm:w-3.5 sm:h-3.5 ${isExpired && setupData.tier === 'demo' ? 'text-red-500' : 'text-amber-500'}`} />
                <span><span className="hidden sm:inline">Licencja: </span>{setupData.tier === 'professional' ? 'PRO' : 'DEMO'}</span>
                {setupData.tier === 'demo' && (
                  <span className={`px-1 py-0.5 rounded text-[9px] font-mono font-black tracking-wider ml-1 ${isExpired ? 'bg-red-500/20 text-red-400 border border-red-500/40' : 'bg-amber-500/20 text-amber-400 border border-amber-500/30'}`}>
                    {isExpired ? 'ZABLOKOWANA' : `${trialStatus.daysLeft}d`}
                  </span>
                )}
              </button>

              {/* FoxFlash Style Software Update Manager Button */}
              <button
                id="btn-app-update-trigger"
                onClick={checkProgramUpdate}
                className={`flex items-center gap-1 px-1.5 sm:px-2 py-1 bg-slate-900 hover:bg-slate-800 ${autoUpdateNotice ? 'text-amber-400 border-amber-500/50' : 'text-amber-500 border-slate-800'} hover:text-amber-400 border hover:border-amber-500/30 rounded-lg text-xs font-semibold transition-all cursor-pointer animate-fade-in shadow-xs group shrink-0 text-[10px] sm:text-xs`}
                title={autoUpdateNotice ? `Dostępna nowa wersja v${autoUpdateNotice.version} — kliknij, aby zaktualizować` : 'Sprawdź dostępność nowej wersji programu'}
              >
                <Cpu className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-amber-500 group-hover:scale-110 transition-transform duration-300" />
                <span>Aktualizacja</span>
                {autoUpdateNotice ? (
                  <span className="flex items-center gap-1 px-1 py-0.5 rounded bg-amber-500/20 text-amber-300 text-[9px] font-black">
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-ping" />
                    NOWA
                  </span>
                ) : (
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500/70" />
                )}
              </button>

              {/* Feedback / Suggestions & Help Desk Button */}
              <button
                id="btn-feedback-trigger"
                onClick={() => setIsFeedbackModalOpen(true)}
                className="flex items-center gap-1 px-1.5 sm:px-2 py-1 bg-slate-900 hover:bg-slate-800 text-slate-200 hover:text-white border border-slate-800 hover:border-amber-500/30 rounded-lg text-xs font-semibold transition-all cursor-pointer animate-fade-in shadow-xs group shrink-0 text-[10px] sm:text-xs"
                title="Zgłoś błąd, sugestię lub poproś o pomoc"
              >
                <MessageSquare className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-amber-500 group-hover:scale-110 transition-transform duration-300" />
                <span>Zgłoś</span>
              </button>

              {/* Current local time display */}
              <ClockDisplay />

              {/* Konfiguracja kafelków/zakładek */}
              <button
                id="btn-tab-settings-trigger"
                onClick={() => setIsTabSettingsOpen(true)}
                className="flex items-center justify-center p-2 bg-slate-900 hover:bg-slate-800 text-slate-200 hover:text-white border border-slate-800 hover:border-amber-500/30 rounded-lg transition-all cursor-pointer animate-fade-in shadow-xs group shrink-0"
                title="Skonfiguruj widoczność kafelków na głównej belce"
              >
                <Settings className="w-4 h-4 text-amber-500 group-hover:rotate-45 transition-transform duration-300" />
              </button>

            </div>

          </div>
        </header>

        {/* 1.5. AUTOMATIC UPDATE NOTIFICATION BANNER */}
        {autoUpdateNotice && (
          <div className="bg-gradient-to-r from-amber-600 via-amber-500 to-amber-600 text-slate-950 px-4 py-2 flex items-center justify-between shadow-lg text-xs font-bold animate-fade-in border-b border-amber-400">
            <div className="flex items-center gap-2 max-w-3xl">
              <RefreshCw className="w-4 h-4 animate-spin shrink-0 text-slate-950" />
              <span>
                Wykryto nową wersję Moto-Kartoteka <span className="underline font-mono">v{autoUpdateNotice.version}</span>! Twoja aktualna wersja to <span className="font-mono">{appVersion}</span>.
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                onClick={checkProgramUpdate}
                className="bg-slate-950 hover:bg-slate-900 text-amber-400 hover:text-amber-300 px-3 py-1 rounded-lg font-black transition-all cursor-pointer shadow-sm text-xs uppercase tracking-wider"
              >
                Pobierz i Zaktualizuj
              </button>
              <button
                onClick={() => setAutoUpdateNotice(null)}
                className="text-slate-950 hover:bg-amber-600/50 rounded p-1 transition-all cursor-pointer"
                title="Ukryj powiadomienie"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* 2. SUB-BAR: MAIN TABS SELECTOR */}
        <nav className="bg-slate-900 border-b border-slate-800 shadow-sm">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex space-x-2 py-3.5 overflow-x-auto">
              
              {visibleTabs.pulpit && (
                <button
                  id="tab-pulpit-trigger"
                  onClick={() => setActiveTab('pulpit')}
                  className={`px-5 py-3 rounded-xl text-sm font-black tracking-tight transition-all flex items-center gap-2 shrink-0 cursor-pointer border ${
                    activeTab === 'pulpit'
                      ? 'bg-amber-700 text-white border-amber-800/80 shadow-md'
                      : 'bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700 hover:text-white shadow-xs'
                  }`}
                >
                  <Database className="w-4.5 h-4.5" />
                  Pulpit (Statystyki)
                </button>
              )}

              {visibleTabs.pojazdy && (
                <button
                  id="tab-pojazdy-trigger"
                  onClick={() => setActiveTab('pojazdy')}
                  className={`px-5 py-3 rounded-xl text-sm font-black tracking-tight transition-all flex items-center gap-2 shrink-0 cursor-pointer border ${
                    activeTab === 'pojazdy'
                      ? 'bg-amber-700 text-white border-amber-800/80 shadow-md'
                      : 'bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700 hover:text-white shadow-xs'
                  }`}
                >
                  <Car className="w-4.5 h-4.5" />
                  Pojazdy i Naprawy
                </button>
              )}

              {visibleTabs.naprawy && (
                <button
                  id="tab-naprawy-trigger"
                  onClick={() => {
                    setActiveTab('naprawy');
                    setSelectedVehicleId(undefined);
                    setSelectedRepairId(undefined);
                  }}
                  className={`px-5 py-3 rounded-xl text-sm font-black tracking-tight transition-all flex items-center gap-2 shrink-0 cursor-pointer border ${
                    activeTab === 'naprawy'
                      ? 'bg-amber-700 text-white border-amber-800/80 shadow-md'
                      : 'bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700 hover:text-white shadow-xs'
                  }`}
                >
                  <Wrench className="w-4.5 h-4.5" />
                  Naprawy
                </button>
              )}

              {visibleTabs.magazyn && (
                <button
                  id="tab-magazyn-trigger"
                  onClick={() => setActiveTab('magazyn')}
                  className={`px-5 py-3 rounded-xl text-sm font-black tracking-tight transition-all flex items-center gap-2 shrink-0 cursor-pointer border ${
                    activeTab === 'magazyn'
                      ? 'bg-amber-700 text-white border-amber-800/80 shadow-md'
                      : 'bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700 hover:text-white shadow-xs'
                  }`}
                >
                  <Package className="w-4.5 h-4.5" />
                  Magazyn Części
                </button>
              )}

              {visibleTabs.czarna_lista && (
                <button
                  id="tab-blacklist-trigger"
                  onClick={() => setActiveTab('czarna_lista')}
                  className={`px-5 py-3 rounded-xl text-sm font-black tracking-tight transition-all flex items-center gap-2 shrink-0 cursor-pointer border ${
                    activeTab === 'czarna_lista'
                      ? 'bg-amber-700 text-white border-amber-800/80 shadow-md'
                      : 'bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700 hover:text-white shadow-xs'
                  }`}
                >
                  <ShieldAlert className="w-4.5 h-4.5" />
                  Czarna Lista Klientów
                </button>
              )}

              {visibleTabs.kalendarz && (
                <button
                  id="tab-calendar-trigger"
                  onClick={() => setActiveTab('kalendarz')}
                  className={`px-5 py-3 rounded-xl text-sm font-black tracking-tight transition-all flex items-center gap-2 shrink-0 cursor-pointer border ${
                    activeTab === 'kalendarz'
                      ? 'bg-amber-700 text-white border-amber-800/80 shadow-md'
                      : 'bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700 hover:text-white shadow-xs'
                  }`}
                >
                  <Calendar className="w-4.5 h-4.5" />
                  Terminarz i Wizyty
                </button>
              )}

            </div>
          </div>
        </nav>
      </div>

      {/* 3. TOAST CONTAINER (Floating alert notifications) */}
      {toast && (
        <div className="fixed bottom-6 right-6 z-50 animate-bounce-in max-w-sm">
          <div className={`p-4 rounded-xl border flex gap-3 shadow-xl ${
            toast.type === 'success'
              ? 'bg-emerald-950 border-emerald-800 text-emerald-100'
              : toast.type === 'error'
              ? 'bg-red-950 border-red-800 text-red-100'
              : 'bg-amber-950 border-amber-800 text-amber-100'
          }`}>
            {toast.type === 'success' && <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />}
            {toast.type === 'error' && <ShieldAlert className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />}
            {toast.type === 'warning' && <AlertCircle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />}
            <div>
              <p className="text-xs font-bold font-sans">
                {toast.type === 'success' ? 'Sukces' : toast.type === 'error' ? 'Ostrzeżenie' : 'Informacja'}
              </p>
              <p className="text-xs text-slate-300 font-medium mt-0.5 leading-relaxed">{toast.message}</p>
            </div>
          </div>
        </div>
      )}

      {/* Expiry Banner */}
      {isExpired && (
        <div className="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 mt-6 animate-fade-in">
          <div className="bg-red-950/90 border-2 border-red-800 p-5 rounded-2xl flex flex-col md:flex-row items-center justify-between gap-4 shadow-xl">
            <div className="flex items-center gap-3">
              <ShieldAlert className="w-8 h-8 text-red-500 shrink-0 animate-pulse" />
              <div>
                <h4 className="text-white font-extrabold text-sm sm:text-base font-sans">MOTO-KARTOTEKA: 14-dniowy bezpłatny okres próbny wygasł</h4>
                <p className="text-red-200 text-xs mt-0.5 font-medium leading-relaxed font-sans">
                  Ochrona licencyjna zablokowała możliwość modyfikowania danych na tym komputerze. Wszystkie przyciski zatwierdzania i operacje zapisu zostały wyłączone.
                  Aby przywrócić pełną funkcjonalność, przejdź do Panelu Aktywacyjnego i aktywuj wersję Profesjonalną poprawnym kluczem licencyjnym.
                </p>
              </div>
            </div>
            <button
              onClick={() => {
                setSetupData(prev => ({ ...prev, isCompleted: false }));
              }}
              className="px-5 py-2.5 bg-amber-700 hover:bg-amber-600 text-white font-bold text-xs rounded-xl shadow-sm cursor-pointer border border-amber-800 hover:scale-[1.02] transition-all shrink-0"
            >
              Aktywuj Wersję Profesjonalną
            </button>
          </div>
        </div>
      )}

      {/* 4. MAIN CONTAINER FRAME */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        
        {activeTab === 'pulpit' && (
          <DashboardTab
            vehicles={vehicles}
            repairs={repairs}
            parts={parts}
            blacklist={blacklist}
            calendarEvents={calendarEvents}
            onSelectVehicle={handleSelectVehicleFromDashboard}
            onSelectRepair={handleSelectRepairFromDashboard}
            onSelectPart={handleSelectPartFromDashboard}
            onSwitchTab={(tab, eventId) => {
              if (tab === 'kalendarz' && eventId) {
                setSelectedCalendarEventId(eventId);
              } else if (tab === 'kalendarz') {
                setSelectedCalendarEventId('');
              }
              setActiveTab(tab);
            }}
          />
        )}

        {activeTab === 'pojazdy' && (
          <RepairsTab
            vehicles={vehicles}
            repairs={repairs}
            parts={parts}
            blacklist={blacklist}
            onAddVehicle={handleAddVehicle}
            onUpdateVehicle={handleUpdateVehicle}
            onDeleteVehicle={handleDeleteVehicle}
            onAddRepair={handleAddRepair}
            onUpdateRepair={handleUpdateRepair}
            onUpdateRepairStatus={handleUpdateRepairStatus}
            onDeleteRepair={handleDeleteRepair}
            onReservePart={handleReservePart}
            isExpired={isExpired}
            selectedVehicleId={selectedVehicleId}
            onSelectVehicle={handleSelectVehicleFromDashboard}
            setupData={setupData}
          />
        )}

        {activeTab === 'naprawy' && (
          <RepairsListTab
            vehicles={vehicles}
            repairs={repairs}
            onAddRepair={handleAddRepair}
            onAddRepairs={handleAddMultipleRepairs}
            onUpdateRepair={handleUpdateRepair}
            onUpdateRepairStatus={handleUpdateRepairStatus}
            onDeleteRepair={handleDeleteRepair}
            onSelectVehicle={handleSelectVehicleFromDashboard}
            selectedRepairId={selectedRepairId}
            selectedVehicleId={selectedVehicleId}
            onSelectRepair={handleSelectRepairFromDashboard}
            onSwitchTab={(tab) => {
              setActiveTab(tab);
            }}
            isExpired={isExpired}
            setupData={setupData}
          />
        )}

        {activeTab === 'magazyn' && (
          <WarehouseTab
            parts={parts}
            onAddPart={handleAddPart}
            onUpdatePart={handleUpdatePart}
            onImportParts={handleImportParts}
            onUpdatePartQuantity={handleUpdatePartQuantity}
            onDeletePart={handleDeletePart}
            selectedPartId={selectedPartId}
            onSelectPart={handleSelectPartFromDashboard}
            isExpired={isExpired}
          />
        )}

        {activeTab === 'czarna_lista' && (
          <BlacklistTab
            blacklist={blacklist}
            onAddBlacklist={handleAddBlacklist}
            onRemoveBlacklist={handleRemoveBlacklist}
            onUpdateBlacklist={handleUpdateBlacklist}
            isExpired={isExpired}
          />
        )}

        {activeTab === 'kalendarz' && (
          <CalendarTab
            events={calendarEvents}
            vehicles={vehicles}
            blacklist={blacklist}
            userEmail={setupData.reqEmail || localStorage.getItem('moto_reqEmail') || 'kadwaolsztyn@gmail.com'}
            selectedEventId={selectedCalendarEventId}
            onClearSelectedEventId={() => setSelectedCalendarEventId('')}
            onAddEvent={handleAddCalendarEvent}
            onUpdateEvent={handleUpdateCalendarEvent}
            onDeleteEvent={handleDeleteCalendarEvent}
            isExpired={isExpired}
          />
        )}

      </main>

      {/* APPLICATION UPDATE MANAGER MODAL */}
      {isUpdateModalOpen && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 z-50 animate-fade-in font-sans text-neutral-300">
          <div className="bg-neutral-950 border border-neutral-800 rounded-2xl w-full max-w-lg overflow-hidden shadow-2xl flex flex-col max-h-[90vh]">
            
            {/* Header */}
            <div className="px-5 py-4 border-b border-neutral-800 flex items-center justify-between bg-neutral-900">
              <div className="flex items-center gap-2">
                <RefreshCw className="w-4 h-4 text-amber-500 animate-spin animate-duration-3000" />
                <span className="font-bold text-white tracking-tight text-sm">Aktualizacja systemu</span>
              </div>
            </div>

            {/* Modal Content */}
            <div className="p-5 space-y-4 flex-1 overflow-y-auto">
              
              {/* Version Status Summary */}
              {updateStep !== 'checking' && (
                <div className="flex items-center justify-between p-4 bg-neutral-900/60 rounded-xl border border-neutral-800 text-xs">
                  <div>
                    <p className="text-neutral-500 font-medium">Zainstalowana wersja</p>
                    <p className="text-sm font-bold text-neutral-300 mt-0.5">PRO {appVersion}</p>
                  </div>
                  <div className="text-amber-500 font-bold text-sm">→</div>
                  <div className="text-right">
                    <p className="text-neutral-500 font-medium">Dostępna wersja</p>
                    <p className="text-sm font-bold text-amber-500 mt-0.5">{latestVer || 'Sprawdzanie...'}</p>
                  </div>
                </div>
              )}

              {/* Checking State */}
              {updateStep === 'checking' && (
                <div className="py-12 flex flex-col items-center justify-center space-y-4">
                  <RefreshCw className="w-8 h-8 text-amber-500 animate-spin" />
                  <span className="text-sm text-neutral-400 animate-pulse">Szukanie nowych wersji na GitHubie...</span>
                </div>
              )}

              {/* Ready to Update State */}
              {updateStep === 'ready' && (
                <div className="space-y-4 animate-fade-in text-xs">
                  <div className="bg-amber-950/20 border border-amber-500/20 rounded-xl p-3.5 text-amber-400/90 leading-relaxed">
                    Wykryto nową wersję. Wszystkie Twoje lokalne naprawy, pojazdy oraz stany magazynowe pozostaną całkowicie bezpieczne i nienaruszone.
                  </div>

                  {/* Changelog */}
                  {updateChangelog.length > 0 && (
                    <div className="space-y-2 bg-neutral-900/40 border border-neutral-800 rounded-xl p-3.5">
                      <p className="font-bold text-white text-xs">Opis zmian i nowości:</p>
                      <ul className="list-disc list-inside space-y-1.5 text-neutral-400 text-[11px] max-h-32 overflow-y-auto pr-1">
                        {updateChangelog.map((change, idx) => (
                          <li key={idx} className="leading-relaxed">{change}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}

              {/* Downloading or Installing state */}
              {(updateStep === 'downloading' || updateStep === 'installing') && (
                <div className="space-y-4 animate-fade-in text-xs">
                  <div className="bg-neutral-900/60 border border-neutral-800 rounded-xl p-4 space-y-3">
                    <div className="flex items-center justify-between font-medium">
                      <span className="text-amber-500 flex items-center gap-2">
                        <RefreshCw className="w-3.5 h-3.5 animate-spin text-amber-500" />
                        <span>
                          {updateStep === 'downloading' ? 'Pobieranie plików aktualizacji...' : 'Instalowanie aktualizacji...'}
                        </span>
                      </span>
                      <span className="text-neutral-400 font-mono">
                        {updateStep === 'installing' ? '100%' : `${Math.round(updateFiles.reduce((acc, f) => acc + f.progress, 0) / (updateFiles.length || 1))}%`}
                      </span>
                    </div>

                    {/* Simple Progress Bar */}
                    <div className="w-full bg-neutral-950 border border-neutral-800 rounded-full h-2.5 overflow-hidden p-0.5">
                      <div 
                        className="bg-amber-500 h-full rounded-full transition-all duration-300"
                        style={{ 
                          width: `${
                            updateStep === 'installing' ? 100 : 
                            updateFiles.reduce((acc, f) => acc + f.progress, 0) / (updateFiles.length || 1)
                          }%` 
                        }}
                      />
                    </div>
                    {updateStep === 'downloading' && (
                      <div className="flex items-center justify-between text-[11px] text-neutral-500 font-mono pt-1">
                        <span>Prędkość pobierania: {downloadSpeed}</span>
                        <span>Pliki: {updateFiles.filter(f => f.status === 'completed').length} / {updateFiles.length} pobranych</span>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Success state */}
              {updateStep === 'success' && (
                <div className="space-y-3 animate-fade-in text-center py-4 text-xs flex flex-col items-center justify-center">
                  <div className="w-12 h-12 rounded-full bg-emerald-950/40 border border-emerald-500/30 flex items-center justify-center mb-1 text-emerald-400 shadow-lg animate-pulse">
                    <Logo size={42} glow={true} />
                  </div>
                  <h3 className="text-white font-bold text-sm tracking-tight animate-fade-in">Oprogramowanie aktualne</h3>
                  <p className="text-neutral-400 max-w-xs mx-auto leading-relaxed">
                    Posiadasz najnowszą dostępną wersję oprogramowania <strong className="text-emerald-400 font-mono">{latestVer || appVersion}</strong>. System działa prawidłowo i jest w pełni zoptymalizowany.
                  </p>
                </div>
              )}

              {/* Failed state */}
              {updateStep === 'failed' && (
                <div className="space-y-3 animate-fade-in text-center py-4 text-xs flex flex-col items-center justify-center">
                  <div className="w-12 h-12 rounded-full bg-red-950/40 border border-red-500/30 flex items-center justify-center mb-1 text-red-400 shadow-lg animate-bounce">
                    <RefreshCw className="w-6 h-6 animate-spin text-red-500" />
                  </div>
                  <h3 className="text-red-400 font-bold text-sm tracking-tight animate-fade-in">Błąd sprawdzania aktualizacji</h3>
                  <p className="text-neutral-400 max-w-xs mx-auto leading-relaxed">
                    Nie udało się automatycznie skontaktować z repozytorium GitHub. Sprawdź swoje połączenie sieciowe lub spróbuj ponownie później.
                  </p>
                </div>
              )}

              {/* Interactive Terminal System Logs (Diagnostyka) */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[10px] uppercase tracking-wider font-bold text-neutral-500 font-mono">Dziennik zdarzeń i diagnostyka (Terminal):</p>
                  {updateLogs.length > 0 && (
                    <span className="text-[9px] font-mono text-amber-400 font-bold bg-amber-950/80 border border-amber-500/40 px-2 py-0.5 rounded flex items-center gap-1.5 shrink-0">
                      <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse"></span>
                      Na żywo
                    </span>
                  )}
                </div>

                {/* Highlighted Box for the Latest Log Line during update */}
                {updateLogs.length > 0 && (
                  <div className="bg-neutral-900 border border-amber-500/40 rounded-xl px-3 py-2 text-[11px] font-mono text-amber-300 font-semibold flex items-center gap-2 overflow-hidden shadow-inner">
                    <span className="text-amber-500 shrink-0 font-extrabold uppercase text-[10px]">► Najnowszy wpis:</span>
                    <span className="truncate text-amber-200 font-bold">{updateLogs[updateLogs.length - 1]}</span>
                  </div>
                )}

                <div 
                  ref={updateLogsContainerRef}
                  className="bg-black border border-neutral-800 rounded-xl p-3.5 font-mono text-[10px] text-neutral-400 h-36 overflow-y-auto space-y-1.5 shadow-inner scroll-smooth"
                >
                  {updateLogs.map((log, idx) => {
                    const isLatest = idx === updateLogs.length - 1;
                    let logClass = 'text-neutral-400';
                    if (log.includes('ERROR')) logClass = 'text-red-400 font-bold';
                    else if (log.includes('SUCCESS') || log.includes('pomyślnie') || log.includes('zakończony')) logClass = 'text-emerald-400 font-bold';
                    else if (log.includes('NETWORK')) logClass = 'text-cyan-400';
                    else if (log.includes('DOWNLOAD')) logClass = 'text-amber-400';
                    else if (log.includes('SYSTEM')) logClass = 'text-neutral-300 font-semibold';

                    return (
                      <div 
                        key={idx} 
                        className={`${logClass} ${isLatest ? 'bg-amber-500/15 border-l-2 border-amber-400 pl-2 py-0.5 rounded-r font-bold text-amber-200' : ''} leading-relaxed break-all transition-all`}
                      >
                        {log}
                      </div>
                    );
                  })}
                  {updateLogs.length === 0 && (
                    <div className="text-neutral-700 italic">SYSTEM: Oczekiwanie na rozkaz...</div>
                  )}
                </div>
              </div>

            </div>

            {/* Footer actions */}
            <div className="px-5 py-4 border-t border-neutral-800 bg-neutral-900 flex gap-3 justify-end text-xs">
              <button
                type="button"
                onClick={() => {
                  if (updateStep === 'downloading' || updateStep === 'installing') {
                    if (confirm('Aktualizacja oprogramowania trwa. Czy na pewno chcesz wyjść?')) {
                      setIsUpdateModalOpen(false);
                    }
                  } else {
                    setIsUpdateModalOpen(false);
                  }
                }}
                className="px-4 py-2 bg-neutral-800 hover:bg-neutral-700 active:bg-neutral-900 text-neutral-300 font-semibold rounded-lg transition-colors cursor-pointer border border-neutral-700"
              >
                {updateStep === 'downloading' || updateStep === 'installing' ? 'Przerwij' : 'Zamknij'}
              </button>

              {updateStep === 'ready' && (
                <button
                  type="button"
                  onClick={startProgramDownload}
                  className="px-4 py-2 bg-amber-600 hover:bg-amber-500 text-neutral-950 font-bold rounded-lg transition-all border border-amber-500 shadow-md cursor-pointer"
                >
                  Aktualizuj teraz
                </button>
              )}

              {(updateStep === 'success' || updateStep === 'failed') && (
                <button
                  type="button"
                  onClick={checkProgramUpdate}
                  className="px-4 py-2 bg-amber-600 hover:bg-amber-500 text-neutral-950 font-bold rounded-lg transition-all cursor-pointer border border-amber-500"
                >
                  Sprawdź ponownie
                </button>
              )}
            </div>

          </div>
        </div>
      )}

      {/* FEEDBACK / SUGGESTIONS MODAL */}
      <FeedbackModal
        isOpen={isFeedbackModalOpen}
        onClose={() => setIsFeedbackModalOpen(false)}
        appVersion={appVersion}
        setupData={setupData}
        showToast={showToast}
      />

      {/* 2B. SETTINGS FOR MAIN TABS VISIBILITY */}
      {isTabSettingsOpen && (
        <div 
          id="tab-settings-modal"
          className="fixed inset-0 bg-slate-950/80 backdrop-blur-md flex items-center justify-center z-50 p-4 animate-fade-in"
        >
          <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-lg w-full overflow-hidden shadow-2xl text-slate-100 font-sans">
            
            {/* Header */}
            <div className="px-6 py-4 bg-slate-950 border-b border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Settings className="w-5 h-5 text-amber-500 animate-spin animate-duration-3000" />
                <div>
                  <h3 className="text-base font-black text-white tracking-tight uppercase">
                    Ustawienia Systemowe
                  </h3>
                  <p className="text-[11px] text-slate-400">Dostosuj kafelki menu oraz parametry modułu napraw</p>
                </div>
              </div>
            </div>

            {/* Content List */}
            <div className="p-6 space-y-4 max-h-[60vh] overflow-y-auto">
              
              <p className="text-xs text-slate-300 leading-relaxed bg-slate-950/50 border border-slate-800 p-3 rounded-xl">
                Włącz lub wyłącz widoczność zakładek na głównej belce nawigacyjnej. Pozwala to na pełną personalizację interfejsu systemu MOTO-KARTOTEKA według potrzeb Twojego warsztatu.
              </p>

              <div className="space-y-3">
                
                {/* 1. Pulpit */}
                <div className="flex items-center justify-between p-3.5 bg-slate-950/30 border border-slate-800/80 rounded-xl hover:bg-slate-950/50 transition-all">
                  <div className="flex items-start gap-3.5">
                    <div className="w-10 h-10 rounded-lg bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-500 shrink-0">
                      <Database className="w-5 h-5" />
                    </div>
                    <div>
                      <h4 className="text-sm font-bold text-slate-200">Pulpit (Statystyki)</h4>
                      <p className="text-[11px] text-slate-400 mt-0.5 leading-normal">Statystyki, stan kasy, podsumowanie napraw oraz wykresy.</p>
                    </div>
                  </div>
                  <button
                    onClick={() => handleToggleTabVisibility('pulpit')}
                    className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-hidden ${
                      visibleTabs.pulpit ? 'bg-amber-600' : 'bg-slate-750'
                    }`}
                  >
                    <span
                      className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-lg ring-0 transition duration-200 ease-in-out ${
                        visibleTabs.pulpit ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>

                 {/* 2. Pojazdy */}
                <div className="flex items-center justify-between p-3.5 bg-slate-950/30 border border-slate-800/80 rounded-xl hover:bg-slate-950/50 transition-all">
                  <div className="flex items-start gap-3.5">
                    <div className="w-10 h-10 rounded-lg bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-500 shrink-0">
                      <Car className="w-5 h-5" />
                    </div>
                    <div>
                      <h4 className="text-sm font-bold text-slate-200">Pojazdy i Naprawy</h4>
                      <p className="text-[11px] text-slate-400 mt-0.5 leading-normal">Kartoteki pojazdów, pełna historia zleceń przypisanych do aut.</p>
                    </div>
                  </div>
                  <button
                    onClick={() => handleToggleTabVisibility('pojazdy')}
                    className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-hidden ${
                      visibleTabs.pojazdy ? 'bg-amber-600' : 'bg-slate-750'
                    }`}
                  >
                    <span
                      className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-lg ring-0 transition duration-200 ease-in-out ${
                        visibleTabs.pojazdy ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>

                {/* 2.5. Naprawy */}
                <div className="flex items-center justify-between p-3.5 bg-slate-950/30 border border-slate-800/80 rounded-xl hover:bg-slate-950/50 transition-all">
                  <div className="flex items-start gap-3.5">
                    <div className="w-10 h-10 rounded-lg bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-500 shrink-0">
                      <Wrench className="w-5 h-5 text-amber-500" />
                    </div>
                    <div>
                      <h4 className="text-sm font-bold text-slate-200">Naprawy</h4>
                      <p className="text-[11px] text-slate-400 mt-0.5 leading-normal">Zbiorczy workflow, aktualny status prac, stany z rozbiciem na koszty i robociznę.</p>
                    </div>
                  </div>
                  <button
                    onClick={() => handleToggleTabVisibility('naprawy')}
                    className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-hidden ${
                      visibleTabs.naprawy ? 'bg-amber-600' : 'bg-slate-750'
                    }`}
                  >
                    <span
                      className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-lg ring-0 transition duration-200 ease-in-out ${
                        visibleTabs.naprawy ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>

                {/* 3. Magazyn części */}
                <div className="flex items-center justify-between p-3.5 bg-slate-950/30 border border-slate-800/80 rounded-xl hover:bg-slate-950/50 transition-all">
                  <div className="flex items-start gap-3.5">
                    <div className="w-10 h-10 rounded-lg bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-500 shrink-0">
                      <Package className="w-5 h-5" />
                    </div>
                    <div>
                      <h4 className="text-sm font-bold text-slate-200">Magazyn Części</h4>
                      <p className="text-[11px] text-slate-400 mt-0.5 leading-normal">Baza magazynowa, stany ilościowe części i progi ostrzegawcze.</p>
                    </div>
                  </div>
                  <button
                    onClick={() => handleToggleTabVisibility('magazyn')}
                    className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-hidden ${
                      visibleTabs.magazyn ? 'bg-amber-600' : 'bg-slate-750'
                    }`}
                  >
                    <span
                      className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-lg ring-0 transition duration-200 ease-in-out ${
                        visibleTabs.magazyn ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>

                {/* 4. Czarna lista */}
                <div className="flex items-center justify-between p-3.5 bg-slate-950/30 border border-slate-800/80 rounded-xl hover:bg-slate-950/50 transition-all">
                  <div className="flex items-start gap-3.5">
                    <div className="w-10 h-10 rounded-lg bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-500 shrink-0">
                      <ShieldAlert className="w-5 h-5" />
                    </div>
                    <div>
                      <h4 className="text-sm font-bold text-slate-200">Czarna Lista Klientów</h4>
                      <p className="text-[11px] text-slate-400 mt-0.5 leading-normal">Rejestr trudnych lub nieuczciwych klientów z notatkami.</p>
                    </div>
                  </div>
                  <button
                    onClick={() => handleToggleTabVisibility('czarna_lista')}
                    className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-hidden ${
                      visibleTabs.czarna_lista ? 'bg-amber-600' : 'bg-slate-750'
                    }`}
                  >
                    <span
                      className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-lg ring-0 transition duration-200 ease-in-out ${
                        visibleTabs.czarna_lista ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>

                {/* 5. Terminarz i Wizyty */}
                <div className="flex items-center justify-between p-3.5 bg-slate-950/30 border border-slate-800/80 rounded-xl hover:bg-slate-950/50 transition-all">
                  <div className="flex items-start gap-3.5">
                    <div className="w-10 h-10 rounded-lg bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-500 shrink-0">
                      <Calendar className="w-5 h-5 text-amber-500" />
                    </div>
                    <div>
                      <h4 className="text-sm font-bold text-slate-200">Terminarz i Wizyty</h4>
                      <p className="text-[11px] text-slate-400 mt-0.5 leading-normal">Planowanie wizyt klientów, kalendarz warsztatowy, statusy rezerwacji i powiązane pojazdy.</p>
                    </div>
                  </div>
                  <button
                    onClick={() => handleToggleTabVisibility('kalendarz')}
                    className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-hidden ${
                      visibleTabs.kalendarz ? 'bg-amber-600' : 'bg-slate-750'
                    }`}
                  >
                    <span
                      className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-lg ring-0 transition duration-200 ease-in-out ${
                        visibleTabs.kalendarz ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>

              </div>
            </div>

            {/* Actions */}
            <div className="px-6 py-4 bg-slate-950 border-t border-slate-800 flex justify-end gap-3 text-xs">
              <button
                type="button"
                onClick={() => setIsTabSettingsOpen(false)}
                className="px-5 py-2.5 bg-amber-600 hover:bg-amber-500 active:bg-amber-700 text-white font-black rounded-xl uppercase tracking-wider transition-all cursor-pointer border border-amber-500 shadow-md"
              >
                Zamknij i Zastosuj
              </button>
            </div>

          </div>
        </div>
      )}

      {/* CUSTOM LOGOUT CONFIRMATION MODAL (Replaces window.confirm to bypass iframe restrictions) */}
      {isLogoutConfirmOpen && (
        <div 
          id="logout-confirm-modal"
          className="fixed inset-0 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center z-50 p-4 animate-fade-in"
        >
          <div className="bg-slate-900 border-2 border-slate-800 rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-5 text-slate-100 font-sans">
            
            {/* Header / Warning icon */}
            <div className="flex items-start gap-4">
              <div className="w-12 h-12 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center shrink-0 text-amber-500">
                <LogOut className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <h3 className="text-base font-black text-white tracking-tight uppercase">
                  Potwierdzenie wylogowania
                </h3>
                <p className="text-xs text-slate-400 font-medium leading-normal">
                  Chcesz opuścić system i przejść do ustawień licencji i firmy?
                </p>
              </div>
            </div>

            {/* Description note */}
            <div className="bg-slate-950/50 border border-slate-800/80 rounded-xl p-3.5 space-y-1.5">
              <p className="text-xs text-slate-300 font-medium leading-relaxed">
                Spowoduje to wyjście do ekranu konfiguracji początkowej. Twoje dotychczasowe dane (pojazdy, naprawy, części i czarna lista) są <strong>bezpieczne</strong> i nie zostaną usunięte.
              </p>
              <p className="text-[11px] text-amber-500/90 font-bold flex items-center gap-1">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                <span>Będziesz mógł ponownie wpisać lub zmienić klucz licencji PRO.</span>
              </p>
            </div>

            {/* Actions */}
            <div className="flex gap-3 justify-end text-xs pt-1">
              <button
                id="btn-logout-cancel"
                type="button"
                onClick={() => setIsLogoutConfirmOpen(false)}
                className="px-4 py-2 bg-slate-800 hover:bg-slate-750 active:bg-slate-850 text-slate-300 hover:text-white font-bold rounded-xl transition-all cursor-pointer border border-slate-700"
              >
                Anuluj
              </button>
              
              <button
                id="btn-logout-confirm"
                type="button"
                onClick={() => {
                  setIsLogoutConfirmOpen(false);
                  setSetupData(prev => {
                    const updated = { ...prev, isCompleted: false };
                    localStorage.setItem('moto_setup_data', JSON.stringify(updated));
                    return updated;
                  });
                }}
                className="px-5 py-2 bg-amber-600 hover:bg-amber-500 active:bg-amber-700 text-white font-black rounded-xl uppercase tracking-wider transition-all cursor-pointer border border-amber-500 shadow-md"
              >
                Potwierdź i wyloguj
              </button>
            </div>

          </div>
        </div>
      )}

      {/* Global Calendar Reminder Manager Popup & Sound */}
      <CalendarReminderManager events={calendarEvents} />

      {/* 5. FOOTER */}
      <footer className="bg-slate-900 border-t border-slate-800 py-6 text-center text-xs text-slate-500">
        <div className="max-w-7xl mx-auto px-4">
          <p>© 2026 Moto-Kartoteka. Wszelkie prawa zastrzeżone. Przechowywanie danych w przeglądarce (LocalStorage) z pełnym wsparciem eksportu kopii zapasowych.</p>
        </div>
      </footer>

    </div>
  );
}
