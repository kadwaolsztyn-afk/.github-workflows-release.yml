/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { CalendarEvent } from '../types';
import { playReminderSound, getReminderOffsetMinutes, getReminderLabel, formatDate } from '../utils';
import { BellRing, CheckCircle, Volume2, Clock, Calendar, User, Car, X, ChevronLeft, ChevronRight } from 'lucide-react';

interface CalendarReminderManagerProps {
  events: CalendarEvent[];
}

interface ActiveEventReminder {
  eventId: string;
  event: CalendarEvent;
  keys: string[];
  reminderLabels: string[];
  eventTime: Date;
}

export function CalendarReminderManager({ events }: CalendarReminderManagerProps) {
  const [acknowledgedKeys, setAcknowledgedKeys] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('moto_acknowledged_reminders');
      return saved ? JSON.parse(saved) : [];
    } catch (e) {
      return [];
    }
  });

  const [activeReminders, setActiveReminders] = useState<ActiveEventReminder[]>([]);
  const [currentIndex, setCurrentIndex] = useState<number>(0);

  // Audio playback timing refs
  const lastPlayedTimeRef = useRef<number>(0);
  const lastKeysRef = useRef<string>('');

  // Listen for custom event to trigger instant test reminder popup modal
  useEffect(() => {
    const handleTestReminder = () => {
      const dummyEvent: CalendarEvent = {
        id: 'test-reminder-dummy',
        title: 'Przykładowa wizyta (TEST PRZYPOMNIENIA)',
        description: 'To jest okienko testowe przypomnienia z terminarza Moto-Kartoteka. Pokazuje wybranego klienta, pojazd i godzinę zaplanowanej wizyty.',
        date: new Date().toISOString().split('T')[0],
        time: new Date().toLocaleTimeString('pl-PL', { hour: '2-digit', minute: '2-digit' }),
        clientName: 'Jan Kowalski (Klient Testowy)',
        clientPhone: '500 600 700',
        vehicleInfo: 'Volkswagen Passat B8 2.0 TDI',
        licensePlate: 'NE 45890',
        status: 'Oczekuje',
        reminder1: 'at_time',
        createdAt: new Date().toISOString()
      };

      const testKey = `test_key_${Date.now()}`;
      setActiveReminders(prev => [
        ...prev.filter(r => r.eventId !== dummyEvent.id),
        {
          eventId: dummyEvent.id,
          event: dummyEvent,
          keys: [testKey],
          reminderLabels: ['🔔 TEST OKIENKA PRZYPOMNIENIA'],
          eventTime: new Date()
        }
      ]);
      setCurrentIndex(0);
      playReminderSound();
    };

    window.addEventListener('test-calendar-reminder', handleTestReminder);
    return () => window.removeEventListener('test-calendar-reminder', handleTestReminder);
  }, []);

  // Check events for due reminders every 2 seconds
  useEffect(() => {
    const checkReminders = () => {
      const now = new Date();
      const nowMs = now.getTime();
      const newActiveMap = new Map<string, ActiveEventReminder>();

      for (const event of events) {
        if (!event.date || !event.time) continue;
        if (event.status === 'Zakończone' || event.status === 'Anulowane') continue;

        // Date parsing supporting YYYY-MM-DD, DD.MM.YYYY, DD/MM/YYYY, etc.
        let year = 0, month = 0, day = 0;
        const cleanDate = event.date.trim();
        if (cleanDate.includes('-')) {
          const parts = cleanDate.split('-').map(Number);
          if (parts[0] > 1000) { year = parts[0]; month = parts[1]; day = parts[2]; }
          else { day = parts[0]; month = parts[1]; year = parts[2]; }
        } else if (cleanDate.includes('.')) {
          const parts = cleanDate.split('.').map(Number);
          if (parts[0] > 1000) { year = parts[0]; month = parts[1]; day = parts[2]; }
          else { day = parts[0]; month = parts[1]; year = parts[2]; }
        } else if (cleanDate.includes('/')) {
          const parts = cleanDate.split('/').map(Number);
          if (parts[0] > 1000) { year = parts[0]; month = parts[1]; day = parts[2]; }
          else { day = parts[0]; month = parts[1]; year = parts[2]; }
        }

        if (!year || !month || !day || isNaN(year) || isNaN(month) || isNaN(day)) continue;

        const timeParts = event.time.trim().split(':').map(Number);
        const hours = isNaN(timeParts[0]) ? 8 : timeParts[0];
        const minutes = isNaN(timeParts[1]) ? 0 : timeParts[1];

        const eventDateObj = new Date(year, month - 1, day, hours, minutes);
        const eventTimeMs = eventDateObj.getTime();

        // Check reminder1 and reminder2
        let reminderCodes = [event.reminder1, event.reminder2].filter(
          (c): c is string => Boolean(c) && c !== 'none' && c !== ''
        );

        // Fallback: if no explicit reminder codes defined and not explicitly 'none', default to 'at_time'
        if (reminderCodes.length === 0 && event.reminder1 !== 'none' && event.reminder2 !== 'none') {
          reminderCodes = ['at_time'];
        }

        for (const code of reminderCodes) {
          if (code === 'none') continue;
          const offsetMin = getReminderOffsetMinutes(code);
          if (offsetMin === null) continue;

          const triggerTimeMs = eventTimeMs - offsetMin * 60 * 1000;
          const key = `rem_${event.id}_${code}_${cleanDate}_${event.time}`;
          const eventVersionKey = `rem_event_${event.id}_${cleanDate}_${event.time}`;

          // Skip if user acknowledged this specific reminder key or version of the event
          if (acknowledgedKeys.includes(key) || acknowledgedKeys.includes(eventVersionKey)) continue;

          // Check if current time is past trigger time, but within 24 hours after event
          if (nowMs >= triggerTimeMs && nowMs <= eventTimeMs + 24 * 60 * 60 * 1000) {
            const label = getReminderLabel(code);
            if (!newActiveMap.has(event.id)) {
              newActiveMap.set(event.id, {
                eventId: event.id,
                event,
                keys: [key],
                reminderLabels: [label],
                eventTime: eventDateObj
              });
            } else {
              const existing = newActiveMap.get(event.id)!;
              if (!existing.keys.includes(key)) {
                existing.keys.push(key);
              }
              if (!existing.reminderLabels.includes(label)) {
                existing.reminderLabels.push(label);
              }
            }
          }
        }
      }

      const newActiveList = Array.from(newActiveMap.values());

      // Only update state if active keys/events actually changed to avoid unnecessary re-renders
      setActiveReminders(prev => {
        // Keep dummy test reminder if currently active and not acknowledged
        const dummy = prev.find(r => r.eventId === 'test-reminder-dummy');
        const finalActiveList = [...newActiveList];

        if (dummy) {
          const isDummyAcked = dummy.keys.some(k => acknowledgedKeys.includes(k));
          if (!isDummyAcked) {
            finalActiveList.push(dummy);
          }
        }

        const prevKeys = prev.map(r => `${r.eventId}_${r.keys.join('-')}`).sort().join(';');
        const newKeys = finalActiveList.map(r => `${r.eventId}_${r.keys.join('-')}`).sort().join(';');
        if (prevKeys === newKeys) return prev;
        return finalActiveList;
      });
    };

    checkReminders();
    const interval = setInterval(checkReminders, 2000);
    return () => clearInterval(interval);
  }, [events, acknowledgedKeys]);

  // Adjust current index if array shrinks
  useEffect(() => {
    if (currentIndex >= activeReminders.length && activeReminders.length > 0) {
      setCurrentIndex(activeReminders.length - 1);
    }
  }, [activeReminders.length, currentIndex]);

  // Handle repeating audio sound every 60 seconds (1 minute) until acknowledged
  useEffect(() => {
    if (activeReminders.length === 0) {
      lastKeysRef.current = '';
      return;
    }

    const activeKeysStr = activeReminders.map(r => `${r.eventId}_${r.keys.join('-')}`).sort().join(';');

    // If new reminders appeared or keys changed, play sound immediately & trigger OS Notification
    if (activeKeysStr !== lastKeysRef.current) {
      lastKeysRef.current = activeKeysStr;
      playReminderSound();
      lastPlayedTimeRef.current = Date.now();

      // Trigger OS System Toast Notification
      if (typeof window !== 'undefined' && 'Notification' in window) {
        if (Notification.permission === 'granted') {
          const firstRem = activeReminders[0];
          if (firstRem && firstRem.event) {
            try {
              new Notification('Moto-Kartoteka: Przypomnienie z Terminarza', {
                body: `${firstRem.event.title}\nGodz: ${firstRem.event.time || ''} | ${firstRem.event.clientName || 'Klient'}`
              });
            } catch (e) {}
          }
        } else if (Notification.permission !== 'denied') {
          Notification.requestPermission();
        }
      }

      // Flash desktop window frame & show window if minimized
      if (typeof window !== 'undefined' && (window as any).electronAPI) {
        if (typeof (window as any).electronAPI.flashFrame === 'function') {
          (window as any).electronAPI.flashFrame(true);
        }
        if (typeof (window as any).electronAPI.showWindow === 'function') {
          (window as any).electronAPI.showWindow();
        }
      }
    }

    // Interval checking every second: play sound every 60 seconds (60000ms)
    const timer = setInterval(() => {
      const now = Date.now();
      if (now - lastPlayedTimeRef.current >= 59000) {
        playReminderSound();
        lastPlayedTimeRef.current = now;
      }
    }, 1000);

    return () => clearInterval(timer);
  }, [activeReminders]);

  const handleAcknowledgeEvent = (reminder: ActiveEventReminder) => {
    const timeStr = reminder.event.time || '08:00';
    const keysToAck = [
      ...reminder.keys,
      `rem_event_${reminder.eventId}_${reminder.event.date}_${timeStr}`,
      `rem_${reminder.eventId}_${reminder.event.reminder1}_${reminder.event.date}_${timeStr}`,
      `rem_${reminder.eventId}_${reminder.event.reminder2}_${reminder.event.date}_${timeStr}`
    ];
    const updated = Array.from(new Set([...acknowledgedKeys, ...keysToAck]));
    setAcknowledgedKeys(updated);
    try {
      localStorage.setItem('moto_acknowledged_reminders', JSON.stringify(updated));
    } catch (e) {
      console.warn('Failed to save acknowledged reminders:', e);
    }

    setActiveReminders(prev => prev.filter(r => r.eventId !== reminder.eventId));
  };

  const handleAcknowledgeAll = () => {
    const allKeysToAck: string[] = [];
    activeReminders.forEach(r => {
      const timeStr = r.event.time || '08:00';
      allKeysToAck.push(...r.keys);
      allKeysToAck.push(`rem_event_${r.eventId}_${r.event.date}_${timeStr}`);
      if (r.event.reminder1) allKeysToAck.push(`rem_${r.eventId}_${r.event.reminder1}_${r.event.date}_${timeStr}`);
      if (r.event.reminder2) allKeysToAck.push(`rem_${r.eventId}_${r.event.reminder2}_${r.event.date}_${timeStr}`);
    });
    const updated = Array.from(new Set([...acknowledgedKeys, ...allKeysToAck]));
    setAcknowledgedKeys(updated);
    try {
      localStorage.setItem('moto_acknowledged_reminders', JSON.stringify(updated));
    } catch (e) {
      console.warn('Failed to save acknowledged reminders:', e);
    }

    setActiveReminders([]);
  };

  if (activeReminders.length === 0) return null;

  const validIndex = Math.min(currentIndex, activeReminders.length - 1);
  const currentReminder = activeReminders[validIndex] || activeReminders[0];

  return (
    <div className="fixed inset-0 bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-4 z-50 animate-fade-in">
      <div className="bg-slate-900 border-2 border-amber-500 rounded-2xl w-full max-w-lg overflow-hidden shadow-2xl p-6 text-white space-y-5 animate-bounce-subtle">
        {/* Header with animated sound icon */}
        <div className="flex items-center justify-between border-b border-slate-800 pb-4">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-amber-500/20 border-2 border-amber-500/80 flex items-center justify-center shrink-0 animate-pulse">
              <BellRing className="w-6 h-6 text-amber-400 animate-bounce" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="bg-rose-600 text-white font-mono font-black text-[10px] uppercase px-2 py-0.5 rounded-full border border-rose-500 flex items-center gap-1 animate-pulse">
                  <Volume2 className="w-3 h-3" />
                  Dźwięk co 1 min.
                </span>
                {activeReminders.length > 1 && (
                  <span className="bg-slate-800 text-amber-300 font-mono text-xs px-2.5 py-0.5 rounded-full border border-slate-700 font-bold">
                    Wydarzenie {validIndex + 1} z {activeReminders.length}
                  </span>
                )}
              </div>
              <h3 className="text-lg font-black text-white mt-1">
                Przypomnienie Dźwiękowe z Kalendarza
              </h3>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => playReminderSound()}
              className="px-2.5 py-1 bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 font-bold text-xs rounded-lg border border-amber-500/40 flex items-center gap-1.5 transition-colors cursor-pointer"
              title="Kliknij, aby przetestować dźwięk powiadomienia"
            >
              <Volume2 className="w-3.5 h-3.5 animate-pulse" />
              <span>Odtwórz dźwięk</span>
            </button>
            <button
              type="button"
              onClick={() => handleAcknowledgeEvent(currentReminder)}
              className="p-1.5 bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white rounded-xl transition-colors cursor-pointer"
              title="Wyłącz przypomnienie dla tego wydarzenia"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Navigation if multiple events are triggered */}
        {activeReminders.length > 1 && (
          <div className="flex items-center justify-between bg-slate-950/60 px-3 py-2 rounded-xl border border-slate-800 text-xs">
            <button
              type="button"
              disabled={validIndex === 0}
              onClick={() => setCurrentIndex(i => Math.max(0, i - 1))}
              className="flex items-center gap-1 px-2.5 py-1 bg-slate-800 hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed text-slate-200 rounded-lg font-bold transition-all cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" /> Poprzednie
            </button>
            <span className="text-amber-400 font-bold">
              {validIndex + 1} / {activeReminders.length} wydarzeń
            </span>
            <button
              type="button"
              disabled={validIndex === activeReminders.length - 1}
              onClick={() => setCurrentIndex(i => Math.min(activeReminders.length - 1, i + 1))}
              className="flex items-center gap-1 px-2.5 py-1 bg-slate-800 hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed text-slate-200 rounded-lg font-bold transition-all cursor-pointer"
            >
              Następne <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Event Details Card */}
        <div className="bg-slate-950 p-4 rounded-xl border border-slate-800 space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="flex flex-wrap gap-1.5 mb-1.5">
                {currentReminder.reminderLabels.map((lbl, idx) => (
                  <span key={idx} className="text-[10px] font-mono font-extrabold uppercase text-amber-400 bg-amber-950/80 border border-amber-800 px-2 py-0.5 rounded-md">
                    {lbl}
                  </span>
                ))}
              </div>
              <h4 className="text-base font-extrabold text-white mt-1 leading-snug">
                {currentReminder.event.title}
              </h4>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs pt-1">
            <div className="flex items-center gap-1.5 text-slate-300 bg-slate-900/80 p-2 rounded-lg border border-slate-800">
              <Calendar className="w-4 h-4 text-amber-500 shrink-0" />
              <div>
                <span className="text-[9px] uppercase text-slate-500 block font-bold">Data</span>
                <span className="font-bold text-white">{formatDate(currentReminder.event.date)}</span>
              </div>
            </div>

            <div className="flex items-center gap-1.5 text-slate-300 bg-slate-900/80 p-2 rounded-lg border border-slate-800">
              <Clock className="w-4 h-4 text-amber-500 shrink-0" />
              <div>
                <span className="text-[9px] uppercase text-slate-500 block font-bold">Godzina</span>
                <span className="font-bold text-amber-300 font-mono text-sm">{currentReminder.event.time}</span>
              </div>
            </div>
          </div>

          {/* Client & Vehicle Details */}
          {(currentReminder.event.clientName || currentReminder.event.clientPhone || currentReminder.event.vehicleInfo) && (
            <div className="bg-slate-900/90 p-3 rounded-lg border border-slate-800 text-xs space-y-1.5">
              {currentReminder.event.clientName && (
                <div className="flex items-center gap-2 text-slate-200">
                  <User className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span className="font-bold">{currentReminder.event.clientName}</span>
                  {currentReminder.event.clientPhone && (
                    <span className="text-slate-400 font-mono text-[11px]">({currentReminder.event.clientPhone})</span>
                  )}
                </div>
              )}
              {currentReminder.event.vehicleInfo && (
                <div className="flex items-center gap-2 text-slate-200">
                  <Car className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                  <span>{currentReminder.event.vehicleInfo}</span>
                  {currentReminder.event.licensePlate && (
                    <span className="font-mono text-amber-300 bg-amber-950 px-1.5 py-0.5 rounded border border-amber-900 text-[10px]">
                      {currentReminder.event.licensePlate}
                    </span>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Description */}
          {currentReminder.event.description && (
            <div className="bg-slate-900/50 p-2.5 rounded-lg border border-slate-800/80 text-xs text-slate-300 leading-relaxed">
              <span className="text-[9px] uppercase text-slate-500 block font-bold mb-0.5">Opis / Uwagi:</span>
              <p className="whitespace-pre-wrap">{currentReminder.event.description}</p>
            </div>
          )}
        </div>

        {/* Actions */}
        <div className="space-y-2 pt-1">
          <button
            type="button"
            onClick={() => handleAcknowledgeEvent(currentReminder)}
            className="w-full py-3 px-4 bg-emerald-600 hover:bg-emerald-500 text-white font-black text-sm rounded-xl border border-emerald-500 shadow-lg transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-98"
          >
            <CheckCircle className="w-5 h-5" />
            <span>Zatwierdź i Wyłącz Przypomnienie</span>
          </button>

          {activeReminders.length > 1 && (
            <button
              type="button"
              onClick={handleAcknowledgeAll}
              className="w-full py-2 px-4 bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs rounded-xl border border-slate-700 transition-colors cursor-pointer"
            >
              Zatwierdź Wszystkie Przypomnienia ({activeReminders.length})
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
