/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo } from 'react';
import { BlacklistEntry } from '../types';
import { ShieldAlert, Trash2, Phone, FileText, Search, Plus, Calendar, AlertTriangle, Edit, X, Save } from 'lucide-react';
import { formatPhoneNumber, formatDate, matchSearchQuery } from '../utils';

interface BlacklistTabProps {
  blacklist: BlacklistEntry[];
  onAddBlacklist: (phoneNumber: string, description: string) => void;
  onRemoveBlacklist: (id: string) => void;
  onUpdateBlacklist?: (id: string, phoneNumber: string, description: string) => void;
  isExpired?: boolean;
}

export default function BlacklistTab({
  blacklist,
  onAddBlacklist,
  onRemoveBlacklist,
  onUpdateBlacklist,
  isExpired = false
}: BlacklistTabProps) {
  const [phoneNumber, setPhoneNumber] = useState('');
  const [description, setDescription] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Edit Modal State
  const [editingEntry, setEditingEntry] = useState<BlacklistEntry | null>(null);
  const [editPhone, setEditPhone] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editErrorMsg, setEditErrorMsg] = useState('');

  const openEditModal = (entry: BlacklistEntry) => {
    setEditingEntry(entry);
    setEditPhone(entry.phoneNumber);
    setEditDescription(entry.description);
    setEditErrorMsg('');
  };

  const handleEditSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingEntry) return;

    const cleanedPhone = editPhone.replace(/\D/g, '');
    if (!cleanedPhone || cleanedPhone.length < 9) {
      setEditErrorMsg('Podaj poprawny numer telefonu (minimum 9 cyfr).');
      return;
    }

    if (!editDescription.trim()) {
      setEditErrorMsg('Opis jest wymagany (podaj powód wpisu na czarną listę).');
      return;
    }

    // Check if phone number already blacklisted on another entry
    const alreadyExists = blacklist.some(
      entry => entry.id !== editingEntry.id && entry.phoneNumber.replace(/\D/g, '') === cleanedPhone
    );

    if (alreadyExists) {
      setEditErrorMsg('Ten numer telefonu występuje już na czarnej liście.');
      return;
    }

    if (onUpdateBlacklist) {
      onUpdateBlacklist(editingEntry.id, cleanedPhone, editDescription.trim());
    }

    setEditingEntry(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    // Validate phone number
    const cleanedPhone = phoneNumber.replace(/\D/g, '');
    if (!cleanedPhone || cleanedPhone.length < 9) {
      setErrorMsg('Podaj poprawny numer telefonu (minimum 9 cyfr).');
      return;
    }

    if (!description.trim()) {
      setErrorMsg('Opis jest wymagany (podaj powód wpisu na czarną listę).');
      return;
    }

    // Check if phone number already blacklisted
    const alreadyExists = blacklist.some(
      entry => entry.phoneNumber.replace(/\D/g, '') === cleanedPhone
    );

    if (alreadyExists) {
      setErrorMsg('Ten numer telefonu jest już na czarnej liście.');
      return;
    }

    onAddBlacklist(cleanedPhone, description.trim());
    
    // Reset form
    setPhoneNumber('');
    setDescription('');
    setErrorMsg('');
  };

  const filteredBlacklist = useMemo(() => {
    if (!searchQuery || !searchQuery.trim()) return blacklist;
    return blacklist.filter(entry => {
      const formattedPhone = formatPhoneNumber(entry.phoneNumber);
      return matchSearchQuery({
        text: [entry.description],
        codes: [entry.phoneNumber, formattedPhone]
      }, searchQuery);
    });
  }, [blacklist, searchQuery]);

  return (
    <div id="blacklist-tab-container" className="space-y-6">
      {/* Top Header Panel */}
      <div className="bg-red-950 border-2 border-red-800 p-6 rounded-2xl text-white flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-md">
        <div className="flex items-start gap-4">
          <div className="p-3 bg-red-900 rounded-xl border-2 border-red-700 text-red-200 shrink-0">
            <ShieldAlert className="w-6 h-6 animate-pulse" />
          </div>
          <div>
            <h2 className="text-xl font-black font-sans tracking-tight text-red-50">
              Czarna Lista Klientów
            </h2>
            <p className="text-sm text-red-200 mt-1 max-w-xl font-medium">
              System ostrzegania przed nieuczciwymi, konfliktowymi lub niewypłacalnymi klientami. 
              Numery telefonów z tej listy automatycznie wyświetlą duże ostrzeżenie przy otwieraniu zleceń naprawy.
            </p>
          </div>
        </div>
        <div className="bg-red-900/50 px-5 py-2.5 rounded-xl border-2 border-red-700 text-center shrink-0">
          <span className="text-xs text-red-100 font-extrabold block uppercase tracking-wider">Zablokowane Kontakty</span>
          <span className="text-3xl font-black font-mono text-white">{blacklist.length}</span>
        </div>
      </div>

      {/* Main Layout Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        {/* Form Column - Left */}
        <div className="lg:col-span-2">
          <div className="bg-slate-900 border-2 border-slate-800 p-6 rounded-2xl shadow-sm space-y-4">
            <h3 className="font-black text-white text-sm uppercase tracking-wider flex items-center gap-1.5 border-b-2 border-slate-800 pb-3">
              <Plus className="w-4 h-4 text-red-500 stroke-[2.5]" />
              Dodaj Nowy Wpis
            </h3>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-black text-slate-300 uppercase tracking-wider mb-1.5">
                  Numer telefonu *
                </label>
                <div className="relative">
                  <Phone className="absolute left-3 top-3 w-4 h-4 text-slate-400 stroke-[2.5]" />
                  <input
                    type="tel"
                    required
                    placeholder="np. 501 202 303 lub +48..."
                    value={phoneNumber}
                    onChange={(e) => {
                      setPhoneNumber(e.target.value);
                      setErrorMsg('');
                    }}
                    className="w-full pl-10 pr-3 py-2.5 bg-slate-950 border-2 border-slate-800 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-red-600 focus:border-red-600 text-sm font-mono text-white font-black placeholder-slate-500 shadow-inner"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-black text-slate-300 uppercase tracking-wider mb-1.5">
                  Powód wpisu i opis sytuacji *
                </label>
                <div className="relative">
                  <FileText className="absolute left-3 top-3 w-4 h-4 text-slate-400 stroke-[2.5]" />
                  <textarea
                    required
                    rows={4}
                    placeholder="Opisz dokładnie powód (np. Nie płaci w terminie, kłótliwy, nie odbiera części sprowadzanych pod zamówienie)..."
                    value={description}
                    onChange={(e) => {
                      setDescription(e.target.value);
                      setErrorMsg('');
                    }}
                    className="w-full pl-10 pr-3 py-2.5 bg-slate-950 border-2 border-slate-800 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-red-600 focus:border-red-600 text-sm text-white font-bold placeholder-slate-500 shadow-inner"
                  />
                </div>
              </div>

              {errorMsg && (
                <div className="p-3 bg-red-950/60 border-2 border-red-900 rounded-lg flex items-start gap-2 text-xs text-red-200 font-bold">
                  <AlertTriangle className="w-4 h-4 shrink-0 text-red-500 stroke-[2.5]" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={isExpired}
                className={`w-full py-3 text-white font-black rounded-lg text-sm transition-all shadow-md flex items-center justify-center gap-2 border-2 ${isExpired ? 'bg-slate-800 text-slate-500 border-slate-700 cursor-not-allowed opacity-60' : 'bg-red-600 hover:bg-red-500 border-red-800 cursor-pointer'}`}
              >
                <ShieldAlert className="w-4 h-4 stroke-[2.5]" />
                {isExpired ? "Wersja Wygasła" : "Dodaj na Czarną Listę"}
              </button>
            </form>
          </div>
        </div>

        {/* Database List Column - Right */}
        <div className="lg:col-span-3 space-y-4">
          {/* Search blacklist */}
          <div className="relative">
            <Search className="absolute left-4 top-3.5 w-5 h-5 text-slate-400 stroke-[2.5]" />
            <input
              id="blacklist-search-input"
              type="text"
              placeholder="Wyszukaj zablokowany numer lub słowa w opisie..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-12 pr-4 py-3.5 bg-slate-950 border-2 border-slate-800 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-red-600 focus:border-red-600 text-sm text-white font-bold placeholder-slate-500 shadow-inner"
            />
          </div>

          {/* Blacklist cards */}
          {filteredBlacklist.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 px-4 bg-slate-900 rounded-2xl border-2 border-dashed border-slate-800 text-center shadow-sm">
              <Phone className="w-12 h-12 text-slate-500 mb-2" />
              <p className="text-white font-bold">Czysta kartoteka</p>
              <p className="text-slate-400 text-xs mt-1 font-semibold">Brak numerów pasujących do wyszukiwania na czarnej liście.</p>
            </div>
          ) : (
            <div className="space-y-3.5">
              {filteredBlacklist.map((entry) => (
                <div
                  key={entry.id}
                  className="bg-slate-900 border-l-4 border-l-red-600 border-2 border-slate-800 rounded-xl p-5 hover:shadow-xs hover:border-slate-750 transition-all space-y-3 shadow-sm"
                >
                  <div className="flex items-start justify-between gap-2 border-b border-slate-800 pb-2">
                    <div className="flex items-center gap-2.5">
                      <div className="p-2 bg-red-950 text-red-400 rounded-lg border-2 border-red-900 shrink-0">
                        <Phone className="w-4 h-4 stroke-[2.5]" />
                      </div>
                      <div>
                        <span className="font-mono text-base font-black text-white tracking-wide">
                          {formatPhoneNumber(entry.phoneNumber)}
                        </span>
                        <div className="flex items-center gap-1 text-[11px] text-slate-400 mt-0.5 font-bold">
                          <Calendar className="w-3.5 h-3.5 text-slate-500 stroke-[2]" />
                          <span>Dodano: {formatDate(entry.createdAt)}</span>
                        </div>
                      </div>
                    </div>
                    
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        onClick={() => !isExpired && openEditModal(entry)}
                        disabled={isExpired}
                        className={`p-1.5 rounded-lg border transition-all flex items-center gap-1 text-xs font-black shadow-xs ${isExpired ? 'text-slate-650 border-slate-850 cursor-not-allowed opacity-40' : 'text-slate-300 hover:text-amber-400 hover:bg-slate-950 border-slate-800 hover:border-amber-800/80 cursor-pointer'}`}
                        title={isExpired ? "Wersja Wygasła" : "Edytuj wpis"}
                      >
                        <Edit className="w-3.5 h-3.5" />
                        Edytuj
                      </button>

                      {confirmDeleteId === entry.id ? (
                        <div className="flex items-center gap-1.5 animate-fade-in bg-slate-950 p-1 rounded-lg border border-red-900">
                          <span className="text-[10px] text-red-400 font-bold uppercase tracking-wider px-1">Usunąć?</span>
                          <button
                            onClick={() => {
                              onRemoveBlacklist(entry.id);
                              setConfirmDeleteId(null);
                            }}
                            className="px-2 py-0.5 bg-red-600 hover:bg-red-500 text-white font-black text-xs rounded transition-all cursor-pointer shadow-sm border border-red-700"
                          >
                            Tak
                          </button>
                          <button
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-2 py-0.5 bg-slate-900 hover:bg-slate-800 text-slate-300 font-bold text-xs rounded transition-all cursor-pointer border border-slate-800"
                          >
                            Nie
                          </button>
                        </div>
                      ) : (
                        <button
                          id={`btn-remove-blacklist-${entry.id}`}
                          onClick={() => !isExpired && setConfirmDeleteId(entry.id)}
                          disabled={isExpired}
                          className={`p-1.5 rounded-lg border transition-all flex items-center gap-1 text-xs font-black shadow-xs ${isExpired ? 'text-slate-650 border-slate-850 cursor-not-allowed opacity-40' : 'text-slate-400 hover:text-emerald-400 hover:bg-slate-950 border-slate-800 hover:border-emerald-800 cursor-pointer'}`}
                          title={isExpired ? "Wersja Wygasła" : "Usuń z czarnej listy"}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Ułaskaw
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="p-3 bg-red-950/40 border border-red-900/60 rounded-lg">
                    <p className="text-sm text-red-200 font-sans font-bold leading-relaxed">
                      {entry.description}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* EDIT BLACKLIST MODAL */}
      {editingEntry && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="bg-slate-900 border-2 border-slate-800 rounded-2xl w-full max-w-lg overflow-hidden shadow-2xl flex flex-col max-h-[90vh]">
            <div className="p-5 bg-slate-950 border-b border-slate-800 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-amber-950 text-amber-400 border border-amber-800 rounded-lg">
                  <Edit className="w-5 h-5 stroke-[2.5]" />
                </div>
                <div>
                  <h3 className="font-black text-white text-base tracking-tight">Edycja Wpisu na Czarnej Liście</h3>
                  <p className="text-xs text-slate-400 font-semibold mt-0.5">Zaktualizuj numer lub powód ostrzeżenia</p>
                </div>
              </div>
              <button
                onClick={() => setEditingEntry(null)}
                className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-all cursor-pointer"
              >
                <X className="w-5 h-5 stroke-[2.5]" />
              </button>
            </div>

            <form onSubmit={handleEditSubmit} className="p-6 space-y-4 overflow-y-auto">
              <div>
                <label className="block text-xs font-black text-slate-300 uppercase tracking-wider mb-1.5">
                  Numer telefonu *
                </label>
                <div className="relative">
                  <Phone className="absolute left-3 top-3 w-4 h-4 text-slate-400 stroke-[2.5]" />
                  <input
                    type="tel"
                    required
                    placeholder="np. 501 202 303 lub +48..."
                    value={editPhone}
                    onChange={(e) => {
                      setEditPhone(e.target.value);
                      setEditErrorMsg('');
                    }}
                    className="w-full pl-10 pr-3 py-2.5 bg-slate-950 border-2 border-slate-800 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-amber-500 focus:border-amber-500 text-sm font-mono text-white font-black placeholder-slate-500 shadow-inner"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-black text-slate-300 uppercase tracking-wider mb-1.5">
                  Powód wpisu i opis sytuacji *
                </label>
                <div className="relative">
                  <FileText className="absolute left-3 top-3 w-4 h-4 text-slate-400 stroke-[2.5]" />
                  <textarea
                    required
                    rows={4}
                    placeholder="Opisz dokładnie powód..."
                    value={editDescription}
                    onChange={(e) => {
                      setEditDescription(e.target.value);
                      setEditErrorMsg('');
                    }}
                    className="w-full pl-10 pr-3 py-2.5 bg-slate-950 border-2 border-slate-800 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-amber-500 focus:border-amber-500 text-sm text-white font-bold placeholder-slate-500 shadow-inner"
                  />
                </div>
              </div>

              {editErrorMsg && (
                <div className="p-3 bg-red-950/60 border-2 border-red-900 rounded-lg flex items-start gap-2 text-xs text-red-200 font-bold">
                  <AlertTriangle className="w-4 h-4 shrink-0 text-red-500 stroke-[2.5]" />
                  <span>{editErrorMsg}</span>
                </div>
              )}

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setEditingEntry(null)}
                  className="px-4 py-2.5 bg-slate-950 hover:bg-slate-800 text-slate-300 font-bold text-xs rounded-xl border border-slate-800 transition-all cursor-pointer"
                >
                  Anuluj
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 bg-amber-600 hover:bg-amber-500 text-slate-950 font-black text-xs rounded-xl transition-all shadow-md flex items-center gap-2 cursor-pointer border border-amber-500"
                >
                  <Save className="w-4 h-4 stroke-[2.5]" />
                  Zapisz Zmiany
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
