/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Vehicle, Repair, RepairStatus } from '../types';
import { 
  Plus, Wrench, X, Calendar, User, MapPin, Phone, 
  Search, CheckCircle, Clock, Trash2, DollarSign, 
  FileText, ShieldAlert, Check, Archive, ArrowRight,
  ChevronDown, ChevronUp, AlertCircle, Edit2, Filter, Printer
} from 'lucide-react';
import { formatCurrency, formatDate, matchSearchQuery, formatLogoSrc } from '../utils';
import { Logo } from './Logo';

interface DraftRepairItem {
  key: string;
  repairNumber: string;
  title: string;
  description: string;
  completedDetails: string;
  laborCost: number | '';
  cost: number | '';
}

interface RepairsListTabProps {
  vehicles: Vehicle[];
  repairs: Repair[];
  onAddRepair: (repairData: Omit<Repair, 'id'>) => void;
  onAddRepairs?: (repairsData: Omit<Repair, 'id'>[]) => void;
  onUpdateRepair: (repair: Repair) => boolean;
  onUpdateRepairStatus: (id: string, status: RepairStatus) => void;
  onDeleteRepair: (id: string) => void;
  onSelectVehicle?: (vehicleId?: string) => void;
  selectedRepairId?: string;
  selectedVehicleId?: string;
  onSelectRepair?: (repairId?: string) => void;
  onSwitchTab?: (tab: string) => void;
  isExpired?: boolean;
  setupData?: any;
}

export default function RepairsListTab({
  vehicles,
  repairs,
  onAddRepair,
  onAddRepairs,
  onUpdateRepair,
  onUpdateRepairStatus,
  onDeleteRepair,
  onSelectVehicle,
  selectedRepairId,
  selectedVehicleId,
  onSelectRepair,
  onSwitchTab,
  isExpired = false,
  setupData: propSetupData
}: RepairsListTabProps) {
  // Helper to fetch latest setup data with workshop logo
  const getLatestSetupData = () => {
    let setupObj: any = {};
    let permObj: any = {};
    try {
      const rawSetup = localStorage.getItem('moto_setup_data');
      if (rawSetup) setupObj = JSON.parse(rawSetup);
      const rawPerm = localStorage.getItem('moto_permanent_company_data');
      if (rawPerm) permObj = JSON.parse(rawPerm);
    } catch (e) {}

    const rawLogo = propSetupData?.customLogo || localStorage.getItem('moto_customLogo') || setupObj.customLogo || permObj.customLogo || null;
    const logo = formatLogoSrc(rawLogo);

    return {
      companyName: propSetupData?.companyName || setupObj.companyName || permObj.companyName || localStorage.getItem('moto_companyName') || 'MOTO-KARTOTEKA',
      nip: propSetupData?.nip || setupObj.nip || permObj.nip || localStorage.getItem('moto_nip') || '',
      address: propSetupData?.address || setupObj.address || permObj.address || localStorage.getItem('moto_address') || '',
      companyPhone: propSetupData?.companyPhone || setupObj.companyPhone || permObj.companyPhone || localStorage.getItem('moto_companyPhone') || '',
      companyEmail: propSetupData?.companyEmail || setupObj.companyEmail || permObj.companyEmail || localStorage.getItem('moto_companyEmail') || '',
      reqEmail: propSetupData?.reqEmail || setupObj.reqEmail || permObj.reqEmail || localStorage.getItem('moto_reqEmail') || '',
      customLogo: logo,
      tier: propSetupData?.tier || setupObj.tier || permObj.tier || 'demo',
    };
  };

  const handlePrint = () => {
    requestAnimationFrame(() => {
      setTimeout(() => {
        window.print();
      }, 50);
    });
  };

  const setupData = getLatestSetupData();

  // Print modal state
  const [printRepair, setPrintRepair] = useState<Repair | null>(null);
  const [printRepairTab, setPrintRepairTab] = useState<'zgloszenie' | 'wykonane'>('zgloszenie');

  // Modal states for "Nowa naprawa"
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [clientName, setClientName] = useState('');
  const [clientPhone, setClientPhone] = useState('');
  const [shippingAddress, setShippingAddress] = useState('');
  const [repairDate, setRepairDate] = useState('');
  const [repairItems, setRepairItems] = useState<DraftRepairItem[]>([]);
  const [addFormError, setAddFormError] = useState('');

  // Search & Filter States
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'wszystkie' | 'aktywne' | 'zarchiwizowane'>('wszystkie');

  useEffect(() => {
    if (selectedRepairId) {
      const targetRepair = repairs.find(r => r.id === selectedRepairId);
      if (targetRepair) {
        setStatusFilter('wszystkie');
        setSearchQuery('');
        setExpandedRepairIds(prev => ({ ...prev, [selectedRepairId]: true }));
        setTimeout(() => {
          const el = document.getElementById(`repair-card-${selectedRepairId}`);
          if (el) {
            el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
          }
        }, 150);
      }
    } else if (selectedVehicleId) {
      const veh = vehicles.find(v => v.id === selectedVehicleId);
      setStatusFilter('wszystkie');
      setSearchQuery('');
      if (veh) {
        const vehRepairs = repairs.filter(r => r.vehicleId === selectedVehicleId);
        if (vehRepairs.length > 0) {
          const newExp: Record<string, boolean> = {};
          vehRepairs.forEach(r => {
            newExp[r.id] = true;
          });
          setExpandedRepairIds(prev => ({ ...prev, ...newExp }));
          setTimeout(() => {
            const el = document.getElementById(`repair-card-${vehRepairs[0].id}`);
            if (el) {
              el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
            }
          }, 150);
        }
      }
    }
  }, [selectedRepairId, selectedVehicleId, repairs, vehicles]);

  // Archive Modal (to enter costs and completion details)
  const [archiveRepair, setArchiveRepair] = useState<Repair | null>(null);
  const [archiveLaborCost, setArchiveLaborCost] = useState('0');
  const [archivePartsCost, setArchivePartsCost] = useState('0');
  const [archiveDetails, setArchiveDetails] = useState('');

  // Delete Confirmation modal state
  const [deleteTarget, setDeleteTarget] = useState<Repair | null>(null);

  // Edit Repair Modal state
  const [editingRepair, setEditingRepair] = useState<Repair | null>(null);
  const [editClientName, setEditClientName] = useState('');
  const [editClientPhone, setEditClientPhone] = useState('');
  const [editShippingAddress, setEditShippingAddress] = useState('');
  const [editRepairTitle, setEditRepairTitle] = useState('');
  const [editRepairDate, setEditRepairDate] = useState('');
  const [editRepairDescription, setEditRepairDescription] = useState('');
  const [editRepairNumber, setEditRepairNumber] = useState('');
  const [editCompletedDetails, setEditCompletedDetails] = useState('');
  const [editLaborCost, setEditLaborCost] = useState<number | ''>('');
  const [editCost, setEditCost] = useState<number | ''>('');
  const [editActiveSubTab, setEditActiveSubTab] = useState<'przyjecie' | 'wydanie'>('przyjecie');

  // New Repair Modal active sub-tab
  const [addActiveSubTab, setAddActiveSubTab] = useState<'przyjecie' | 'wydanie'>('przyjecie');

  // Get preferred numbering format (persist in localStorage)
  const [numberFormat, setNumberFormat] = useState(() => {
    return localStorage.getItem('moto_setting_repair_number_format') || 'ROKMIESIACKOMPAKT';
  });
  const [editNumberFormat, setEditNumberFormat] = useState('ROKMIESIACKOMPAKT');

  const handleOpenEditModal = (repair: Repair) => {
    if (isExpired) return;
    setEditingRepair(repair);
    setEditClientName(repair.clientName || '');
    setEditClientPhone(repair.clientPhone || '');
    setEditShippingAddress(repair.shippingAddress || '');
    setEditRepairTitle(repair.title || '');
    
    // Format YYYY-MM-DDTHH:MM
    const d = repair.createdAt ? new Date(repair.createdAt) : new Date();
    const tzOffset = d.getTimezoneOffset() * 60000;
    const localISOTime = new Date(d.getTime() - tzOffset).toISOString().slice(0, 16);
    setEditRepairDate(localISOTime);
    setEditRepairDescription(repair.description || '');
    setEditCompletedDetails(repair.completedDetails || '');
    setEditLaborCost(repair.laborCost !== undefined ? repair.laborCost : '');
    setEditCost(repair.cost !== undefined ? repair.cost : '');
    setEditActiveSubTab('przyjecie');
    
    const num = repair.repairNumber || '';
    setEditRepairNumber(num);
    
    // Attempt to auto-detect format
    let detectedFormat = 'ROKMIESIACKOMPAKT';
    const numParts = num.split('/');
    const year = new Date().getFullYear();
    const month = String(new Date().getMonth() + 1).padStart(2, '0');
    if (/^\d{4,}$/.test(num)) {
      detectedFormat = 'ROKMIESIACKOMPAKT';
    } else if (numParts.length === 3 && numParts[0] === 'NPR' && numParts[2] === String(year)) {
      detectedFormat = 'NPR/NUMER/ROK';
    } else if (numParts.length === 2 && numParts[1] === String(year)) {
      detectedFormat = 'NUMER/ROK';
    } else if (numParts.length === 3 && numParts[1] === month && numParts[2] === String(year)) {
      detectedFormat = 'NUMER/MIESIAC/ROK';
    } else if (numParts.length === 3 && numParts[0] === 'NPR' && numParts[1] === String(year)) {
      detectedFormat = 'NPR/ROK/NUMER';
    } else if (numParts.length === 3 && numParts[0] === 'MOTO' && numParts[1] === String(year)) {
      detectedFormat = 'MOTO/ROK/NUMER';
    }
    setEditNumberFormat(detectedFormat);
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isExpired || !editingRepair) return;

    const updated: Repair = {
      ...editingRepair,
      title: editRepairTitle.trim(),
      description: editRepairDescription.trim(),
      completedDetails: editCompletedDetails.trim(),
      createdAt: new Date(editRepairDate).toISOString(),
      clientName: editClientName.trim(),
      clientPhone: editClientPhone.trim(),
      shippingAddress: editShippingAddress.trim(),
      repairNumber: editRepairNumber.trim(),
      laborCost: Number(editLaborCost) || 0,
      cost: Number(editCost) || 0
    };

    onUpdateRepair(updated);
    setEditingRepair(null);
  };

  // Expand state for archived/completed repairs to keep them extremely compact and readable
  const [expandedRepairIds, setExpandedRepairIds] = useState<Record<string, boolean>>({});

  const toggleExpand = (id: string) => {
    setExpandedRepairIds(prev => ({
      ...prev,
      [id]: !prev[id]
    }));
  };

  // Helpers for repair number conversion & formatting
  const extractSeqFromNumber = (numStr: string, selectedFormat: string = numberFormat): number | null => {
    const year2 = String(new Date().getFullYear()).slice(-2);
    const monthInt = new Date().getMonth() + 1;
    const prefix = `${year2}${monthInt}`;

    if (selectedFormat === 'ROKMIESIACKOMPAKT' || !numStr.includes('/')) {
      if (numStr.startsWith(prefix)) {
        const suf = numStr.slice(prefix.length);
        if (/^\d+$/.test(suf)) {
          return parseInt(suf, 10);
        }
      }
      if (/^\d+$/.test(numStr)) {
        return parseInt(numStr, 10);
      }
    }

    const parts = numStr.split('/');
    const currentYear = new Date().getFullYear();
    for (const p of parts) {
      const val = parseInt(p, 10);
      if (!isNaN(val) && p.length === 4 && val !== currentYear) {
        return val;
      }
    }
    for (const p of parts) {
      const val = parseInt(p, 10);
      if (!isNaN(val) && val !== currentYear) {
        return val;
      }
    }
    return null;
  };

  const formatRepairNumberWithSeq = (seq: number, selectedFormat: string) => {
    const year = new Date().getFullYear();
    const year2 = String(year).slice(-2);
    const monthInt = new Date().getMonth() + 1;
    const month = String(monthInt).padStart(2, '0');
    const paddedSeq = String(seq).padStart(4, '0');

    if (selectedFormat === 'ROKMIESIACKOMPAKT') {
      const seqCompact = seq < 10 ? String(seq).padStart(2, '0') : String(seq);
      return `${year2}${monthInt}${seqCompact}`;
    } else if (selectedFormat === 'NPR/NUMER/ROK') {
      return `NPR/${paddedSeq}/${year}`;
    } else if (selectedFormat === 'NUMER/ROK') {
      return `${paddedSeq}/${year}`;
    } else if (selectedFormat === 'NUMER/MIESIAC/ROK') {
      return `${paddedSeq}/${month}/${year}`;
    } else if (selectedFormat === 'NPR/ROK/NUMER') {
      return `NPR/${year}/${paddedSeq}`;
    } else {
      return `MOTO/${year}/${paddedSeq}`;
    }
  };

  // 1. GENERATOR NUMERU NAPRAWY
  const generateNextRepairNumber = (selectedFormat: string = numberFormat, extraOccupied: string[] = []) => {
    const year = new Date().getFullYear();
    const year2 = String(year).slice(-2);
    const monthInt = new Date().getMonth() + 1;
    const month = String(monthInt).padStart(2, '0');
    let maxSeq = 0;

    const allNumbers = [
      ...repairs.map(r => r.repairNumber).filter((n): n is string => Boolean(n)),
      ...extraOccupied.filter(Boolean)
    ];

    if (selectedFormat === 'ROKMIESIACKOMPAKT') {
      const prefix = `${year2}${monthInt}`;
      allNumbers.forEach(num => {
        if (num.startsWith(prefix)) {
          const suf = num.slice(prefix.length);
          if (/^\d+$/.test(suf)) {
            const seq = parseInt(suf, 10);
            if (!isNaN(seq) && seq > maxSeq) maxSeq = seq;
          }
        }
      });
    } else {
      allNumbers.forEach(num => {
        const numParts = num.split('/');

        if (selectedFormat === 'NPR/NUMER/ROK') {
          if (numParts.length === 3 && numParts[0] === 'NPR' && numParts[2] === String(year)) {
            const seq = parseInt(numParts[1], 10);
            if (!isNaN(seq) && seq > maxSeq) maxSeq = seq;
          }
        } else if (selectedFormat === 'NUMER/ROK') {
          if (numParts.length === 2 && numParts[1] === String(year)) {
            const seq = parseInt(numParts[0], 10);
            if (!isNaN(seq) && seq > maxSeq) maxSeq = seq;
          }
        } else if (selectedFormat === 'NUMER/MIESIAC/ROK') {
          if (numParts.length === 3 && numParts[1] === month && numParts[2] === String(year)) {
            const seq = parseInt(numParts[0], 10);
            if (!isNaN(seq) && seq > maxSeq) maxSeq = seq;
          }
        } else if (selectedFormat === 'NPR/ROK/NUMER') {
          if (numParts.length === 3 && numParts[0] === 'NPR' && numParts[1] === String(year)) {
            const seq = parseInt(numParts[2], 10);
            if (!isNaN(seq) && seq > maxSeq) maxSeq = seq;
          }
        } else if (selectedFormat === 'MOTO/ROK/NUMER') {
          if (numParts.length === 3 && numParts[0] === 'MOTO' && numParts[1] === String(year)) {
            const seq = parseInt(numParts[2], 10);
            if (!isNaN(seq) && seq > maxSeq) maxSeq = seq;
          }
        }
      });
    }

    const nextSeq = maxSeq + 1;
    return formatRepairNumberWithSeq(nextSeq, selectedFormat);
  };

  const computeNextNumberAfter = (prevNumStr: string, selectedFormat: string, occupiedNumbers: string[] = []): string => {
    const trimmed = prevNumStr.trim();
    const year = new Date().getFullYear();
    const year2 = String(year).slice(-2);
    const monthInt = new Date().getMonth() + 1;
    const month = String(monthInt).padStart(2, '0');
    const compactPrefix = `${year2}${monthInt}`;

    const incrementStrictFormat = (num: string): string | null => {
      if (selectedFormat === 'ROKMIESIACKOMPAKT') {
        if (num.startsWith(compactPrefix)) {
          const suf = num.slice(compactPrefix.length);
          if (/^\d+$/.test(suf)) {
            return formatRepairNumberWithSeq(parseInt(suf, 10) + 1, selectedFormat);
          }
        }
        return null;
      }
      const parts = num.split('/');
      if (selectedFormat === 'NPR/NUMER/ROK' && parts.length === 3 && parts[0] === 'NPR' && parts[2] === String(year) && /^\d+$/.test(parts[1])) {
        return formatRepairNumberWithSeq(parseInt(parts[1], 10) + 1, selectedFormat);
      }
      if (selectedFormat === 'NUMER/ROK' && parts.length === 2 && parts[1] === String(year) && /^\d+$/.test(parts[0])) {
        return formatRepairNumberWithSeq(parseInt(parts[0], 10) + 1, selectedFormat);
      }
      if (selectedFormat === 'NUMER/MIESIAC/ROK' && parts.length === 3 && parts[1] === month && parts[2] === String(year) && /^\d+$/.test(parts[0])) {
        return formatRepairNumberWithSeq(parseInt(parts[0], 10) + 1, selectedFormat);
      }
      if (selectedFormat === 'NPR/ROK/NUMER' && parts.length === 3 && parts[0] === 'NPR' && parts[1] === String(year) && /^\d+$/.test(parts[2])) {
        return formatRepairNumberWithSeq(parseInt(parts[2], 10) + 1, selectedFormat);
      }
      if (selectedFormat === 'MOTO/ROK/NUMER' && parts.length === 3 && parts[0] === 'MOTO' && parts[1] === String(year) && /^\d+$/.test(parts[2])) {
        return formatRepairNumberWithSeq(parseInt(parts[2], 10) + 1, selectedFormat);
      }
      return null;
    };

    const incrementAnyNumber = (num: string): string => {
      const strict = incrementStrictFormat(num);
      if (strict) return strict;

      const match = num.match(/^(.*?)(\d+)([^\d]*)$/);
      if (match) {
        const [, pre, digits, post] = match;
        const nextVal = parseInt(digits, 10) + 1;
        const nextDigits = String(nextVal).padStart(digits.length, '0');
        return `${pre}${nextDigits}${post}`;
      }

      return generateNextRepairNumber(selectedFormat, occupiedNumbers);
    };

    let candidate = trimmed ? incrementAnyNumber(trimmed) : generateNextRepairNumber(selectedFormat, occupiedNumbers);
    let safety = 0;
    while (occupiedNumbers.includes(candidate) && safety < 500) {
      candidate = incrementAnyNumber(candidate);
      safety++;
    }
    return candidate;
  };

  const createEmptyDraftItem = (num: string): DraftRepairItem => ({
    key: `draft-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
    repairNumber: num,
    title: '',
    description: '',
    completedDetails: '',
    laborCost: '',
    cost: ''
  });

  const handleOpenModal = () => {
    if (isExpired) return;
    setClientName('');
    setClientPhone('');
    setShippingAddress('');
    setRepairDate(new Date().toISOString().substring(0, 16));
    setAddActiveSubTab('przyjecie');
    setAddFormError('');
    setRepairItems([createEmptyDraftItem(generateNextRepairNumber(numberFormat))]);
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setRepairItems([]);
    setAddFormError('');
    setAddActiveSubTab('przyjecie');
  };

  const handleAddDraftRepairItem = () => {
    setRepairItems(prev => {
      const occupied = prev.map(item => item.repairNumber.trim()).filter(Boolean);
      const lastNum = prev.length > 0 ? prev[prev.length - 1].repairNumber : '';
      const nextNum = computeNextNumberAfter(lastNum, numberFormat, occupied);
      return [...prev, createEmptyDraftItem(nextNum)];
    });
  };

  const handleRemoveDraftRepairItem = (key: string) => {
    setRepairItems(prev => (prev.length > 1 ? prev.filter(item => item.key !== key) : prev));
  };

  const handleUpdateDraftRepairItem = (key: string, patch: Partial<DraftRepairItem>) => {
    setRepairItems(prev => prev.map(item => (item.key === key ? { ...item, ...patch } : item)));
  };

  const handleRegenerateItemNumber = (key: string) => {
    setRepairItems(prev => {
      const otherNumbers = prev.filter(item => item.key !== key).map(item => item.repairNumber.trim()).filter(Boolean);
      const nextFree = generateNextRepairNumber(numberFormat, otherNumbers);
      return prev.map(item => (item.key === key ? { ...item, repairNumber: nextFree } : item));
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isExpired) return;

    const firstTitle = repairItems[0]?.title.trim() || '';
    if (!clientName.trim() || !shippingAddress.trim() || !repairDate || !firstTitle) {
      setAddFormError('Uzupełnij wymagane pola: Dane klienta, Adres wysyłki, Datę oraz Tytuł zlecenia dla pozycji #1.');
      setAddActiveSubTab('przyjecie');
      return;
    }

    const firstDesc = repairItems[0]?.description.trim() || '';
    const usedNumbers: string[] = [];

    const payloads: Omit<Repair, 'id'>[] = repairItems.map((item, idx) => {
      let num = item.repairNumber.trim();
      if (!num) {
        num = idx === 0
          ? generateNextRepairNumber(numberFormat, usedNumbers)
          : computeNextNumberAfter(usedNumbers[usedNumbers.length - 1] || '', numberFormat, usedNumbers);
      }
      usedNumbers.push(num);

      return {
        vehicleId: '',
        title: item.title.trim() || firstTitle,
        description: item.description.trim() || (idx > 0 ? firstDesc : ''),
        completedDetails: item.completedDetails.trim(),
        status: 'Oczekuje',
        createdAt: new Date(repairDate).toISOString(),
        cost: Number(item.cost) || 0,
        partsCost: 0,
        laborCost: Number(item.laborCost) || 0,
        partsUsed: [],
        clientName: clientName.trim(),
        clientPhone: clientPhone.trim(),
        shippingAddress: shippingAddress.trim(),
        repairNumber: num
      };
    });

    if (onAddRepairs) {
      onAddRepairs(payloads);
    } else {
      payloads.forEach(p => onAddRepair(p));
    }

    setIsModalOpen(false);
  };

  // 2. STATS CALCULATION
  // Dział "Kartoteka Napraw" prezentuje wyłącznie niezależne zlecenia naprawy (bez przypisanego pojazdu z Bazy Pojazdów)
  const standaloneRepairs = useMemo(() => {
    return repairs.filter(r => !r.vehicleId || r.vehicleId.trim() === '');
  }, [repairs]);

  const stats = useMemo(() => {
    let activeCount = 0;
    let archivedCount = 0;
    let totalValue = 0;

    standaloneRepairs.forEach(r => {
      if (r.status === 'Zakończone' || r.status === 'Anulowane') {
        archivedCount++;
        if (r.status === 'Zakończone') {
          totalValue += r.cost || 0;
        }
      } else {
        activeCount++;
      }
    });

    return {
      total: standaloneRepairs.length,
      active: activeCount,
      archived: archivedCount,
      archivedValue: totalValue
    };
  }, [standaloneRepairs]);

  // 3. SEARCH & FILTERED LIST
  const filteredRepairs = useMemo(() => {
    const hasSearch = Boolean(searchQuery && searchQuery.trim());

    return standaloneRepairs.filter(r => {
      // Always show selected repair if explicitly selected from Dashboard
      if (selectedRepairId && r.id === selectedRepairId) {
        return true;
      }

      // Filter by Status (unless a specific repair was selected, or when active search query is entered)
      if (!selectedRepairId && !hasSearch) {
        if (statusFilter === 'aktywne' && (r.status === 'Zakończone' || r.status === 'Anulowane')) {
          return false;
        }
        if (statusFilter === 'zarchiwizowane' && r.status !== 'Zakończone' && r.status !== 'Anulowane') {
          return false;
        }
      }

      // Filter by Search Query
      if (!hasSearch) return true;

      const partsNames = (r.partsUsed || []).map(p => p.name);
      const partsCodes = (r.partsUsed || []).map(p => p.code);
      const createdDateFormatted = formatDate(r.createdAt);
      const cleanId = r.id.replace('r-', '');

      return matchSearchQuery({
        text: [
          r.title, r.description, r.clientName, r.shippingAddress,
          r.completedDetails, r.diagnosticsFileName,
          ...partsNames
        ],
        codes: [
          r.id, cleanId, `#${cleanId}`,
          r.repairNumber, r.repairNumber ? `#${r.repairNumber}` : '',
          r.clientPhone,
          ...partsCodes,
          createdDateFormatted, r.createdAt
        ]
      }, searchQuery);
    }).sort((a, b) => {
      const timeA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
      const timeB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
      if (timeA && timeB && timeA !== timeB) return timeB - timeA;
      return b.id.localeCompare(a.id, undefined, { numeric: true });
    });
  }, [standaloneRepairs, statusFilter, searchQuery, selectedRepairId]);

  // Handle status changes with specific archiving dialog
  const handleStatusChange = (repair: Repair, nextStatus: RepairStatus) => {
    if (isExpired) return;

    if (nextStatus === 'Zakończone') {
      // Trigger cost and notes archiving form
      setArchiveRepair(repair);
      setArchiveLaborCost(String(repair.laborCost || 0));
      setArchivePartsCost(String(repair.partsCost || 0));
      setArchiveDetails(repair.completedDetails || '');
    } else {
      onUpdateRepairStatus(repair.id, nextStatus);
    }
  };

  // Submit archiving detail updates
  const handleArchiveSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!archiveRepair || isExpired) return;

    const labor = parseFloat(archiveLaborCost) || 0;
    const parts = parseFloat(archivePartsCost) || 0;
    const total = labor + parts;

    const updated: Repair = {
      ...archiveRepair,
      status: 'Zakończone',
      laborCost: labor,
      partsCost: parts,
      cost: total,
      completedDetails: archiveDetails.trim() || 'Zlecenie ukończone pomyślnie.',
      completedAt: new Date().toISOString()
    };

    onUpdateRepair(updated);
    setArchiveRepair(null);
  };

  return (
    <div id="repairs-list-tab-container" className="space-y-6 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
      
      {/* SECTION: SUMMARY STATISTICS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total stats */}
        <div className="bg-slate-900 border border-slate-800 p-5 rounded-2xl flex items-center gap-4 shadow-xs">
          <div className="p-3 bg-amber-950/40 border border-amber-900/30 text-amber-500 rounded-xl">
            <Wrench className="w-5 h-5" />
          </div>
          <div>
            <span className="text-[10px] text-slate-400 font-extrabold uppercase tracking-wider block">Suma wszystkich</span>
            <span className="text-xl font-black text-white font-mono block leading-none mt-1">{stats.total}</span>
          </div>
        </div>

        {/* Active stats */}
        <div className="bg-slate-900 border border-slate-800 p-5 rounded-2xl flex items-center gap-4 shadow-xs">
          <div className="p-3 bg-blue-950/40 border border-blue-900/30 text-blue-400 rounded-xl">
            <Clock className="w-5 h-5 animate-pulse" />
          </div>
          <div>
            <span className="text-[10px] text-slate-400 font-extrabold uppercase tracking-wider block">W realizacji</span>
            <span className="text-xl font-black text-blue-400 font-mono block leading-none mt-1">{stats.active}</span>
          </div>
        </div>

        {/* Archived stats */}
        <div className="bg-slate-900 border border-slate-800 p-5 rounded-2xl flex items-center gap-4 shadow-xs">
          <div className="p-3 bg-emerald-950/40 border border-emerald-900/30 text-emerald-400 rounded-xl">
            <Archive className="w-5 h-5" />
          </div>
          <div>
            <span className="text-[10px] text-slate-400 font-extrabold uppercase tracking-wider block">Zarchiwizowane</span>
            <span className="text-xl font-black text-emerald-400 font-mono block leading-none mt-1">{stats.archived}</span>
          </div>
        </div>

        {/* Financial stats */}
        <div className="bg-slate-900 border border-slate-800 p-5 rounded-2xl flex items-center gap-4 shadow-xs">
          <div className="p-3 bg-emerald-950/40 border border-emerald-900/30 text-emerald-500 rounded-xl">
            <DollarSign className="w-5 h-5" />
          </div>
          <div>
            <span className="text-[10px] text-slate-400 font-extrabold uppercase tracking-wider block">Wartość archiwum</span>
            <span className="text-xl font-black text-emerald-400 font-mono block leading-none mt-1">{formatCurrency(stats.archivedValue)}</span>
          </div>
        </div>
      </div>

      {/* ACTIVE SELECTION BANNER (When redirected from Dashboard or vehicle filter) */}
      {(selectedVehicleId || selectedRepairId) && (
        <div className="bg-amber-950/40 border border-amber-900/60 p-3.5 px-5 rounded-2xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs shadow-md">
          <div className="flex items-center gap-2.5 text-amber-200 min-w-0">
            <Filter className="w-4 h-4 text-amber-400 shrink-0" />
            <span className="truncate">
              {selectedRepairId ? (
                <>
                  Wybrana naprawa z pulpitu: <strong className="text-white font-mono">{repairs.find(r => r.id === selectedRepairId)?.repairNumber || selectedRepairId}</strong> - {repairs.find(r => r.id === selectedRepairId)?.title || ''}
                </>
              ) : (
                <>
                  Filtrowanie napraw dla pojazdu: <strong className="text-white">{vehicles.find(v => v.id === selectedVehicleId)?.brand} {vehicles.find(v => v.id === selectedVehicleId)?.model}</strong> ({vehicles.find(v => v.id === selectedVehicleId)?.licensePlate || 'Brak rejestracji'})
                </>
              )}
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              if (onSelectVehicle) onSelectVehicle(undefined);
              if (onSelectRepair) onSelectRepair(undefined);
            }}
            className="px-3 py-1.5 bg-amber-900/60 hover:bg-amber-800 text-amber-100 hover:text-white rounded-lg border border-amber-700/60 transition-colors font-bold flex items-center gap-1.5 shrink-0 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
            <span>Pokaż wszystkie naprawy</span>
          </button>
        </div>
      )}

      {/* SEARCH, FILTERS & ACTION CONTROLS */}
      <div className="bg-slate-900 border border-slate-800 p-4 rounded-2xl flex flex-col md:flex-row gap-4 items-center justify-between">
        
        {/* Filter buttons */}
        <div className="flex gap-1.5 bg-slate-950 p-1 rounded-xl w-full md:w-auto border border-slate-850">
          <button
            onClick={() => setStatusFilter('wszystkie')}
            className={`flex-1 md:flex-initial px-4 py-2 rounded-lg text-xs font-black transition-all ${
              statusFilter === 'wszystkie'
                ? 'bg-amber-700 text-white shadow-xs'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            Wszystkie ({stats.total})
          </button>
          <button
            onClick={() => setStatusFilter('aktywne')}
            className={`flex-1 md:flex-initial px-4 py-2 rounded-lg text-xs font-black transition-all ${
              statusFilter === 'aktywne'
                ? 'bg-blue-600 text-white shadow-xs'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            W toku ({stats.active})
          </button>
          <button
            onClick={() => setStatusFilter('zarchiwizowane')}
            className={`flex-1 md:flex-initial px-4 py-2 rounded-lg text-xs font-black transition-all ${
              statusFilter === 'zarchiwizowane'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            Archiwum ({stats.archived})
          </button>
        </div>

        {/* Search bar */}
        <div className="relative w-full md:max-w-md">
          <Search className="absolute left-3.5 top-3 w-4 h-4 text-slate-500" />
          <input
            type="text"
            placeholder="Szukaj po numerze, kliencie, adresie, pojeździe..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-slate-950 text-white pl-10 pr-4 py-2.5 rounded-xl text-xs font-semibold border border-slate-800 focus:outline-hidden focus:border-amber-600 transition-colors"
          />
        </div>

        {/* Action Button */}
        <button
          onClick={handleOpenModal}
          disabled={isExpired}
          className="w-full md:w-auto bg-amber-700 hover:bg-amber-600 disabled:bg-slate-800 disabled:text-slate-500 font-black text-xs py-2.5 px-5 rounded-xl text-white transition-all hover:scale-[1.02] flex items-center justify-center gap-2 cursor-pointer shadow-sm"
        >
          <Plus className="w-4 h-4 stroke-[3]" />
          Dodaj nową kartę
        </button>
      </div>

      {/* REPAIRS LISTING */}
      {filteredRepairs.length === 0 ? (
        <div className="bg-slate-900/60 border border-slate-800 rounded-3xl p-16 text-center space-y-4 max-w-2xl mx-auto">
          <div className="w-16 h-16 bg-slate-950 border border-slate-850 text-slate-500 rounded-2xl flex items-center justify-center mx-auto">
            <FileText className="w-8 h-8 stroke-[1.5]" />
          </div>
          <div className="space-y-1">
            <h4 className="text-white font-bold text-sm">Nie znaleziono kart naprawy</h4>
            <p className="text-slate-450 text-xs">
              {searchQuery 
                ? 'Brak wyników spełniających kryteria wyszukiwania. Spróbuj zmienić zapytanie.' 
                : 'Dodaj pierwszą kartę naprawy przyciskiem powyżej.'}
            </p>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredRepairs.map((repair) => {
            // Find connected vehicle if available
            const vehicle = repair.vehicleId ? vehicles.find(v => v.id === repair.vehicleId) : null;
            const isCompleted = repair.status === 'Zakończone';
            const isCancelled = repair.status === 'Anulowane';
            const isArchived = isCompleted || isCancelled;
            const isExpanded = !!expandedRepairIds[repair.id];

            // RENDER COLLAPSED COMPACT ARCHIVED CARD
            if (isArchived && !isExpanded) {
              return (
                <div 
                  key={repair.id} 
                  id={`repair-card-${repair.id}`}
                  onClick={() => toggleExpand(repair.id)}
                  className={`col-span-1 md:col-span-2 bg-slate-900/60 border p-2.5 px-4 rounded-xl shadow-xs transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 cursor-pointer hover:bg-slate-900 hover:scale-[1.005] ${
                    selectedRepairId === repair.id
                      ? 'border-amber-500 ring-2 ring-amber-500 shadow-lg shadow-amber-500/20'
                      : 'border-slate-800/80 hover:border-emerald-600/50'
                  }`}
                >
                  {/* Left Side: status icon + number + title + client */}
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <div className={`p-1.5 rounded-lg shrink-0 ${
                      isCompleted 
                        ? 'bg-emerald-950/80 text-emerald-400 border border-emerald-900/30' 
                        : 'bg-slate-950 text-slate-400 border border-slate-800'
                    }`}>
                      {isCompleted ? <CheckCircle className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
                    </div>
                    <div className="min-w-0 flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-3">
                      <span className={`font-mono text-[11px] font-bold px-2 py-0.5 rounded-md shrink-0 border ${
                        isCompleted 
                          ? 'text-emerald-400 bg-emerald-950/40 border-emerald-900/30' 
                          : 'text-slate-400 bg-slate-950 border-slate-800'
                      }`}>
                        {repair.repairNumber || 'BRAK NUMERU'}
                      </span>
                      <h3 className="font-semibold text-xs text-slate-200 truncate leading-tight">
                        {repair.title}
                      </h3>
                      {repair.clientName && (
                        <span className="text-[11px] text-slate-450 truncate flex items-center gap-1">
                          <span className="text-slate-750 font-extrabold">•</span>
                          {repair.clientName}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Right Side: Cost, Date, Chevron */}
                  <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0 border-t sm:border-t-0 border-slate-850/50 pt-2 sm:pt-0">
                    <span className="text-[10px] text-slate-500 font-bold">
                      {isCompleted ? 'Zakończono' : 'Anulowano'}: {formatDate(repair.completedAt || repair.createdAt)}
                    </span>
                    <div className="flex items-center gap-2">
                      <span className={`font-mono text-[11px] font-extrabold px-2 py-0.5 rounded-md border ${
                        isCompleted
                          ? 'text-emerald-400 bg-emerald-950/30 border-emerald-900/20'
                          : 'text-slate-400 bg-slate-950 border-slate-850'
                      }`}>
                        {formatCurrency(repair.cost || 0)}
                      </span>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setDeleteTarget(repair);
                        }}
                        disabled={isExpired}
                        className="p-1 hover:bg-red-950/40 border border-slate-850 hover:border-red-900 text-slate-500 hover:text-red-500 rounded-lg transition-colors cursor-pointer"
                        title="Usuń kartę naprawy"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                      <div className="p-1 hover:bg-slate-800 rounded-lg text-slate-400 hover:text-white transition-colors">
                        <ChevronDown className="w-4 h-4" />
                      </div>
                    </div>
                  </div>
                </div>
              );
            }

            // RENDER EXPANDED ARCHIVED CARD OR ACTIVE CARD
            return (
              <div 
                key={repair.id} 
                id={`repair-card-${repair.id}`}
                className={`bg-slate-900 border rounded-2xl p-5 shadow-xs transition-all relative flex flex-col justify-between ${
                  isArchived ? 'col-span-1 md:col-span-2' : ''
                } ${
                  selectedRepairId === repair.id
                    ? 'border-amber-500 ring-2 ring-amber-500 shadow-xl shadow-amber-500/20'
                    : isCompleted 
                    ? 'border-emerald-900/40 bg-emerald-950/5' 
                    : isCancelled
                    ? 'border-slate-800/60 opacity-90 bg-slate-950/10'
                    : repair.status === 'W trakcie'
                    ? 'border-blue-900/40'
                    : 'border-slate-800'
                }`}
              >
                {/* Header card row */}
                <div className="flex items-start justify-between gap-4 mb-4">
                  <div className="flex items-start gap-2.5">
                    {isArchived && (
                      <div className={`p-2 rounded-xl shrink-0 mt-0.5 border ${
                        isCompleted 
                          ? 'bg-emerald-950 text-emerald-400 border-emerald-900/30' 
                          : 'bg-slate-950 text-slate-400 border-slate-800'
                      }`}>
                        {isCompleted ? <CheckCircle className="w-5 h-5" /> : <AlertCircle className="w-5 h-5" />}
                      </div>
                    )}
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        {/* Unique generated Repair Number */}
                        <span className="font-mono text-xs font-black text-amber-500 bg-amber-950/50 border border-amber-900/40 px-2 py-0.5 rounded-md">
                          {repair.repairNumber || 'BRAK NUMERU'}
                        </span>
                        {/* Status badge in header for clarity */}
                        {repair.status === 'Oczekuje' && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 bg-amber-500/15 text-amber-300 border border-amber-500/30 text-[10px] font-extrabold rounded-full uppercase tracking-wider">
                            Oczekuje
                          </span>
                        )}
                        {repair.status === 'W trakcie' && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 bg-sky-500/15 text-sky-300 border border-sky-500/30 text-[10px] font-extrabold rounded-full uppercase tracking-wider">
                            W realizacji
                          </span>
                        )}
                        {repair.status === 'Zakończone' && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 text-[10px] font-extrabold rounded-full uppercase tracking-wider">
                            Zakończone
                          </span>
                        )}
                        {repair.status === 'Anulowane' && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 bg-rose-500/10 text-rose-300 border border-rose-500/30 text-[10px] font-extrabold rounded-full uppercase tracking-wider">
                            Anulowane
                          </span>
                        )}
                      </div>
                      <h3 className="font-bold text-sm text-white mt-2 leading-tight">
                        {repair.title}
                      </h3>
                    </div>
                  </div>

                  {/* If archived, allow toggling it back to compact */}
                  {isArchived && (
                    <button 
                      onClick={() => toggleExpand(repair.id)}
                      className="p-1.5 bg-slate-950 hover:bg-slate-850 border border-slate-800 text-slate-400 hover:text-white rounded-lg transition-colors flex items-center gap-1 text-xs font-bold cursor-pointer"
                    >
                      <span>Zwiń</span>
                      <ChevronUp className="w-4 h-4" />
                    </button>
                  )}
                </div>

                {/* Main Client / Vehicle Info Grid */}
                <div className="space-y-2 border-t border-slate-800/60 pt-3 pb-4">
                  {/* Client name / details */}
                  {(repair.clientName || repair.clientPhone) && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs font-semibold">
                      {repair.clientName && (
                        <div className="flex items-center gap-1.5 text-slate-350">
                          <User className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                          <span className="text-slate-200">{repair.clientName}</span>
                        </div>
                      )}
                      {repair.clientPhone && (
                        <div className="flex items-center gap-1.5 text-slate-350">
                          <Phone className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                          <span className="text-slate-350 font-mono">{repair.clientPhone}</span>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Connected vehicle details */}
                  {vehicle && (
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-400 bg-slate-950/50 p-2 rounded-lg border border-slate-850/60">
                      <span className="font-bold text-slate-300">Pojazd:</span>
                      <span>{vehicle.brand} {vehicle.model} ({vehicle.licensePlate})</span>
                    </div>
                  )}

                  {/* Shipping address info */}
                  {repair.shippingAddress && (
                    <div className="flex items-start gap-1.5 text-xs text-slate-400 font-semibold bg-slate-950/40 p-2 rounded-lg border border-slate-850/40">
                      <MapPin className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                      <div>
                        <span className="text-[10px] text-slate-500 uppercase tracking-wider block font-bold">Adres wysyłki:</span>
                        <span className="text-slate-300 leading-relaxed">{repair.shippingAddress}</span>
                      </div>
                    </div>
                  )}

                  {/* Problem Description */}
                  {repair.description && (
                    <div className="text-xs text-slate-400 mt-2 bg-slate-950/20 p-2 rounded-lg">
                      <span className="text-[10px] text-slate-500 uppercase tracking-wider block font-bold mb-0.5">Opis usterki:</span>
                      <p className="line-clamp-2 text-slate-300 leading-relaxed font-semibold">{repair.description}</p>
                    </div>
                  )}

                  {/* Created date */}
                  <div className="flex items-center gap-1 text-[10px] font-bold text-slate-500">
                    <Calendar className="w-3 h-3" />
                    <span>Zgłoszenie: {formatDate(repair.createdAt)}</span>
                  </div>

                  {/* ARCHIVED DETAILS DISPLAY */}
                  {repair.status === 'Zakończone' && (
                    <div className="mt-3 p-3 bg-emerald-950/20 border border-emerald-900/30 rounded-xl space-y-2">
                      <div className="flex justify-between items-center text-[10px] font-extrabold uppercase tracking-wide text-emerald-400">
                        <span>Zarchiwizowane Finanse</span>
                        <span>{formatDate(repair.completedAt || '')}</span>
                      </div>
                      <div className="grid grid-cols-3 gap-2 font-mono text-center">
                        <div className="bg-slate-950/50 p-1.5 rounded-lg border border-slate-850">
                          <span className="text-[8px] text-slate-500 block font-sans font-bold">ROBOCIZNA</span>
                          <span className="text-xs text-slate-300 font-bold">{formatCurrency(repair.laborCost || 0)}</span>
                        </div>
                        <div className="bg-slate-950/50 p-1.5 rounded-lg border border-slate-850">
                          <span className="text-[8px] text-slate-500 block font-sans font-bold">CZĘŚCI</span>
                          <span className="text-xs text-slate-300 font-bold">{formatCurrency(repair.partsCost || 0)}</span>
                        </div>
                        <div className="bg-emerald-950/40 p-1.5 rounded-lg border border-emerald-900/20">
                          <span className="text-[8px] text-emerald-500 block font-sans font-bold">SUMA</span>
                          <span className="text-xs text-emerald-400 font-extrabold">{formatCurrency(repair.cost || 0)}</span>
                        </div>
                      </div>
                      {repair.completedDetails && (
                        <div className="text-xs text-slate-300 bg-slate-950/40 p-2 rounded-lg leading-relaxed">
                          <span className="text-[9px] text-emerald-500 font-bold uppercase tracking-wide block">Notatki wykonania / odbioru:</span>
                          <span className="font-semibold">{repair.completedDetails}</span>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Actions bottom row */}
                <div className="flex items-center justify-between gap-3 pt-3 mt-auto border-t border-slate-800/50">
                  {/* Left: Change status select */}
                  <div className="flex items-center gap-1.5">
                    <span className="text-[10px] text-slate-500 font-extrabold uppercase tracking-wider">Status:</span>
                    <select
                      value={repair.status}
                      disabled={isExpired}
                      onChange={(e) => handleStatusChange(repair, e.target.value as RepairStatus)}
                      className={`border text-[11px] font-black px-2.5 py-1 rounded-lg focus:outline-hidden focus:ring-1 cursor-pointer transition-colors ${
                        repair.status === 'Oczekuje' ? 'bg-amber-400 text-slate-950 border-amber-500 focus:ring-amber-500' :
                        repair.status === 'W trakcie' ? 'bg-sky-400 text-slate-950 border-sky-500 focus:ring-sky-500' :
                        repair.status === 'Zakończone' ? 'bg-emerald-400 text-slate-950 border-emerald-500 focus:ring-emerald-500' :
                        'bg-rose-400 text-slate-950 border-rose-500 focus:ring-rose-500'
                      }`}
                    >
                      <option value="Oczekuje" className="bg-slate-900 text-amber-400 font-bold">Oczekuje</option>
                      <option value="W trakcie" className="bg-slate-900 text-sky-400 font-bold">W toku</option>
                      <option value="Zakończone" className="bg-slate-900 text-emerald-400 font-bold">Ukończone</option>
                      <option value="Anulowane" className="bg-slate-900 text-rose-400 font-bold">Anulowane</option>
                    </select>
                  </div>

                  {/* Right Actions */}
                  <div className="flex items-center gap-2">
                    {/* Print button */}
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setPrintRepair(repair);
                        setPrintRepairTab('zgloszenie');
                      }}
                      className="p-1.5 bg-slate-950 hover:bg-amber-950/40 border border-slate-850 hover:border-amber-900 text-slate-500 hover:text-amber-500 rounded-lg transition-all cursor-pointer flex items-center justify-center"
                      title="Drukuj protokół naprawy / Podgląd"
                    >
                      <Printer className="w-3.5 h-3.5" />
                    </button>

                    {/* Edit button */}
                    <button
                      onClick={() => handleOpenEditModal(repair)}
                      disabled={isExpired}
                      className="p-1.5 bg-slate-950 hover:bg-amber-950/40 border border-slate-850 hover:border-amber-900 text-slate-500 hover:text-amber-500 rounded-lg transition-all cursor-pointer flex items-center justify-center"
                      title="Edytuj kartę naprawy"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>

                    {/* Delete button */}
                    <button
                      onClick={() => {
                        setDeleteTarget(repair);
                      }}
                      disabled={isExpired}
                      className="p-1.5 bg-slate-950 hover:bg-red-950/40 border border-slate-850 hover:border-red-900 text-slate-500 hover:text-red-500 rounded-lg transition-all cursor-pointer flex items-center justify-center"
                      title="Usuń kartę naprawy"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* POPUP MODAL: ADD NEW REPAIR CARD */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="bg-white rounded-3xl w-full max-w-2xl overflow-hidden shadow-2xl border border-slate-100 flex flex-col max-h-[90vh]">
            {/* Header */}
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50 shrink-0">
              <div className="flex items-center gap-3">
                {setupData?.customLogo ? (
                  <img src={setupData.customLogo} alt="Logo warsztatu" className="h-10 max-w-[140px] object-contain shrink-0" referrerPolicy="no-referrer" />
                ) : (
                  <Logo size={32} glow={false} className="shrink-0" />
                )}
                <div>
                  <h3 className="font-extrabold text-slate-800 font-sans text-base flex items-center gap-2">
                    <span>Nowa karta naprawy</span>
                    {repairItems.length > 1 && (
                      <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[11px] font-black border border-amber-200">
                        {repairItems.length} pozycje
                      </span>
                    )}
                  </h3>
                  <p className="text-xs font-semibold text-slate-500">
                    {setupData?.companyName || 'Warsztat'}
                  </p>
                </div>
              </div>
              <button
                onClick={handleCloseModal}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg hover:bg-slate-200/50 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Sub-tabs Header: Przyjęcie / Wydanie */}
            <div className="flex border-b border-slate-200 bg-slate-100/90 px-6 pt-2.5 gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setAddActiveSubTab('przyjecie')}
                className={`px-4 py-2.5 font-black text-xs rounded-t-xl transition-all flex items-center gap-2 cursor-pointer border-t border-x ${
                  addActiveSubTab === 'przyjecie'
                    ? 'bg-white text-amber-700 border-slate-200 -mb-px shadow-xs'
                    : 'bg-slate-200/60 text-slate-600 border-transparent hover:text-slate-900 hover:bg-slate-200'
                }`}
              >
                <FileText className="w-4 h-4 text-amber-600" />
                <span>Przyjęcie</span>
              </button>

              <button
                type="button"
                onClick={() => setAddActiveSubTab('wydanie')}
                className={`px-4 py-2.5 font-black text-xs rounded-t-xl transition-all flex items-center gap-2 cursor-pointer border-t border-x ${
                  addActiveSubTab === 'wydanie'
                    ? 'bg-white text-emerald-700 border-slate-200 -mb-px shadow-xs'
                    : 'bg-slate-200/60 text-slate-600 border-transparent hover:text-slate-900 hover:bg-slate-200'
                }`}
              >
                <CheckCircle className="w-4 h-4 text-emerald-600" />
                <span>Wydanie</span>
              </button>
            </div>

            {/* Form */}
            <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-4 text-left">
              {addFormError && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-xl flex items-center gap-2 text-xs text-red-700 font-bold">
                  <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
                  <span>{addFormError}</span>
                </div>
              )}

              {addActiveSubTab === 'przyjecie' ? (
                <div className="space-y-4 animate-fade-in">
                  {/* Shared Client & Date Info Box */}
                  <div className="p-4 bg-slate-50 border border-slate-200 rounded-2xl space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-extrabold text-slate-600 uppercase tracking-wider flex items-center gap-1.5">
                        <User className="w-3.5 h-3.5 text-amber-700" />
                        Dane klienta {repairItems.length > 1 ? '(wspólne dla wszystkich pozycji)' : ''}
                      </span>
                    </div>

                    {/* Client Name & Phone Grid */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1 flex items-center gap-1.5">
                          Dane klienta *
                        </label>
                        <input
                          type="text"
                          required
                          placeholder="np. Jan Kowalski / Serwis-Auto Sp. z o.o."
                          value={clientName}
                          onChange={(e) => {
                            setClientName(e.target.value);
                            setAddFormError('');
                          }}
                          className="w-full px-3 py-2.5 border border-slate-200 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-amber-700 focus:border-amber-700 text-sm font-semibold text-slate-800 placeholder-slate-400 bg-white"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1 flex items-center gap-1.5">
                          <Phone className="w-3.5 h-3.5 text-slate-500" />
                          Telefon klienta
                        </label>
                        <input
                          type="tel"
                          placeholder="np. +48 123 456 789"
                          value={clientPhone}
                          onChange={(e) => setClientPhone(e.target.value)}
                          className="w-full px-3 py-2.5 border border-slate-200 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-amber-700 focus:border-amber-700 text-sm font-semibold text-slate-800 placeholder-slate-400 bg-white"
                        />
                      </div>
                    </div>

                    {/* Shipping Address & Order Date */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1 flex items-center gap-1.5">
                          <MapPin className="w-3.5 h-3.5 text-slate-500" />
                          Adres wysyłki *
                        </label>
                        <textarea
                          rows={2}
                          required
                          placeholder="Wpisz pełny adres do wysyłki (ulica, kod pocztowy, miasto)..."
                          value={shippingAddress}
                          onChange={(e) => {
                            setShippingAddress(e.target.value);
                            setAddFormError('');
                          }}
                          className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-amber-700 focus:border-amber-700 text-sm font-semibold text-slate-800 placeholder-slate-400 bg-white"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1 flex items-center gap-1.5">
                          <Calendar className="w-3.5 h-3.5 text-slate-500" />
                          Data i godzina zlecenia *
                        </label>
                        <input
                          type="datetime-local"
                          required
                          value={repairDate}
                          onChange={(e) => {
                            setRepairDate(e.target.value);
                            setAddFormError('');
                          }}
                          className="w-full px-3 py-2.5 border border-slate-200 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-amber-700 focus:border-amber-700 text-sm font-semibold text-slate-800 bg-white"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Repair Items / Numbers Section */}
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-extrabold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                        <Wrench className="w-3.5 h-3.5 text-amber-700" />
                        {repairItems.length > 1 ? `Pozycje napraw (${repairItems.length})` : 'Szczegóły naprawy i numer'}
                      </label>
                      <button
                        type="button"
                        onClick={handleAddDraftRepairItem}
                        className="px-2.5 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 rounded-lg text-[11px] font-extrabold transition-all flex items-center gap-1 cursor-pointer"
                        title="Dodaj kolejną pozycję z nowym numerem naprawy kolejnym po poprzednio ustawionym"
                      >
                        <Plus className="w-3.5 h-3.5 stroke-[3]" />
                        Dodaj kolejny numer naprawy
                      </button>
                    </div>

                    {repairItems.map((item, idx) => (
                      <div
                        key={item.key}
                        className={`space-y-3 ${
                          repairItems.length > 1
                            ? 'p-4 bg-amber-50/40 border border-amber-200/80 rounded-2xl relative animate-fade-in'
                            : ''
                        }`}
                      >
                        {repairItems.length > 1 && (
                          <div className="flex items-center justify-between pb-1 border-b border-amber-200/60">
                            <span className="text-[11px] font-black text-amber-800 uppercase tracking-wider">
                              Pozycja #{idx + 1}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleRemoveDraftRepairItem(item.key)}
                              className="p-1 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors cursor-pointer flex items-center gap-1 text-[11px] font-bold"
                              title="Usuń tę pozycję"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>Usuń</span>
                            </button>
                          </div>
                        )}

                        {/* Repair Number row with "+" button */}
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                            Numer naprawy *
                          </label>
                          <div className="flex gap-2">
                            <input
                              type="text"
                              required
                              placeholder="Wygenerowany numer"
                              value={item.repairNumber}
                              onChange={(e) => handleUpdateDraftRepairItem(item.key, { repairNumber: e.target.value })}
                              className="flex-1 px-3 py-2.5 border border-slate-200 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-amber-700 focus:border-amber-700 text-sm font-mono font-bold text-slate-800 bg-slate-50"
                            />
                            <button
                              type="button"
                              onClick={() => handleRegenerateItemNumber(item.key)}
                              className="px-3 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl text-xs transition-all border border-slate-200 shrink-0 cursor-pointer"
                              title="Wygeneruj kolejny wolny numer"
                            >
                              Generuj nowy
                            </button>
                            <button
                              type="button"
                              onClick={handleAddDraftRepairItem}
                              className="px-3 bg-emerald-600 hover:bg-emerald-500 text-white font-black rounded-xl text-sm transition-all border border-emerald-700 shrink-0 cursor-pointer flex items-center justify-center shadow-xs"
                              title="Dodaj kolejną pozycję z kolejnym numerem naprawy"
                              aria-label="Dodaj kolejny numer naprawy"
                            >
                              <Plus className="w-4 h-4 stroke-[3]" />
                            </button>
                          </div>
                          {idx === 0 && repairItems.length === 1 && (
                            <p className="text-[11px] text-slate-500 font-medium mt-1">
                              Naciśnij <strong className="text-emerald-700 font-black">+</strong>, aby dodać kolejną pozycję z następnym numerem naprawy dla tego samego klienta.
                            </p>
                          )}
                        </div>

                        {/* Title / Main fault */}
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                            Co (Tytuł zlecenia / Główna usterka){idx === 0 ? ' *' : ''}
                          </label>
                          <input
                            type="text"
                            required={idx === 0}
                            placeholder={
                              idx === 0
                                ? 'np. Wymiana klocków hamulcowych przód'
                                : 'Wpisz tytuł lub zostaw puste (użyje tytułu z pozycji #1)'
                            }
                            value={item.title}
                            onChange={(e) => {
                              handleUpdateDraftRepairItem(item.key, { title: e.target.value });
                              setAddFormError('');
                            }}
                            className="w-full px-3 py-2.5 border border-slate-200 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-amber-700 focus:border-amber-700 text-sm font-semibold text-slate-800 placeholder-slate-400 bg-white"
                          />
                        </div>

                        {/* Description */}
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                            Treść (Opis problemu / Szczegóły zgłoszenia)
                          </label>
                          <textarea
                            rows={repairItems.length > 1 ? 2 : 3}
                            placeholder={
                              idx === 0
                                ? 'Wpisz opis usterki, zakres planowanych prac lub zgłoszenie klienta...'
                                : 'Opcjonalnie własny opis (puste przejmie opis z pozycji #1)'
                            }
                            value={item.description}
                            onChange={(e) => handleUpdateDraftRepairItem(item.key, { description: e.target.value })}
                            className="w-full px-3 py-2.5 border border-slate-200 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-amber-700 focus:border-amber-700 text-sm font-semibold text-slate-800 placeholder-slate-400 bg-white"
                          />
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Repair Number Format moved to bottom of modal */}
                  <div className="pt-2 border-t border-slate-100">
                    <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wider mb-1.5">
                      Typ formatu naprawy *
                    </label>
                    <select
                      value={numberFormat}
                      onChange={(e) => {
                        const fmt = e.target.value;
                        setNumberFormat(fmt);
                        localStorage.setItem('moto_setting_repair_number_format', fmt);

                        setRepairItems(prev => {
                          if (prev.length === 0) return prev;
                          const updatedList: DraftRepairItem[] = [];
                          const occupied: string[] = [];

                          prev.forEach((item, idx) => {
                            let convertedNum = '';
                            if (idx === 0) {
                              const currentSeq = extractSeqFromNumber(item.repairNumber, fmt);
                              convertedNum = currentSeq !== null
                                ? formatRepairNumberWithSeq(currentSeq, fmt)
                                : generateNextRepairNumber(fmt);
                            } else {
                              convertedNum = computeNextNumberAfter(updatedList[idx - 1].repairNumber, fmt, occupied);
                            }
                            occupied.push(convertedNum);
                            updatedList.push({ ...item, repairNumber: convertedNum });
                          });

                          return updatedList;
                        });
                      }}
                      className="w-full px-3 py-2.5 border border-slate-200 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-amber-700 focus:border-amber-700 text-sm font-semibold text-slate-800 bg-slate-50"
                    >
                      <option value="ROKMIESIACKOMPAKT">{String(new Date().getFullYear()).slice(-2)}{new Date().getMonth() + 1}01 (Np. {String(new Date().getFullYear()).slice(-2)}{new Date().getMonth() + 1}01 - Kompaktowy) [Domyślny]</option>
                      <option value="NPR/NUMER/ROK">NPR/0001/{new Date().getFullYear()} (Standardowy)</option>
                      <option value="NUMER/ROK">0001/{new Date().getFullYear()}</option>
                      <option value="NUMER/MIESIAC/ROK">0001/{String(new Date().getMonth() + 1).padStart(2, '0')}/{new Date().getFullYear()}</option>
                      <option value="NPR/ROK/NUMER">NPR/{new Date().getFullYear()}/0001</option>
                      <option value="MOTO/ROK/NUMER">MOTO/{new Date().getFullYear()}/0001</option>
                    </select>
                  </div>
                </div>
              ) : (
                /* TAB 2: WYDANIE - WYKONANE CZYNNOŚCI */
                <div className="space-y-4 animate-fade-in">
                  <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-2xl text-emerald-900 text-xs font-medium flex items-start gap-3">
                    <CheckCircle className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                    <div>
                      <strong className="block text-emerald-950 font-bold uppercase tracking-wider mb-0.5">
                        Protokół Wydania Pojazdu
                      </strong>
                      W tym oknie możesz wpisać oraz edytować wykonane czynności i podsumowanie prac serwisowych przy wydaniu pojazdu klientowi.
                    </div>
                  </div>

                  {repairItems.map((item, idx) => (
                    <div
                      key={item.key}
                      className={`space-y-3 ${
                        repairItems.length > 1
                          ? 'p-4 bg-slate-50 border border-slate-200 rounded-2xl'
                          : ''
                      }`}
                    >
                      {repairItems.length > 1 && (
                        <div className="flex items-center justify-between pb-1 border-b border-slate-200">
                          <span className="text-xs font-black text-slate-800">
                            Pozycja #{idx + 1} &bull; <span className="font-mono text-amber-700">{item.repairNumber || 'Brak numeru'}</span>
                            {item.title.trim() && <span className="text-slate-500 font-semibold"> ({item.title.trim()})</span>}
                          </span>
                        </div>
                      )}

                      <div>
                        <div className="flex items-center justify-between mb-1.5">
                          <label className="block text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                            <CheckCircle className="w-4 h-4 text-emerald-600" />
                            Wykonane czynności
                          </label>
                          <button
                            type="button"
                            onClick={() => {
                              const template = `1. Wykonano diagnostykę i sprawdzono układ.\n2. Przeprowadzono wymianę i montaż wymaganych części.\n3. Wykonano testy sprawnościowe i jazdę próbną.\n4. Pojazd sprawny i gotowy do odbioru.`;
                              handleUpdateDraftRepairItem(item.key, {
                                completedDetails: item.completedDetails ? `${item.completedDetails}\n\n${template}` : template
                              });
                            }}
                            className="text-[11px] font-extrabold text-amber-700 hover:text-amber-800 hover:underline flex items-center gap-1 cursor-pointer"
                          >
                            + Wstaw szablon wykonanych prac
                          </button>
                        </div>
                        <textarea
                          rows={repairItems.length > 1 ? 3 : 5}
                          placeholder="Wpisz pełny opis wykonanych czynności, wymienionych podzespołów oraz zalecenia dla klienta..."
                          value={item.completedDetails}
                          onChange={(e) => handleUpdateDraftRepairItem(item.key, { completedDetails: e.target.value })}
                          className="w-full px-3.5 py-3 border border-slate-200 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-emerald-600 focus:border-emerald-600 text-sm font-semibold text-slate-800 leading-relaxed placeholder-slate-400 bg-slate-50/50"
                        />
                      </div>

                      {/* KOSZTY ZLECENIA */}
                      <div className="p-4 bg-slate-50 border border-slate-200 rounded-2xl space-y-3">
                        <h4 className="text-xs font-extrabold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                          <DollarSign className="w-4 h-4 text-emerald-600" />
                          Koszty Zlecenia (widoczne w protokole i na wydruku)
                        </h4>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                              Koszt robocizny (zł)
                            </label>
                            <input
                              type="number"
                              min="0"
                              step="0.01"
                              placeholder="0.00"
                              value={item.laborCost}
                              onChange={(e) => {
                                const val = e.target.value === '' ? '' : parseFloat(e.target.value) || 0;
                                handleUpdateDraftRepairItem(item.key, {
                                  laborCost: val,
                                  ...(val !== '' && item.cost === '' ? { cost: val } : {})
                                });
                              }}
                              className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm font-mono font-bold text-slate-800 bg-white focus:ring-2 focus:ring-amber-600"
                            />
                          </div>

                          <div>
                            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                              Łączny koszt całkowity (zł) *
                            </label>
                            <input
                              type="number"
                              min="0"
                              step="0.01"
                              placeholder="0.00"
                              value={item.cost}
                              onChange={(e) => {
                                const val = e.target.value === '' ? '' : parseFloat(e.target.value) || 0;
                                handleUpdateDraftRepairItem(item.key, { cost: val });
                              }}
                              className="w-full px-3 py-2 border border-emerald-300 rounded-xl text-sm font-mono font-black text-emerald-800 bg-emerald-50/50 focus:outline-hidden focus:ring-2 focus:ring-emerald-600"
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Action Buttons */}
              <div className="flex gap-3 pt-4 border-t border-slate-100 shrink-0">
                <button
                  type="button"
                  onClick={handleCloseModal}
                  className="flex-1 px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl text-sm transition-colors cursor-pointer"
                >
                  Anuluj
                </button>
                <button
                  type="submit"
                  disabled={isExpired}
                  className={`flex-1 px-4 py-2.5 text-white font-bold rounded-xl text-sm transition-colors shadow-sm ${
                    isExpired
                      ? 'bg-slate-300 text-slate-500 cursor-not-allowed opacity-60'
                      : 'bg-amber-700 hover:bg-amber-600 cursor-pointer'
                  }`}
                >
                  {isExpired
                    ? 'Wersja Wygasła'
                    : repairItems.length > 1
                      ? `Dodaj karty napraw (${repairItems.length})`
                      : 'Dodaj kartę naprawy'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* POPUP MODAL: ARCHIVING / COMPLETION DIALOG */}
      {archiveRepair && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="bg-white rounded-3xl w-full max-w-lg overflow-hidden shadow-2xl border border-slate-100 flex flex-col">
            {/* Header */}
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-emerald-50 shrink-0">
              <h3 className="font-bold text-emerald-900 font-sans text-base flex items-center gap-2">
                <Archive className="w-5 h-5 text-emerald-600" />
                Ukończenie i archiwizacja naprawy
              </h3>
              <button
                onClick={() => setArchiveRepair(null)}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg hover:bg-slate-200/50 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Info bar */}
            <div className="bg-slate-50 p-4 border-b border-slate-150 text-xs font-semibold text-slate-600">
              <div className="flex justify-between mb-1">
                <span className="font-mono text-amber-700">{archiveRepair.repairNumber}</span>
                <span>{archiveRepair.clientName}</span>
              </div>
              <p className="text-slate-800 font-bold">{archiveRepair.title}</p>
            </div>

            {/* Form */}
            <form onSubmit={handleArchiveSubmit} className="p-6 space-y-4 text-left">
              
              {/* Financial Inputs Row */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5 flex items-center gap-1">
                    <DollarSign className="w-3.5 h-3.5 text-slate-400" />
                    Robocizna *
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    required
                    placeholder="0.00"
                    value={archiveLaborCost}
                    onChange={(e) => setArchiveLaborCost(e.target.value)}
                    className="w-full px-3 py-2.5 border border-slate-200 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-emerald-600 focus:border-emerald-600 text-sm font-mono font-bold text-slate-800 bg-slate-50"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5 flex items-center gap-1">
                    <DollarSign className="w-3.5 h-3.5 text-slate-400" />
                    Koszty części *
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    required
                    placeholder="0.00"
                    value={archivePartsCost}
                    onChange={(e) => setArchivePartsCost(e.target.value)}
                    className="w-full px-3 py-2.5 border border-slate-200 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-emerald-600 focus:border-emerald-600 text-sm font-mono font-bold text-slate-800 bg-slate-50"
                  />
                </div>
              </div>

              {/* Total display indicator */}
              <div className="p-3.5 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl flex items-center justify-between font-bold">
                <span className="text-xs">ŁĄCZNY KOSZT ARCHIWALNY:</span>
                <span className="font-mono text-lg text-emerald-700">
                  {formatCurrency((parseFloat(archiveLaborCost) || 0) + (parseFloat(archivePartsCost) || 0))}
                </span>
              </div>

              {/* Completion Notes / Delivery Details */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                  Notatki ukończenia i odbioru (Szczegóły wykonania) *
                </label>
                <textarea
                  rows={3}
                  required
                  placeholder="np. Wymieniono uszkodzone klocki. Przeprowadzono test drogowy. Pojazd przygotowany do wydania / wysyłki."
                  value={archiveDetails}
                  onChange={(e) => setArchiveDetails(e.target.value)}
                  className="w-full px-3 py-2.5 border border-slate-200 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-emerald-600 focus:border-emerald-600 text-sm font-semibold text-slate-800 placeholder-slate-400"
                />
              </div>

              {/* Action Buttons */}
              <div className="flex gap-3 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setArchiveRepair(null)}
                  className="flex-1 px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl text-sm transition-colors cursor-pointer"
                >
                  Anuluj
                </button>
                <button
                  type="submit"
                  disabled={isExpired}
                  className="flex-1 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold rounded-xl text-sm transition-colors shadow-sm flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Check className="w-4 h-4 stroke-[3]" />
                  Zatwierdź i Archiwizuj
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 4. CUSTOM CONFIRMATION MODAL FOR DELETE REPAIR */}
      {deleteTarget && (
        <div className="fixed inset-0 bg-slate-950/85 backdrop-blur-xs flex items-center justify-center p-4 z-55 animate-fade-in no-print">
          <div className="bg-slate-900 border-2 border-slate-800 rounded-3xl max-w-md w-full p-6 space-y-6 shadow-2xl">
            <div className="flex items-start gap-3">
              <div className="p-3 bg-red-950 text-red-550 rounded-xl border border-red-900 shrink-0">
                <ShieldAlert className="w-6 h-6 stroke-[2.5]" />
              </div>
              <div className="space-y-1.5 text-left">
                <h3 className="text-base font-black text-white font-sans tracking-tight">
                  Czy jesteś pewny?
                </h3>
                <p className="text-xs text-slate-300 leading-relaxed font-semibold">
                  Czy na pewno chcesz usunąć kartę naprawy?
                </p>
                <div className="p-2.5 bg-slate-950 rounded-lg border border-slate-850">
                  <span className="font-mono text-xs text-slate-200 block font-bold break-all">
                    {deleteTarget.title} ({deleteTarget.repairNumber || 'BRAK NUMERU'})
                  </span>
                </div>
                <p className="text-[10px] text-red-400 font-bold uppercase tracking-wider">
                  Tej operacji nie można cofnąć!
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-850">
              <button
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 bg-slate-950 hover:bg-slate-850 border-2 border-slate-850 text-xs text-slate-300 font-bold rounded-xl transition-colors cursor-pointer"
              >
                Anuluj
              </button>
              <button
                onClick={() => {
                  if (!isExpired) {
                    onDeleteRepair(deleteTarget.id);
                  }
                  setDeleteTarget(null);
                }}
                disabled={isExpired}
                className={`px-4 py-2 border-2 text-xs font-black rounded-xl transition-colors ${
                  isExpired 
                    ? 'bg-slate-850 border-slate-800 text-slate-500 cursor-not-allowed opacity-60' 
                    : 'bg-red-650 hover:bg-red-500 border-red-800 text-white cursor-pointer'
                }`}
              >
                {isExpired ? "Wersja Wygasła" : "Tak, usuń całkowicie"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 5. POPUP MODAL: EDIT REPAIR CARD */}
      {editingRepair && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in no-print">
          <div className="bg-white rounded-3xl w-full max-w-xl overflow-hidden shadow-2xl border border-slate-100 flex flex-col max-h-[90vh]">
            {/* Header */}
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50 shrink-0">
              <div className="flex items-center gap-3">
                {setupData?.customLogo ? (
                  <img src={setupData.customLogo} alt="Logo warsztatu" className="h-10 max-w-[140px] object-contain shrink-0" referrerPolicy="no-referrer" />
                ) : (
                  <Logo size={32} glow={false} className="shrink-0" />
                )}
                <div>
                  <h3 className="font-extrabold text-slate-800 font-sans text-base">
                    Edycja karty naprawy
                  </h3>
                  <p className="text-xs font-semibold text-slate-500">
                    {setupData?.companyName || 'Warsztat'} &bull; {editingRepair?.title}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setEditingRepair(null)}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg hover:bg-slate-200/50 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Sub-tabs Header: Przyjęcie / Wydanie */}
            <div className="flex border-b border-slate-200 bg-slate-100/90 px-6 pt-2.5 gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setEditActiveSubTab('przyjecie')}
                className={`px-4 py-2.5 font-black text-xs rounded-t-xl transition-all flex items-center gap-2 cursor-pointer border-t border-x ${
                  editActiveSubTab === 'przyjecie'
                    ? 'bg-white text-amber-700 border-slate-200 -mb-px shadow-xs'
                    : 'bg-slate-200/60 text-slate-600 border-transparent hover:text-slate-900 hover:bg-slate-200'
                }`}
              >
                <FileText className="w-4 h-4 text-amber-600" />
                <span>Przyjęcie</span>
              </button>

              <button
                type="button"
                onClick={() => setEditActiveSubTab('wydanie')}
                className={`px-4 py-2.5 font-black text-xs rounded-t-xl transition-all flex items-center gap-2 cursor-pointer border-t border-x ${
                  editActiveSubTab === 'wydanie'
                    ? 'bg-white text-emerald-700 border-slate-200 -mb-px shadow-xs'
                    : 'bg-slate-200/60 text-slate-600 border-transparent hover:text-slate-900 hover:bg-slate-200'
                }`}
              >
                <CheckCircle className="w-4 h-4 text-emerald-600" />
                <span>Wydanie</span>
              </button>
            </div>

            {/* Form */}
            <form onSubmit={handleSaveEdit} className="p-6 overflow-y-auto space-y-4 text-left">
              {editActiveSubTab === 'przyjecie' ? (
                <div className="space-y-4 animate-fade-in">
                  {/* Repair Number Display & Generator */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                        Typ formatu naprawy *
                      </label>
                      <select
                        value={editNumberFormat}
                        onChange={(e) => {
                          const fmt = e.target.value;
                          setEditNumberFormat(fmt);
                          setNumberFormat(fmt);
                          localStorage.setItem('moto_setting_repair_number_format', fmt);
                          
                          const currentSeq = extractSeqFromNumber(editRepairNumber, fmt);
                          if (currentSeq !== null) {
                            setEditRepairNumber(formatRepairNumberWithSeq(currentSeq, fmt));
                          } else {
                            setEditRepairNumber(generateNextRepairNumber(fmt));
                          }
                        }}
                        className="w-full px-3 py-2.5 border border-slate-200 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-amber-700 focus:border-amber-700 text-sm font-semibold text-slate-800 bg-white"
                      >
                        <option value="ROKMIESIACKOMPAKT">{String(new Date().getFullYear()).slice(-2)}{new Date().getMonth() + 1}01 (Np. {String(new Date().getFullYear()).slice(-2)}{new Date().getMonth() + 1}01 - Kompaktowy) [Domyślny]</option>
                        <option value="NPR/NUMER/ROK">NPR/0001/{new Date().getFullYear()} (Standardowy)</option>
                        <option value="NUMER/ROK">0001/{new Date().getFullYear()}</option>
                        <option value="NUMER/MIESIAC/ROK">0001/{String(new Date().getMonth() + 1).padStart(2, '0')}/{new Date().getFullYear()}</option>
                        <option value="NPR/ROK/NUMER">NPR/{new Date().getFullYear()}/0001</option>
                        <option value="MOTO/ROK/NUMER">MOTO/{new Date().getFullYear()}/0001</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                        Numer naprawy *
                      </label>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          required
                          placeholder="np. MOTO/2026/0001"
                          value={editRepairNumber}
                          onChange={(e) => setEditRepairNumber(e.target.value)}
                          className="flex-1 px-3 py-2.5 border border-slate-200 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-amber-700 focus:border-amber-700 text-sm font-mono font-bold text-slate-800 bg-slate-50"
                        />
                        <button
                          type="button"
                          onClick={() => setEditRepairNumber(generateNextRepairNumber(editNumberFormat))}
                          className="px-3 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl text-xs transition-all border border-slate-200 shrink-0 cursor-pointer"
                          title="Wygeneruj kolejny wolny numer"
                        >
                          Generuj nowy
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Client Name & Phone Grid */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
                        <User className="w-3.5 h-3.5 text-slate-500" />
                        Dane klienta *
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="np. Jan Kowalski"
                        value={editClientName}
                        onChange={(e) => setEditClientName(e.target.value)}
                        className="w-full px-3 py-2.5 border border-slate-200 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-amber-700 focus:border-amber-700 text-sm font-semibold text-slate-800"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
                        <Phone className="w-3.5 h-3.5 text-slate-500" />
                        Telefon klienta
                      </label>
                      <input
                        type="tel"
                        placeholder="np. +48 123 456 789"
                        value={editClientPhone}
                        onChange={(e) => setEditClientPhone(e.target.value)}
                        className="w-full px-3 py-2.5 border border-slate-200 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-amber-700 focus:border-amber-700 text-sm font-semibold text-slate-800"
                      />
                    </div>
                  </div>

                  {/* Shipping Address */}
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-slate-500" />
                      Adres wysyłki *
                    </label>
                    <textarea
                      rows={2}
                      required
                      placeholder="Pełny adres..."
                      value={editShippingAddress}
                      onChange={(e) => setEditShippingAddress(e.target.value)}
                      className="w-full px-3 py-2.5 border border-slate-200 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-amber-700 focus:border-amber-700 text-sm font-semibold text-slate-800"
                    />
                  </div>

                  {/* Title / Main fault */}
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                      Tytuł zlecenia / Główna usterka *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="np. Wymiana klocków"
                      value={editRepairTitle}
                      onChange={(e) => setEditRepairTitle(e.target.value)}
                      className="w-full px-3 py-2.5 border border-slate-200 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-amber-700 focus:border-amber-700 text-sm font-semibold text-slate-800"
                    />
                  </div>

                  {/* Date & Time */}
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-slate-500" />
                      Data i godzina zlecenia *
                    </label>
                    <input
                      type="datetime-local"
                      required
                      value={editRepairDate}
                      onChange={(e) => setEditRepairDate(e.target.value)}
                      className="w-full px-3 py-2.5 border border-slate-200 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-amber-700 focus:border-amber-700 text-sm font-semibold text-slate-800"
                    />
                  </div>

                  {/* Description */}
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                      Treść (Opis problemu / Szczegóły zgłoszenia)
                    </label>
                    <textarea
                      rows={3}
                      placeholder="Wpisz opis usterki..."
                      value={editRepairDescription}
                      onChange={(e) => setEditRepairDescription(e.target.value)}
                      className="w-full px-3 py-2.5 border border-slate-200 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-amber-700 focus:border-amber-700 text-sm font-semibold text-slate-800"
                    />
                  </div>
                </div>
              ) : (
                /* TAB 2: WYDANIE - WYKONANE CZYNNOŚCI */
                <div className="space-y-4 animate-fade-in">
                  <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-2xl text-emerald-900 text-xs font-medium flex items-start gap-3">
                    <CheckCircle className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                    <div>
                      <strong className="block text-emerald-950 font-bold uppercase tracking-wider mb-0.5">
                        Protokół Wydania Pojazdu
                      </strong>
                      W tym oknie możesz wpisać oraz edytować wykonane czynności i podsumowanie prac serwisowych przy wydaniu pojazdu klientowi.
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="block text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                        <CheckCircle className="w-4 h-4 text-emerald-600" />
                        Wykonane czynności *
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          const template = `1. Wykonano diagnostykę i sprawdzono układ.\n2. Przeprowadzono wymianę i montaż wymaganych części.\n3. Wykonano testy sprawnościowe i jazdę próbną.\n4. Pojazd sprawny i gotowy do odbioru.`;
                          setEditCompletedDetails(prev => prev ? `${prev}\n\n${template}` : template);
                        }}
                        className="text-[11px] font-extrabold text-amber-700 hover:text-amber-800 hover:underline flex items-center gap-1 cursor-pointer"
                      >
                        + Wstaw szablon wykonanych prac
                      </button>
                    </div>
                    <textarea
                      rows={5}
                      placeholder="Wpisz pełny opis wykonanych czynności, wymienionych podzespołów oraz zalecenia dla klienta..."
                      value={editCompletedDetails}
                      onChange={(e) => setEditCompletedDetails(e.target.value)}
                      className="w-full px-3.5 py-3 border border-slate-200 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-emerald-600 focus:border-emerald-600 text-sm font-semibold text-slate-800 leading-relaxed placeholder-slate-400 bg-slate-50/50"
                    />
                  </div>

                  {/* KOSZTY ZLECENIA */}
                  <div className="p-4 bg-slate-50 border border-slate-200 rounded-2xl space-y-3">
                    <h4 className="text-xs font-extrabold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                      <DollarSign className="w-4 h-4 text-emerald-600" />
                      Koszty Zlecenia (widoczne w protokole i na wydruku)
                    </h4>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                          Koszt robocizny (zł)
                        </label>
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          placeholder="0.00"
                          value={editLaborCost}
                          onChange={(e) => {
                            const val = e.target.value === '' ? '' : parseFloat(e.target.value) || 0;
                            setEditLaborCost(val);
                            if (val !== '' && editCost === '') {
                              setEditCost(val);
                            }
                          }}
                          className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm font-mono font-bold text-slate-800 bg-white focus:ring-2 focus:ring-amber-600"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                          Łączny koszt całkowity (zł) *
                        </label>
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          placeholder="0.00"
                          value={editCost}
                          onChange={(e) => {
                            const val = e.target.value === '' ? '' : parseFloat(e.target.value) || 0;
                            setEditCost(val);
                          }}
                          className="w-full px-3 py-2 border border-emerald-300 rounded-xl text-sm font-mono font-black text-emerald-800 bg-emerald-50/50 focus:outline-hidden focus:ring-2 focus:ring-emerald-600"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Action Buttons */}
              <div className="flex gap-3 pt-4 border-t border-slate-100 shrink-0">
                <button
                  type="button"
                  onClick={() => setEditingRepair(null)}
                  className="flex-1 px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl text-sm transition-colors cursor-pointer"
                >
                  Anuluj
                </button>
                <button
                  type="submit"
                  disabled={isExpired}
                  className={`flex-1 px-4 py-2.5 text-white font-bold rounded-xl text-sm transition-colors shadow-sm ${
                    isExpired
                      ? 'bg-slate-300 text-slate-500 cursor-not-allowed opacity-60'
                      : 'bg-amber-700 hover:bg-amber-600 cursor-pointer'
                  }`}
                >
                  {isExpired ? "Wersja Wygasła" : "Zapisz zmiany"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 6. REAL PRINT LAYOUT FOR BROWSER (Hidden on screen, visible during printing) */}
      {printRepair && createPortal(
        <div id="print-area">
          <div style={{ fontFamily: 'Inter, sans-serif', padding: '20px', color: '#000', backgroundColor: '#fff' }}>
            {/* Header */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '2px solid #333', paddingBottom: '15px', marginBottom: '25px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                {setupData?.customLogo ? (
                  <img 
                    src={setupData.customLogo} 
                    alt="Logo warsztatu" 
                    style={{ maxHeight: '55px', maxWidth: '220px', objectFit: 'contain', display: 'block' }} 
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <Logo size={46} glow={false} />
                )}
                <div>
                  <h1 style={{ fontSize: '22px', fontWeight: '900', margin: 0, textTransform: 'uppercase', letterSpacing: '-0.5px' }}>
                    <span style={{ color: '#1e293b' }}>MOTO</span>
                    <span style={{ color: '#ea580c' }}>-KARTOTEKA</span>
                  </h1>
                  <p style={{ fontSize: '10px', color: '#666', margin: '2px 0 0 0', textTransform: 'uppercase', letterSpacing: '1px', fontWeight: 'bold' }}>
                    {printRepairTab === 'zgloszenie' ? 'PROTOKÓŁ PRZYJĘCIA POJAZDU DO SERWISU' : 'PROTOKÓŁ WYDANIA POJAZDU Z SERWISU'}
                  </p>
                </div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <p style={{ fontSize: '12px', fontWeight: 'bold', margin: 0 }}>
                  ID NAPRAWY: #{printRepair.id.replace('r-', '')}
                </p>
                <p style={{ fontSize: '10px', color: '#666', margin: '3px 0 0 0', fontFamily: 'monospace' }}>
                  Data: {formatDate(printRepair.createdAt)}
                </p>
              </div>
            </div>

            {/* Vehicle and Client info */}
            {(() => {
              const matchedVeh = vehicles.find(v => v.id === printRepair.vehicleId);
              return (
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '20px', borderBottom: '1px solid #ddd', paddingBottom: '20px', marginBottom: '25px', fontSize: '12px' }}>
                  <div>
                    <h3 style={{ fontSize: '11px', fontWeight: 'bold', textTransform: 'uppercase', color: '#666', margin: '0 0 8px 0' }}>Dane Pojazdu</h3>
                    <p style={{ margin: '0 0 4px 0', fontSize: '14px', fontWeight: 'bold' }}>{matchedVeh ? `${matchedVeh.brand} ${matchedVeh.model}` : 'Pojazd Serwisowany'}</p>
                    {matchedVeh && (
                      <>
                        <p style={{ margin: '2px 0' }}><strong>Nr rej:</strong> {matchedVeh.licensePlate}</p>
                        <p style={{ margin: '2px 0' }}><strong>VIN:</strong> <span style={{ fontFamily: 'monospace' }}>{matchedVeh.vin}</span></p>
                        <p style={{ margin: '2px 0' }}><strong>Rok:</strong> {matchedVeh.year}</p>
                      </>
                    )}
                  </div>
                  <div>
                    <h3 style={{ fontSize: '11px', fontWeight: 'bold', textTransform: 'uppercase', color: '#666', margin: '0 0 8px 0' }}>Właściciel / Zlecający</h3>
                    <p style={{ margin: '0 0 4px 0', fontSize: '14px', fontWeight: 'bold' }}>{printRepair.clientName || (matchedVeh as any)?.owner || matchedVeh?.ownerName || 'Klient Indywidualny'}</p>
                    <p style={{ margin: '2px 0' }}><strong>Tel:</strong> {printRepair.clientPhone || matchedVeh?.ownerPhone || '—'}</p>
                    {printRepair.shippingAddress && <p style={{ margin: '2px 0' }}><strong>Adres:</strong> {printRepair.shippingAddress}</p>}
                  </div>
                  <div>
                    <h3 style={{ fontSize: '11px', fontWeight: 'bold', textTransform: 'uppercase', color: '#666', margin: '0 0 8px 0' }}>Serwis / Wykonawca</h3>
                    {setupData?.customLogo && (
                      <div style={{ marginBottom: '6px' }}>
                        <img 
                          src={setupData.customLogo} 
                          alt="Logo warsztatu" 
                          style={{ 
                            maxHeight: '44px', 
                            maxWidth: '160px', 
                            width: 'auto', 
                            height: 'auto', 
                            objectFit: 'contain',
                            objectPosition: 'left center',
                            display: 'block'
                          }} 
                          referrerPolicy="no-referrer" 
                        />
                      </div>
                    )}
                    <p style={{ margin: '0 0 4px 0', fontSize: '14px', fontWeight: 'bold' }}>{setupData?.companyName || 'MOTO-KARTOTEKA'}</p>
                    {setupData?.nip && <p style={{ margin: '2px 0' }}><strong>NIP:</strong> {setupData.nip}</p>}
                    {setupData?.address && <p style={{ margin: '2px 0' }}><strong>Adres:</strong> {setupData.address}</p>}
                    {setupData?.companyPhone && <p style={{ margin: '2px 0' }}><strong>Tel:</strong> {setupData.companyPhone}</p>}
                    {(setupData?.companyEmail || setupData?.reqEmail) && <p style={{ margin: '2px 0' }}><strong>E-mail:</strong> {setupData.companyEmail || setupData.reqEmail}</p>}
                  </div>
                </div>
              );
            })()}

            {/* Content Section */}
            <div style={{ marginBottom: '30px' }}>
              <h3 style={{ fontSize: '13px', fontWeight: 'bold', textTransform: 'uppercase', color: '#333', borderBottom: '1px solid #eee', paddingBottom: '6px', marginBottom: '10px' }}>
                {printRepairTab === 'zgloszenie' ? 'Zgłoszenie Klienta / Opis Problemu' : 'Wykonane Prace Serwisowe'}
              </h3>
              <p style={{ fontSize: '13px', lineHeight: '1.6', whiteSpace: 'pre-line', margin: 0, padding: '12px', backgroundColor: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '6px' }}>
                {printRepairTab === 'zgloszenie'
                  ? (printRepair.description || 'Brak opisu zgłoszenia klienta.')
                  : (printRepair.completedDetails || 'Brak opisu wykonanych prac.')}
              </p>
            </div>

            {/* Financial Summary */}
            {printRepair.cost > 0 && (
              <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '20px', marginBottom: '30px' }}>
                <div style={{ border: '2px solid #0f172a', padding: '12px 20px', borderRadius: '8px', textAlign: 'right', minWidth: '220px' }}>
                  <p style={{ margin: '0 0 4px 0', fontSize: '11px', textTransform: 'uppercase', fontWeight: 'bold', color: '#64748b' }}>Razem do zapłaty</p>
                  <p style={{ margin: 0, fontSize: '20px', fontWeight: '900', color: '#0f172a' }}>{formatCurrency(printRepair.cost)}</p>
                </div>
              </div>
            )}

            {/* Signatures */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '40px', marginTop: '60px', paddingTop: '20px' }}>
              <div style={{ borderTop: '1px stroke #94a3b8', paddingTop: '8px', textAlign: 'center', fontSize: '11px', color: '#64748b' }}>
                Podpis Zlecającego (Klienta)
              </div>
              <div style={{ borderTop: '1px stroke #94a3b8', paddingTop: '8px', textAlign: 'center', fontSize: '11px', color: '#64748b' }}>
                Podpis Wykonawcy (Serwisanta)
              </div>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* 7. PRINT PREVIEW MODAL */}
      {printRepair && (
        <div className="fixed inset-0 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-fade-in no-print">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-4xl max-h-[92vh] flex flex-col shadow-2xl overflow-hidden">
            {/* Modal Header */}
            <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between bg-slate-950 shrink-0">
              <div className="flex items-center gap-3">
                <Printer className="w-5 h-5 text-amber-500" />
                <h3 className="font-black text-white text-base font-sans">Podgląd Wydruku Dokumentu</h3>
              </div>
              <button
                onClick={() => setPrintRepair(null)}
                className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            {/* Tab switch inside preview */}
            <div className="flex border-b border-slate-800 bg-slate-950/80 px-6 pt-3 gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setPrintRepairTab('zgloszenie')}
                className={`px-4 py-2.5 font-bold text-xs rounded-t-xl transition-all border-t border-x flex items-center gap-2 cursor-pointer ${
                  printRepairTab === 'zgloszenie'
                    ? 'bg-slate-900 text-amber-400 border-amber-500/80 shadow-md'
                    : 'bg-slate-950 text-slate-400 border-slate-800/80 hover:text-slate-200'
                }`}
              >
                <FileText className={`w-4 h-4 ${printRepairTab === 'zgloszenie' ? 'text-amber-400' : 'text-slate-500'}`} />
                <span>1. PRZYJĘCIE (Zgłoszenie)</span>
              </button>

              <button
                type="button"
                onClick={() => setPrintRepairTab('wykonane')}
                className={`px-4 py-2.5 font-bold text-xs rounded-t-xl transition-all border-t border-x flex items-center gap-2 cursor-pointer ${
                  printRepairTab === 'wykonane'
                    ? 'bg-slate-900 text-emerald-400 border-emerald-500/80 shadow-md'
                    : 'bg-slate-950 text-slate-400 border-slate-800/80 hover:text-slate-200'
                }`}
              >
                <CheckCircle className={`w-4 h-4 ${printRepairTab === 'wykonane' ? 'text-emerald-400' : 'text-slate-500'}`} />
                <span>2. WYDANIE POJAZDU</span>
              </button>
            </div>

            {/* Scrollable paper replica */}
            <div className="p-6 overflow-y-auto bg-slate-950/50 flex-1 flex justify-center">
              <div className="bg-white text-black p-8 sm:p-10 rounded-xl shadow-xl w-full max-w-2xl font-sans min-h-[29.7cm] flex flex-col justify-between">
                <div className="space-y-6">
                  {/* Workshop brand header */}
                  <div className="flex justify-between items-center border-b-2 border-slate-300 pb-5">
                    <div className="flex items-center gap-4">
                      {setupData?.customLogo ? (
                        <img 
                          src={setupData.customLogo} 
                          alt="Logo warsztatu" 
                          className="max-h-14 max-w-[220px] w-auto h-auto object-contain shrink-0" 
                          referrerPolicy="no-referrer"
                        />
                      ) : (
                        <Logo size={46} glow={false} className="shrink-0" />
                      )}
                      <div>
                        <h1 className="text-xl font-black tracking-tight text-slate-950 flex items-center gap-0.5 uppercase">
                          <span className="text-slate-800">MOTO</span>
                          <span className="text-amber-700 font-extrabold">-KARTOTEKA</span>
                        </h1>
                        <p className="text-[10px] text-slate-500 font-mono tracking-wider uppercase font-bold mt-0.5">
                          {printRepairTab === 'zgloszenie' ? 'PROTOKÓŁ PRZYJĘCIA POJAZDU DO SERWISU' : 'PROTOKÓŁ WYDANIA POJAZDU Z SERWISU'}
                        </p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-xs font-bold text-slate-900">ID NAPRAWY: #{printRepair.id.replace('r-', '')}</p>
                      <p className="text-[10px] text-slate-500 font-mono mt-1">Data: {formatDate(printRepair.createdAt)}</p>
                    </div>
                  </div>

                  {/* Vehicle details */}
                  {(() => {
                    const matchedVeh = vehicles.find(v => v.id === printRepair.vehicleId);
                    return (
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 text-xs border-b border-slate-200 pb-5">
                        <div className="space-y-1">
                          <h4 className="font-extrabold uppercase tracking-wide text-slate-500 text-[10px]">Dane Pojazdu</h4>
                          <p className="text-sm font-black text-slate-900">{matchedVeh ? `${matchedVeh.brand} ${matchedVeh.model}` : 'Pojazd'}</p>
                          {matchedVeh && (
                            <>
                              <p><span className="font-bold">Rejestracja:</span> {matchedVeh.licensePlate}</p>
                              <p><span className="font-bold">VIN:</span> <span className="font-mono">{matchedVeh.vin}</span></p>
                            </>
                          )}
                        </div>
                        <div className="space-y-1">
                          <h4 className="font-extrabold uppercase tracking-wide text-slate-500 text-[10px]">Klient</h4>
                          <p className="text-sm font-black text-slate-900">{printRepair.clientName || (matchedVeh as any)?.owner || matchedVeh?.ownerName || 'Klient'}</p>
                          <p><span className="font-bold">Telefon:</span> {printRepair.clientPhone || matchedVeh?.ownerPhone || '—'}</p>
                        </div>
                        <div className="space-y-1">
                          <h4 className="font-extrabold uppercase tracking-wide text-slate-500 text-[10px]">Serwis / Wykonawca</h4>
                          {setupData?.customLogo && (
                            <div className="mb-1.5">
                              <img 
                                src={setupData.customLogo} 
                                alt="Logo warsztatu" 
                                className="max-h-11 max-w-[160px] w-auto h-auto object-contain object-left block" 
                                referrerPolicy="no-referrer" 
                              />
                            </div>
                          )}
                          <p className="text-sm font-black text-slate-900">{setupData?.companyName || 'MOTO-KARTOTEKA'}</p>
                          {setupData?.nip && <p><span className="font-bold">NIP:</span> {setupData.nip}</p>}
                          {setupData?.address && <p><span className="font-bold">Adres:</span> {setupData.address}</p>}
                          {setupData?.companyPhone && <p><span className="font-bold">Tel:</span> {setupData.companyPhone}</p>}
                          {(setupData?.companyEmail || setupData?.reqEmail) && <p><span className="font-bold">E-mail:</span> {setupData.companyEmail || setupData.reqEmail}</p>}
                        </div>
                      </div>
                    );
                  })()}

                  {/* Content body */}
                  <div className="space-y-2">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                      {printRepairTab === 'zgloszenie' ? 'Opis Zgłoszenia / Problem' : 'Wykonane czynności serwisowe'}
                    </h4>
                    <p className="text-xs leading-relaxed text-slate-800 p-4 bg-slate-50 rounded-xl border border-slate-200 whitespace-pre-line">
                      {printRepairTab === 'zgloszenie'
                        ? (printRepair.description || 'Brak opisu zgłoszenia.')
                        : (printRepair.completedDetails || 'Brak wpisanych wykonanych prac.')}
                    </p>
                  </div>

                  {printRepair.cost > 0 && (
                    <div className="flex justify-end pt-4">
                      <div className="p-3 px-5 border-2 border-slate-900 rounded-xl text-right">
                        <p className="text-[10px] uppercase font-bold text-slate-500">Suma do zapłaty</p>
                        <p className="text-lg font-black text-slate-950">{formatCurrency(printRepair.cost)}</p>
                      </div>
                    </div>
                  )}
                </div>

                {/* Footer sign line */}
                <div className="grid grid-cols-2 gap-8 pt-12 border-t border-slate-200 text-center text-[10px] text-slate-500 font-semibold uppercase">
                  <div>Podpis Zlecającego</div>
                  <div>Podpis Wykonawcy</div>
                </div>
              </div>
            </div>

            {/* Footer controls */}
            <div className="px-6 py-4 bg-slate-950 border-t border-slate-800 flex items-center justify-between shrink-0">
              <button
                type="button"
                onClick={() => setPrintRepair(null)}
                className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs rounded-xl transition-colors cursor-pointer"
              >
                Zamknij
              </button>
              <button
                type="button"
                onClick={handlePrint}
                className="px-6 py-2.5 bg-amber-600 hover:bg-amber-500 text-white font-extrabold text-xs rounded-xl transition-all flex items-center gap-2 shadow-lg cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                <span>Drukuj ({printRepairTab === 'zgloszenie' ? 'Protokół Przyjęcia' : 'Protokół Wydania'})</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
