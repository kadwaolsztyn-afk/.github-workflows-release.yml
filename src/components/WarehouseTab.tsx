/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef, useMemo } from 'react';
import * as XLSX from 'xlsx';
import { Part } from '../types';
import {
  Search, Plus, Minus, Trash2, MapPin, Package, DollarSign, Image as ImageIcon,
  Upload, X, Edit, FileSpreadsheet, Download, FileUp, LayoutList, LayoutGrid,
  Eye, CheckCircle, AlertCircle, FileText, Bell, BellRing, CheckSquare, Square,
  Filter, AlertTriangle
} from 'lucide-react';
import { formatCurrency, matchSearchQuery } from '../utils';

interface WarehouseTabProps {
  parts: Part[];
  onAddPart: (part: Omit<Part, 'id'>) => void;
  onUpdatePart?: (part: Part) => void;
  onImportParts?: (parts: Omit<Part, 'id'>[]) => void;
  onUpdatePartQuantity: (id: string, newQuantity: number) => void;
  onDeletePart: (id: string) => void;
  selectedPartId?: string;
  onSelectPart?: (id: string) => void;
  isExpired?: boolean;
}

const PRESET_IMAGES = [
  { name: 'Silnik / Filtry', url: 'https://images.unsplash.com/photo-1486006920555-c77dce18193b?w=300&auto=format&fit=crop&q=60' },
  { name: 'Hamulce / Tarcze', url: 'https://images.unsplash.com/photo-1517524206127-48bbd363f3d7?w=300&auto=format&fit=crop&q=60' },
  { name: 'Zawieszenie / Amortyzator', url: 'https://images.unsplash.com/photo-1619642751034-765dfdf7c58e?w=300&auto=format&fit=crop&q=60' },
  { name: 'Olej / Płyny', url: 'https://images.unsplash.com/photo-1507133750040-4a8f57021571?w=300&auto=format&fit=crop&q=60' }
];

export default function WarehouseTab({
  parts,
  onAddPart,
  onUpdatePart,
  onImportParts,
  onUpdatePartQuantity,
  onDeletePart,
  selectedPartId,
  onSelectPart,
  isExpired = false
}: WarehouseTabProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState<'list' | 'grid'>('list');

  // Hover state for image preview floating box with 2s delay
  const [hoveredPart, setHoveredPart] = useState<{ part: Part; x: number; y: number } | null>(null);
  const hoverTimerRef = useRef<NodeJS.Timeout | null>(null);
  const pendingHoverRef = useRef<{ part: Part; x: number; y: number } | null>(null);

  // Dismissed alerts local state for 1-click clearance
  const [dismissedPartIds, setDismissedPartIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('moto_dismissed_part_alerts');
      return saved ? JSON.parse(saved) : [];
    } catch (e) {
      return [];
    }
  });

  React.useEffect(() => {
    return () => {
      if (hoverTimerRef.current) clearTimeout(hoverTimerRef.current);
    };
  }, []);

  const handlePartMouseEnter = (part: Part, e: React.MouseEvent) => {
    const coords = { part, x: e.clientX, y: e.clientY };
    pendingHoverRef.current = coords;

    if (hoveredPart) {
      setHoveredPart(coords);
      return;
    }

    if (hoverTimerRef.current) clearTimeout(hoverTimerRef.current);

    // 2-second hover delay before showing float preview
    hoverTimerRef.current = setTimeout(() => {
      if (pendingHoverRef.current) {
        setHoveredPart(pendingHoverRef.current);
      }
    }, 2000);
  };

  const handlePartMouseMove = (part: Part, e: React.MouseEvent) => {
    const coords = { part, x: e.clientX, y: e.clientY };
    pendingHoverRef.current = coords;
    if (hoveredPart) {
      setHoveredPart(coords);
    }
  };

  const handlePartMouseLeave = () => {
    if (hoverTimerRef.current) {
      clearTimeout(hoverTimerRef.current);
      hoverTimerRef.current = null;
    }
    pendingHoverRef.current = null;
    setHoveredPart(null);
  };

  // Excel import modal state
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [importPreview, setImportPreview] = useState<Omit<Part, 'id'>[] | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [isImportDragging, setIsImportDragging] = useState(false);
  const excelFileInputRef = useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    if (selectedPartId) {
      const targetPart = parts.find(p => p.id === selectedPartId);
      if (targetPart) {
        setSearchQuery('');
        setTimeout(() => {
          const el = document.getElementById(`part-row-${selectedPartId}`) || document.getElementById(`part-card-${selectedPartId}`);
          if (el) {
            el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
          }
        }, 150);
      }
    }
  }, [selectedPartId, parts]);

  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingPart, setEditingPart] = useState<Part | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Form states
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [price, setPrice] = useState(0);
  const [location, setLocation] = useState('');
  const [additionalInfo, setAdditionalInfo] = useState('');
  const [monitorStock, setMonitorStock] = useState(true);
  const [minQuantity, setMinQuantity] = useState(3);
  const [selectedImage, setSelectedImage] = useState<string>('');
  const [isDragging, setIsDragging] = useState(false);

  // Quick alert filter state
  const [showOnlyLowStock, setShowOnlyLowStock] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleOpenAddModal = () => {
    setEditingPart(null);
    setName('');
    setCode('');
    setQuantity(1);
    setPrice(0);
    setLocation('');
    setAdditionalInfo('');
    setMonitorStock(true);
    setMinQuantity(3);
    setSelectedImage('');
    setIsAddModalOpen(true);
  };

  const handleOpenEditModal = (part: Part) => {
    setEditingPart(part);
    setName(part.name);
    setCode(part.code);
    setQuantity(part.quantity);
    setPrice(part.price);
    setLocation(part.location === 'Brak lokalizacji' ? '' : part.location);
    setAdditionalInfo(part.additionalInfo || '');
    setMonitorStock(part.monitorStock !== false);
    setMinQuantity(part.minQuantity ?? 3);
    setSelectedImage(part.image || '');
    setIsAddModalOpen(true);
  };

  // Monitored parts low in stock
  const rawLowStockMonitoredParts = useMemo(() => {
    return parts.filter(p => (p.monitorStock !== false) && p.quantity <= (p.minQuantity ?? 3));
  }, [parts]);

  const lowStockMonitoredParts = useMemo(() => {
    return rawLowStockMonitoredParts.filter(p => !dismissedPartIds.includes(p.id));
  }, [rawLowStockMonitoredParts, dismissedPartIds]);

  const handleDismissAllPartAlerts = () => {
    const idsToDismiss = rawLowStockMonitoredParts.map(p => p.id);
    const updated = Array.from(new Set([...dismissedPartIds, ...idsToDismiss]));
    setDismissedPartIds(updated);
    try {
      localStorage.setItem('moto_dismissed_part_alerts', JSON.stringify(updated));
    } catch (e) {}
  };

  const handleRestorePartAlerts = () => {
    setDismissedPartIds([]);
    try {
      localStorage.removeItem('moto_dismissed_part_alerts');
    } catch (e) {}
  };

  // Filter & sort parts alphabetically (A-Z)
  const filteredParts = useMemo(() => {
    return parts.filter(part => {
      if (showOnlyLowStock) {
        const isMonitored = part.monitorStock !== false;
        const isLow = part.quantity <= (part.minQuantity ?? 3);
        if (!isMonitored || !isLow) return false;
      }
      if (!searchQuery || !searchQuery.trim()) return true;
      return matchSearchQuery({
        text: [part.name, part.location, part.additionalInfo],
        codes: [part.code, part.price, part.quantity]
      }, searchQuery);
    }).sort((a, b) => a.name.localeCompare(b.name, 'pl', { sensitivity: 'base' }));
  }, [parts, searchQuery, showOnlyLowStock]);

  // Image Upload Handling
  const handleImageFile = (file: File) => {
    if (!file.type.startsWith('image/')) {
      alert('Wybrany plik nie jest obrazem.');
      return;
    }
    const reader = new FileReader();
    reader.onloadend = () => {
      setSelectedImage(reader.result as string);
    };
    reader.readAsDataURL(file);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      handleImageFile(e.target.files[0]);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleImageFile(e.dataTransfer.files[0]);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !code) {
      alert('Nazwa części oraz numer części (kod) są wymagane.');
      return;
    }

    if (editingPart) {
      if (onUpdatePart) {
        onUpdatePart({
          ...editingPart,
          name,
          code,
          quantity,
          price: Number(price),
          location: location || 'Brak lokalizacji',
          image: selectedImage || PRESET_IMAGES[0].url,
          additionalInfo: additionalInfo.trim() || undefined,
          monitorStock,
          minQuantity: Number(minQuantity) || 3
        });
      }
    } else {
      onAddPart({
        name,
        code,
        quantity,
        price: Number(price),
        location: location || 'Brak lokalizacji',
        image: selectedImage || PRESET_IMAGES[0].url,
        additionalInfo: additionalInfo.trim() || undefined,
        monitorStock,
        minQuantity: Number(minQuantity) || 3
      });
    }

    // Reset form
    setName('');
    setCode('');
    setQuantity(1);
    setPrice(0);
    setLocation('');
    setAdditionalInfo('');
    setSelectedImage('');
    setEditingPart(null);
    setIsAddModalOpen(false);
  };

  // EXCEL / CSV IMPORT HANDLERS
  const handleDownloadTemplate = () => {
    const templateRows = [
      {
        'Nazwa części': 'Klocki hamulcowe przód Audi A4 B8',
        'Kod / Symbol': 'TRW-GDB1330',
        'Ilość': 5,
        'Cena PLN': 149.90,
        'Lokalizacja': 'Regał A-1',
        'URL Zdjęcia': 'https://images.unsplash.com/photo-1517524206127-48bbd363f3d7?w=300&auto=format&fit=crop&q=60'
      },
      {
        'Nazwa części': 'Filtr oleju VW 2.0 TDI',
        'Kod / Symbol': 'MANN-HU719/7X',
        'Ilość': 12,
        'Cena PLN': 38.50,
        'Lokalizacja': 'Półka B-2',
        'URL Zdjęcia': 'https://images.unsplash.com/photo-1507133750040-4a8f57021571?w=300&auto=format&fit=crop&q=60'
      },
      {
        'Nazwa części': 'Tarcze hamulcowe tył BMW E90 320d',
        'Kod / Symbol': 'ATE-24.0122-0210.1',
        'Ilość': 4,
        'Cena PLN': 289.00,
        'Lokalizacja': 'Regał C-3',
        'URL Zdjęcia': ''
      }
    ];

    const ws = XLSX.utils.json_to_sheet(templateRows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Szablon Magazyn');
    XLSX.writeFile(wb, 'Szablon_Magazyn_Czesci.xlsx');
  };

  const parseExcelFile = (file: File) => {
    setImportError(null);
    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const buffer = evt.target?.result;
        const wb = XLSX.read(buffer, { type: 'array' });
        const sheetName = wb.SheetNames[0];
        if (!sheetName) {
          setImportError('Plik Excel nie zawiera żadnego czytelnego arkusza.');
          return;
        }
        const sheet = wb.Sheets[sheetName];
        const rawData = XLSX.utils.sheet_to_json<Record<string, any>>(sheet, { defval: '' });

        if (!rawData || rawData.length === 0) {
          setImportError('Arkusz w pliku jest pusty.');
          return;
        }

        const parsedParts: Omit<Part, 'id'>[] = [];
        rawData.forEach((row) => {
          const keys = Object.keys(row);
          const findVal = (aliases: string[]) => {
            const match = keys.find(k => aliases.some(a => k.trim().toLowerCase() === a.toLowerCase()));
            return match ? row[match] : undefined;
          };

          const partName = String(findVal(['Nazwa części', 'Nazwa czesci', 'Nazwa', 'Name', 'Artykuł', 'Artykul', 'Towar', 'Opis']) || '').trim();
          const partCode = String(findVal(['Kod / Symbol', 'Kod', 'Code', 'Symbol', 'Nr katalogowy', 'Numer', 'SKU', 'Index', 'Indeks']) || '').trim();
          const qtyRaw = findVal(['Ilość', 'Ilosc', 'Qty', 'Quantity', 'Stan', 'Sztuk']);
          const priceRaw = findVal(['Cena PLN', 'Cena', 'Price', 'Cena netto', 'Cena brutto', 'Wartość', 'Wartosc']);
          const locVal = String(findVal(['Lokalizacja', 'Location', 'Regał', 'Regal', 'Półka', 'Polka', 'Miejsce']) || 'Brak lokalizacji').trim();
          const imgVal = String(findVal(['URL Zdjęcia', 'URL Zdjecia', 'Zdjęcie', 'Zdjecie', 'Image', 'Photo', 'URL']) || '').trim();
          const addInfoVal = String(findVal(['Informacje dodatkowe', 'Informacje', 'Uwagi', 'Info', 'Opis dodatkowy', 'Notes', 'Details', 'Komentarz']) || '').trim();

          if (partName || partCode) {
            const parsedQty = parseInt(String(qtyRaw), 10);
            const parsedPrice = parseFloat(String(priceRaw).replace(',', '.'));

            parsedParts.push({
              name: partName || 'Część bez nazwy',
              code: partCode || `KOD-${Math.floor(1000 + Math.random() * 9000)}`,
              quantity: isNaN(parsedQty) ? 1 : Math.max(0, parsedQty),
              price: isNaN(parsedPrice) ? 0 : Math.max(0, parsedPrice),
              location: locVal || 'Brak lokalizacji',
              image: imgVal || PRESET_IMAGES[Math.floor(Math.random() * PRESET_IMAGES.length)].url,
              additionalInfo: addInfoVal || undefined
            });
          }
        });

        if (parsedParts.length === 0) {
          setImportError('Nie odnaleziono poprawnych wierszy z nazwą lub kodem części.');
        } else {
          setImportPreview(parsedParts);
        }
      } catch (err) {
        setImportError('Wystąpił błąd podczas odczytu pliku Excel. Obsługiwane formaty: .xlsx, .xls, .csv');
      }
    };
    reader.readAsArrayBuffer(file);
  };

  const handleExcelFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      parseExcelFile(e.target.files[0]);
    }
  };

  const handleConfirmImport = () => {
    if (importPreview && importPreview.length > 0 && onImportParts) {
      onImportParts(importPreview);
      setIsImportModalOpen(false);
      setImportPreview(null);
      setImportError(null);
    }
  };

  return (
    <div id="warehouse-tab-container" className="space-y-6 relative">
      {/* Header and Actions */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 bg-slate-900 p-6 rounded-2xl border-2 border-slate-800 shadow-sm">
        <div>
          <h2 className="text-xl font-black text-white font-sans tracking-tight flex items-center gap-2">
            <Package className="w-5 h-5 text-amber-500 stroke-[2]" />
            Magazyn Części Zamiennych
          </h2>
          <p className="text-sm text-slate-300 font-semibold mt-1">
            Przeglądaj wykaz części w formie listy z podglądem zdjęć po najechaniu, importuj dane z Excela oraz zarządzaj stanami.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Import Excel Button (Compact / Secondary) */}
          <button
            id="btn-import-excel-trigger"
            type="button"
            onClick={() => !isExpired && setIsImportModalOpen(true)}
            disabled={isExpired}
            className={`flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all border ${
              isExpired
                ? 'bg-slate-800/50 text-slate-500 border-slate-700 cursor-not-allowed opacity-60'
                : 'bg-slate-800/80 hover:bg-emerald-950 text-slate-300 hover:text-emerald-300 border-slate-700 hover:border-emerald-700 cursor-pointer shadow-xs'
            }`}
            title="Importuj wykaz części z arkusza Excel (.xlsx, .xls, .csv)"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-400" />
            <span>Importuj z Excela</span>
          </button>

          {/* Add New Part Button */}
          <button
            id="btn-add-part-trigger"
            onClick={() => !isExpired && handleOpenAddModal()}
            disabled={isExpired}
            className={`flex items-center justify-center gap-2 px-5 py-3 rounded-xl font-bold transition-colors shadow-sm border ${
              isExpired
                ? 'bg-slate-800 text-slate-500 border-slate-700 cursor-not-allowed opacity-60'
                : 'bg-amber-700 hover:bg-amber-600 text-white border-amber-800 cursor-pointer animate-fade-in'
            }`}
          >
            <Plus className="w-4 h-4 stroke-[2.5]" />
            Dodaj Nową Część
          </button>
        </div>
      </div>

      {/* Filter and Content */}
      <div className="space-y-4">
        {/* Toolbar: Search input & View switchers */}
        <div className="flex flex-col sm:flex-row items-center gap-3">
          <div className="relative flex-1 w-full">
            <Search className="absolute left-4 top-3.5 w-5 h-5 text-slate-400 stroke-[2.5]" />
            <input
              id="part-search-input"
              type="text"
              placeholder="Wyszukaj część po nazwie, numerze (kodzie) lub lokalizacji..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-12 pr-4 py-3 bg-slate-950 border-2 border-slate-800 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-amber-700 focus:border-amber-700 text-sm text-white font-bold placeholder-slate-500 shadow-inner"
            />
          </div>

          {/* Low Stock Alert Filter Button */}
          {lowStockMonitoredParts.length > 0 && (
            <button
              type="button"
              onClick={() => setShowOnlyLowStock(!showOnlyLowStock)}
              className={`flex items-center gap-1.5 px-3 py-2.5 rounded-xl text-xs font-bold transition-all border cursor-pointer shrink-0 ${
                showOnlyLowStock
                  ? 'bg-amber-700 text-white border-amber-800 shadow-sm'
                  : 'bg-rose-950/80 hover:bg-rose-900 text-rose-200 border-rose-800 shadow-sm'
              }`}
              title="Pokaż tylko części z niskim stanem magazynowym"
            >
              <BellRing className={`w-3.5 h-3.5 ${lowStockMonitoredParts.length > 0 ? 'text-rose-400 animate-bounce' : ''}`} />
              <span>{showOnlyLowStock ? 'Wszystkie części' : `Alerta niski stan (${lowStockMonitoredParts.length})`}</span>
            </button>
          )}

          {/* View Mode Toggle */}
          <div className="flex items-center bg-slate-950 p-1 rounded-xl border-2 border-slate-800 shrink-0">
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                viewMode === 'list'
                  ? 'bg-amber-700 text-white shadow-xs'
                  : 'text-slate-400 hover:text-white hover:bg-slate-900'
              }`}
              title="Widok listy / tabeli"
            >
              <LayoutList className="w-4 h-4" />
              <span className="hidden sm:inline">Lista</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                viewMode === 'grid'
                  ? 'bg-amber-700 text-white shadow-xs'
                  : 'text-slate-400 hover:text-white hover:bg-slate-900'
              }`}
              title="Widok siatki kafelków"
            >
              <LayoutGrid className="w-4 h-4" />
              <span className="hidden sm:inline">Siatka</span>
            </button>
          </div>
        </div>

        {/* List or Grid View */}
        {filteredParts.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 px-4 bg-slate-900 rounded-2xl border-2 border-dashed border-slate-800 shadow-sm">
            <Package className="w-12 h-12 text-slate-500 mb-3" />
            <p className="text-white font-bold">Brak części spełniających kryteria</p>
            <p className="text-slate-400 text-xs mt-1 font-semibold">Wpisz inną frazę lub zaimportuj część z pliku Excel.</p>
          </div>
        ) : viewMode === 'list' ? (
          <div className="bg-slate-900 rounded-2xl border-2 border-slate-800 overflow-hidden shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-950 text-slate-400 text-[11px] uppercase font-extrabold tracking-wider border-b-2 border-slate-800">
                    <th className="p-3.5">Nazwa części</th>
                    <th className="p-3.5">Kod / Numer</th>
                    <th className="p-3.5">Lokalizacja</th>
                    <th className="p-3.5 text-center">Alert / Monitoruj</th>
                    <th className="p-3.5 text-right">Cena PLN</th>
                    <th className="p-3.5 text-center">Stan</th>
                    <th className="p-3.5 text-right w-28">Akcje</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-850 text-xs font-medium">
                  {filteredParts.map((part) => (
                    <tr
                      key={part.id}
                      id={`part-row-${part.id}`}
                      onMouseEnter={(e) => handlePartMouseEnter(part, e)}
                      onMouseMove={(e) => handlePartMouseMove(part, e)}
                      onMouseLeave={handlePartMouseLeave}
                      className={`transition-colors hover:bg-slate-850/80 cursor-default group ${
                        selectedPartId === part.id ? 'bg-amber-950/30 border-l-4 border-amber-500' : ''
                      }`}
                    >
                      {/* Part Name */}
                      <td className="p-3">
                        <div className="font-extrabold text-white group-hover:text-amber-400 transition-colors text-xs flex items-center gap-2">
                          <span>{part.name}</span>
                          {part.image && (
                            <span className="text-[10px] text-amber-500 font-mono font-normal opacity-0 group-hover:opacity-100 transition-opacity">
                              📷 Podgląd po najechaniu
                            </span>
                          )}
                        </div>
                      </td>

                        {/* Code */}
                        <td className="p-3">
                          <span className="font-mono text-xs font-black text-amber-300 bg-amber-950/60 border border-amber-900/60 px-2 py-0.5 rounded">
                            {part.code}
                          </span>
                        </td>

                        {/* Location */}
                        <td className="p-3 text-slate-300">
                          <div className="flex items-center gap-1.5 font-bold">
                            <MapPin className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                            <span>{part.location}</span>
                          </div>
                        </td>

                        {/* Monitor Stock Checkbox Toggle */}
                        <td className="p-3 text-center" onClick={(e) => e.stopPropagation()} onMouseEnter={() => setHoveredPart(null)}>
                          <button
                            id={`btn-toggle-monitor-${part.id}`}
                            type="button"
                            onClick={() => {
                              if (isExpired || !onUpdatePart) return;
                              onUpdatePart({
                                ...part,
                                monitorStock: part.monitorStock === false ? true : false
                              });
                            }}
                            disabled={isExpired}
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-bold transition-all cursor-pointer ${
                              part.monitorStock !== false
                                ? part.quantity <= (part.minQuantity ?? 3)
                                  ? 'bg-rose-950/90 text-rose-300 border-rose-700 animate-pulse shadow-xs'
                                  : 'bg-emerald-950/60 text-emerald-300 border-emerald-800'
                                : 'bg-slate-950 text-slate-500 border-slate-800 hover:text-slate-300'
                            }`}
                            title={
                              part.monitorStock !== false
                                ? `Monitorowanie aktywne (Próg: ≤ ${part.minQuantity ?? 3} szt.). Kliknij, aby wyłączyć.`
                                : 'Kliknij, aby włączyć monitorowanie tej części na pulpicie'
                            }
                          >
                            {part.monitorStock !== false ? (
                              <CheckSquare className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                            ) : (
                              <Square className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                            )}
                            <span>
                              {part.monitorStock !== false
                                ? (part.quantity <= (part.minQuantity ?? 3) ? '⚠️ NISKI STAN' : 'AKTYWNY')
                                : 'WYŁĄCZONY'}
                            </span>
                          </button>
                        </td>

                        {/* Price */}
                        <td className="p-3 text-right">
                          <span className="font-mono text-xs font-black text-emerald-400">
                            {formatCurrency(part.price)}
                          </span>
                        </td>

                        {/* Quantity Quick Controls with manual typing */}
                        <td className="p-3 text-center" onClick={(e) => e.stopPropagation()} onMouseEnter={() => setHoveredPart(null)}>
                          <div className="inline-flex items-center justify-center gap-1 bg-slate-950 border border-slate-800 p-1 rounded-xl">
                            <button
                              id={`btn-qty-minus-${part.id}`}
                              type="button"
                              onClick={() => !isExpired && onUpdatePartQuantity(part.id, Math.max(0, part.quantity - 1))}
                              className={`p-1 rounded-lg transition-all ${
                                isExpired
                                  ? 'text-slate-750 cursor-not-allowed'
                                  : 'text-slate-400 hover:text-amber-400 hover:bg-slate-900 cursor-pointer'
                              }`}
                              disabled={isExpired || part.quantity <= 0}
                              title="Zmniejsz stan o 1"
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                            <input
                              type="number"
                              min="0"
                              value={part.quantity}
                              onChange={(e) => {
                                if (isExpired) return;
                                const val = parseInt(e.target.value, 10);
                                onUpdatePartQuantity(part.id, isNaN(val) ? 0 : Math.max(0, val));
                              }}
                              className={`w-14 text-center bg-slate-900 border border-slate-700/80 rounded-lg py-0.5 px-1 font-mono text-xs font-black text-white focus:outline-hidden focus:ring-1 focus:ring-amber-500 ${
                                part.quantity <= 3 ? 'text-rose-400 border-rose-900/80' : 'text-white'
                              }`}
                              disabled={isExpired}
                              title="Wpisz stan magazynu ręcznie"
                            />
                            <button
                              id={`btn-qty-plus-${part.id}`}
                              type="button"
                              onClick={() => !isExpired && onUpdatePartQuantity(part.id, part.quantity + 1)}
                              className={`p-1 rounded-lg transition-all ${
                                isExpired
                                  ? 'text-slate-750 cursor-not-allowed'
                                  : 'text-slate-400 hover:text-amber-400 hover:bg-slate-900 cursor-pointer'
                              }`}
                              disabled={isExpired}
                              title="Zwiększ stan o 1"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>

                        {/* Actions */}
                        <td className="p-3 text-right" onMouseEnter={() => setHoveredPart(null)}>
                          {confirmDeleteId === part.id ? (
                            <div className="flex items-center justify-end gap-1 animate-fade-in bg-slate-950 p-1 rounded-lg border border-rose-900">
                              <span className="text-[9px] text-rose-400 font-bold uppercase">Usunąć?</span>
                              <button
                                type="button"
                                onClick={() => {
                                  if (!isExpired) onDeletePart(part.id);
                                  setConfirmDeleteId(null);
                                }}
                                disabled={isExpired}
                                className="px-1.5 py-0.5 bg-rose-600 hover:bg-rose-500 text-white font-black text-[10px] rounded transition-all cursor-pointer"
                              >
                                Tak
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="px-1.5 py-0.5 bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-[10px] rounded transition-all cursor-pointer"
                              >
                                Nie
                              </button>
                            </div>
                          ) : (
                            <div className="flex items-center justify-end gap-1">
                              <button
                                id={`btn-edit-part-${part.id}`}
                                type="button"
                                onClick={() => !isExpired && handleOpenEditModal(part)}
                                disabled={isExpired}
                                className={`p-1.5 rounded-lg transition-colors ${
                                  isExpired
                                    ? 'text-slate-750 cursor-not-allowed'
                                    : 'text-slate-400 hover:text-amber-400 hover:bg-slate-800 cursor-pointer'
                                }`}
                                title="Edytuj dane części"
                              >
                                <Edit className="w-4 h-4" />
                              </button>
                              <button
                                id={`btn-delete-part-${part.id}`}
                                type="button"
                                onClick={() => !isExpired && setConfirmDeleteId(part.id)}
                                disabled={isExpired}
                                className={`p-1.5 rounded-lg transition-colors ${
                                  isExpired
                                    ? 'text-slate-750 cursor-not-allowed'
                                    : 'text-slate-500 hover:text-rose-400 hover:bg-rose-950 cursor-pointer'
                                }`}
                                title="Usuń pozycję z magazynu"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <div id="parts-grid" className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {filteredParts.map((part) => (
                <div
                  key={part.id}
                  id={`part-card-${part.id}`}
                  onMouseEnter={(e) => handlePartMouseEnter(part, e)}
                  onMouseMove={(e) => handlePartMouseMove(part, e)}
                  onMouseLeave={handlePartMouseLeave}
                  className={`bg-slate-900 border-2 rounded-xl overflow-hidden shadow-sm hover:shadow-md transition-all flex flex-col group ${
                    selectedPartId === part.id
                      ? 'border-amber-500 ring-2 ring-amber-500 shadow-xl shadow-amber-500/20'
                      : 'border-slate-800 hover:border-slate-700'
                  }`}
                >
                  {/* Photo area */}
                  <div className="h-40 bg-slate-950 relative overflow-hidden flex items-center justify-center border-b border-slate-850">
                    {part.image ? (
                      <img
                        src={part.image}
                        alt={part.name}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                    ) : (
                      <div className="flex flex-col items-center text-slate-500">
                        <ImageIcon className="w-8 h-8 stroke-1 mb-1" />
                        <span className="text-xs font-black">Brak zdjęcia</span>
                      </div>
                    )}
                    {/* Location Badge */}
                    <div className="absolute bottom-2 left-2 bg-slate-950 text-white text-xs px-2.5 py-1 rounded-md font-bold flex items-center gap-1 border border-slate-800 shadow-sm">
                      <MapPin className="w-3.5 h-3.5 text-amber-500 stroke-[2]" />
                      {part.location}
                    </div>
                  </div>

                  {/* Body Content */}
                  <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                    <div>
                      <div className="flex items-start justify-between gap-1">
                        <h4 className="font-black text-white text-sm line-clamp-1" title={part.name}>
                          {part.name}
                        </h4>
                        {confirmDeleteId === part.id ? (
                          <div className="flex items-center gap-1.5 animate-fade-in bg-slate-950 p-1.5 rounded-lg border border-rose-900 shrink-0">
                            <span className="text-[9px] text-rose-400 font-bold uppercase">Usunąć?</span>
                            <button
                              onClick={() => {
                                if (!isExpired) onDeletePart(part.id);
                                setConfirmDeleteId(null);
                              }}
                              disabled={isExpired}
                              className="px-1.5 py-0.5 bg-rose-600 hover:bg-rose-500 text-white font-black text-[10px] rounded transition-all cursor-pointer"
                            >
                              Tak
                            </button>
                            <button
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-1.5 py-0.5 bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-[10px] rounded transition-all cursor-pointer"
                            >
                              Nie
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center gap-1 shrink-0" onMouseEnter={() => setHoveredPart(null)}>
                            <button
                              id={`btn-edit-part-${part.id}`}
                              onClick={() => !isExpired && handleOpenEditModal(part)}
                              disabled={isExpired}
                              className={`p-1 rounded-md transition-colors shrink-0 ${
                                isExpired
                                  ? 'text-slate-750 cursor-not-allowed'
                                  : 'text-slate-400 hover:text-amber-400 hover:bg-slate-800 cursor-pointer'
                              }`}
                              title="Edytuj dane części"
                            >
                              <Edit className="w-4 h-4" />
                            </button>
                            <button
                              id={`btn-delete-part-${part.id}`}
                              onClick={() => !isExpired && setConfirmDeleteId(part.id)}
                              disabled={isExpired}
                              className={`p-1 rounded-md transition-colors shrink-0 ${
                                isExpired
                                  ? 'text-slate-750 cursor-not-allowed'
                                  : 'text-slate-500 hover:text-rose-400 hover:bg-rose-950 cursor-pointer'
                              }`}
                              title="Usuń część z magazynu"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        )}
                      </div>
                      <div className="flex items-center justify-between mt-1.5">
                        <p className="text-xs font-mono text-slate-200 font-black bg-slate-950 border border-slate-800 inline-block px-1.5 py-0.5 rounded-sm">
                          {part.code}
                        </p>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            if (isExpired || !onUpdatePart) return;
                            onUpdatePart({
                              ...part,
                              monitorStock: part.monitorStock === false ? true : false
                            });
                          }}
                          disabled={isExpired}
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[10px] font-bold transition-all cursor-pointer ${
                            part.monitorStock !== false
                              ? part.quantity <= (part.minQuantity ?? 3)
                                ? 'bg-rose-950/90 text-rose-300 border-rose-700 animate-pulse'
                                : 'bg-emerald-950/60 text-emerald-300 border-emerald-800'
                              : 'bg-slate-950 text-slate-500 border-slate-800 hover:text-slate-300'
                          }`}
                          title="Przełącz monitorowanie stanu na pulpicie"
                        >
                          {part.monitorStock !== false ? (
                            <CheckSquare className="w-3 h-3 text-emerald-400 shrink-0" />
                          ) : (
                            <Square className="w-3 h-3 text-slate-500 shrink-0" />
                          )}
                          <span>
                            {part.monitorStock !== false
                              ? (part.quantity <= (part.minQuantity ?? 3) ? 'Alert!' : 'Monitoruj')
                              : 'Wyłączony'}
                          </span>
                        </button>
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-slate-800">
                      <div>
                        <span className="text-xs text-slate-400 font-extrabold block">Cena sprzedaży</span>
                        <span className="font-mono text-sm font-black text-white">{formatCurrency(part.price)}</span>
                      </div>

                      {/* Quantity quick controls with manual typing */}
                      <div className="text-right" onClick={(e) => e.stopPropagation()} onMouseEnter={() => setHoveredPart(null)}>
                        <span className="text-xs text-slate-400 font-extrabold block mb-1">Stan (ręcznie)</span>
                        <div className="flex items-center gap-1 bg-slate-950 border border-slate-850 p-0.5 rounded-lg">
                          <button
                            id={`btn-qty-minus-${part.id}`}
                            onClick={() => !isExpired && onUpdatePartQuantity(part.id, Math.max(0, part.quantity - 1))}
                            className={`p-1 rounded-md transition-all ${
                              isExpired
                                ? 'text-slate-750 cursor-not-allowed'
                                : 'text-slate-300 hover:text-amber-500 hover:bg-slate-900 cursor-pointer'
                            }`}
                            disabled={isExpired || part.quantity <= 0}
                            title="Zmniejsz stan o 1"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <input
                            type="number"
                            min="0"
                            value={part.quantity}
                            onChange={(e) => {
                              if (isExpired) return;
                              const val = parseInt(e.target.value, 10);
                              onUpdatePartQuantity(part.id, isNaN(val) ? 0 : Math.max(0, val));
                            }}
                            className={`w-12 text-center bg-slate-900 border border-slate-700/80 rounded-md py-0.5 px-0.5 font-mono text-xs font-bold text-white focus:outline-hidden focus:ring-1 focus:ring-amber-500 ${
                              part.quantity <= 3 ? 'text-rose-400' : 'text-white'
                            }`}
                            disabled={isExpired}
                            title="Wpisz stan magazynu ręcznie"
                          />
                          <button
                            id={`btn-qty-plus-${part.id}`}
                            onClick={() => !isExpired && onUpdatePartQuantity(part.id, part.quantity + 1)}
                            className={`p-1 rounded-md transition-all ${
                              isExpired
                                ? 'text-slate-750 cursor-not-allowed'
                                : 'text-slate-450 hover:text-amber-500 hover:bg-slate-900 cursor-pointer'
                            }`}
                            disabled={isExpired}
                            title="Zwiększ stan o 1"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

      {/* ============================================================ */}
      {/* FLOATING IMAGE PREVIEW BOX ON HOVER                          */}
      {/* ============================================================ */}
      {hoveredPart && !isAddModalOpen && !isImportModalOpen && (
        <div
          className="fixed z-50 pointer-events-none transition-all duration-75 ease-out animate-fade-in"
          style={{
            left: hoveredPart.x > window.innerWidth / 2 
              ? `${Math.max(10, hoveredPart.x - 280)}px` 
              : `${Math.min(window.innerWidth - 280, hoveredPart.x + 20)}px`,
            top: `${Math.min(window.innerHeight - 340, Math.max(10, hoveredPart.y - 80))}px`
          }}
        >
          <div className="bg-slate-900 border-2 border-amber-500/80 rounded-2xl shadow-2xl p-3.5 text-white w-64 space-y-2.5 backdrop-blur-md">
            <div className="relative h-36 bg-slate-950 rounded-xl overflow-hidden border border-slate-800 flex items-center justify-center">
              {hoveredPart.part.image ? (
                <img
                  src={hoveredPart.part.image}
                  alt={hoveredPart.part.name}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="flex flex-col items-center text-slate-500">
                  <ImageIcon className="w-8 h-8 mb-1" />
                  <span className="text-[10px] font-extrabold">Brak zdjęcia</span>
                </div>
              )}
              <span className="absolute top-1.5 right-1.5 bg-amber-950/80 text-amber-300 border border-amber-800 text-[9px] font-mono font-bold px-2 py-0.5 rounded-md shadow-xs">
                Podgląd HD
              </span>
            </div>

            <div>
              <h4 className="font-black text-xs text-white line-clamp-1">{hoveredPart.part.name}</h4>
              <div className="flex items-center justify-between mt-1 text-[11px]">
                <span className="font-mono text-amber-400 font-bold">{hoveredPart.part.code}</span>
                <span className="text-emerald-400 font-mono font-black">{formatCurrency(hoveredPart.part.price)}</span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-1.5 text-[10px] bg-slate-950 p-2 rounded-lg border border-slate-800">
              <div>
                <span className="text-slate-400 uppercase block font-bold">Lokalizacja</span>
                <span className="text-slate-200 font-bold">{hoveredPart.part.location}</span>
              </div>
              <div className="text-right">
                <span className="text-slate-400 uppercase block font-bold">Stan</span>
                <span className={`font-mono font-bold ${hoveredPart.part.quantity <= 3 ? 'text-rose-400' : 'text-white'}`}>
                  {hoveredPart.part.quantity} szt.
                </span>
              </div>
            </div>

            {/* Informacje dodatkowe po najechaniu */}
            {hoveredPart.part.additionalInfo && (
              <div className="bg-slate-950/90 p-2 rounded-lg border border-amber-900/60 text-[11px] space-y-0.5">
                <span className="text-amber-400 font-extrabold uppercase text-[9px] tracking-wider block flex items-center gap-1">
                  <FileText className="w-3 h-3 text-amber-500 shrink-0" />
                  Informacje dodatkowe:
                </span>
                <p className="text-slate-200 leading-snug whitespace-pre-wrap font-sans text-xs">
                  {hoveredPart.part.additionalInfo}
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* EXCEL / CSV IMPORT MODAL                                     */}
      {/* ============================================================ */}
      {isImportModalOpen && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4 z-50 animate-fade-in overflow-y-auto">
          <div className="bg-slate-900 border-2 border-slate-700 rounded-2xl w-full max-w-2xl overflow-hidden shadow-2xl p-6 text-white my-8 space-y-5">
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-slate-800 pb-4">
              <div className="flex items-center gap-2">
                <FileSpreadsheet className="w-6 h-6 text-emerald-400" />
                <div>
                  <h3 className="text-lg font-black text-white">Import Magazynu z Pliku Excel (.xlsx, .csv)</h3>
                  <p className="text-xs text-slate-400">
                    Wgraj istniejący wykaz towarów lub pobierz przygotowany szablon.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setIsImportModalOpen(false);
                  setImportPreview(null);
                  setImportError(null);
                }}
                className="p-1.5 bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white rounded-xl transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Template Download Option */}
            <div className="bg-slate-950 p-4 rounded-xl border border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
              <div className="space-y-0.5">
                <span className="font-extrabold text-white block">Potrzebujesz wzorcowego pliku?</span>
                <p className="text-slate-400">Pobierz gotowy arkusz z odpowiednio nazwanymi kolumnami.</p>
              </div>
              <button
                type="button"
                onClick={handleDownloadTemplate}
                className="px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-amber-400 font-bold rounded-lg border border-slate-700 transition-colors flex items-center gap-1.5 shrink-0 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>Pobierz Szablon (.xlsx)</span>
              </button>
            </div>

            {/* Upload Area */}
            <div
              onDragOver={(e) => { e.preventDefault(); setIsImportDragging(true); }}
              onDragLeave={() => setIsImportDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsImportDragging(false);
                if (e.dataTransfer.files && e.dataTransfer.files[0]) {
                  parseExcelFile(e.dataTransfer.files[0]);
                }
              }}
              onClick={() => excelFileInputRef.current?.click()}
              className={`border-2 border-dashed rounded-2xl p-6 flex flex-col items-center justify-center cursor-pointer transition-all ${
                isImportDragging
                  ? 'border-emerald-500 bg-emerald-950/20'
                  : 'border-slate-700 hover:border-emerald-500 hover:bg-slate-950/50'
              }`}
            >
              <input
                type="file"
                ref={excelFileInputRef}
                onChange={handleExcelFileSelect}
                accept=".xlsx, .xls, .csv"
                className="hidden"
              />
              <FileUp className="w-10 h-10 text-emerald-400 mb-2 stroke-[1.8]" />
              <p className="text-sm font-bold text-white text-center">
                Kliknij lub przeciągnij plik Excel (.xlsx, .xls, .csv)
              </p>
              <p className="text-xs text-slate-400 mt-1 text-center">
                Obsługiwane kolumny: Nazwa, Kod/Symbol, Ilość, Cena PLN, Lokalizacja, URL Zdjęcia
              </p>
            </div>

            {/* Error Banner */}
            {importError && (
              <div className="p-3 bg-rose-950/80 border border-rose-800 text-rose-300 rounded-xl text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{importError}</span>
              </div>
            )}

            {/* Preview Table */}
            {importPreview && importPreview.length > 0 && (
              <div className="space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-extrabold text-emerald-400 flex items-center gap-1">
                    <CheckCircle className="w-4 h-4" />
                    Odczytano {importPreview.length} pozycji z arkusza:
                  </span>
                  <span className="text-slate-400">
                    Łączna wartość: <strong className="text-white font-mono">{formatCurrency(importPreview.reduce((sum, p) => sum + (p.price * p.quantity), 0))}</strong>
                  </span>
                </div>

                <div className="bg-slate-950 rounded-xl border border-slate-800 max-h-56 overflow-y-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-900 text-slate-400 uppercase text-[10px] font-extrabold border-b border-slate-800 sticky top-0">
                        <th className="p-2">#</th>
                        <th className="p-2">Nazwa części</th>
                        <th className="p-2">Kod</th>
                        <th className="p-2">Lokalizacja</th>
                        <th className="p-2 text-right">Cena</th>
                        <th className="p-2 text-center">Ilość</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-850">
                      {importPreview.map((item, idx) => (
                        <tr key={idx} className="hover:bg-slate-900/50">
                          <td className="p-2 text-slate-500 font-mono text-[10px]">{idx + 1}</td>
                          <td className="p-2 font-bold text-white truncate max-w-[180px]">{item.name}</td>
                          <td className="p-2 font-mono text-amber-300 text-[11px]">{item.code}</td>
                          <td className="p-2 text-slate-300">{item.location}</td>
                          <td className="p-2 text-right font-mono text-emerald-400">{formatCurrency(item.price)}</td>
                          <td className="p-2 text-center font-mono font-bold text-white">{item.quantity} szt.</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Modal Actions */}
            <div className="flex items-center justify-end gap-3 border-t border-slate-800 pt-4">
              <button
                type="button"
                onClick={() => {
                  setIsImportModalOpen(false);
                  setImportPreview(null);
                  setImportError(null);
                }}
                className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold rounded-xl border border-slate-700 transition-colors cursor-pointer"
              >
                Anuluj
              </button>
              <button
                type="button"
                onClick={handleConfirmImport}
                disabled={!importPreview || importPreview.length === 0}
                className={`px-5 py-2 text-xs font-bold rounded-xl transition-all border ${
                  importPreview && importPreview.length > 0
                    ? 'bg-emerald-600 hover:bg-emerald-500 text-white border-emerald-500 cursor-pointer shadow-md'
                    : 'bg-slate-800 text-slate-500 border-slate-700 cursor-not-allowed opacity-50'
                }`}
              >
                Zatwierdź Import ({importPreview?.length || 0} pozycji)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* ADD / EDIT PART MODAL                                         */}
      {/* ============================================================ */}
      {isAddModalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="bg-white rounded-2xl w-full max-w-lg overflow-hidden shadow-2xl border border-slate-100 flex flex-col max-h-[90vh]">
            {/* Header */}
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50">
              <h3 className="font-bold text-slate-800 font-sans text-base">
                {editingPart ? 'Edycja pozycji magazynowej' : 'Dodaj nową część do magazynu'}
              </h3>
              <button
                onClick={() => setIsAddModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg hover:bg-slate-200/50 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Body */}
            <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                  Nazwa części *
                </label>
                <input
                  type="text"
                  required
                  placeholder="np. Tarcze hamulcowe przód TRW"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-amber-700 focus:border-amber-700 text-sm placeholder-slate-400"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                    Numer części (Kod) *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="np. DF4464S"
                    value={code}
                    onChange={(e) => setCode(e.target.value.toUpperCase())}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-amber-700 focus:border-amber-700 text-sm font-mono placeholder-slate-400"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                    Lokalizacja w magazynie
                  </label>
                  <input
                    type="text"
                    placeholder="np. Regał A-3"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-amber-700 focus:border-amber-700 text-sm placeholder-slate-400"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                    Cena sprzedaży (PLN)
                  </label>
                  <div className="relative">
                    <DollarSign className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" />
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      placeholder="0.00"
                      value={price || ''}
                      onChange={(e) => setPrice(Number(e.target.value))}
                      className="w-full pl-8 pr-3 py-2 border border-slate-200 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-amber-700 focus:border-amber-700 text-sm font-mono placeholder-slate-400"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                    {editingPart ? 'Ilość w magazynie' : 'Ilość na start'}
                  </label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={quantity}
                    onChange={(e) => setQuantity(Number(e.target.value))}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-amber-700 focus:border-amber-700 text-sm font-mono"
                  />
                </div>
              </div>

              {/* Informacje dodatkowe */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5 flex items-center justify-between">
                  <span>Informacje dodatkowe / Uwagi</span>
                  <span className="text-[10px] text-slate-400 font-normal">wyświetlane po najechaniu myszką</span>
                </label>
                <textarea
                  rows={2}
                  placeholder="np. Pasuje do silników 2.0 TDI VAG. Gwarancja 24M, specyfikacja z oznaczonym numerem serii..."
                  value={additionalInfo}
                  onChange={(e) => setAdditionalInfo(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-amber-700 focus:border-amber-700 text-sm placeholder-slate-400 resize-none"
                />
              </div>

              {/* Alert Magazynowy & Monitorowanie stanu */}
              <div className="bg-amber-50 border border-amber-200/80 p-3.5 rounded-xl space-y-2.5">
                <label className="flex items-center gap-2.5 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={monitorStock}
                    onChange={(e) => setMonitorStock(e.target.checked)}
                    className="w-4 h-4 text-amber-700 rounded border-slate-300 focus:ring-amber-600 cursor-pointer"
                  />
                  <div className="flex items-center gap-1.5 font-bold text-xs text-slate-800">
                    <Bell className="w-4 h-4 text-amber-600 shrink-0" />
                    <span>Monitoruj stan części (Alert magazynowy na pulpicie)</span>
                  </div>
                </label>

                {monitorStock && (
                  <div className="pl-6 animate-fade-in flex items-center gap-2">
                    <label className="text-xs font-medium text-slate-700 shrink-0">
                      Próg ostrzegawczy (wyświetl alert gdy stan wynosi ≤):
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={minQuantity}
                      onChange={(e) => setMinQuantity(Math.max(0, parseInt(e.target.value, 10) || 0))}
                      className="w-20 px-2.5 py-1 border border-slate-300 rounded-lg text-xs font-mono font-bold text-slate-800 focus:ring-2 focus:ring-amber-700"
                    />
                    <span className="text-xs text-slate-500 font-semibold">szt.</span>
                  </div>
                )}
              </div>

              {/* Photo Upload Area */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                  Zdjęcie części
                </label>

                {/* Drag and Drop Zone */}
                <div
                  onDragOver={handleDragOver}
                  onDragLeave={handleDragLeave}
                  onDrop={handleDrop}
                  onClick={() => fileInputRef.current?.click()}
                  className={`border-2 border-dashed rounded-lg p-5 flex flex-col items-center justify-center cursor-pointer transition-colors ${
                    isDragging
                      ? 'border-amber-600 bg-amber-500/5'
                      : 'border-slate-800 hover:border-amber-600 hover:bg-slate-900'
                  }`}
                >
                  <input
                    type="file"
                    ref={fileInputRef}
                    onChange={handleFileChange}
                    accept="image/*"
                    className="hidden"
                  />

                  {selectedImage ? (
                    <div className="relative w-full h-32 rounded-md overflow-hidden bg-slate-50 flex items-center justify-center">
                      <img src={selectedImage} alt="Podgląd" className="h-full object-contain" />
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedImage('');
                        }}
                        className="absolute top-1 right-1 bg-slate-900/80 hover:bg-red-600 text-white p-1 rounded-full shadow-xs transition-colors"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ) : (
                    <div className="text-center space-y-1.5">
                      <Upload className="w-8 h-8 text-slate-400 mx-auto" />
                      <p className="text-xs text-slate-600 font-medium">
                        Przeciągnij plik tutaj lub <span className="text-amber-500 underline">wybierz z dysku</span>
                      </p>
                      <p className="text-[10px] text-slate-400">Pliki obrazów PNG, JPG o dowolnym rozmiarze</p>
                    </div>
                  )}
                </div>

                {/* Preset options */}
                {!selectedImage && (
                  <div className="mt-3">
                    <p className="text-[11px] font-semibold text-slate-500 uppercase mb-2">Lub wybierz wzorcowe zdjęcie:</p>
                    <div className="grid grid-cols-4 gap-2">
                      {PRESET_IMAGES.map((preset, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => setSelectedImage(preset.url)}
                          className="border border-slate-800 hover:border-amber-600 rounded-lg p-1.5 overflow-hidden text-center hover:bg-slate-900 transition-all flex flex-col items-center gap-1 cursor-pointer"
                        >
                          <img src={preset.url} alt={preset.name} className="w-full h-10 object-cover rounded-sm" />
                          <span className="text-[9px] text-slate-500 line-clamp-1 font-medium">{preset.name}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Action Buttons */}
              <div className="flex gap-3 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="flex-1 px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded-lg text-sm transition-colors cursor-pointer"
                >
                  Anuluj
                </button>
                <button
                  type="submit"
                  disabled={isExpired}
                  className={`flex-1 px-4 py-2 text-white font-semibold rounded-lg text-sm transition-colors shadow-sm ${
                    isExpired
                      ? 'bg-slate-850 text-slate-500 cursor-not-allowed opacity-60'
                      : 'bg-amber-700 hover:bg-amber-600 cursor-pointer'
                  }`}
                >
                  {isExpired ? "Wersja Wygasła" : editingPart ? "Zapisz Zmiany" : "Dodaj Część"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
