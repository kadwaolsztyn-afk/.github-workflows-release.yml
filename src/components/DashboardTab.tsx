/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo, useEffect } from 'react';
import { Vehicle, Repair, Part, BlacklistEntry, CalendarEvent } from '../types';
import {
  Car, Wrench, Package, ShieldAlert, Search, TrendingUp, AlertTriangle,
  Clock, CheckCircle, ChevronRight, ChevronLeft, ArrowRight, ShieldCheck, PlusCircle, Sparkles,
  X, ExternalLink, Phone, User, MapPin, Calendar, FileText, CheckCircle2,
  Tag, Info, Bell, BellRing
} from 'lucide-react';
import { formatCurrency, formatPhoneNumber, decodeVIN, formatDate, matchSearchQuery, getReminderLabel } from '../utils';

interface DashboardTabProps {
  vehicles: Vehicle[];
  repairs: Repair[];
  parts: Part[];
  blacklist: BlacklistEntry[];
  calendarEvents?: CalendarEvent[];
  onSelectVehicle: (id: string) => void;
  onSelectRepair?: (id: string) => void;
  onSelectPart?: (id: string) => void;
  onSwitchTab: (tab: string, eventId?: string) => void;
}

const getTodayDateStr = () => {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const shiftDateString = (dateStr: string, daysDelta: number) => {
  const parts = dateStr.split('-').map(Number);
  if (parts.length < 3 || isNaN(parts[0]) || isNaN(parts[1]) || isNaN(parts[2])) return getTodayDateStr();
  const d = new Date(parts[0], parts[1] - 1, parts[2]);
  d.setDate(d.getDate() + daysDelta);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const formatPolishFullDate = (dateStr: string) => {
  if (!dateStr) return '';
  const parts = dateStr.split('-').map(Number);
  if (parts.length < 3 || isNaN(parts[0]) || isNaN(parts[1]) || isNaN(parts[2])) return dateStr;
  const year = parts[0];
  const month = parts[1];
  const day = parts[2];
  
  const dateObj = new Date(year, month - 1, day);
  const daysPL = ['Niedziela', 'Poniedziałek', 'Wtorek', 'Środa', 'Czwartek', 'Piątek', 'Sobota'];
  const monthsGenitivePL = [
    'stycznia', 'lutego', 'marca', 'kwietnia', 'maja', 'czerwca',
    'lipca', 'sierpnia', 'września', 'października', 'listopada', 'grudnia'
  ];

  const dayName = daysPL[dateObj.getDay()];
  const monthName = monthsGenitivePL[month - 1];
  return `${dayName}, ${day} ${monthName} ${year} r.`;
};

export default function DashboardTab({
  vehicles,
  repairs,
  parts,
  blacklist,
  calendarEvents = [],
  onSelectVehicle,
  onSelectRepair,
  onSelectPart,
  onSwitchTab
}: DashboardTabProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<{
    vehicles: Vehicle[];
    repairs: (Repair & { vehicle?: Vehicle })[];
    parts: Part[];
    blacklist: BlacklistEntry[];
    decodedVin: { brand: string; year: number } | null;
  }>({ vehicles: [], repairs: [], parts: [], blacklist: [], decodedVin: null });
  const [hasSearched, setHasSearched] = useState(false);

  // Schedule state for given day summary
  const todayStr = useMemo(() => getTodayDateStr(), []);
  const [selectedScheduleDate, setSelectedScheduleDate] = useState<string>(getTodayDateStr());

  const eventsForSelectedDate = useMemo(() => {
    if (!calendarEvents) return [];
    return calendarEvents
      .filter(evt => evt.date === selectedScheduleDate)
      .sort((a, b) => (a.time || '08:00').localeCompare(b.time || '08:00'));
  }, [calendarEvents, selectedScheduleDate]);

  const todayEventsCount = useMemo(() => {
    if (!calendarEvents) return 0;
    return calendarEvents.filter(evt => evt.date === todayStr).length;
  }, [calendarEvents, todayStr]);

  type DetailModalState =
    | { type: 'vehicle'; vehicle: Vehicle }
    | { type: 'repair'; repair: Repair & { vehicle?: Vehicle } }
    | { type: 'part'; part: Part }
    | { type: 'blacklist'; entry: BlacklistEntry }
    | { type: 'calendarEvent'; event: CalendarEvent }
    | null;

  const [selectedDetail, setSelectedDetail] = useState<DetailModalState>(null);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSelectedDetail(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Stats calculation
  const activeRepairs = useMemo(() => repairs.filter(r => r.status === 'W trakcie'), [repairs]);
  const pendingRepairs = useMemo(() => repairs.filter(r => r.status === 'Oczekuje'), [repairs]);
  const completedRepairs = useMemo(() => repairs.filter(r => r.status === 'Zakończone'), [repairs]);
  
  // Low stock parts (monitored items where quantity <= minQuantity)
  const lowStockParts = useMemo(() => {
    return parts.filter(p => (p.monitorStock !== false) && p.quantity <= (p.minQuantity ?? 3));
  }, [parts]);

  // Total income
  const totalRevenue = useMemo(() => completedRepairs.reduce((acc, r) => acc + r.cost, 0), [completedRepairs]);

  // Handle Universal search
  const executeSearch = (query: string) => {
    const trimmed = query.trim();
    if (!trimmed) {
      setSearchResults({ vehicles: [], repairs: [], parts: [], blacklist: [], decodedVin: null });
      setHasSearched(false);
      return;
    }

    // 1. Search in local vehicles DB
    const matchedVehicles = vehicles.filter(v => {
      const vehicleMatch = matchSearchQuery({
        text: [
          v.brand, v.model, v.ownerName, v.engine, v.engineDesignation,
          v.equipmentVersion, v.fuelType, v.bodyType, v.driveType,
          v.transmission, v.factoryLocation
        ],
        codes: [
          v.licensePlate, v.vin, v.ownerPhone, v.year, v.mileage, v.powerHp, v.engineCapacity
        ]
      }, trimmed);

      if (vehicleMatch) return true;

      // Check if any repair belonging to this vehicle matches the searchQuery (by document ID, #ID, repairNumber, title, etc.)
      const vehicleRepairs = repairs.filter(r => r.vehicleId === v.id);
      return vehicleRepairs.some(r => {
        const partsNames = (r.partsUsed || []).map(p => p.name);
        const partsCodes = (r.partsUsed || []).map(p => p.code);
        const createdDateFormatted = formatDate(r.createdAt);
        const cleanId = r.id.replace('r-', '');

        return matchSearchQuery({
          text: [
            r.title, r.description, r.clientName, r.shippingAddress,
            r.completedDetails, r.diagnosticsFileName, ...partsNames
          ],
          codes: [
            r.id, cleanId, `#${cleanId}`,
            r.repairNumber, r.repairNumber ? `#${r.repairNumber}` : '',
            r.clientPhone, ...partsCodes, createdDateFormatted
          ]
        }, trimmed);
      });
    });

    // 2. Search in repairs DB
    const matchedRepairs = repairs.filter(r => {
      const partsNames = (r.partsUsed || []).map(p => p.name);
      const partsCodes = (r.partsUsed || []).map(p => p.code);
      const vehicle = vehicles.find(v => v.id === r.vehicleId);

      const createdDateFormatted = formatDate(r.createdAt);
      const cleanId = r.id.replace('r-', '');

      return matchSearchQuery({
        text: [
          r.title, r.description, r.clientName, r.shippingAddress,
          r.completedDetails, r.diagnosticsFileName,
          ...partsNames,
          vehicle?.brand, vehicle?.model, vehicle?.ownerName, vehicle?.engine,
          vehicle?.engineDesignation, vehicle?.equipmentVersion, vehicle?.fuelType, vehicle?.bodyType, vehicle?.driveType
        ],
        codes: [
          r.id, cleanId, `#${cleanId}`,
          r.repairNumber, r.repairNumber ? `#${r.repairNumber}` : '',
          r.clientPhone,
          ...partsCodes,
          vehicle?.licensePlate, vehicle?.vin, vehicle?.ownerPhone, vehicle?.year,
          createdDateFormatted
        ]
      }, trimmed);
    }).map(r => ({
      ...r,
      vehicle: vehicles.find(v => v.id === r.vehicleId)
    }));

    // 3. Search in parts warehouse
    const matchedParts = parts.filter(p => {
      return matchSearchQuery({
        text: [p.name, p.location],
        codes: [p.code]
      }, trimmed);
    });

    // 4. Search in blacklist
    const matchedBlacklist = (blacklist || []).filter(entry => {
      const formattedPhone = formatPhoneNumber(entry.phoneNumber);
      return matchSearchQuery({
        text: [entry.description],
        codes: [entry.phoneNumber, formattedPhone]
      }, trimmed);
    });

    // 5. Try to decode the VIN if 17 chars and no exact vehicle match
    let decoded: { brand: string; year: number } | null = null;
    const cleanVin = trimmed.toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (cleanVin.length === 17 && matchedVehicles.length === 0) {
      const dec = decodeVIN(cleanVin);
      if (dec) {
        decoded = { brand: dec.brand, year: dec.year };
      }
    }

    setSearchResults({
      vehicles: matchedVehicles,
      repairs: matchedRepairs,
      parts: matchedParts,
      blacklist: matchedBlacklist,
      decodedVin: decoded
    });
    setHasSearched(true);
  };

  // Live auto-search on typing
  useEffect(() => {
    if (searchQuery.trim()) {
      executeSearch(searchQuery);
    } else {
      setSearchResults({ vehicles: [], repairs: [], parts: [], blacklist: [], decodedVin: null });
      setHasSearched(false);
    }
  }, [searchQuery, vehicles, repairs, parts, blacklist]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    executeSearch(searchQuery);
  };

  const handleClearSearch = () => {
    setSearchQuery('');
    setSearchResults({ vehicles: [], repairs: [], parts: [], blacklist: [], decodedVin: null });
    setHasSearched(false);
  };

  return (
    <div id="dashboard-tab-container" className="space-y-6">
      
      {/* 1. UNIVERSAL SEARCH BAR (High contrast professional layout) */}
      <div className="bg-slate-950 border border-slate-800 p-6 md:p-8 rounded-2xl text-white shadow-lg relative overflow-hidden">
        {/* Background visual elements */}
        <div className="absolute right-0 top-0 bottom-0 w-1/3 bg-radial from-amber-700/10 to-transparent pointer-events-none" />
        
        <div className="max-w-2xl space-y-4 relative z-10">
          <div className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-amber-700/20 text-amber-400 border border-amber-700/40 rounded-full text-xs font-bold uppercase tracking-wide">
            <Sparkles className="w-3.5 h-3.5 text-amber-400 stroke-[2]" />
            Wyszukiwarka bazy danych warsztatu
          </div>
          
          <h2 className="text-xl md:text-2xl font-black font-sans tracking-tight text-white">
            Wyszukiwarka warsztatowa
          </h2>
          <p className="text-sm text-slate-100 max-w-lg leading-relaxed font-semibold">
            Wyszukaj natychmiast dowolne informacje: numer dokumentu/raportu (np. #1785608938241), imię i nazwisko klienta, numer telefonu, VIN, rejestrację, model auta lub datę.
          </p>

          <form onSubmit={handleSearchSubmit} className="flex flex-col sm:flex-row gap-3 pt-2">
            <div className="relative flex-1">
              <Search className="absolute left-3.5 top-3.5 w-5 h-5 text-slate-400 stroke-[2.5]" />
              <input
                id="dashboard-universal-search-input"
                type="text"
                placeholder="Szukaj: #1785608938241, Jan Kowalski, 501302405, VIN, WI8293, lipiec..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-11 pr-4 py-3.5 bg-slate-900 border-2 border-slate-700 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-amber-700 focus:border-amber-700 text-sm font-bold placeholder-slate-500 text-white shadow-inner"
              />
            </div>
            <button
              id="btn-dashboard-universal-search"
              type="submit"
              className="px-6 py-3.5 bg-amber-700 hover:bg-amber-600 text-white rounded-xl font-bold text-sm transition-all shadow-sm cursor-pointer flex items-center justify-center gap-2 border border-amber-800"
            >
              Szukaj
            </button>
          </form>

          {/* Search Result Output Box */}
          {hasSearched && (
            <div className="mt-4 p-6 bg-slate-900 border border-amber-700/40 rounded-xl animate-fade-in text-white shadow-lg space-y-6">
              <div className="flex justify-between items-center border-b border-slate-800 pb-3">
                <div className="space-y-1">
                  <span className="text-[10px] bg-amber-700/30 text-amber-300 border border-amber-700/50 px-2.5 py-1 rounded-md font-bold uppercase tracking-wider">
                    Wyniki wyszukiwania
                  </span>
                  <p className="text-xs text-slate-400 mt-1">
                    Znaleziono {searchResults.vehicles.length} pojazdów, {searchResults.repairs.length} napraw, {searchResults.parts ? searchResults.parts.length : 0} części oraz {searchResults.blacklist ? searchResults.blacklist.length : 0} wpisów na czarnej liście dla zapytania: <strong className="text-white">"{searchQuery}"</strong>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleClearSearch}
                  className="px-4 py-2 bg-slate-850 hover:bg-slate-800 text-slate-200 text-xs font-bold rounded-lg border border-slate-700 transition-colors cursor-pointer"
                >
                  Wyczyść wyniki
                </button>
              </div>

              {/* No Results found at all */}
              {searchResults.vehicles.length === 0 && searchResults.repairs.length === 0 && (!searchResults.parts || searchResults.parts.length === 0) && (!searchResults.blacklist || searchResults.blacklist.length === 0) && !searchResults.decodedVin && (
                <div className="text-center py-6 text-slate-400 text-xs font-bold">
                  Brak dopasowań w bazie dla podanego hasła.<br />
                  <span className="text-slate-500 font-normal mt-1 block">Spróbuj wpisać inną frazę, np. nazwisko, nazwę naprawy, rejestrację, telefon, kod części, opis z czarnej listy lub lokalizację.</span>
                </div>
              )}

              {/* Matching Vehicles Section */}
              {searchResults.vehicles.length > 0 && (
                <div className="space-y-3">
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                    <Car className="w-4 h-4 text-amber-500" />
                    Dopasowane pojazdy ({searchResults.vehicles.length})
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {searchResults.vehicles.map(v => {
                      const vehicleRepairsCount = repairs.filter(r => r.vehicleId === v.id).length;
                      return (
                        <div
                          key={v.id}
                          onClick={() => setSelectedDetail({ type: 'vehicle', vehicle: v })}
                          className="p-4 bg-slate-950 border border-slate-800 hover:border-amber-500/60 transition-all rounded-xl flex justify-between items-center gap-4 cursor-pointer group"
                        >
                          <div className="space-y-1 min-w-0">
                            <h4 className="text-sm font-black text-white truncate group-hover:text-amber-400 transition-colors">
                              {v.brand} {v.model} ({v.year})
                            </h4>
                            <p className="text-xs text-slate-300 font-semibold truncate">
                              Rejestracja: <span className="font-mono text-white bg-slate-800 px-1.5 py-0.5 rounded border border-slate-700 text-[10px]">{v.licensePlate}</span>
                            </p>
                            <p className="text-xs text-slate-400 font-medium truncate">
                              Właściciel: <span className="text-slate-200 font-bold">{v.ownerName}</span> | {formatPhoneNumber(v.ownerPhone)}
                            </p>
                            {v.vin && (
                              <p className="text-[10px] text-slate-500 font-mono font-bold truncate">
                                VIN: {v.vin}
                              </p>
                            )}
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedDetail({ type: 'vehicle', vehicle: v });
                              }}
                              className="px-3.5 py-2 bg-amber-700 hover:bg-amber-600 text-white text-xs font-bold rounded-lg border border-amber-800 transition-colors flex items-center gap-1 cursor-pointer shadow-xs"
                              title="Pokaż szczegóły pojazdu"
                            >
                              <span>Szczegóły</span>
                              {vehicleRepairsCount > 0 && (
                                <span className="bg-amber-950/80 text-amber-200 text-[9px] px-1.5 py-0.5 rounded border border-amber-800 font-mono">
                                  {vehicleRepairsCount}
                                </span>
                              )}
                              <ArrowRight className="w-3.5 h-3.5 text-white" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Matching Repairs Section */}
              {searchResults.repairs.length > 0 && (
                <div className="space-y-3">
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                    <Wrench className="w-4 h-4 text-amber-500" />
                    Dopasowane naprawy ({searchResults.repairs.length})
                  </h3>
                  <div className="space-y-2.5 max-h-[300px] overflow-y-auto pr-1">
                    {searchResults.repairs.map(r => (
                      <div
                        key={r.id}
                        onClick={() => setSelectedDetail({ type: 'repair', repair: r })}
                        className="p-3.5 bg-slate-950 border border-slate-800 hover:border-amber-500/60 transition-all rounded-xl flex flex-col md:flex-row justify-between items-start md:items-center gap-3 cursor-pointer group"
                      >
                        <div className="space-y-1 min-w-0 flex-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            {r.repairNumber && (
                              <span className="font-mono text-[9px] font-black text-amber-500 bg-amber-950/50 border border-amber-900/45 px-1.5 py-0.5 rounded">
                                {r.repairNumber}
                              </span>
                            )}
                            <span className="font-mono text-[9px] font-extrabold text-amber-400 bg-amber-950/40 border border-amber-800/60 px-1.5 py-0.5 rounded">
                              #{r.id.replace('r-', '')}
                            </span>
                            <span className={`text-[9px] font-bold px-2 py-0.5 rounded border ${
                              r.status === 'Zakończone' ? 'bg-emerald-950/40 text-emerald-300 border-emerald-900/60' :
                              r.status === 'Anulowane' ? 'bg-slate-900 text-slate-400 border-slate-800' :
                              r.status === 'W trakcie' ? 'bg-blue-950/40 text-blue-300 border-blue-900/60' :
                              'bg-amber-950/40 text-amber-300 border-amber-900/60'
                            }`}>
                              {r.status}
                            </span>
                            {r.vehicle ? (
                              <span className="text-[11px] text-slate-300 font-bold">
                                {r.vehicle.brand} {r.vehicle.model} ({r.vehicle.licensePlate})
                              </span>
                            ) : r.clientName ? (
                              <span className="text-[11px] text-slate-300 font-bold">
                                Klient: {r.clientName}
                              </span>
                            ) : null}
                            <span className="text-[10px] text-slate-500 font-mono">
                              {formatDate(r.createdAt)}
                            </span>
                          </div>
                          <h4 className="text-xs font-extrabold text-white line-clamp-1 group-hover:text-amber-400 transition-colors">{r.title}</h4>
                          {r.description && <p className="text-xs text-slate-400 line-clamp-1">{r.description}</p>}
                        </div>
                        <div className="flex items-center justify-between md:justify-end gap-3 w-full md:w-auto border-t md:border-t-0 border-slate-800 pt-2 md:pt-0 shrink-0">
                          <span className="font-mono text-xs font-black text-emerald-400">
                            {formatCurrency(r.cost)}
                          </span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedDetail({ type: 'repair', repair: r });
                            }}
                            className="px-3 py-1.5 bg-amber-700 hover:bg-amber-600 text-white rounded-lg border border-amber-800 transition-colors cursor-pointer text-xs font-bold flex items-center gap-1 shadow-xs"
                            title="Pokaż szczegóły naprawy"
                          >
                            <span>Szczegóły</span>
                            <ArrowRight className="w-3.5 h-3.5 text-white" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Matching Parts Section */}
              {searchResults.parts && searchResults.parts.length > 0 && (
                <div className="space-y-3">
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                    <Package className="w-4 h-4 text-amber-500" />
                    Dopasowane części z magazynu ({searchResults.parts.length})
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {searchResults.parts.map(p => (
                      <div
                        key={p.id}
                        onClick={() => setSelectedDetail({ type: 'part', part: p })}
                        className="p-4 bg-slate-950 border border-slate-800 hover:border-amber-500/60 transition-all rounded-xl flex justify-between items-center gap-4 cursor-pointer group"
                      >
                        <div className="space-y-1 min-w-0">
                          <h4 className="text-sm font-black text-white truncate group-hover:text-amber-400 transition-colors">
                            {p.name}
                          </h4>
                          <p className="text-xs text-slate-300 font-semibold truncate">
                            Numer części (kod): <span className="font-mono text-white bg-slate-800 px-1.5 py-0.5 rounded border border-slate-700 text-[10px]">{p.code}</span>
                          </p>
                          <p className="text-xs text-slate-400 font-medium truncate">
                            Lokalizacja: <span className="text-slate-200 font-bold">{p.location || 'Brak'}</span>
                          </p>
                          <div className="flex items-center gap-2 text-xs">
                            <span className={`px-2 py-0.5 rounded font-bold text-[10px] ${p.quantity > 3 ? 'bg-emerald-950/40 text-emerald-300 border border-emerald-900/60' : 'bg-rose-950/40 text-rose-300 border border-rose-900/60'}`}>
                              Stan: {p.quantity} szt.
                            </span>
                            <span className="text-emerald-400 font-bold font-mono">
                              Cena: {formatCurrency(p.price)}
                            </span>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedDetail({ type: 'part', part: p });
                          }}
                          className="px-3.5 py-2 bg-amber-700 hover:bg-amber-600 text-white text-xs font-bold rounded-lg border border-amber-800 transition-colors flex items-center gap-1 shrink-0 cursor-pointer shadow-xs"
                        >
                          Szczegóły
                          <ArrowRight className="w-3.5 h-3.5 text-white" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Matching Blacklist Section */}
              {searchResults.blacklist && searchResults.blacklist.length > 0 && (
                <div className="space-y-3">
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-rose-400 flex items-center gap-1.5">
                    <ShieldAlert className="w-4 h-4 text-rose-500" />
                    Dopasowane wpisy na czarnej liście ({searchResults.blacklist.length})
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {searchResults.blacklist.map(entry => (
                      <div
                        key={entry.id}
                        onClick={() => setSelectedDetail({ type: 'blacklist', entry })}
                        className="p-4 bg-slate-950 border border-rose-900/60 hover:border-rose-500 transition-all rounded-xl flex justify-between items-center gap-4 cursor-pointer group"
                      >
                        <div className="space-y-1.5 min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-rose-200 bg-rose-950/80 px-2 py-0.5 rounded border border-rose-800/80 text-xs font-bold flex items-center gap-1">
                              <ShieldAlert className="w-3.5 h-3.5 text-rose-400" />
                              {formatPhoneNumber(entry.phoneNumber)}
                            </span>
                            <span className="text-[10px] text-slate-400 font-medium">
                              Dodano: {formatDate(entry.createdAt)}
                            </span>
                          </div>
                          <p className="text-xs text-slate-200 font-medium line-clamp-2">
                            {entry.description}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedDetail({ type: 'blacklist', entry });
                          }}
                          className="px-3.5 py-2 bg-rose-800 hover:bg-rose-700 text-white text-xs font-bold rounded-lg border border-rose-900 transition-colors flex items-center gap-1 shrink-0 cursor-pointer shadow-xs"
                        >
                          <span>Szczegóły</span>
                          <ArrowRight className="w-3.5 h-3.5 text-white" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Decoded VIN Section if applicable */}
              {searchResults.decodedVin && (
                <div className="space-y-3">
                  <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-t border-slate-800 pt-4">
                    <div className="space-y-1.5">
                      <span className="text-[10px] bg-amber-500 text-slate-950 border border-amber-400 px-2.5 py-1 rounded-md font-black uppercase tracking-wider">
                        Zdekodowano z numeru VIN (Pojazd niezarejestrowany)
                      </span>
                      <h4 className="text-xl font-black text-white mt-2">
                        {searchResults.decodedVin.brand} (Rok modelowy: {searchResults.decodedVin.year})
                      </h4>
                      <p className="text-xs text-slate-300 font-semibold">
                        Ten VIN nie istnieje jeszcze w bazie danych Twojego warsztatu.
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-slate-950 p-4 rounded-lg border-2 border-slate-800">
                    <p className="text-xs text-slate-200 font-bold">
                      Chcesz szybko dodać ten pojazd do bazy, aby założyć mu kartę naprawy?
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        onSwitchTab('pojazdy');
                      }}
                      className="px-4 py-2.5 bg-amber-700 hover:bg-amber-600 text-white font-bold text-xs rounded-lg border border-amber-800 transition-all flex items-center gap-1 cursor-pointer shrink-0 shadow-sm"
                    >
                      Zarejestruj Ten Pojazd
                      <PlusCircle className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              )}

            </div>
          )}
        </div>
      </div>

      {/* PROMINENT LOW STOCK ALERT REMINDER BANNER ON PULPIT */}
      {lowStockParts.length > 0 && (
        <div className="bg-rose-950/80 border-2 border-rose-700/80 rounded-2xl p-4 text-white shadow-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 animate-fade-in">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-rose-600 text-white rounded-xl shadow-md shrink-0 animate-bounce">
              <BellRing className="w-6 h-6" />
            </div>
            <div>
              <h4 className="font-black text-sm text-rose-100 flex items-center gap-2">
                <span>ALERT MAGAZYNOWY: {lowStockParts.length} {lowStockParts.length === 1 ? 'pozycja wymaga' : 'pozycji wymaga'} zamówienia!</span>
                <span className="bg-rose-600 text-white text-[9px] font-mono px-2 py-0.5 rounded-full uppercase tracking-wider font-extrabold animate-pulse">
                  Pilne
                </span>
              </h4>
              <p className="text-xs text-rose-200 font-medium mt-0.5">
                Kończące się części: <strong className="text-white">{lowStockParts.map(p => p.name).slice(0, 3).join(', ')}{lowStockParts.length > 3 ? ` i ${lowStockParts.length - 3} innych...` : ''}</strong>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onSwitchTab('magazyn')}
            className="px-4 py-2 bg-rose-600 hover:bg-rose-500 text-white text-xs font-black rounded-xl border border-rose-500 transition-all cursor-pointer shrink-0 flex items-center gap-1.5 shadow-md hover:scale-[1.02]"
          >
            <span>Otwórz Magazyn i Uzupełnij</span>
            <ArrowRight className="w-4 h-4 text-white" />
          </button>
        </div>
      )}

      {/* 2. STATS OVERVIEW CARDS (5 cards with high-contrast borders & text labels) */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
        
        {/* Active Jobs */}
        <div className="bg-slate-900 border-2 border-slate-800 p-5 rounded-2xl shadow-sm flex items-center gap-4 hover:border-slate-700 hover:shadow-md transition-all">
          <div className="p-3 bg-blue-950/50 text-blue-400 rounded-xl border border-blue-800">
            <Wrench className="w-6 h-6 stroke-[2.5]" />
          </div>
          <div>
            <span className="text-xs text-slate-400 font-extrabold uppercase tracking-wider block">W Naprawie</span>
            <span className="text-2xl font-black text-white font-mono block leading-none mt-1">
              {activeRepairs.length}
            </span>
          </div>
        </div>

        {/* Pending / Waiting */}
        <div className="bg-slate-900 border-2 border-slate-800 p-5 rounded-2xl shadow-sm flex items-center gap-4 hover:border-slate-700 hover:shadow-md transition-all">
          <div className="p-3 bg-amber-950/50 text-amber-400 rounded-xl border border-amber-800">
            <Clock className="w-6 h-6 animate-pulse stroke-[2.5]" />
          </div>
          <div>
            <span className="text-xs text-slate-400 font-extrabold uppercase tracking-wider block">Oczekujące</span>
            <span className="text-2xl font-black text-white font-mono block leading-none mt-1">
              {pendingRepairs.length}
            </span>
          </div>
        </div>

        {/* Scheduled Today */}
        <button
          type="button"
          onClick={() => {
            setSelectedScheduleDate(todayStr);
            const el = document.getElementById('dashboard-daily-schedule-section');
            if (el) el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
          }}
          className="bg-slate-900 border-2 border-slate-800 p-5 rounded-2xl shadow-sm flex items-center gap-4 hover:border-amber-500/50 hover:shadow-md transition-all text-left cursor-pointer group"
        >
          <div className="p-3 bg-amber-950/60 text-amber-400 border-2 border-amber-800 rounded-xl group-hover:scale-105 transition-transform">
            <Calendar className="w-6 h-6 stroke-[2.5]" />
          </div>
          <div>
            <span className="text-xs text-slate-400 font-extrabold uppercase tracking-wider block">Wizyty Dzisiaj</span>
            <span className="text-2xl font-black text-amber-400 font-mono block leading-none mt-1 flex items-center gap-1.5">
              {todayEventsCount}
              {todayEventsCount > 0 && (
                <span className="bg-amber-500 text-slate-950 text-[10px] font-sans font-black px-1.5 py-0.5 rounded uppercase">
                  Zaplanowano
                </span>
              )}
            </span>
          </div>
        </button>

        {/* Low Stock Warehouse */}
        <button
          onClick={() => onSwitchTab('magazyn')}
          className="bg-slate-900 border-2 border-slate-800 p-5 rounded-2xl shadow-sm flex items-center gap-4 hover:border-slate-700 hover:shadow-md transition-all text-left cursor-pointer"
        >
          <div className={`p-3 rounded-xl border-2 ${
            lowStockParts.length > 0 ? 'bg-red-950/50 text-red-400 border-red-800' : 'bg-slate-800 text-slate-300 border-slate-700'
          }`}>
            <Package className="w-6 h-6 stroke-[2.5]" />
          </div>
          <div>
            <span className="text-xs text-slate-400 font-extrabold uppercase tracking-wider block">Braki w Magazynie</span>
            <span className="text-2xl font-black text-white font-mono block leading-none mt-1 flex items-center gap-1">
              {lowStockParts.length}
              {lowStockParts.length > 0 && (
                <span className="bg-red-600 text-white text-[10px] font-sans font-black px-2 py-0.5 rounded-md animate-pulse border border-red-700">
                  PILNE
                </span>
              )}
            </span>
          </div>
        </button>

        {/* Blacklisted Clients */}
        <button
          onClick={() => onSwitchTab('czarna_lista')}
          className="bg-slate-900 border-2 border-slate-800 p-5 rounded-2xl shadow-sm flex items-center gap-4 hover:border-slate-700 hover:shadow-md transition-all text-left cursor-pointer"
        >
          <div className="p-3 bg-rose-950/50 text-rose-400 border-2 border-rose-800 rounded-xl">
            <ShieldAlert className="w-6 h-6 stroke-[2.5]" />
          </div>
          <div>
            <span className="text-xs text-slate-400 font-extrabold uppercase tracking-wider block">Czarna Lista</span>
            <span className="text-2xl font-black text-white font-mono block leading-none mt-1">
              {blacklist.length}
            </span>
          </div>
        </button>

      </div>

      {/* 2.5 PODSUMOWANIE TERMINARZA NA DANY DZIEŃ */}
      <div id="dashboard-daily-schedule-section" className="bg-slate-900 border-2 border-slate-800 rounded-2xl p-6 shadow-sm space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b-2 border-slate-800 pb-4">
          <div className="flex items-center gap-3">
            <div className="p-3 bg-amber-950/60 text-amber-400 border border-amber-800 rounded-xl">
              <Calendar className="w-6 h-6 stroke-[2.5]" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-black text-white text-base font-sans tracking-tight">
                  Podsumowanie Terminarza na dany dzień
                </h3>
                {selectedScheduleDate === todayStr && (
                  <span className="bg-amber-500 text-slate-950 text-[10px] font-black px-2 py-0.5 rounded-md uppercase tracking-wider">
                    Dzisiaj
                  </span>
                )}
              </div>
              <p className="text-xs text-amber-400 font-extrabold capitalize mt-0.5">
                {formatPolishFullDate(selectedScheduleDate)}
              </p>
            </div>
          </div>

          {/* Controls: Prev / Next / Date Picker / Today reset / Go to full calendar */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center bg-slate-950 border border-slate-700 rounded-xl p-1 gap-1 shadow-inner">
              <button
                type="button"
                onClick={() => setSelectedScheduleDate(prev => shiftDateString(prev, -1))}
                className="p-1.5 hover:bg-slate-800 text-slate-300 hover:text-white rounded-lg transition-colors cursor-pointer"
                title="Poprzedni dzień"
              >
                <ChevronLeft className="w-4 h-4 stroke-[2.5]" />
              </button>

              <input
                type="date"
                value={selectedScheduleDate}
                onChange={(e) => setSelectedScheduleDate(e.target.value)}
                className="bg-transparent text-xs font-black font-mono text-white px-2 py-1 focus:outline-hidden cursor-pointer"
              />

              <button
                type="button"
                onClick={() => setSelectedScheduleDate(prev => shiftDateString(prev, 1))}
                className="p-1.5 hover:bg-slate-800 text-slate-300 hover:text-white rounded-lg transition-colors cursor-pointer"
                title="Następny dzień"
              >
                <ChevronRight className="w-4 h-4 stroke-[2.5]" />
              </button>
            </div>

            {selectedScheduleDate !== todayStr && (
              <button
                type="button"
                onClick={() => setSelectedScheduleDate(todayStr)}
                className="px-3 py-2 bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold rounded-xl border border-slate-700 transition-colors cursor-pointer"
              >
                Pokaż Dzisiaj
              </button>
            )}

            <button
              type="button"
              onClick={() => onSwitchTab('kalendarz')}
              className="px-3 py-2 bg-amber-700 hover:bg-amber-600 text-white text-xs font-bold rounded-xl border border-amber-800 transition-all flex items-center gap-1 cursor-pointer shadow-xs ml-auto sm:ml-0"
            >
              <span>Pełny Terminarz</span>
              <ChevronRight className="w-4 h-4 stroke-[2.5]" />
            </button>
          </div>
        </div>

        {/* Status badges summary row */}
        <div className="flex items-center gap-3 text-xs flex-wrap bg-slate-950/60 p-3 rounded-xl border border-slate-800">
          <span className="font-bold text-slate-300">
            Zaplanowane wizyty ({eventsForSelectedDate.length}):
          </span>
          <span className="bg-amber-950/60 text-amber-300 border border-amber-900/80 px-2.5 py-0.5 rounded-md font-extrabold text-[11px]">
            Oczekuje: {eventsForSelectedDate.filter(e => e.status === 'Oczekuje').length}
          </span>
          <span className="bg-blue-950/60 text-blue-300 border border-blue-900/80 px-2.5 py-0.5 rounded-md font-extrabold text-[11px]">
            W trakcie: {eventsForSelectedDate.filter(e => e.status === 'W trakcie').length}
          </span>
          <span className="bg-emerald-950/60 text-emerald-300 border border-emerald-900/80 px-2.5 py-0.5 rounded-md font-extrabold text-[11px]">
            Zakończone: {eventsForSelectedDate.filter(e => e.status === 'Zakończone').length}
          </span>
          {eventsForSelectedDate.some(e => e.status === 'Anulowane') && (
            <span className="bg-slate-900 text-slate-400 border border-slate-800 px-2.5 py-0.5 rounded-md font-extrabold text-[11px]">
              Anulowane: {eventsForSelectedDate.filter(e => e.status === 'Anulowane').length}
            </span>
          )}
        </div>

        {/* Schedule list */}
        {eventsForSelectedDate.length === 0 ? (
          <div className="text-center py-8 px-4 bg-slate-950/40 rounded-xl border border-slate-800/80 space-y-2">
            <Calendar className="w-10 h-10 stroke-[1.5] text-slate-600 mx-auto" />
            <p className="text-xs font-bold text-slate-300">
              Brak zaplanowanych wizyt i przypomnień na ten dzień ({selectedScheduleDate}).
            </p>
            <p className="text-[11px] text-slate-500 font-medium">
              Możesz dodać nowe zaplanowane zlecenie bezpośrednio w zakładce Terminarz.
            </p>
            <button
              type="button"
              onClick={() => onSwitchTab('kalendarz')}
              className="mt-2 px-4 py-2 bg-slate-800 hover:bg-slate-700 text-amber-400 border border-slate-700 hover:border-amber-500/50 rounded-xl text-xs font-bold transition-all inline-flex items-center gap-1.5 cursor-pointer"
            >
              <PlusCircle className="w-4 h-4 text-amber-500" />
              Dodaj nową wizytę w terminarzu
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {eventsForSelectedDate.map((evt) => {
              return (
                <div
                  key={evt.id}
                  onClick={() => setSelectedDetail({ type: 'calendarEvent', event: evt })}
                  className="p-4 bg-slate-950 border-2 border-slate-800 hover:border-amber-500/60 rounded-xl transition-all space-y-2 cursor-pointer group flex flex-col justify-between"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-black text-amber-400 bg-amber-950/80 border border-amber-900 px-2.5 py-1 rounded-lg flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-amber-400 stroke-[2.5]" />
                        {evt.time || '08:00'}
                      </span>
                      <span className={`text-[10px] font-black px-2 py-0.5 rounded border ${
                        evt.status === 'Zakończone' ? 'bg-emerald-950/60 text-emerald-300 border-emerald-900/80' :
                        evt.status === 'Anulowane' ? 'bg-slate-900 text-slate-400 border-slate-800' :
                        evt.status === 'W trakcie' ? 'bg-blue-950/60 text-blue-300 border-blue-900/80' :
                        'bg-amber-950/60 text-amber-300 border-amber-900/80'
                      }`}>
                        {evt.status}
                      </span>
                    </div>

                    <h4 className="font-black text-white text-sm line-clamp-2 group-hover:text-amber-400 transition-colors">
                      {evt.title}
                    </h4>

                    {(evt.vehicleInfo || evt.licensePlate) && (
                      <p className="text-xs text-slate-300 font-semibold flex items-center gap-1.5 truncate">
                        <Car className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                        <span>{evt.vehicleInfo}</span>
                        {evt.licensePlate && (
                          <span className="font-mono text-[10px] text-white bg-slate-800 px-1.5 py-0.5 rounded border border-slate-700 ml-1">
                            {evt.licensePlate}
                          </span>
                        )}
                      </p>
                    )}

                    {(evt.clientName || evt.clientPhone) && (
                      <p className="text-xs text-slate-400 font-medium flex items-center gap-1.5 truncate">
                        <User className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                        <span>{evt.clientName || 'Brak danych klienta'}</span>
                        {evt.clientPhone && (
                          <span className="text-slate-300 font-mono text-[11px] ml-1">
                            ({formatPhoneNumber(evt.clientPhone)})
                          </span>
                        )}
                      </p>
                    )}

                    {evt.description && (
                      <p className="text-xs text-slate-400 line-clamp-2 italic bg-slate-900/50 p-2 rounded border border-slate-800">
                        "{evt.description}"
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 3. DUAL GRID: active garage checklist & warehouse/blacklist warnings */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Active Garage Lift Checklist (8 cols) */}
        <div className="lg:col-span-8 bg-slate-900 border-2 border-slate-800 rounded-2xl p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b-2 border-slate-800 pb-3">
            <h3 className="font-black text-white text-base font-sans tracking-tight flex items-center gap-2">
              <Wrench className="w-5 h-5 text-amber-500 stroke-[2]" />
              Aktualnie na warsztacie ({activeRepairs.length + pendingRepairs.length})
            </h3>
            <button
              onClick={() => onSwitchTab('naprawy')}
              className="text-xs text-amber-500 font-bold hover:underline flex items-center gap-0.5 cursor-pointer"
            >
              Pełna lista zapytań
              <ChevronRight className="w-4 h-4 stroke-[2.5]" />
            </button>
          </div>

          <div className="space-y-3">
            {[...activeRepairs, ...pendingRepairs].length === 0 ? (
              <div className="text-center py-12 text-slate-400 text-xs font-bold">
                <ShieldCheck className="w-12 h-12 stroke-[1.5] text-emerald-400 mx-auto mb-2" />
                Warsztat jest obecnie pusty. Wszystkie zlecenia zostały ukończone!
              </div>
            ) : (
              [...activeRepairs, ...pendingRepairs].map((repair) => {
                const car = vehicles.find(v => v.id === repair.vehicleId);
                const isClientBlacklisted = car
                  ? blacklist.some(entry => entry.phoneNumber.replace(/\D/g, '') === car.ownerPhone.replace(/\D/g, ''))
                  : false;

                return (
                  <div
                    key={repair.id}
                    onClick={() => {
                      if (repair.vehicleId) {
                        if (onSelectVehicle) onSelectVehicle(repair.vehicleId);
                        onSwitchTab('pojazdy');
                      } else {
                        if (onSelectRepair) onSelectRepair(repair.id);
                        onSwitchTab('naprawy');
                      }
                    }}
                    className="p-4 bg-slate-950 border-2 border-slate-800 hover:border-amber-500/60 rounded-xl transition-all flex flex-col md:flex-row justify-between items-start md:items-center gap-3 shadow-xs cursor-pointer group"
                  >
                    <div className="space-y-2 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className={`text-[10px] font-black px-2.5 py-1 rounded-md border ${
                          repair.status === 'W trakcie' 
                            ? 'bg-blue-950 text-blue-300 border-blue-900' 
                            : 'bg-amber-950 text-amber-300 border-amber-900'
                        }`}>
                          {repair.status}
                        </span>
                        {car && (
                          <span className="text-xs text-white font-black font-sans bg-slate-900 px-2 py-0.5 rounded border border-slate-800">
                            {car.brand} {car.model} ({car.licensePlate})
                          </span>
                        )}
                        {isClientBlacklisted && (
                          <span className="text-[10px] bg-red-600 text-white font-black px-2 py-0.5 rounded border border-red-700 animate-pulse">
                            ⚠️ CZARNA LISTA!
                          </span>
                        )}
                      </div>
                      
                      <h4 className="font-black text-white text-sm font-sans line-clamp-1 group-hover:text-amber-400 transition-colors">
                        {repair.title}
                      </h4>

                      <p className="text-xs text-slate-300 font-semibold line-clamp-1">
                        {repair.description}
                      </p>
                    </div>

                    <div className="flex items-center justify-between md:justify-end gap-3 w-full md:w-auto shrink-0 pt-2 md:pt-0 border-t md:border-t-0 border-slate-800">
                      <div className="text-left md:text-right">
                        <span className="text-[10px] text-slate-400 block font-black uppercase tracking-wider">Koszt łączny</span>
                        <span className="font-mono text-base font-black text-emerald-400">{formatCurrency(repair.cost)}</span>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          if (repair.vehicleId) {
                            if (onSelectVehicle) onSelectVehicle(repair.vehicleId);
                            onSwitchTab('pojazdy');
                          } else {
                            if (onSelectRepair) onSelectRepair(repair.id);
                            onSwitchTab('naprawy');
                          }
                        }}
                        className="p-2 bg-amber-700 hover:bg-amber-600 text-white rounded-lg border border-amber-800 transition-all cursor-pointer flex items-center justify-center shadow-xs"
                        title="Przejdź do karty"
                      >
                        <ArrowRight className="w-4 h-4 text-white stroke-[2]" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Right Warnings Panel (4 cols) */}
        <div className="lg:col-span-4 space-y-6">
          
          {/* Critical short-stock warnings */}
          <div className="bg-slate-900 border-2 border-slate-800 rounded-2xl p-6 shadow-sm space-y-4">
            <h3 className="font-black text-white text-xs uppercase tracking-wider flex items-center gap-1.5 border-b-2 border-slate-800 pb-3">
              <AlertTriangle className="w-4.5 h-4.5 text-amber-500 stroke-[2.5]" />
              Alerty Magazynowe ({lowStockParts.length})
            </h3>

            {lowStockParts.length === 0 ? (
              <div className="p-4 bg-emerald-950/55 border-2 border-emerald-900 text-emerald-300 rounded-xl text-center text-xs font-black">
                Wszystkie stany magazynowe są bezpieczne!
              </div>
            ) : (
              <div className="space-y-2.5 max-h-[25vh] overflow-y-auto pr-1">
                {lowStockParts.slice(0, 5).map(part => (
                  <div
                    key={part.id}
                    onClick={() => {
                      if (onSelectPart) onSelectPart(part.id);
                      onSwitchTab('magazyn');
                    }}
                    className="p-3 bg-red-950/40 hover:bg-red-950/80 border-2 border-red-900 rounded-xl flex items-center justify-between gap-2 text-xs cursor-pointer transition-all hover:scale-[1.01]"
                  >
                    <div>
                      <span className="font-black text-white block line-clamp-1">{part.name}</span>
                      <span className="font-mono text-[10px] text-slate-300 font-semibold block mt-0.5">Kod: {part.code} | Lokalizacja: {part.location}</span>
                    </div>
                    <span className="bg-red-900 text-red-200 border border-red-800 font-mono font-black px-2.5 py-1 rounded-md shrink-0">
                      Stan: {part.quantity}
                    </span>
                  </div>
                ))}
                {lowStockParts.length > 5 && (
                  <button
                    onClick={() => onSwitchTab('magazyn')}
                    className="w-full text-center text-xs text-amber-500 font-bold hover:underline block pt-2 cursor-pointer"
                  >
                    Zobacz pozostałe {lowStockParts.length - 5} braków...
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Tips / Blacklist warnings summary */}
          <div className="bg-slate-900 border-2 border-slate-800 rounded-2xl p-5 space-y-3 shadow-xs">
            <h4 className="font-black text-white text-xs uppercase tracking-wider flex items-center gap-1.5">
              <ShieldAlert className="w-4.5 h-4.5 text-amber-500 stroke-[2]" />
              Szybka Porada Warsztatowa
            </h4>
            <p className="text-xs text-slate-300 leading-relaxed font-medium">
              Zawsze przed przystąpieniem do zamawiania kosztownych, dedykowanych części wpisz numer telefonu klienta podczas rejestracji lub sprawdź w wyszukiwarce. Jeżeli klient nie odbierał w przeszłości części lub był konfliktowy, system wyświetli czerwone ostrzeżenie.
            </p>
          </div>

        </div>

      </div>

      {/* Detail Modal Pop-up */}
      {selectedDetail && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-fade-in overflow-y-auto"
          onClick={() => setSelectedDetail(null)}
        >
          <div
            className="relative w-full max-w-3xl bg-slate-900 border-2 border-slate-700 rounded-2xl shadow-2xl p-6 text-white my-8 max-h-[90vh] overflow-y-auto space-y-6"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Close Button */}
            <button
              type="button"
              onClick={() => setSelectedDetail(null)}
              className="absolute top-4 right-4 p-2 text-slate-400 hover:text-white bg-slate-800 hover:bg-slate-700 rounded-xl transition-colors cursor-pointer border border-slate-700"
              title="Zamknij"
            >
              <X className="w-5 h-5" />
            </button>

            {/* Detail Content based on type */}
            {selectedDetail.type === 'vehicle' && (
              <VehicleDetailView
                vehicle={selectedDetail.vehicle}
                repairs={repairs}
                onOpenRepair={(r) => setSelectedDetail({ type: 'repair', repair: r })}
                onSwitchTab={onSwitchTab}
                onSelectVehicle={onSelectVehicle}
                onClose={() => setSelectedDetail(null)}
              />
            )}

            {selectedDetail.type === 'repair' && (
              <RepairDetailView
                repair={selectedDetail.repair}
                vehicles={vehicles}
                onSwitchTab={onSwitchTab}
                onSelectRepair={onSelectRepair}
                onSelectVehicle={onSelectVehicle}
                onClose={() => setSelectedDetail(null)}
              />
            )}

            {selectedDetail.type === 'part' && (
              <PartDetailView
                part={selectedDetail.part}
                onSwitchTab={onSwitchTab}
                onSelectPart={onSelectPart}
                onClose={() => setSelectedDetail(null)}
              />
            )}

            {selectedDetail.type === 'blacklist' && (
              <BlacklistDetailView
                entry={selectedDetail.entry}
                onSwitchTab={onSwitchTab}
                onClose={() => setSelectedDetail(null)}
              />
            )}

            {selectedDetail.type === 'calendarEvent' && (
              <CalendarEventDetailView
                event={selectedDetail.event}
                blacklist={blacklist}
                onSwitchTab={onSwitchTab}
                onClose={() => setSelectedDetail(null)}
              />
            )}
          </div>
        </div>
      )}

    </div>
  );
}

// ==========================================
// HELPER DETAIL VIEWS FOR MODAL
// ==========================================

function VehicleDetailView({
  vehicle,
  repairs,
  onOpenRepair,
  onSwitchTab,
  onSelectVehicle,
  onClose
}: {
  vehicle: Vehicle;
  repairs: Repair[];
  onOpenRepair: (repair: Repair) => void;
  onSwitchTab: (tab: string) => void;
  onSelectVehicle: (id: string) => void;
  onClose: () => void;
}) {
  const vehicleRepairs = repairs
    .filter(r => r.vehicleId === vehicle.id)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="border-b border-slate-800 pb-4 pr-8">
        <div className="flex items-center gap-2 text-amber-500 font-extrabold text-xs uppercase tracking-wider mb-1">
          <Car className="w-5 h-5" />
          Szczegóły Pojazdu
        </div>
        <h2 className="text-2xl font-black text-white">
          {vehicle.brand} {vehicle.model} <span className="text-slate-400">({vehicle.year})</span>
        </h2>
        <div className="flex flex-wrap items-center gap-2 mt-2">
          <span className="font-mono text-xs text-white bg-slate-800 px-2.5 py-1 rounded border border-slate-700 font-bold">
            Rejestracja: {vehicle.licensePlate}
          </span>
          {vehicle.vin && (
            <span className="font-mono text-xs text-amber-400 bg-amber-950/40 px-2.5 py-1 rounded border border-amber-900/60 font-bold">
              VIN: {vehicle.vin}
            </span>
          )}
        </div>
      </div>

      {/* Owner Info */}
      <div className="bg-slate-950 p-4 rounded-xl border border-slate-800 space-y-2">
        <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
          <User className="w-4 h-4 text-amber-500" />
          Dane Właściciela
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
          <div>
            <span className="text-slate-400 font-medium">Imię i nazwisko / Firma: </span>
            <span className="text-white font-bold">{vehicle.ownerName}</span>
          </div>
          <div>
            <span className="text-slate-400 font-medium">Telefon kontaktowy: </span>
            <span className="text-amber-400 font-mono font-bold">{formatPhoneNumber(vehicle.ownerPhone)}</span>
          </div>
        </div>
      </div>

      {/* Tech Specs */}
      <div className="bg-slate-950 p-4 rounded-xl border border-slate-800 space-y-3">
        <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
          <Info className="w-4 h-4 text-amber-500" />
          Specyfikacja Techniczna
        </h3>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
          <div className="bg-slate-900 p-2.5 rounded-lg border border-slate-800">
            <span className="text-slate-400 text-[10px] block uppercase font-bold">Silnik / Oznaczenie</span>
            <span className="text-white font-bold block">{vehicle.engine || '-'} {vehicle.engineDesignation ? `(${vehicle.engineDesignation})` : ''}</span>
          </div>
          <div className="bg-slate-900 p-2.5 rounded-lg border border-slate-800">
            <span className="text-slate-400 text-[10px] block uppercase font-bold">Pojemność / Moc</span>
            <span className="text-white font-bold block">{vehicle.engineCapacity ? `${vehicle.engineCapacity} cm³` : '-'} / {vehicle.powerHp ? `${vehicle.powerHp} KM` : '-'}</span>
          </div>
          <div className="bg-slate-900 p-2.5 rounded-lg border border-slate-800">
            <span className="text-slate-400 text-[10px] block uppercase font-bold">Rodzaj paliwa</span>
            <span className="text-white font-bold block">{vehicle.fuelType || '-'}</span>
          </div>
          <div className="bg-slate-900 p-2.5 rounded-lg border border-slate-800">
            <span className="text-slate-400 text-[10px] block uppercase font-bold">Przebieg</span>
            <span className="text-white font-bold font-mono block">{vehicle.mileage ? `${vehicle.mileage.toLocaleString()} km` : '-'}</span>
          </div>
          <div className="bg-slate-900 p-2.5 rounded-lg border border-slate-800">
            <span className="text-slate-400 text-[10px] block uppercase font-bold">Skrzynia / Napęd</span>
            <span className="text-white font-bold block">{vehicle.transmission || '-'} / {vehicle.driveType || '-'}</span>
          </div>
          <div className="bg-slate-900 p-2.5 rounded-lg border border-slate-800">
            <span className="text-slate-400 text-[10px] block uppercase font-bold">Typ nadwozia</span>
            <span className="text-white font-bold block">{vehicle.bodyType || '-'}</span>
          </div>
        </div>
      </div>

      {/* Repair History */}
      <div className="space-y-3">
        <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-400 flex items-center justify-between">
          <span className="flex items-center gap-1.5">
            <Wrench className="w-4 h-4 text-amber-500" />
            Historia Napraw ({vehicleRepairs.length})
          </span>
        </h3>

        {vehicleRepairs.length === 0 ? (
          <div className="p-4 bg-slate-950 rounded-xl border border-slate-800 text-center text-xs text-slate-400 font-medium">
            Brak zarejestrowanych napraw dla tego pojazdu.
          </div>
        ) : (
          <div className="space-y-2 max-h-[220px] overflow-y-auto pr-1">
            {vehicleRepairs.map(r => (
              <div
                key={r.id}
                onClick={() => onOpenRepair(r)}
                className="p-3 bg-slate-950 hover:bg-slate-850 border border-slate-800 hover:border-amber-500/60 rounded-xl flex items-center justify-between gap-3 cursor-pointer transition-colors group"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2">
                    {r.repairNumber && (
                      <span className="font-mono text-[9px] font-black text-amber-500 bg-amber-950/50 border border-amber-900/45 px-1.5 py-0.5 rounded">
                        {r.repairNumber}
                      </span>
                    )}
                    <span className={`text-[9px] font-bold px-2 py-0.5 rounded border ${
                      r.status === 'Zakończone' ? 'bg-emerald-950/40 text-emerald-300 border-emerald-900/60' :
                      r.status === 'Anulowane' ? 'bg-slate-900 text-slate-400 border-slate-800' :
                      r.status === 'W trakcie' ? 'bg-blue-950/40 text-blue-300 border-blue-900/60' :
                      'bg-amber-950/40 text-amber-300 border-amber-900/60'
                    }`}>
                      {r.status}
                    </span>
                    <span className="text-[10px] text-slate-400 font-mono">
                      {formatDate(r.createdAt)}
                    </span>
                  </div>
                  <h4 className="text-xs font-bold text-white group-hover:text-amber-400 transition-colors truncate">
                    {r.title}
                  </h4>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="font-mono text-xs font-bold text-emerald-400">
                    {formatCurrency(r.cost)}
                  </span>
                  <ChevronRight className="w-4 h-4 text-slate-500 group-hover:text-white" />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Footer Buttons */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 border-t border-slate-800 pt-4">
        <button
          type="button"
          onClick={() => {
            onSelectVehicle(vehicle.id);
            onSwitchTab('pojazdy');
            onClose();
          }}
          className="w-full sm:w-auto px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold rounded-xl border border-slate-700 transition-colors flex items-center justify-center gap-2 cursor-pointer"
        >
          <span>Otwórz w Dziale Pojazdów</span>
          <ExternalLink className="w-3.5 h-3.5 text-slate-400" />
        </button>
        <button
          type="button"
          onClick={onClose}
          className="w-full sm:w-auto px-6 py-2.5 bg-amber-700 hover:bg-amber-600 text-white text-xs font-bold rounded-xl border border-amber-800 transition-colors cursor-pointer"
        >
          Zamknij Okno
        </button>
      </div>
    </div>
  );
}

function RepairDetailView({
  repair,
  vehicles,
  onSwitchTab,
  onSelectRepair,
  onSelectVehicle,
  onClose
}: {
  repair: Repair & { vehicle?: Vehicle };
  vehicles: Vehicle[];
  onSwitchTab: (tab: string) => void;
  onSelectRepair?: (id: string) => void;
  onSelectVehicle: (id: string) => void;
  onClose: () => void;
}) {
  const car = repair.vehicle || vehicles.find(v => v.id === repair.vehicleId);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="border-b border-slate-800 pb-4 pr-8">
        <div className="flex items-center gap-2 text-amber-500 font-extrabold text-xs uppercase tracking-wider mb-1">
          <Wrench className="w-5 h-5" />
          Szczegóły Naprawy / Zlecenia
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xl font-black text-white">
            {repair.title}
          </h2>
          <div className="flex items-center gap-2">
            {repair.repairNumber && (
              <span className="font-mono text-xs font-black text-amber-400 bg-amber-950/60 border border-amber-800/80 px-2.5 py-1 rounded">
                {repair.repairNumber}
              </span>
            )}
            <span className="font-mono text-xs font-black text-amber-300 bg-amber-950/40 border border-amber-800/60 px-2.5 py-1 rounded">
              #{repair.id.replace('r-', '')}
            </span>
            <span className={`text-xs font-bold px-3 py-1 rounded border ${
              repair.status === 'Zakończone' ? 'bg-emerald-950/60 text-emerald-300 border-emerald-800' :
              repair.status === 'Anulowane' ? 'bg-slate-900 text-slate-400 border-slate-800' :
              repair.status === 'W trakcie' ? 'bg-blue-950/60 text-blue-300 border-blue-800' :
              'bg-amber-950/60 text-amber-300 border-amber-800'
            }`}>
              {repair.status}
            </span>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3 mt-2 text-xs text-slate-400 font-medium">
          <span>Data przyjęcia: <strong className="text-white font-mono">{formatDate(repair.createdAt)}</strong></span>
          {repair.completedAt && (
            <span>Data ukończenia: <strong className="text-emerald-400 font-mono">{formatDate(repair.completedAt)}</strong></span>
          )}
        </div>
      </div>

      {/* Vehicle / Client Info Box */}
      <div className="bg-slate-950 p-4 rounded-xl border border-slate-800 space-y-2">
        <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
          <Car className="w-4 h-4 text-amber-500" />
          Pojazd i Właściciel / Klient
        </h3>
        {car ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
            <div>
              <span className="text-slate-400 font-medium">Pojazd: </span>
              <span className="text-white font-bold">{car.brand} {car.model} ({car.year})</span>
            </div>
            <div>
              <span className="text-slate-400 font-medium">Rejestracja / VIN: </span>
              <span className="text-amber-400 font-mono font-bold">{car.licensePlate}</span>
              {car.vin && <span className="text-slate-400 font-mono ml-1">({car.vin})</span>}
            </div>
            <div>
              <span className="text-slate-400 font-medium">Właściciel: </span>
              <span className="text-white font-bold">{car.ownerName}</span>
            </div>
            <div>
              <span className="text-slate-400 font-medium">Telefon: </span>
              <span className="text-amber-400 font-mono font-bold">{formatPhoneNumber(car.ownerPhone)}</span>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
            {repair.clientName && (
              <div>
                <span className="text-slate-400 font-medium">Klient: </span>
                <span className="text-white font-bold">{repair.clientName}</span>
              </div>
            )}
            {repair.clientPhone && (
              <div>
                <span className="text-slate-400 font-medium">Telefon: </span>
                <span className="text-amber-400 font-mono font-bold">{formatPhoneNumber(repair.clientPhone)}</span>
              </div>
            )}
            {repair.shippingAddress && (
              <div className="sm:col-span-2">
                <span className="text-slate-400 font-medium">Adres wysyłki / dostawy: </span>
                <span className="text-white font-bold">{repair.shippingAddress}</span>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Description & Work done */}
      <div className="bg-slate-950 p-4 rounded-xl border border-slate-800 space-y-3 text-xs">
        <div>
          <span className="text-slate-400 font-extrabold uppercase tracking-wider block mb-1">Opis usterki / zakres prac</span>
          <p className="text-slate-200 font-medium bg-slate-900 p-3 rounded-lg border border-slate-800 whitespace-pre-wrap">
            {repair.description || 'Brak dodatkowego opisu.'}
          </p>
        </div>

        {repair.completedDetails && (
          <div>
            <span className="text-emerald-400 font-extrabold uppercase tracking-wider block mb-1">Wykonane czynności & Podsumowanie</span>
            <p className="text-emerald-100 font-medium bg-emerald-950/30 p-3 rounded-lg border border-emerald-900/60 whitespace-pre-wrap">
              {repair.completedDetails}
            </p>
          </div>
        )}

        {repair.diagnosticsFileName && (
          <div className="flex items-center gap-2 p-2.5 bg-blue-950/40 border border-blue-900/60 rounded-lg text-blue-300">
            <FileText className="w-4 h-4 shrink-0 text-blue-400" />
            <span className="font-bold truncate">Załączona diagnostyka: {repair.diagnosticsFileName}</span>
          </div>
        )}
      </div>

      {/* Parts Used Table */}
      {repair.partsUsed && repair.partsUsed.length > 0 && (
        <div className="space-y-2">
          <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
            <Package className="w-4 h-4 text-amber-500" />
            Użyte części ({repair.partsUsed.length})
          </h3>
          <div className="bg-slate-950 rounded-xl border border-slate-800 overflow-hidden text-xs">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-900 text-slate-400 border-b border-slate-800 text-[10px] uppercase font-extrabold">
                  <th className="p-2.5">Nazwa części</th>
                  <th className="p-2.5">Kod</th>
                  <th className="p-2.5 text-center">Ilość</th>
                  <th className="p-2.5 text-right">Cena jedn.</th>
                  <th className="p-2.5 text-right">Suma</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-850">
                {repair.partsUsed.map((p, idx) => (
                  <tr key={idx} className="hover:bg-slate-900/50">
                    <td className="p-2.5 font-bold text-white">{p.name}</td>
                    <td className="p-2.5 font-mono text-slate-300">{p.code}</td>
                    <td className="p-2.5 text-center font-mono font-bold text-slate-200">{p.quantity} szt.</td>
                    <td className="p-2.5 text-right font-mono text-slate-300">{formatCurrency(p.price)}</td>
                    <td className="p-2.5 text-right font-mono font-bold text-emerald-400">{formatCurrency(p.price * p.quantity)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Financial Summary */}
      <div className="bg-slate-950 p-4 rounded-xl border border-slate-800 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 text-xs">
        <div className="space-y-1">
          <div className="text-slate-400">Robocizna: <span className="font-mono text-slate-200 font-bold">{formatCurrency(repair.laborCost || 0)}</span></div>
          <div className="text-slate-400">Części: <span className="font-mono text-slate-200 font-bold">{formatCurrency(repair.partsCost || 0)}</span></div>
        </div>
        <div className="text-left sm:text-right border-t sm:border-t-0 border-slate-800 pt-2 sm:pt-0 w-full sm:w-auto">
          <span className="text-[10px] uppercase font-extrabold text-slate-400 block">Koszt Łączny</span>
          <span className="text-2xl font-black font-mono text-emerald-400">{formatCurrency(repair.cost)}</span>
        </div>
      </div>

      {/* Footer Buttons */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 border-t border-slate-800 pt-4">
        <button
          type="button"
          onClick={() => {
            if (repair.vehicleId) {
              if (onSelectVehicle) onSelectVehicle(repair.vehicleId);
              onSwitchTab('pojazdy');
            } else {
              if (onSelectRepair) onSelectRepair(repair.id);
              onSwitchTab('naprawy');
            }
            onClose();
          }}
          className="w-full sm:w-auto px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold rounded-xl border border-slate-700 transition-colors flex items-center justify-center gap-2 cursor-pointer"
        >
          <span>{repair.vehicleId ? 'Otwórz w Dziale Pojazdy' : 'Otwórz w Dziale Napraw'}</span>
          <ExternalLink className="w-3.5 h-3.5 text-slate-400" />
        </button>
        <button
          type="button"
          onClick={onClose}
          className="w-full sm:w-auto px-6 py-2.5 bg-amber-700 hover:bg-amber-600 text-white text-xs font-bold rounded-xl border border-amber-800 transition-colors cursor-pointer"
        >
          Zamknij Okno
        </button>
      </div>
    </div>
  );
}

function PartDetailView({
  part,
  onSwitchTab,
  onSelectPart,
  onClose
}: {
  part: Part;
  onSwitchTab: (tab: string) => void;
  onSelectPart?: (id: string) => void;
  onClose: () => void;
}) {
  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="border-b border-slate-800 pb-4 pr-8">
        <div className="flex items-center gap-2 text-amber-500 font-extrabold text-xs uppercase tracking-wider mb-1">
          <Package className="w-5 h-5" />
          Szczegóły Części z Magazynu
        </div>
        <h2 className="text-2xl font-black text-white">{part.name}</h2>
        <div className="mt-2">
          <span className="font-mono text-xs text-amber-400 bg-amber-950/60 border border-amber-800/80 px-2.5 py-1 rounded font-bold">
            Kod / Numer: {part.code}
          </span>
        </div>
      </div>

      {/* Stock & Price Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
        <div className="bg-slate-950 p-4 rounded-xl border border-slate-800 space-y-1">
          <span className="text-slate-400 font-extrabold uppercase text-[10px]">Stan w magazynie</span>
          <div className="flex items-center gap-2">
            <span className={`text-xl font-black font-mono ${part.quantity > 3 ? 'text-emerald-400' : 'text-rose-400'}`}>
              {part.quantity} szt.
            </span>
            {part.quantity <= 3 && (
              <span className="text-[9px] bg-rose-950 text-rose-300 border border-rose-800 px-1.5 py-0.5 rounded font-bold">
                Niski stan!
              </span>
            )}
          </div>
        </div>

        <div className="bg-slate-950 p-4 rounded-xl border border-slate-800 space-y-1">
          <span className="text-slate-400 font-extrabold uppercase text-[10px]">Cena sprzedaży</span>
          <span className="text-xl font-black font-mono text-emerald-400 block">
            {formatCurrency(part.price)}
          </span>
        </div>

        <div className="bg-slate-950 p-4 rounded-xl border border-slate-800 space-y-1">
          <span className="text-slate-400 font-extrabold uppercase text-[10px]">Lokalizacja</span>
          <span className="text-sm font-bold text-white block">
            {part.location || 'Nieokreślona'}
          </span>
        </div>
      </div>

      {/* Image if present */}
      {part.image && (
        <div className="bg-slate-950 p-4 rounded-xl border border-slate-800 space-y-2">
          <span className="text-xs font-extrabold uppercase text-slate-400 block">Zdjęcie części</span>
          <img src={part.image} alt={part.name} className="max-h-48 rounded-lg object-cover border border-slate-800" />
        </div>
      )}

      {/* Footer Buttons */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 border-t border-slate-800 pt-4">
        <button
          type="button"
          onClick={() => {
            if (onSelectPart) onSelectPart(part.id);
            onSwitchTab('magazyn');
            onClose();
          }}
          className="w-full sm:w-auto px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold rounded-xl border border-slate-700 transition-colors flex items-center justify-center gap-2 cursor-pointer"
        >
          <span>Otwórz w Magazynie</span>
          <ExternalLink className="w-3.5 h-3.5 text-slate-400" />
        </button>
        <button
          type="button"
          onClick={onClose}
          className="w-full sm:w-auto px-6 py-2.5 bg-amber-700 hover:bg-amber-600 text-white text-xs font-bold rounded-xl border border-amber-800 transition-colors cursor-pointer"
        >
          Zamknij Okno
        </button>
      </div>
    </div>
  );
}

function BlacklistDetailView({
  entry,
  onSwitchTab,
  onClose
}: {
  entry: BlacklistEntry;
  onSwitchTab: (tab: string) => void;
  onClose: () => void;
}) {
  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="border-b border-rose-900/60 pb-4 pr-8">
        <div className="flex items-center gap-2 text-rose-400 font-extrabold text-xs uppercase tracking-wider mb-1">
          <ShieldAlert className="w-5 h-5 text-rose-500" />
          Wpis na Czarnej Liście
        </div>
        <h2 className="text-2xl font-black text-white font-mono">
          {formatPhoneNumber(entry.phoneNumber)}
        </h2>
        <p className="text-xs text-slate-400 mt-1">
          Dodano do czarnej listy: <strong className="text-slate-200 font-mono">{formatDate(entry.createdAt)}</strong>
        </p>
      </div>

      {/* Warning Box */}
      <div className="bg-rose-950/30 border-2 border-rose-900/80 p-5 rounded-2xl space-y-2 text-xs">
        <span className="font-extrabold text-rose-300 uppercase tracking-wider block">Powód wpisu / Ostrzeżenie</span>
        <p className="text-rose-100 font-medium leading-relaxed whitespace-pre-wrap text-sm">
          {entry.description}
        </p>
      </div>

      {/* Footer Buttons */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 border-t border-slate-800 pt-4">
        <button
          type="button"
          onClick={() => {
            onSwitchTab('czarna_lista');
            onClose();
          }}
          className="w-full sm:w-auto px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold rounded-xl border border-slate-700 transition-colors flex items-center justify-center gap-2 cursor-pointer"
        >
          <span>Otwórz w Czarnej Liście</span>
          <ExternalLink className="w-3.5 h-3.5 text-slate-400" />
        </button>
        <button
          type="button"
          onClick={onClose}
          className="w-full sm:w-auto px-6 py-2.5 bg-amber-700 hover:bg-amber-600 text-white text-xs font-bold rounded-xl border border-amber-800 transition-colors cursor-pointer"
        >
          Zamknij Okno
        </button>
      </div>
    </div>
  );
}

function CalendarEventDetailView({
  event,
  blacklist,
  onSwitchTab,
  onClose
}: {
  event: CalendarEvent;
  blacklist: BlacklistEntry[];
  onSwitchTab: (tab: string, eventId?: string) => void;
  onClose: () => void;
}) {
  const isBlacklisted = event.clientPhone
    ? blacklist.some(entry => entry.phoneNumber.replace(/\D/g, '') === event.clientPhone.replace(/\D/g, ''))
    : false;

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800 pb-4">
        <div className="flex items-center gap-3">
          <div className="p-3 bg-amber-500/10 border border-amber-500/30 rounded-2xl text-amber-400">
            <Calendar className="w-6 h-6 stroke-[2]" />
          </div>
          <div>
            <span className="text-[10px] font-black uppercase tracking-wider text-amber-500">Szczegóły Wizyty z Kalendarza</span>
            <h3 className="text-xl font-black text-white">{event.title}</h3>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className="font-mono text-xs font-black text-amber-300 bg-amber-950/80 border border-amber-800 px-3 py-1 rounded-xl flex items-center gap-1.5">
            <Clock className="w-4 h-4 text-amber-400" />
            {formatDate(event.date)} o {event.time || '08:00'}
          </span>
          <span className={`text-xs font-black px-3 py-1 rounded-xl border ${
            event.status === 'Zakończone' ? 'bg-emerald-950/80 text-emerald-300 border-emerald-800' :
            event.status === 'Anulowane' ? 'bg-slate-900 text-slate-400 border-slate-800' :
            event.status === 'W trakcie' ? 'bg-blue-950/80 text-blue-300 border-blue-800' :
            'bg-amber-950/80 text-amber-300 border-amber-800'
          }`}>
            {event.status}
          </span>
        </div>
      </div>

      {/* Blacklist Warning */}
      {isBlacklisted && (
        <div className="p-3.5 bg-red-950/90 border-2 border-red-600/80 rounded-xl flex items-center gap-3 text-red-200 text-xs font-bold shadow-lg animate-pulse">
          <ShieldAlert className="w-5 h-5 text-red-400 shrink-0" />
          <div>
            <strong className="text-white uppercase font-black tracking-wide block">UWAGA! KLIENT NA CZARNEJ LIŚCIE!</strong>
            <span>Numer telefonu tego klienta ({event.clientPhone}) znajduje się na Liście Ostrzeżeń!</span>
          </div>
        </div>
      )}

      {/* Main Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Client Box */}
        <div className="p-4 bg-slate-950 border border-slate-800 rounded-xl space-y-2">
          <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
            <User className="w-4 h-4 text-amber-500" /> Dane Klienta
          </div>
          <div className="text-sm font-bold text-white">
            {event.clientName || 'Brak podanego imienia/nazwiska'}
          </div>
          {event.clientPhone ? (
            <a
              href={`tel:${event.clientPhone}`}
              className="inline-flex items-center gap-1.5 text-xs font-mono font-bold text-amber-400 hover:underline bg-slate-900 px-2.5 py-1 rounded-lg border border-slate-800"
            >
              <Phone className="w-3.5 h-3.5" />
              {formatPhoneNumber(event.clientPhone)}
            </a>
          ) : (
            <div className="text-xs text-slate-500 italic">Brak numeru telefonu</div>
          )}
        </div>

        {/* Vehicle Box */}
        <div className="p-4 bg-slate-950 border border-slate-800 rounded-xl space-y-2">
          <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
            <Car className="w-4 h-4 text-amber-500" /> Pojazd Klienta
          </div>
          <div className="text-sm font-bold text-white">
            {event.vehicleInfo || 'Brak opisu pojazdu'}
          </div>
          {event.licensePlate ? (
            <div className="inline-block font-mono text-xs font-extrabold text-white bg-slate-900 border border-slate-700 px-2.5 py-1 rounded-lg">
              {event.licensePlate}
            </div>
          ) : (
            <div className="text-xs text-slate-500 italic">Brak numeru rejestracyjnego</div>
          )}
        </div>
      </div>

      {/* Description Box */}
      {event.description && (
        <div className="p-4 bg-slate-950 border border-slate-800 rounded-xl space-y-1.5">
          <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
            <FileText className="w-4 h-4 text-amber-500" /> Opis i Uwagi Do Wizyty
          </div>
          <p className="text-xs text-slate-200 font-medium whitespace-pre-wrap leading-relaxed">
            {event.description}
          </p>
        </div>
      )}

      {/* Reminders Info */}
      <div className="p-4 bg-slate-950/80 border border-slate-800 rounded-xl space-y-2 text-xs">
        <div className="text-[11px] font-extrabold uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
          <BellRing className="w-4 h-4" /> Ustawienia Przypomnień
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-slate-300">
          <div className="flex items-center gap-2">
            <span className="text-slate-500">Przypomnienie 1:</span>
            <span className="font-bold text-white">{getReminderLabel(event.reminder1 || 'at_time')}</span>
          </div>
          {event.reminder2 && event.reminder2 !== 'none' && (
            <div className="flex items-center gap-2">
              <span className="text-slate-500">Przypomnienie 2:</span>
              <span className="font-bold text-white">{getReminderLabel(event.reminder2)}</span>
            </div>
          )}
          <div className="flex items-center gap-2 col-span-1 sm:col-span-2">
            <span className="text-slate-500">Raport e-mail:</span>
            <span className="font-bold text-emerald-400">
              {event.sendEmailReminder !== false ? '✅ Dołączone do dziennego raportu e-mail' : '❌ Wyłączone z raportu e-mail'}
            </span>
          </div>
        </div>
      </div>

      {/* Modal Actions */}
      <div className="pt-4 border-t border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => {
            onClose();
            onSwitchTab('kalendarz', event.id);
          }}
          className="w-full sm:w-auto px-5 py-2.5 bg-amber-600 hover:bg-amber-500 text-white font-extrabold text-xs rounded-xl transition-all shadow-md flex items-center justify-center gap-2 cursor-pointer"
        >
          <Calendar className="w-4 h-4" />
          Otwórz pełny Terminarz / Edytuj Wizytę
        </button>

        <button
          type="button"
          onClick={onClose}
          className="w-full sm:w-auto px-5 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs rounded-xl border border-slate-700 transition-colors cursor-pointer"
        >
          Zamknij Okno
        </button>
      </div>
    </div>
  );
}
