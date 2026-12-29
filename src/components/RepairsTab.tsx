/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { Vehicle, Repair, Part, BlacklistEntry, RepairStatus, PartUsed } from '../types';
import {
  Car, Wrench, Search, Plus, Calendar, DollarSign, User, Phone,
  ShieldAlert, Trash2, Clock, CheckCircle, AlertCircle, X,
  FileText, ArrowRight, Settings, Sparkles, ChevronRight, Printer,
  Edit, Upload, Paperclip, Download, ChevronDown, ChevronUp
} from 'lucide-react';
import { formatCurrency, formatDate, formatPhoneNumber, decodeVIN, validateVIN, matchSearchQuery, formatLogoSrc } from '../utils';
import { Logo } from './Logo';

interface RepairsTabProps {
  vehicles: Vehicle[];
  repairs: Repair[];
  parts: Part[];
  blacklist: BlacklistEntry[];
  onAddVehicle: (vehicle: Omit<Vehicle, 'id'>) => void;
  onUpdateVehicle?: (vehicle: Vehicle) => void;
  onDeleteVehicle: (id: string) => void;
  onAddRepair: (repair: Omit<Repair, 'id'>) => void;
  onUpdateRepair?: (repair: Repair) => boolean;
  onUpdateRepairStatus: (id: string, status: RepairStatus) => void;
  onDeleteRepair: (id: string) => void;
  onReservePart: (partId: string, quantity: number) => boolean; // returns true if success
  isExpired?: boolean;
  selectedVehicleId?: string;
  onSelectVehicle?: (id: string) => void;
  setupData?: any;
}

export default function RepairsTab({
  vehicles,
  repairs,
  parts,
  blacklist,
  onAddVehicle,
  onUpdateVehicle,
  onDeleteVehicle,
  onAddRepair,
  onUpdateRepair,
  onUpdateRepairStatus,
  onDeleteRepair,
  onReservePart,
  isExpired = false,
  selectedVehicleId: propSelectedVehicleId,
  onSelectVehicle,
  setupData: propSetupData
}: RepairsTabProps) {
  // Load company/setup data dynamically for print customizability
  const getLatestSetupData = () => {
    let setupObj: any = {};
    try {
      const saved = localStorage.getItem('moto_setup_data');
      if (saved) setupObj = JSON.parse(saved);
    } catch (e) {}

    let permObj: any = {};
    try {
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
      companyEmail: propSetupData?.companyEmail || setupObj.companyEmail || permObj.companyEmail || localStorage.getItem('moto_companyEmail') || propSetupData?.reqEmail || setupObj.reqEmail || permObj.reqEmail || localStorage.getItem('moto_reqEmail') || '',
      reqEmail: propSetupData?.reqEmail || setupObj.reqEmail || permObj.reqEmail || localStorage.getItem('moto_reqEmail') || '',
      customLogo: logo,
      tier: propSetupData?.tier || setupObj.tier || permObj.tier || 'demo',
    };
  };

  const [printRepair, setPrintRepair] = useState<Repair | null>(null);

  // Always re-read setup data dynamically so print and views have latest logo
  const setupData = getLatestSetupData();

  const [selectedVehicleId, setSelectedVehicleId] = useState<string>(propSelectedVehicleId || '');

  useEffect(() => {
    if (propSelectedVehicleId) {
      setSelectedVehicleId(propSelectedVehicleId);
      setSearchQuery('');
      setTimeout(() => {
        const el = document.getElementById(`btn-select-vehicle-${propSelectedVehicleId}`);
        if (el) {
          const container = el.parentElement;
          if (container && container.scrollHeight > container.clientHeight) {
            const elTop = el.offsetTop - container.offsetTop;
            container.scrollTo({
              top: Math.max(0, elTop - container.clientHeight / 2 + el.clientHeight / 2),
              behavior: 'smooth'
            });
          }
        }
      }, 150);
    }
  }, [propSelectedVehicleId]);

  const handleVehicleSelect = (id: string) => {
    setSelectedVehicleId(id);
    if (onSelectVehicle) {
      onSelectVehicle(id);
    }
  };

  const [searchQuery, setSearchQuery] = useState('');
  
  const [lastGlobalRepairTab, setLastGlobalRepairTab] = useState<'zgloszenie' | 'wykonane'>(() => {
    try {
      return (localStorage.getItem('moto_last_global_repair_tab') as 'zgloszenie' | 'wykonane') || 'zgloszenie';
    } catch (e) {
      return 'zgloszenie';
    }
  });

  const [activeRepairTabs, setActiveRepairTabs] = useState<Record<string, 'zgloszenie' | 'wykonane'>>(() => {
    try {
      const saved = localStorage.getItem('moto_active_repair_tabs');
      return saved ? JSON.parse(saved) : {};
    } catch (e) {
      return {};
    }
  });

  const handleActiveRepairTabChange = (repairId: string, tab: 'zgloszenie' | 'wykonane') => {
    setLastGlobalRepairTab(tab);
    try {
      localStorage.setItem('moto_last_global_repair_tab', tab);
    } catch (e) {
      // ignore
    }
    setActiveRepairTabs(prev => {
      const next = { ...prev, [repairId]: tab };
      try {
        localStorage.setItem('moto_active_repair_tabs', JSON.stringify(next));
      } catch (e) {
        // ignore
      }
      return next;
    });
  };

  const renderDiagnosticsContent = (fileName: string, fileContent: string, isForNativePrint: boolean) => {
    if (!fileContent) return null;

    const isImage = fileContent.startsWith('data:image/');
    const isText = fileContent.startsWith('data:text/') || fileName.endsWith('.txt') || fileName.endsWith('.log') || fileName.endsWith('.ini') || fileName.endsWith('.json');

    // Decode base64 helper
    const decodeBase64Text = (dataURI: string): string => {
      try {
        const parts = dataURI.split(',');
        if (parts.length > 1) {
          const base64 = parts[1];
          const decoded = atob(base64);
          try {
            return decodeURIComponent(escape(decoded));
          } catch {
            return decoded;
          }
        }
      } catch (e) {
        // ignore
      }
      return '';
    };

    if (isImage) {
      if (isForNativePrint) {
        return (
          <div style={{ marginTop: '20px', border: '1px solid #ddd', borderRadius: '8px', padding: '16px', pageBreakInside: 'avoid', backgroundColor: '#fff' }}>
            <div style={{ fontSize: '11px', fontWeight: 'bold', color: '#666', borderBottom: '1px solid #eee', paddingBottom: '6px', marginBottom: '12px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
              Załącznik Diagnostyczny / Skan: {fileName}
            </div>
            <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', backgroundColor: '#f9f9f9', padding: '10px', borderRadius: '6px' }}>
              <img 
                src={fileContent} 
                alt={fileName} 
                style={{ maxWidth: '100%', maxHeight: '650px', objectFit: 'contain', display: 'block' }} 
                referrerPolicy="no-referrer"
              />
            </div>
          </div>
        );
      } else {
        return (
          <div className="mt-4 border border-slate-200 rounded-xl p-4 bg-white space-y-2">
            <div className="text-[10px] font-bold text-slate-500 uppercase tracking-wide border-b border-slate-100 pb-1.5 flex items-center justify-between">
              <span>Załącznik Diagnostyczny / Skan Raportu:</span>
              <span className="text-slate-700 italic lowercase font-normal">{fileName}</span>
            </div>
            <div className="flex justify-center items-center bg-slate-50 p-2.5 rounded-lg border border-slate-100">
              <img 
                src={fileContent} 
                alt={fileName} 
                className="max-w-full max-h-[500px] object-contain rounded" 
                referrerPolicy="no-referrer"
              />
            </div>
          </div>
        );
      }
    }

    if (isText) {
      const plainText = decodeBase64Text(fileContent);
      if (isForNativePrint) {
        return (
          <div style={{ marginTop: '20px', border: '1px solid #ddd', borderRadius: '8px', padding: '16px', pageBreakInside: 'avoid', backgroundColor: '#fff' }}>
            <div style={{ fontSize: '11px', fontWeight: 'bold', color: '#666', borderBottom: '1px solid #eee', paddingBottom: '6px', marginBottom: '12px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
              Załączony Raport Diagnostyczny (Tekst): {fileName}
            </div>
            <pre style={{ 
              fontSize: '10px', 
              fontFamily: 'monospace', 
              whiteSpace: 'pre-wrap', 
              backgroundColor: '#f5f5f5', 
              padding: '12px', 
              border: '1px solid #ddd', 
              borderRadius: '6px', 
              margin: 0,
              lineHeight: '1.4',
              color: '#333'
            }}>
              {plainText || 'Pusty raport lub błąd dekodowania.'}
            </pre>
          </div>
        );
      } else {
        return (
          <div className="mt-4 border border-slate-200 rounded-xl p-4 bg-white space-y-2">
            <div className="text-[10px] font-bold text-slate-500 uppercase tracking-wide border-b border-slate-100 pb-1.5 flex items-center justify-between">
              <span>Załączony Raport Diagnostyczny (Tekst):</span>
              <span className="text-slate-700 italic lowercase font-normal">{fileName}</span>
            </div>
            <pre className="text-[10px] font-mono whitespace-pre-wrap bg-slate-50 p-4 rounded-lg border border-slate-150 max-h-[400px] overflow-y-auto text-slate-800 leading-relaxed">
              {plainText || 'Pusty raport lub błąd dekodowania.'}
            </pre>
          </div>
        );
      }
    }

    // Default fallback (e.g. PDF or bin files where we show metadata)
    if (isForNativePrint) {
      return (
        <div style={{ marginTop: '20px', border: '1px solid #ddd', borderRadius: '8px', padding: '16px', pageBreakInside: 'avoid', backgroundColor: '#fff' }}>
          <div style={{ fontSize: '11px', fontWeight: 'bold', color: '#666', borderBottom: '1px solid #eee', paddingBottom: '6px', marginBottom: '12px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
            Załącznik Diagnostyczny
          </div>
          <p style={{ fontSize: '12px', color: '#333', margin: '4px 0' }}>
            📁 <strong>Plik:</strong> {fileName} (dostępny w wersji cyfrowej systemu)
          </p>
        </div>
      );
    } else {
      return (
        <div className="mt-4 border border-slate-200 rounded-xl p-4 bg-white space-y-2">
          <div className="text-[10px] font-bold text-slate-500 uppercase tracking-wide border-b border-slate-100 pb-1.5">
            Załącznik Diagnostyczny
          </div>
          <div className="flex items-center gap-2 text-xs text-slate-700 font-medium bg-slate-50 p-3 rounded-lg border border-slate-150">
            <Paperclip className="w-4 h-4 text-amber-600 shrink-0" />
            <span>Plik cyfrowy: <strong>{fileName}</strong> (Format pliku nie pozwala na bezpośredni podgląd graficzny, proszę pobrać go w panelu zleceń)</span>
          </div>
        </div>
      );
    }
  };
  
  // Modals state
  const [isAddVehicleOpen, setIsAddVehicleOpen] = useState(false);
  const [editingVehicleId, setEditingVehicleId] = useState<string | null>(null);
  const [isAddRepairOpen, setIsAddRepairOpen] = useState(false);
  const [editingRepairId, setEditingRepairId] = useState<string | null>(null);
  const [modalSubTab, setModalSubTab] = useState<'przyjecie' | 'wydanie'>('przyjecie');
  const [deleteTarget, setDeleteTarget] = useState<{ type: 'vehicle' | 'repair'; id: string; name: string } | null>(null);
  const [printRepairTab, setPrintRepairTab] = useState<'zgloszenie' | 'wykonane'>('zgloszenie');
  const [expandedRepairIds, setExpandedRepairIds] = useState<Record<string, boolean>>({});

  const toggleRepairExpanded = (repairId: string) => {
    setExpandedRepairIds(prev => ({
      ...prev,
      [repairId]: !prev[repairId]
    }));
  };

  // New Repair form state
  const [repairDate, setRepairDate] = useState(() => {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    const hours = String(now.getHours()).padStart(2, '0');
    const minutes = String(now.getMinutes()).padStart(2, '0');
    return `${year}-${month}-${day}T${hours}:${minutes}`;
  });

  useEffect(() => {
    if (isAddRepairOpen && !editingRepairId) {
      const now = new Date();
      const year = now.getFullYear();
      const month = String(now.getMonth() + 1).padStart(2, '0');
      const day = String(now.getDate()).padStart(2, '0');
      const hours = String(now.getHours()).padStart(2, '0');
      const minutes = String(now.getMinutes()).padStart(2, '0');
      setRepairDate(`${year}-${month}-${day}T${hours}:${minutes}`);
    }
  }, [isAddRepairOpen, editingRepairId]);

  // New Vehicle form state
  const [newVin, setNewVin] = useState('');
  const [vinHistory, setVinHistory] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('workshop_vin_history');
      return saved ? JSON.parse(saved) : [];
    } catch (e) {
      return [];
    }
  });

  const saveVinToHistory = (vinToSave: string) => {
    const cleanVin = vinToSave.trim().toUpperCase();
    if (cleanVin.length === 17 && !vinHistory.includes(cleanVin)) {
      const updated = [...vinHistory, cleanVin];
      setVinHistory(updated);
      try {
        localStorage.setItem('workshop_vin_history', JSON.stringify(updated));
      } catch (e) {
        console.error(e);
      }
    }
  };

  const allSuggestedVins = useMemo(() => {
    const fromVehicles = vehicles.map(v => v.vin.toUpperCase());
    const combined = [...fromVehicles, ...vinHistory];
    return Array.from(new Set(combined)).filter(v => v.length > 0);
  }, [vehicles, vinHistory]);

  const [newBrand, setNewBrand] = useState('');
  const [newModel, setNewModel] = useState('');
  const [newYear, setNewYear] = useState<number>(2015);
  const [newEngine, setNewEngine] = useState('');
  const [newEngineDesignation, setNewEngineDesignation] = useState('');
  const [isVinDecodingLoading, setIsVinDecodingLoading] = useState(false);
  const [newPlate, setNewPlate] = useState('');
  const [newMileage, setNewMileage] = useState('');
  const [newOwner, setNewOwner] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [vinError, setVinError] = useState('');
  const [suggestedModels, setSuggestedModels] = useState<string[]>([]);
  const [isPhoneBlacklisted, setIsPhoneBlacklisted] = useState(false);
  const [blacklistWarning, setBlacklistWarning] = useState('');
  const [isAdvancedSpecsOpen, setIsAdvancedSpecsOpen] = useState(false);
  const [vinDecodedBy, setVinDecodedBy] = useState<'ai' | 'local' | 'collective' | null>(null);
  const [newBodyType, setNewBodyType] = useState('');
  const [newDriveType, setNewDriveType] = useState('');
  const [newTransmission, setNewTransmission] = useState('');
  const [newFactoryLocation, setNewFactoryLocation] = useState('');
  const [newEquipmentVersion, setNewEquipmentVersion] = useState('');
  const [newFuelType, setNewFuelType] = useState('');
  const [newPowerHp, setNewPowerHp] = useState('');
  const [newEngineCapacity, setNewEngineCapacity] = useState('');

  // New Repair form state
  const sysUseHourlyCalc = (() => {
    try {
      return localStorage.getItem('moto_setting_use_hourly_calc') !== 'false';
    } catch {
      return true;
    }
  })();
  const sysHourlyRate = (() => {
    try {
      return Number(localStorage.getItem('moto_setting_repair_hourly_rate') || '150');
    } catch {
      return 150;
    }
  })();
  const sysRequireVin = (() => {
    try {
      return localStorage.getItem('moto_setting_require_vin') === 'true';
    } catch {
      return false;
    }
  })();
  const sysDefaultStatus = (() => {
    try {
      return (localStorage.getItem('moto_setting_repair_default_status') as RepairStatus) || 'Oczekuje';
    } catch {
      return 'Oczekuje';
    }
  })();

  const [repairTitle, setRepairTitle] = useState('');
  const [repairDescription, setRepairDescription] = useState('');
  const [repairCompletedDetails, setRepairCompletedDetails] = useState('');
  const [diagnosticsFileName, setDiagnosticsFileName] = useState('');
  const [diagnosticsFileContent, setDiagnosticsFileContent] = useState('');
  const [estimatedCostMin, setEstimatedCostMin] = useState<number | ''>('');
  const [estimatedCostMax, setEstimatedCostMax] = useState<number | ''>('');
  const [repairStatus, setRepairStatus] = useState<RepairStatus>(sysDefaultStatus);
  const [laborCost, setLaborCost] = useState<number>(0);
  const [laborHours, setLaborHours] = useState<number>(0);
  const [currentHourlyRate, setCurrentHourlyRate] = useState<number>(sysHourlyRate);
  const [totalCost, setTotalCost] = useState<number>(0);
  const [hideUnitPrice, setHideUnitPrice] = useState<boolean>(() => {
    try {
      return localStorage.getItem('moto_hide_unit_price') === 'true';
    } catch (e) {
      return false;
    }
  });

  const handleHideUnitPriceChange = (checked: boolean) => {
    setHideUnitPrice(checked);
    try {
      localStorage.setItem('moto_hide_unit_price', String(checked));
    } catch (e) {
      // ignore
    }
  };
  
  // Parts selector for repair form
  const [repairParts, setRepairParts] = useState<Array<PartUsed & { error?: string }>>([]);
  const updateRepairPartsAndTotal = (newParts: typeof repairParts) => {
    setRepairParts(newParts);
    const partsTotal = newParts.reduce((acc, p) => acc + (p.price * p.quantity), 0);
    setTotalCost(Number(laborCost) + partsTotal);
  };
  const [selectedPartId, setSelectedPartId] = useState('');
  const [selectedPartQty, setSelectedPartQty] = useState(1);
  const [partSelectorError, setPartSelectorError] = useState('');

  // Custom non-warehouse part selector state
  const [isCustomPartMode, setIsCustomPartMode] = useState(false);
  const [customPartName, setCustomPartName] = useState('');
  const [customPartCode, setCustomPartCode] = useState('');
  const [customPartPrice, setCustomPartPrice] = useState<number | ''>('');
  const [customPartQty, setCustomPartQty] = useState(1);

  // Custom parts suggestion history (persisted in localStorage)
  const [customPartsHistory, setCustomPartsHistory] = useState<Array<{ name: string; code: string; price: number }>>(() => {
    try {
      const saved = localStorage.getItem('workshop_custom_parts_history');
      return saved ? JSON.parse(saved) : [];
    } catch (e) {
      return [];
    }
  });

  // Set default selected vehicle on load
  useEffect(() => {
    if (vehicles.length > 0 && !selectedVehicleId) {
      const defaultId = vehicles[0].id;
      setSelectedVehicleId(defaultId);
      if (onSelectVehicle) {
        onSelectVehicle(defaultId);
      }
    }
  }, [vehicles, selectedVehicleId, onSelectVehicle]);

  const decodeVinWithAi = async (vinToDecode: string) => {
    setIsVinDecodingLoading(true);
    setNewEngineDesignation('');
    setVinDecodedBy(null);
    try {
      const localSuggestion = decodeVIN(vinToDecode);
      const response = await fetch('/api/decode-vin', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ 
          vin: vinToDecode,
          localSuggestion
        })
      });
      if (response.ok) {
        const data = await response.json();
        if (data.brand && data.brand !== 'Nieznana marka') {
          setNewBrand(data.brand);
        }
        if (data.model) {
          setNewModel(data.model);
        }
        if (data.year) {
          setNewYear(Number(data.year));
        }
        if (data.engine) {
          setNewEngine(data.engine);
        }
        if (data.engineDesignation) {
          setNewEngineDesignation(data.engineDesignation);
        }
        if (data.possibleModels && Array.isArray(data.possibleModels)) {
          setSuggestedModels(data.possibleModels);
        }
        if (data.bodyType) {
          setNewBodyType(data.bodyType);
        }
        if (data.driveType) {
          setNewDriveType(data.driveType);
        }
        if (data.transmission) {
          setNewTransmission(data.transmission);
        }
        if (data.factoryLocation) {
          setNewFactoryLocation(data.factoryLocation);
        }
        if (data.equipmentVersion) {
          setNewEquipmentVersion(data.equipmentVersion);
        }
        if (data.fuelType) {
          setNewFuelType(data.fuelType);
        }
        if (data.powerHp) {
          setNewPowerHp(data.powerHp);
        }
        if (data.engineCapacity) {
          setNewEngineCapacity(data.engineCapacity);
        }
        setVinDecodedBy(data.decodedBy || 'ai');
        setIsAdvancedSpecsOpen(true);
      } else {
        console.warn('API returned error status for VIN decoding');
        setVinDecodedBy('local');
      }
    } catch (e) {
      console.error('Error calling VIN decode endpoint:', e);
      setVinDecodedBy('local');
    } finally {
      setIsVinDecodingLoading(false);
    }
  };

  // VIN auto-decoder logic
  const handleVinChange = (vinVal: string) => {
    const cleanVin = vinVal.toUpperCase().replace(/[^A-Z0-9]/g, '');
    setNewVin(cleanVin);

    if (cleanVin.length >= 3) {
      const decoded = decodeVIN(cleanVin);
      if (decoded) {
        setNewBrand(decoded.brand);
        setNewYear(decoded.year);
        setSuggestedModels(decoded.possibleModels);
        if (decoded.suggestedModel) {
          setNewModel(decoded.suggestedModel);
        } else if (decoded.possibleModels.length > 0) {
          setNewModel(decoded.possibleModels[0]);
        }
        if (decoded.suggestedEngine) {
          setNewEngine(decoded.suggestedEngine);
        }
        setNewEngineDesignation(decoded.suggestedEngineDesignation || '');
        setNewEngineCapacity(decoded.engineCapacity || '');
      }
    }

    if (cleanVin.length === 17) {
      if (!validateVIN(cleanVin)) {
        setVinError('Numer VIN ma niepoprawny format lub zawiera niedozwolone znaki (I, O, Q).');
      } else {
        setVinError('');
        decodeVinWithAi(cleanVin);
      }
    } else {
      setVinError('');
    }
  };

  // Blacklist phone check in real-time
  const handlePhoneChange = (phoneVal: string) => {
    const cleanPhone = phoneVal.replace(/\D/g, '');
    setNewPhone(cleanPhone);

    const blacklistEntry = blacklist.find(
      entry => entry.phoneNumber.replace(/\D/g, '') === cleanPhone
    );

    if (blacklistEntry) {
      setIsPhoneBlacklisted(true);
      setBlacklistWarning(blacklistEntry.description);
    } else {
      setIsPhoneBlacklisted(false);
      setBlacklistWarning('');
    }
  };

  // Register or Update Vehicle
  const handleVehicleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (sysRequireVin && newVin.trim().length !== 17) {
      alert('Zgodnie z ustawieniami systemowymi, numer VIN jest wymagany i musi mieć dokładnie 17 znaków.');
      return;
    }

    if (!newBrand || !newModel || !newPlate || !newOwner || !newPhone) {
      alert('Wszystkie pola oznaczone gwiazdką (*) są wymagane.');
      return;
    }

    const mileageVal = newMileage.trim() !== '' ? Number(newMileage) : undefined;

    if (editingVehicleId) {
      if (onUpdateVehicle) {
        onUpdateVehicle({
          id: editingVehicleId,
          vin: newVin,
          brand: newBrand,
          model: newModel,
          year: Number(newYear),
          engine: newEngine || 'Nieokreślony',
          engineDesignation: newEngineDesignation || undefined,
          licensePlate: newPlate.toUpperCase(),
          mileage: mileageVal,
          ownerName: newOwner,
          ownerPhone: newPhone,
          bodyType: newBodyType || undefined,
          driveType: newDriveType || undefined,
          transmission: newTransmission || undefined,
          factoryLocation: newFactoryLocation || undefined,
          equipmentVersion: newEquipmentVersion || undefined,
          fuelType: newFuelType || undefined,
          powerHp: newPowerHp || undefined,
          engineCapacity: newEngineCapacity || undefined
        });
      }
    } else {
      onAddVehicle({
        vin: newVin,
        brand: newBrand,
        model: newModel,
        year: Number(newYear),
        engine: newEngine || 'Nieokreślony',
        engineDesignation: newEngineDesignation || undefined,
        licensePlate: newPlate.toUpperCase(),
        mileage: mileageVal,
        ownerName: newOwner,
        ownerPhone: newPhone,
        bodyType: newBodyType || undefined,
        driveType: newDriveType || undefined,
        transmission: newTransmission || undefined,
        factoryLocation: newFactoryLocation || undefined,
        equipmentVersion: newEquipmentVersion || undefined,
        fuelType: newFuelType || undefined,
        powerHp: newPowerHp || undefined,
        engineCapacity: newEngineCapacity || undefined
      });
    }

    saveVinToHistory(newVin);

    // Automatically submit specifications to collective learning database
    fetch('/api/learn-vin', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        vin: newVin,
        brand: newBrand,
        model: newModel,
        year: Number(newYear),
        engine: newEngine,
        engineDesignation: newEngineDesignation,
        bodyType: newBodyType,
        driveType: newDriveType,
        transmission: newTransmission,
        factoryLocation: newFactoryLocation,
        equipmentVersion: newEquipmentVersion,
        fuelType: newFuelType,
        powerHp: newPowerHp,
        engineCapacity: newEngineCapacity
      })
    }).then(res => {
      if (res.ok) {
        console.log('[LEARNING] Successfully synchronized local correction with server knowledge base.');
      }
    }).catch(err => {
      console.warn('[LEARNING] Offline or failed to sync correction:', err);
    });

    // Reset Form
    setNewVin('');
    setNewBrand('');
    setNewModel('');
    setNewYear(2015);
    setNewEngine('');
    setNewEngineDesignation('');
    setNewPlate('');
    setNewMileage('');
    setNewOwner('');
    setNewPhone('');
    setSuggestedModels([]);
    setIsPhoneBlacklisted(false);
    setBlacklistWarning('');
    setIsAdvancedSpecsOpen(false);
    setNewBodyType('');
    setNewDriveType('');
    setNewTransmission('');
    setNewFactoryLocation('');
    setNewEquipmentVersion('');
    setNewFuelType('');
    setNewPowerHp('');
    setNewEngineCapacity('');
    setIsAddVehicleOpen(false);
    setEditingVehicleId(null);
  };

  const handleEditVehicleClick = (vehicle: Vehicle) => {
    setEditingVehicleId(vehicle.id);
    setNewVin(vehicle.vin);
    setNewBrand(vehicle.brand);
    setNewModel(vehicle.model);
    setNewYear(vehicle.year);
    setNewEngine(vehicle.engine === 'Nieokreślony' ? '' : vehicle.engine);
    setNewEngineDesignation(vehicle.engineDesignation || '');
    setNewPlate(vehicle.licensePlate);
    setNewMileage(vehicle.mileage !== undefined ? String(vehicle.mileage) : '');
    setNewOwner(vehicle.ownerName);
    setNewPhone(vehicle.ownerPhone);
    setNewBodyType(vehicle.bodyType || '');
    setNewDriveType(vehicle.driveType || '');
    setNewTransmission(vehicle.transmission || '');
    setNewFactoryLocation(vehicle.factoryLocation || '');
    setNewEquipmentVersion(vehicle.equipmentVersion || '');
    setNewFuelType(vehicle.fuelType || '');
    setNewPowerHp(vehicle.powerHp || '');
    setNewEngineCapacity(vehicle.engineCapacity || '');
    setSuggestedModels([]);
    setIsPhoneBlacklisted(blacklist.some(
      entry => entry.phoneNumber.replace(/\D/g, '') === vehicle.ownerPhone.replace(/\D/g, '')
    ));
    setVinError('');
    setIsAdvancedSpecsOpen(!!(vehicle.bodyType || vehicle.driveType || vehicle.transmission || vehicle.factoryLocation || vehicle.equipmentVersion || vehicle.fuelType || vehicle.powerHp || vehicle.engineCapacity));
    setIsAddVehicleOpen(true);
  };

  // Parts autocomplete & history functions
  const addCustomPartToHistory = (name: string, code: string, price: number) => {
    const trimmedName = name.trim();
    if (!trimmedName) return;

    // Check if it already exists (by name, case-insensitive)
    const existingIndex = customPartsHistory.findIndex(
      item => item.name.toLowerCase().trim() === trimmedName.toLowerCase()
    );

    let updatedHistory = [...customPartsHistory];
    if (existingIndex > -1) {
      // Update with latest code & price
      updatedHistory[existingIndex] = { name: trimmedName, code: code.trim(), price };
    } else {
      updatedHistory.push({ name: trimmedName, code: code.trim(), price });
    }

    setCustomPartsHistory(updatedHistory);
    localStorage.setItem('workshop_custom_parts_history', JSON.stringify(updatedHistory));
  };

  const handleCustomPartNameChange = (val: string) => {
    setCustomPartName(val);
    setPartSelectorError('');
    // Auto-fill price and code if the typed/selected name matches an item in history (case-insensitive)
    const matched = customPartsHistory.find(
      item => item.name.toLowerCase().trim() === val.toLowerCase().trim()
    );
    if (matched) {
      setCustomPartPrice(matched.price);
      setCustomPartCode(matched.code);
    }
  };

  // Parts list functions inside Repair form
  const handleAddPartToRepair = () => {
    if (isCustomPartMode) {
      if (!customPartName.trim()) {
        setPartSelectorError('Wpisz nazwę części.');
        return;
      }
      if (!hideUnitPrice && (customPartPrice === '' || Number(customPartPrice) < 0)) {
        setPartSelectorError('Wpisz poprawną cenę (nieujemną).');
        return;
      }
      if (customPartQty < 1) {
        setPartSelectorError('Ilość musi wynosić co najmniej 1.');
        return;
      }

      const name = customPartName.trim();
      const code = customPartCode.trim() || 'ZAM';
      const price = hideUnitPrice ? 0 : Number(customPartPrice || 0);
      const qty = customPartQty;

      // Add to our persistent autocomplete history list
      addCustomPartToHistory(name, code, price);

      // Unique non-inventory ID for the custom part
      const customId = `custom-${name.toLowerCase().replace(/[^a-z0-9]/g, '-')}-${Date.now()}`;

      // Check if already in the list
      const existingIdx = repairParts.findIndex(
        p => p.partId.startsWith('custom-') && p.name.toLowerCase() === name.toLowerCase() && p.price === price
      );

      if (existingIdx > -1) {
        const updated = [...repairParts];
        updated[existingIdx] = {
          ...updated[existingIdx],
          quantity: updated[existingIdx].quantity + qty
        };
        updateRepairPartsAndTotal(updated);
      } else {
        updateRepairPartsAndTotal([
          ...repairParts,
          {
            partId: customId,
            name,
            code,
            quantity: qty,
            price
          }
        ]);
      }

      // Reset custom inputs
      setCustomPartName('');
      setCustomPartCode('');
      setCustomPartPrice('');
      setCustomPartQty(1);
      setPartSelectorError('');
      return;
    }

    // Otherwise, normal warehouse part select
    if (!selectedPartId) {
      setPartSelectorError('Wybierz część z magazynu.');
      return;
    }

    const partObj = parts.find(p => p.id === selectedPartId);
    if (!partObj) return;

    if (partObj.quantity < selectedPartQty) {
      setPartSelectorError(`Niewystarczająca ilość w magazynie (Dostępne: ${partObj.quantity} szt.).`);
      return;
    }

    // Check if already in the list
    const existingIdx = repairParts.findIndex(p => p.partId === selectedPartId);
    if (existingIdx > -1) {
      const currentQty = repairParts[existingIdx].quantity;
      const combinedQty = currentQty + selectedPartQty;

      if (partObj.quantity < combinedQty) {
        setPartSelectorError(`Nie możesz dodać tej ilości. Łącznie przekroczy to stan magazynowy (${partObj.quantity} szt.).`);
        return;
      }

      const updated = [...repairParts];
      updated[existingIdx] = {
        ...updated[existingIdx],
        quantity: combinedQty
      };
      updateRepairPartsAndTotal(updated);
    } else {
      updateRepairPartsAndTotal([
        ...repairParts,
        {
          partId: partObj.id,
          name: partObj.name,
          code: partObj.code,
          quantity: selectedPartQty,
          price: partObj.price
        }
      ]);
    }

    // Clear selector
    setSelectedPartId('');
    setSelectedPartQty(1);
    setPartSelectorError('');
  };

  const handleRemovePartFromRepair = (index: number) => {
    const updated = [...repairParts];
    updated.splice(index, 1);
    updateRepairPartsAndTotal(updated);
  };

  const handleEditRepairClick = (repair: Repair) => {
    setEditingRepairId(repair.id);
    setModalSubTab('przyjecie');
    setRepairTitle(repair.title);
    setRepairDescription(repair.description || '');
    setRepairCompletedDetails(repair.completedDetails || '');
    setDiagnosticsFileName(repair.diagnosticsFileName || '');
    setDiagnosticsFileContent(repair.diagnosticsFileContent || '');
    setEstimatedCostMin(repair.estimatedCostMin !== undefined ? repair.estimatedCostMin : '');
    setEstimatedCostMax(repair.estimatedCostMax !== undefined ? repair.estimatedCostMax : '');
    setRepairStatus(repair.status);
    setLaborCost(repair.laborCost || 0);
    setRepairParts(repair.partsUsed || []);
    setTotalCost(repair.cost || 0);
    setRepairDate(repair.createdAt ? repair.createdAt.substring(0, 16) : '');
    setIsAddRepairOpen(true);
  };

  const closeRepairModal = () => {
    setIsAddRepairOpen(false);
    setEditingRepairId(null);
    setModalSubTab('przyjecie');
    setRepairTitle('');
    setRepairDescription('');
    setRepairCompletedDetails('');
    setDiagnosticsFileName('');
    setDiagnosticsFileContent('');
    setEstimatedCostMin('');
    setEstimatedCostMax('');
    setRepairStatus('Oczekuje');
    setLaborCost(0);
    setTotalCost(0);
    setRepairParts([]);
    setIsCustomPartMode(false);
    setCustomPartName('');
    setCustomPartCode('');
    setCustomPartPrice('');
    setCustomPartQty(1);
  };

  // Submit New or Edited Repair
  const handleRepairSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!selectedVehicleId) {
      alert('Nie wybrano żadnego pojazdu.');
      return;
    }

    if (!repairTitle) {
      alert('Tytuł zlecenia naprawy jest wymagany.');
      return;
    }

    const partsCostTotal = repairParts.reduce((acc, p) => acc + (p.price * p.quantity), 0);
    const costTotal = Number(totalCost);

    if (editingRepairId) {
      const success = onUpdateRepair ? onUpdateRepair({
        id: editingRepairId,
        vehicleId: selectedVehicleId,
        title: repairTitle,
        description: repairDescription,
        completedDetails: repairCompletedDetails,
        estimatedCostMin: estimatedCostMin !== '' ? Number(estimatedCostMin) : undefined,
        estimatedCostMax: estimatedCostMax !== '' ? Number(estimatedCostMax) : undefined,
        status: repairStatus,
        createdAt: repairDate ? new Date(repairDate).toISOString() : new Date().toISOString(),
        completedAt: repairStatus === 'Zakończone' ? new Date().toISOString() : undefined,
        laborCost: Number(laborCost),
        partsCost: partsCostTotal,
        cost: costTotal,
        partsUsed: repairParts,
        diagnosticsFileName: diagnosticsFileName || undefined,
        diagnosticsFileContent: diagnosticsFileContent || undefined
      }) : true;

      if (success !== false) {
        closeRepairModal();
      }
      return;
    }

    // Attempt to book all parts from the warehouse (only for NEW repairs)
    let bookingSuccess = true;
    for (const part of repairParts) {
      if (part.partId.startsWith('custom-')) {
        continue; // Skip warehouse reservation for custom parts
      }
      const isSuccess = onReservePart(part.partId, part.quantity);
      if (!isSuccess) {
        bookingSuccess = false;
        alert(`Błąd: Nie udało się pobrać z magazynu części: ${part.name}. Stan mógł się zmienić.`);
        break;
      }
    }

    if (!bookingSuccess) return;

    onAddRepair({
      vehicleId: selectedVehicleId,
      title: repairTitle,
      description: repairDescription,
      completedDetails: repairCompletedDetails,
      estimatedCostMin: estimatedCostMin !== '' ? Number(estimatedCostMin) : undefined,
      estimatedCostMax: estimatedCostMax !== '' ? Number(estimatedCostMax) : undefined,
      status: repairStatus,
      createdAt: repairDate ? new Date(repairDate).toISOString() : new Date().toISOString(),
      completedAt: repairStatus === 'Zakończone' ? new Date().toISOString() : undefined,
      laborCost: Number(laborCost),
      partsCost: partsCostTotal,
      cost: costTotal,
      partsUsed: repairParts,
      diagnosticsFileName: diagnosticsFileName || undefined,
      diagnosticsFileContent: diagnosticsFileContent || undefined
    });

    closeRepairModal();
  };

  // Precalculate repairs map per vehicle for O(1) fast lookup
  const vehicleRepairsMap = useMemo(() => {
    const map = new Map<string, Repair[]>();
    for (let i = 0; i < repairs.length; i++) {
      const r = repairs[i];
      if (r.vehicleId) {
        let list = map.get(r.vehicleId);
        if (!list) {
          list = [];
          map.set(r.vehicleId, list);
        }
        list.push(r);
      }
    }
    return map;
  }, [repairs]);

  // Precalculate blacklisted phones set for O(1) fast lookup
  const blacklistedPhonesSet = useMemo(() => {
    const set = new Set<string>();
    for (let i = 0; i < blacklist.length; i++) {
      if (blacklist[i].phoneNumber) {
        const clean = blacklist[i].phoneNumber.replace(/\D/g, '');
        if (clean) set.add(clean);
      }
    }
    return set;
  }, [blacklist]);

  // Filter & sort vehicles (newest added first)
  const filteredVehicles = useMemo(() => {
    let list = vehicles;
    if (searchQuery && searchQuery.trim()) {
      list = vehicles.filter(v => {
        // 1. Direct vehicle match
        const vehicleMatch = matchSearchQuery({
          text: [
            v.brand, v.model, v.ownerName, v.engine, v.engineDesignation,
            v.equipmentVersion, v.fuelType, v.bodyType, v.driveType,
            v.transmission, v.factoryLocation
          ],
          codes: [
            v.licensePlate, v.vin, v.ownerPhone, v.year, v.mileage, v.powerHp, v.engineCapacity
          ]
        }, searchQuery);

        if (vehicleMatch) return true;

        // 2. Check if any repair belonging to this vehicle matches the searchQuery
        const vehicleRepairs = vehicleRepairsMap.get(v.id);
        if (!vehicleRepairs) return false;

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
          }, searchQuery);
        });
      });
    }

    // Always ensure currently selected vehicle is in the list if it exists in DB
    if (selectedVehicleId && !list.some(v => v.id === selectedVehicleId)) {
      const selectedVeh = vehicles.find(v => v.id === selectedVehicleId);
      if (selectedVeh) {
        list = [selectedVeh, ...list];
      }
    }

    // Sort by creation / addition date (newest first)
    return [...list].sort((a, b) => {
      const timeA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
      const timeB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
      if (timeA !== timeB) return timeB - timeA;
      return (b.id || '').localeCompare(a.id || '', undefined, { numeric: true });
    });
  }, [vehicles, vehicleRepairsMap, searchQuery, selectedVehicleId]);

  const selectedVehicle = useMemo(() => {
    return vehicles.find(v => v.id === selectedVehicleId);
  }, [vehicles, selectedVehicleId]);

  const selectedVehicleRepairs = useMemo(() => {
    if (!selectedVehicleId) return [];
    let list = repairs.filter(r => r.vehicleId === selectedVehicleId);

    if (searchQuery && searchQuery.trim()) {
      const matchingRepairs = list.filter(r => {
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
        }, searchQuery);
      });

      if (matchingRepairs.length > 0) {
        list = matchingRepairs;
      }
    }

    return list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }, [repairs, selectedVehicleId, searchQuery]);

  // Blacklist check for current selected vehicle owner
  const isSelectedVehicleOwnerBlacklisted = useMemo(() => {
    if (!selectedVehicle) return null;
    const cleanPhone = selectedVehicle.ownerPhone.replace(/\D/g, '');
    return blacklist.find(entry => entry.phoneNumber.replace(/\D/g, '') === cleanPhone);
  }, [blacklist, selectedVehicle]);

  // Status Badge Helper
  const getStatusBadge = (status: RepairStatus) => {
    switch (status) {
      case 'Oczekuje':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-amber-50 text-amber-700 border border-amber-200 text-xs font-semibold rounded-full">
            <Clock className="w-3.5 h-3.5" />
            Oczekuje
          </span>
        );
      case 'W trakcie':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-blue-50 text-blue-700 border border-blue-200 text-xs font-semibold rounded-full">
            <Wrench className="w-3.5 h-3.5" />
            W trakcie
          </span>
        );
      case 'Zakończone':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-semibold rounded-full">
            <CheckCircle className="w-3.5 h-3.5" />
            Zakończone
          </span>
        );
      case 'Anulowane':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-slate-50 text-slate-500 border border-slate-200 text-xs font-semibold rounded-full">
            <X className="w-3.5 h-3.5" />
            Anulowane
          </span>
        );
    }
  };

  const handlePrint = () => {
    requestAnimationFrame(() => {
      setTimeout(() => {
        window.print();
      }, 50);
    });
  };

  return (
    <>
      <div id="repairs-tab-container" className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start no-print">
      
      {/* 1. VEHICLES SIDEBAR (4/12 cols) */}
      <div className="lg:col-span-4 bg-slate-900 border-2 border-slate-800 rounded-2xl p-5 flex flex-col space-y-4 shadow-sm h-full lg:min-h-[75vh]">
        <div className="flex items-center justify-between border-b-2 border-slate-800 pb-3">
          <h2 className="font-black text-white font-sans tracking-tight flex items-center gap-2 text-base">
            <Car className="w-5 h-5 text-amber-500 stroke-[2]" />
            Baza Pojazdów ({filteredVehicles.length})
          </h2>
          <button
            id="btn-register-vehicle-trigger"
            onClick={() => !isExpired && setIsAddVehicleOpen(true)}
            disabled={isExpired}
            className={`p-2.5 rounded-xl border transition-all shadow-sm flex items-center justify-center ${isExpired ? 'bg-slate-800 text-slate-500 border-slate-700 cursor-not-allowed' : 'bg-amber-700 hover:bg-amber-600 text-white border-amber-850 cursor-pointer'}`}
            title={isExpired ? "Wersja próbna wygasła" : "Dodaj nowy pojazd"}
          >
            <Plus className="w-4 h-4 stroke-[2.5]" />
          </button>
        </div>

        {/* Search vehicles */}
        <div className="relative">
          <Search className="absolute left-3.5 top-3.5 w-4.5 h-4.5 text-slate-400 stroke-[2.5]" />
          <input
            id="vehicle-search-input"
            type="text"
            placeholder="Szukaj pojazdu, nr naprawy, części, VIN..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-3 py-3 bg-slate-950 border-2 border-slate-800 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-amber-700 focus:border-amber-700 text-xs text-white font-bold placeholder-slate-500 shadow-inner"
          />
        </div>

        {/* Vehicle list */}
        <div className="space-y-2.5 overflow-y-auto max-h-[50vh] lg:max-h-[60vh] pr-1">
          {filteredVehicles.length === 0 ? (
            <div className="text-center py-12 text-slate-400 text-xs font-bold">
              Brak pasujących pojazdów.<br />
              <button
                onClick={() => setIsAddVehicleOpen(true)}
                className="text-amber-500 font-bold hover:underline mt-2 cursor-pointer"
              >
                Dodaj pierwszy pojazd
              </button>
            </div>
          ) : (
            filteredVehicles.map(vehicle => {
              const cleanPhone = vehicle.ownerPhone ? vehicle.ownerPhone.replace(/\D/g, '') : '';
              const isBlacklisted = cleanPhone ? blacklistedPhonesSet.has(cleanPhone) : false;
              const isSelected = selectedVehicleId === vehicle.id;
              
              return (
                <button
                  key={vehicle.id}
                  id={`btn-select-vehicle-${vehicle.id}`}
                  onClick={() => handleVehicleSelect(vehicle.id)}
                  className={`w-full text-left p-3 rounded-xl border-2 transition-colors flex items-center gap-3 cursor-pointer ${
                    isSelected
                      ? 'bg-slate-800 text-white border-amber-700 shadow-xs'
                      : 'bg-slate-950 hover:bg-slate-900 text-slate-200 border-slate-850 hover:border-slate-800'
                  }`}
                >
                  <div className={`p-2 rounded-lg shrink-0 border ${
                    isSelected 
                      ? 'bg-slate-950 text-amber-500 border-slate-850' 
                      : 'bg-slate-900 text-slate-400 border-slate-800'
                  }`}>
                    <Car className="w-4 h-4" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="font-black text-xs block truncate text-white">
                        {vehicle.brand} {vehicle.model}
                      </span>
                      {isBlacklisted && (
                        <span className="bg-red-600 text-white text-[9px] px-1.5 py-0.5 rounded border border-red-700 font-black shrink-0">
                          ! CZARNA LISTA
                        </span>
                      )}
                    </div>
                    
                    <div className="flex items-center gap-2 mt-1">
                      <span className={`font-mono text-[11px] font-black tracking-wide px-1.5 py-0.5 rounded-sm ${
                        isSelected 
                          ? 'text-amber-500 bg-slate-950 border border-slate-850' 
                          : 'text-slate-300 bg-slate-900 border border-slate-800'
                      }`}>
                        {vehicle.licensePlate}
                      </span>
                      <span className="font-mono text-[10px] text-slate-400 truncate">
                        VIN: {vehicle.vin}
                      </span>
                    </div>
                  </div>
                  <ChevronRight className={`w-4 h-4 shrink-0 ${
                    isSelected ? 'text-amber-500 stroke-[2.5]' : 'text-slate-600'
                  }`} />
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* 2. VEHICLE DETAILS & REPAIR TIMELINE (8/12 cols) */}
      <div className="lg:col-span-8 space-y-6">
        {selectedVehicle ? (
          <>
            {/* Vehicle Card Specs */}
            <div className="bg-slate-900 border-2 border-slate-800 rounded-2xl p-6 shadow-sm space-y-4">
              {/* Card Header */}
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b-2 border-slate-800 pb-4">
                <div className="flex items-center gap-3">
                  <div className="p-3 bg-amber-700 text-white rounded-xl shadow-sm">
                    <Car className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="text-xl font-black text-white font-sans tracking-tight">
                      {selectedVehicle.brand} {selectedVehicle.model}
                    </h3>
                    <p className="text-xs text-slate-400 font-mono tracking-wider mt-0.5">
                      VIN: <span className="font-semibold text-white">{selectedVehicle.vin}</span>
                    </p>
                  </div>
                </div>

                <div className="flex gap-2 shrink-0">
                  <button
                    id="btn-add-repair-trigger"
                    onClick={() => !isExpired && setIsAddRepairOpen(true)}
                    disabled={isExpired}
                    className={`flex items-center justify-center gap-1.5 px-4 py-2 font-bold rounded-xl text-xs transition-colors shadow-sm ${isExpired ? 'bg-slate-800 text-slate-500 cursor-not-allowed opacity-60' : 'bg-amber-700 hover:bg-amber-600 text-white cursor-pointer'}`}
                  >
                    <Plus className="w-4 h-4" />
                    Nowa Naprawa
                  </button>
                  <button
                    id={`btn-edit-vehicle-trigger`}
                    onClick={() => {
                      if (!isExpired) {
                        handleEditVehicleClick(selectedVehicle);
                      }
                    }}
                    disabled={isExpired}
                    className={`flex items-center justify-center gap-1.5 px-4 py-2 font-bold rounded-xl text-xs transition-colors shadow-sm ${isExpired ? 'bg-slate-800 text-slate-500 cursor-not-allowed opacity-60' : 'bg-slate-800 hover:bg-slate-750 text-white border border-slate-700 cursor-pointer'}`}
                    title={isExpired ? "Wersja próbna wygasła" : "Edytuj dane pojazdu"}
                  >
                    <Edit className="w-4 h-4" />
                    Edytuj Pojazd
                  </button>
                  <button
                    id={`btn-delete-vehicle-${selectedVehicle.id}`}
                    onClick={() => {
                      if (!isExpired) {
                        setDeleteTarget({
                          type: 'vehicle',
                          id: selectedVehicle.id,
                          name: `${selectedVehicle.brand} ${selectedVehicle.model} (${selectedVehicle.licensePlate}) wraz z CAŁĄ historią napraw`
                        });
                      }
                    }}
                    disabled={isExpired}
                    className={`p-2 rounded-xl transition-all ${isExpired ? 'text-slate-700 cursor-not-allowed opacity-40' : 'text-slate-400 hover:text-red-400 hover:bg-red-950 cursor-pointer'}`}
                    title={isExpired ? "Wersja próbna wygasła" : "Usuń pojazd z bazy"}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Blacklist Warning inside vehicle detail if owner blacklisted */}
              {isSelectedVehicleOwnerBlacklisted && (
                <div className="p-4 bg-red-950/70 border-2 border-red-900 rounded-xl flex gap-3 text-red-250">
                  <ShieldAlert className="w-5 h-5 text-red-400 shrink-0 mt-0.5 animate-bounce" />
                  <div className="text-xs space-y-1">
                    <p className="font-bold text-red-200">OSTRZEŻENIE: Właściciel pojazdu znajduje się na czarnej liście!</p>
                    <p className="text-red-300 font-medium">Powód: {isSelectedVehicleOwnerBlacklisted.description}</p>
                  </div>
                </div>
              )}

              {/* Spec sheet grid */}
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
                <div className="bg-slate-950 p-3.5 rounded-xl border border-slate-800">
                  <span className="text-[10px] text-slate-400 font-semibold block uppercase tracking-wider">Tablica rej.</span>
                  <span className="font-mono text-sm font-bold text-white tracking-wide">{selectedVehicle.licensePlate}</span>
                </div>
                <div className="bg-slate-950 p-3.5 rounded-xl border border-slate-800">
                  <span className="text-[10px] text-slate-400 font-semibold block uppercase tracking-wider">Przebieg</span>
                  <span className="font-mono text-sm font-bold text-amber-500">
                    {selectedVehicle.mileage !== undefined ? `${selectedVehicle.mileage.toLocaleString('pl-PL')} km` : 'Nie podano'}
                  </span>
                </div>
                <div className="bg-slate-950 p-3.5 rounded-xl border border-slate-800">
                  <span className="text-[10px] text-slate-400 font-semibold block uppercase tracking-wider">Rok produkcji</span>
                  <span className="font-mono text-sm font-bold text-white">{selectedVehicle.year}</span>
                </div>
                <div className="bg-slate-950 p-3.5 rounded-xl border border-slate-800 relative group/specengine">
                  <span className="text-[10px] text-slate-400 font-semibold block uppercase tracking-wider flex items-center justify-between">
                    <span>Silnik</span>
                    {selectedVehicle.engineDesignation && (
                      <span className="inline-block bg-amber-950 text-amber-400 text-[9px] font-mono font-black border border-amber-850/60 rounded px-1.5 py-0.2 uppercase cursor-help shadow-xs animate-pulse">
                        Kod: {selectedVehicle.engineDesignation}
                      </span>
                    )}
                  </span>
                  <span className="font-sans text-sm font-bold text-white truncate block mt-0.5" title={selectedVehicle.engine}>
                    {selectedVehicle.engine}
                  </span>
                  
                  {/* Hover explanation tooltip/cloud */}
                  {selectedVehicle.engineDesignation && (
                    <div className="absolute left-1/2 bottom-full transform -translate-x-1/2 mb-2.5 w-48 p-2 bg-slate-800 text-white text-[11px] rounded-lg shadow-xl opacity-0 invisible group-hover/specengine:opacity-100 group-hover/specengine:visible transition-all duration-200 z-10 font-normal leading-normal">
                      <div className="font-semibold text-amber-400 mb-0.5">Oznaczenie silnika</div>
                      Kod silnika tego pojazdu to <strong className="font-mono text-amber-300">{selectedVehicle.engineDesignation}</strong>.
                      <div className="absolute top-full left-1/2 transform -translate-x-1/2 border-width border-4 border-transparent border-t-slate-800"></div>
                    </div>
                  )}
                </div>
                <div className="bg-slate-950 p-3.5 rounded-xl border border-slate-800 sm:col-span-2 lg:col-span-1">
                  <span className="text-[10px] text-slate-400 font-semibold block uppercase tracking-wider">Klient / Właściciel</span>
                  <span className="font-sans text-sm font-bold text-white truncate block" title={selectedVehicle.ownerName}>
                    {selectedVehicle.ownerName}
                  </span>
                  <span className="font-mono text-[11px] text-slate-300 flex items-center gap-1 mt-0.5 font-medium">
                    <Phone className="w-3 h-3 text-slate-400" />
                    {formatPhoneNumber(selectedVehicle.ownerPhone)}
                  </span>
                </div>
              </div>

              {/* Optional Advanced specifications retrieved from VIN */}
              {(selectedVehicle.bodyType || selectedVehicle.driveType || selectedVehicle.transmission || selectedVehicle.factoryLocation || selectedVehicle.fuelType || selectedVehicle.powerHp || selectedVehicle.equipmentVersion || selectedVehicle.engineCapacity) && (
                <div className="mt-4 pt-4 border-t border-slate-800">
                  <div className="flex items-center gap-1 mb-2">
                    <Sparkles className="w-3.5 h-3.5 text-amber-500 animate-pulse" />
                    <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Szczegóły dekodowania VIN</span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
                    {selectedVehicle.bodyType && (
                      <div className="bg-slate-950/50 p-2.5 rounded-lg border border-slate-800/60 text-xs">
                        <span className="text-[9px] text-slate-500 block uppercase font-bold">Nadwozie</span>
                        <span className="text-slate-200 font-semibold">{selectedVehicle.bodyType}</span>
                      </div>
                    )}
                    {selectedVehicle.driveType && (
                      <div className="bg-slate-950/50 p-2.5 rounded-lg border border-slate-800/60 text-xs">
                        <span className="text-[9px] text-slate-500 block uppercase font-bold">Napęd</span>
                        <span className="text-slate-200 font-semibold">{selectedVehicle.driveType}</span>
                      </div>
                    )}
                    {selectedVehicle.transmission && (
                      <div className="bg-slate-950/50 p-2.5 rounded-lg border border-slate-800/60 text-xs">
                        <span className="text-[9px] text-slate-500 block uppercase font-bold">Skrzynia</span>
                        <span className="text-slate-200 font-semibold">{selectedVehicle.transmission}</span>
                      </div>
                    )}
                    {selectedVehicle.engineCapacity && (
                      <div className="bg-slate-950/50 p-2.5 rounded-lg border border-slate-800/60 text-xs">
                        <span className="text-[9px] text-slate-500 block uppercase font-bold">Pojemność silnika</span>
                        <span className="text-slate-200 font-semibold">{selectedVehicle.engineCapacity}</span>
                      </div>
                    )}
                    {selectedVehicle.powerHp && (
                      <div className="bg-slate-950/50 p-2.5 rounded-lg border border-slate-800/60 text-xs">
                        <span className="text-[9px] text-slate-500 block uppercase font-bold">Moc silnika</span>
                        <span className="text-slate-200 font-semibold">{selectedVehicle.powerHp}</span>
                      </div>
                    )}
                    {selectedVehicle.fuelType && (
                      <div className="bg-slate-950/50 p-2.5 rounded-lg border border-slate-800/60 text-xs">
                        <span className="text-[9px] text-slate-500 block uppercase font-bold">Paliwo</span>
                        <span className="text-slate-200 font-semibold">{selectedVehicle.fuelType}</span>
                      </div>
                    )}
                    {selectedVehicle.factoryLocation && (
                      <div className="bg-slate-950/50 p-2.5 rounded-lg border border-slate-800/60 text-xs">
                        <span className="text-[9px] text-slate-500 block uppercase font-bold">Kraj prod.</span>
                        <span className="text-slate-200 font-semibold truncate block" title={selectedVehicle.factoryLocation}>{selectedVehicle.factoryLocation}</span>
                      </div>
                    )}
                    {selectedVehicle.equipmentVersion && (
                      <div className="bg-slate-950/50 p-2.5 rounded-lg border border-slate-800/60 text-xs">
                        <span className="text-[9px] text-slate-500 block uppercase font-bold font-sans">Wyposażenie</span>
                        <span className="text-slate-200 font-semibold truncate block" title={selectedVehicle.equipmentVersion}>{selectedVehicle.equipmentVersion}</span>
                      </div>
                    )}
                  </div>
                </div>
              )}

            </div>

            {/* Repair History Timeline */}
            <div className="bg-slate-900 border-2 border-slate-800 rounded-2xl p-6 shadow-sm space-y-4">
              <h3 className="text-base font-black text-white font-sans tracking-tight flex items-center gap-2 border-b-2 border-slate-800 pb-3">
                <Wrench className="w-4.5 h-4.5 text-amber-500" />
                Historia Napraw ({selectedVehicleRepairs.length})
              </h3>

              {selectedVehicleRepairs.length === 0 ? (
                <div className="text-center py-16 text-slate-400 text-sm font-bold">
                  <Wrench className="w-10 h-10 stroke-1 mx-auto mb-3 text-slate-600" />
                  Ten pojazd nie ma jeszcze zarejestrowanych napraw.<br />
                  <button
                    onClick={() => setIsAddRepairOpen(true)}
                    className="text-amber-500 font-semibold hover:underline mt-2 cursor-pointer text-xs"
                  >
                    Dodaj pierwszą kartę naprawy
                  </button>
                </div>
              ) : (
                <div className="space-y-6 relative before:absolute before:left-6 before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-800">
                  {selectedVehicleRepairs.map((repair) => {
                    const isExpanded = !!expandedRepairIds[repair.id];
                    return (
                      <div key={repair.id} className="relative pl-12 group animate-fade-in">
                        {/* Timeline dot */}
                        <div className="absolute left-[18px] top-5 w-2.5 h-2.5 rounded-full bg-amber-600 ring-4 ring-amber-950 group-hover:scale-125 transition-transform" />

                        <div className="bg-slate-950 border-2 border-slate-800 rounded-xl transition-all text-white overflow-hidden">
                          {/* Clickable Header */}
                          <div 
                            onClick={() => toggleRepairExpanded(repair.id)}
                            className="p-5 hover:bg-slate-900/50 cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-4 select-none"
                          >
                            <div className="flex items-center gap-3 min-w-0 flex-1">
                              {isExpanded ? (
                                <ChevronUp className="w-4 h-4 text-amber-500 shrink-0" />
                              ) : (
                                <ChevronDown className="w-4 h-4 text-slate-500 shrink-0" />
                              )}
                              <div className="space-y-1 min-w-0">
                                <h4 className="font-black text-white text-sm font-sans truncate" title={repair.title}>
                                  {repair.title}
                                </h4>
                                <p className="text-[10px] text-slate-400 font-medium font-mono">
                                  Utworzono: {formatDate(repair.createdAt)}
                                </p>
                              </div>
                            </div>
                            
                            <div className="flex items-center gap-2 shrink-0">
                              {getStatusBadge(repair.status)}
                              <button
                                id={`btn-print-repair-${repair.id}`}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setPrintRepair(repair);
                                  setPrintRepairTab(activeRepairTabs[repair.id] || lastGlobalRepairTab);
                                }}
                                className="text-slate-500 hover:text-amber-500 p-1 rounded-md hover:bg-slate-900 transition-colors cursor-pointer"
                                title="Drukuj raport naprawy"
                              >
                                <Printer className="w-3.5 h-3.5" />
                              </button>
                              {(repair.status === 'Oczekuje' || repair.status === 'W trakcie') && (
                                <button
                                  id={`btn-edit-repair-${repair.id}`}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleEditRepairClick(repair);
                                  }}
                                  className="text-slate-500 hover:text-amber-500 p-1 rounded-md hover:bg-slate-900 transition-colors cursor-pointer"
                                  title="Edytuj kartę naprawy"
                                >
                                  <Edit className="w-3.5 h-3.5" />
                                </button>
                              )}
                              <button
                                id={`btn-delete-repair-${repair.id}`}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setDeleteTarget({
                                    type: 'repair',
                                    id: repair.id,
                                    name: repair.title
                                  });
                                }}
                                className="text-slate-500 hover:text-red-400 p-1 rounded-md hover:bg-red-950 transition-colors cursor-pointer"
                                title="Usuń kartę naprawy"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>

                          {/* Expanded Content */}
                          {isExpanded && (
                            <div className="p-5 pt-0 border-t border-slate-800/40 space-y-4 animate-fade-in">
                              <div className="space-y-2 pt-4">
                                <span className="text-[10px] font-bold text-amber-500 uppercase tracking-wider block">
                                  Treść (Opis problemu / Szczegóły):
                                </span>
                                <p className="text-xs text-slate-300 font-sans leading-relaxed whitespace-pre-line bg-slate-900/60 p-3.5 rounded-xl border border-slate-800">
                                  {repair.description || "Brak opisu zgłoszenia."}
                                </p>
                              </div>

                              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-slate-800">
                                <div className="text-xs font-bold text-slate-400">
                                  Status: <span className={`font-black uppercase tracking-wider ${
                                    repair.status === 'Oczekuje' ? 'text-amber-400' :
                                    repair.status === 'W trakcie' ? 'text-sky-400' :
                                    repair.status === 'Zakończone' ? 'text-emerald-400' :
                                    'text-rose-400'
                                  }`}>{repair.status === 'W trakcie' ? 'W realizacji' : repair.status}</span>
                                </div>

                                {/* Quick status cycle */}
                                <div className="flex items-center gap-2">
                                  <span className="text-[10px] text-slate-400 font-semibold uppercase tracking-wider">Zmień status:</span>
                                  <select
                                    id={`select-repair-status-${repair.id}`}
                                    value={repair.status}
                                    onChange={(e) => !isExpired && onUpdateRepairStatus(repair.id, e.target.value as RepairStatus)}
                                    onClick={(e) => e.stopPropagation()}
                                    disabled={isExpired}
                                    className={`border text-xs font-bold px-2.5 py-1 rounded-lg focus:outline-hidden focus:ring-1 cursor-pointer transition-colors ${
                                      repair.status === 'Oczekuje' ? 'bg-amber-400 text-slate-950 border-amber-500 focus:ring-amber-500' :
                                      repair.status === 'W trakcie' ? 'bg-sky-400 text-slate-950 border-sky-500 focus:ring-sky-500' :
                                      repair.status === 'Zakończone' ? 'bg-emerald-400 text-slate-950 border-emerald-500 focus:ring-emerald-500' :
                                      'bg-rose-400 text-slate-950 border-rose-500 focus:ring-rose-500'
                                    } ${isExpired ? 'opacity-50 cursor-not-allowed' : ''}`}
                                  >
                                    <option value="Oczekuje" className="bg-slate-900 text-amber-400 font-bold">Oczekuje</option>
                                    <option value="W trakcie" className="bg-slate-900 text-sky-400 font-bold">W realizacji</option>
                                    <option value="Zakończone" className="bg-slate-900 text-emerald-400 font-bold">Zakończone</option>
                                    <option value="Anulowane" className="bg-slate-900 text-rose-400 font-bold">Anulowane</option>
                                  </select>
                                </div>
                              </div>
                            </div>
                          )}

                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </>
        ) : (
          <div className="bg-slate-900 border-2 border-slate-800 rounded-2xl p-16 text-center shadow-sm">
            <Car className="w-12 h-12 text-slate-700 mx-auto mb-3" />
            <p className="text-slate-300 font-bold">Nie wybrano żadnego pojazdu</p>
            <p className="text-slate-500 text-xs mt-1 font-semibold">Wybierz pojazd z lewego panelu lub zarejestruj nowy, aby zarządzać historią napraw.</p>
            <button
              id="btn-register-vehicle-center"
              onClick={() => setIsAddVehicleOpen(true)}
              className="mt-4 px-4 py-2.5 bg-amber-700 hover:bg-amber-600 text-white rounded-xl text-xs font-bold border border-amber-800 shadow-sm transition-colors cursor-pointer"
            >
              Zarejestruj Nowy Pojazd
            </button>
          </div>
        )}
      </div>

      {/* MODAL 1: ADD NEW VEHICLE WITH VIN DECODER */}
      {isAddVehicleOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="bg-white rounded-2xl w-full max-w-lg overflow-hidden shadow-2xl border border-slate-100 flex flex-col max-h-[90vh]">
            {/* Header */}
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50">
              <h3 className="font-bold text-slate-800 font-sans text-base">
                {editingVehicleId ? 'Edytuj Dane Pojazdu' : 'Zarejestruj Nowy Pojazd'}
              </h3>
              <button
                onClick={() => {
                  setIsAddVehicleOpen(false);
                  setEditingVehicleId(null);
                  setNewVin('');
                  setNewBrand('');
                  setNewModel('');
                  setNewYear(2015);
                  setNewEngine('');
                  setNewEngineDesignation('');
                  setNewPlate('');
                  setNewMileage('');
                  setNewOwner('');
                  setNewPhone('');
                  setSuggestedModels([]);
                  setIsPhoneBlacklisted(false);
                  setBlacklistWarning('');
                  setVinError('');
                  setNewEngineCapacity('');
                }}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg hover:bg-slate-200/50 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Form */}
            <form onSubmit={handleVehicleSubmit} className="p-6 overflow-y-auto space-y-4">
              
              {/* VIN Code with Auto-decoding spark */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1 flex items-center justify-between">
                  <span>Numer VIN (17 znaków) *</span>
                  <span className="text-[10px] text-amber-600 font-medium flex items-center gap-0.5">
                    <Sparkles className="w-3 h-3 text-amber-500 animate-pulse" /> Autodekoder
                  </span>
                </label>
                <div className="relative">
                  <input
                    type="text"
                    required
                    maxLength={17}
                    placeholder="Wpisz 17-cyfrowy VIN..."
                    value={newVin}
                    onChange={(e) => handleVinChange(e.target.value)}
                    list="vins-list"
                    className={`w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-amber-700 focus:border-amber-700 text-sm font-mono tracking-wider uppercase ${isVinDecodingLoading ? 'pr-14' : ''}`}
                  />
                  <datalist id="vins-list">
                    {allSuggestedVins.map((suggestedVin) => (
                      <option key={suggestedVin} value={suggestedVin} />
                    ))}
                  </datalist>
                  {isVinDecodingLoading && (
                    <div className="absolute right-3 top-2 flex items-center gap-1 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded text-amber-800 animate-pulse">
                      <svg className="animate-spin h-3.5 w-3.5 text-amber-600" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                      </svg>
                      <span className="text-[9px] font-bold">AI...</span>
                    </div>
                  )}
                </div>
                 {vinError ? (
                  <p className="text-[10px] text-red-600 font-medium mt-1">{vinError}</p>
                ) : newVin.length > 0 && newVin.length < 17 ? (
                  <p className="text-[10px] text-slate-400 font-mono mt-1">Wpisano {newVin.length}/17 znaków</p>
                ) : null}


              </div>

              {/* Brand and Model suggestions */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                    Marka pojazdu *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="np. Volkswagen"
                    value={newBrand}
                    onChange={(e) => setNewBrand(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-amber-700 focus:border-amber-700 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                    Model pojazdu *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="np. Passat"
                    value={newModel}
                    onChange={(e) => setNewModel(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-amber-700 focus:border-amber-700 text-sm"
                    list="suggested-models"
                  />
                  <datalist id="suggested-models">
                    {suggestedModels.map((model, idx) => (
                      <option key={idx} value={model} />
                    ))}
                  </datalist>
                </div>
              </div>

              {/* Year and Engine */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                    Rok produkcji *
                  </label>
                  <input
                    type="number"
                    required
                    min={1950}
                    max={new Date().getFullYear() + 1}
                    value={newYear}
                    onChange={(e) => setNewYear(Number(e.target.value))}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-amber-700 focus:border-amber-700 text-sm font-mono"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider">
                      Silnik i oznaczenie (kod)
                    </label>
                    {newEngineDesignation && (
                      <div className="relative group/engine flex items-center gap-1">
                        <span className="inline-flex items-center gap-1.5 text-[10px] text-amber-800 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full font-mono font-medium shadow-xs animate-pulse cursor-help">
                          <span className="relative flex h-1.5 w-1.5">
                            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75"></span>
                            <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-amber-500"></span>
                          </span>
                          Sugerowany kod: <strong className="font-bold uppercase">{newEngineDesignation}</strong>
                        </span>
                        
                        {/* Beautiful Animated Speech Bubble ("Chmurka") */}
                        <div className="absolute right-0 bottom-full mb-2 w-56 p-3 bg-slate-900 text-white text-xs rounded-xl shadow-2xl opacity-0 invisible group-hover/engine:opacity-100 group-hover/engine:visible transition-all duration-300 transform translate-y-1 group-hover/engine:translate-y-0 z-30 font-normal border border-slate-700">
                          <div className="font-bold text-amber-400 flex items-center gap-1 mb-1">
                            <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                            Oznaczenie silnika
                          </div>
                          Na podstawie numeru VIN i bazy danych zidentyfikowano prawdopodobny kod silnika: <strong className="font-mono text-amber-300 block text-sm mt-1 bg-slate-800 px-1.5 py-1 rounded border border-slate-700 font-extrabold text-center uppercase">{newEngineDesignation}</strong>
                          <span className="text-[10px] text-slate-300 block mt-1.5">Pomaga to w precyzyjnym dobieraniu części zamiennych i filtrów w warsztacie.</span>
                          <div className="absolute top-full right-6 w-3 h-3 bg-slate-900 border-r border-b border-slate-700 transform rotate-45 -translate-y-1.5"></div>
                        </div>
                      </div>
                    )}
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <div className="col-span-2 relative">
                      <input
                        type="text"
                        placeholder="Pojemność / Moc"
                        value={newEngine}
                        onChange={(e) => setNewEngine(e.target.value)}
                        className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-amber-700 focus:border-amber-700 text-sm"
                      />
                    </div>
                    <div>
                      <input
                        type="text"
                        placeholder="Kod (np. BKD)"
                        value={newEngineDesignation}
                        onChange={(e) => setNewEngineDesignation(e.target.value.toUpperCase())}
                        className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-amber-700 focus:border-amber-700 text-sm font-mono uppercase"
                        title="Kod/oznaczenie silnika (np. BKD, CFFB)"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* License Plate & Mileage */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                    Numer rejestracyjny *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="np. NE 45890"
                    value={newPlate}
                    onChange={(e) => setNewPlate(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-amber-700 focus:border-amber-700 text-sm font-mono uppercase font-bold tracking-wider"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                    Przebieg (km) <span className="text-[10px] text-slate-400 font-normal lowercase">(opcjonalnie)</span>
                  </label>
                  <input
                    type="number"
                    min={0}
                    placeholder="np. 182000"
                    value={newMileage}
                    onChange={(e) => setNewMileage(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-amber-700 focus:border-amber-700 text-sm font-mono"
                  />
                </div>
              </div>

              {/* Advanced Specs Collapsible Section */}
              <div className="border border-slate-200 rounded-xl overflow-hidden bg-slate-50/50">
                <button
                  type="button"
                  onClick={() => setIsAdvancedSpecsOpen(!isAdvancedSpecsOpen)}
                  className="w-full px-4 py-2.5 flex items-center justify-between bg-slate-100/70 hover:bg-slate-100 text-slate-700 text-xs font-bold uppercase tracking-wider transition-colors"
                >
                  <span className="flex items-center gap-1.5">
                    <Settings className="w-3.5 h-3.5 text-amber-750" />
                    Szczegóły dekodowania VIN (opcjonalnie)
                  </span>
                  {isAdvancedSpecsOpen ? (
                    <ChevronUp className="w-4 h-4 text-slate-500" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-slate-500" />
                  )}
                </button>
                {isAdvancedSpecsOpen && (
                  <div className="p-4 bg-white border-t border-slate-100 space-y-3 animate-fade-in">
                    <p className="text-[10px] text-slate-500 leading-normal">
                      Poniższe parametry są automatycznie uzupełniane przez autodekoder na podstawie kodu VIN. Możesz je dostosować ręcznie.
                    </p>
                    
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                          Typ nadwozia
                        </label>
                        <input
                          type="text"
                          placeholder="np. Kombi, Sedan, SUV"
                          value={newBodyType}
                          onChange={(e) => setNewBodyType(e.target.value)}
                          className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg focus:outline-hidden focus:ring-1 focus:ring-amber-700 focus:border-amber-700 text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                          Rodzaj napędu
                        </label>
                        <input
                          type="text"
                          placeholder="np. FWD, AWD, RWD"
                          value={newDriveType}
                          onChange={(e) => setNewDriveType(e.target.value)}
                          className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg focus:outline-hidden focus:ring-1 focus:ring-amber-700 focus:border-amber-700 text-xs"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                          Skrzynia biegów
                        </label>
                        <input
                          type="text"
                          placeholder="np. Manualna, Automatyczna"
                          value={newTransmission}
                          onChange={(e) => setNewTransmission(e.target.value)}
                          className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg focus:outline-hidden focus:ring-1 focus:ring-amber-700 focus:border-amber-700 text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                          Miejsce produkcji
                        </label>
                        <input
                          type="text"
                          placeholder="np. Niemcy, Japonia"
                          value={newFactoryLocation}
                          onChange={(e) => setNewFactoryLocation(e.target.value)}
                          className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg focus:outline-hidden focus:ring-1 focus:ring-amber-700 focus:border-amber-700 text-xs"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      <div>
                        <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                          Pojemność silnika
                        </label>
                        <input
                          type="text"
                          placeholder="np. 1968 cm³"
                          value={newEngineCapacity}
                          onChange={(e) => setNewEngineCapacity(e.target.value)}
                          className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg focus:outline-hidden focus:ring-1 focus:ring-amber-700 focus:border-amber-700 text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                          Moc (KM)
                        </label>
                        <input
                          type="text"
                          placeholder="np. 150 KM"
                          value={newPowerHp}
                          onChange={(e) => setNewPowerHp(e.target.value)}
                          className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg focus:outline-hidden focus:ring-1 focus:ring-amber-700 focus:border-amber-700 text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                          Rodzaj paliwa
                        </label>
                        <input
                          type="text"
                          placeholder="np. Diesel, Benzyna"
                          value={newFuelType}
                          onChange={(e) => setNewFuelType(e.target.value)}
                          className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg focus:outline-hidden focus:ring-1 focus:ring-amber-700 focus:border-amber-700 text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                          Wersja wyposażenia
                        </label>
                        <input
                          type="text"
                          placeholder="np. Highline"
                          value={newEquipmentVersion}
                          onChange={(e) => setNewEquipmentVersion(e.target.value)}
                          className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg focus:outline-hidden focus:ring-1 focus:ring-amber-700 focus:border-amber-700 text-xs"
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Owner and phone */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                    Imię i Nazwisko właściciela *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="np. Jan Kowalski"
                    value={newOwner}
                    onChange={(e) => setNewOwner(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-amber-700 focus:border-amber-700 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                    Telefon kontaktowy *
                  </label>
                  <input
                    type="tel"
                    required
                    placeholder="np. 501202303"
                    value={newPhone}
                    onChange={(e) => handlePhoneChange(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-amber-700 focus:border-amber-700 text-sm font-mono"
                  />
                </div>
              </div>

              {/* LIVE BLACKLIST ALARM WARNING */}
              {isPhoneBlacklisted && (
                <div className="p-4 bg-red-950 border border-red-800 rounded-xl flex gap-3 text-red-200 animate-pulse">
                  <ShieldAlert className="w-6 h-6 text-red-400 shrink-0 mt-0.5" />
                  <div className="text-xs space-y-1">
                    <p className="font-extrabold text-red-300 text-sm">⚠️ UWAGA: TEN TELEFON JEST NA CZARNEJ LIŚCIE!</p>
                    <p className="font-medium text-red-400">{blacklistWarning}</p>
                  </div>
                </div>
              )}

              {/* Action Buttons */}
              <div className="flex gap-3 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => {
                    setIsAddVehicleOpen(false);
                    setEditingVehicleId(null);
                    setNewVin('');
                    setNewBrand('');
                    setNewModel('');
                    setNewYear(2015);
                    setNewEngine('');
                    setNewEngineDesignation('');
                    setNewPlate('');
                    setNewOwner('');
                    setNewPhone('');
                    setSuggestedModels([]);
                    setIsPhoneBlacklisted(false);
                    setBlacklistWarning('');
                    setVinError('');
                    setNewEngineCapacity('');
                  }}
                  className="flex-1 px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded-lg text-sm transition-colors cursor-pointer"
                >
                  Anuluj
                </button>
                <button
                  type="submit"
                  disabled={isExpired || !!vinError || (newVin.length > 0 && newVin.length !== 17)}
                  className={`flex-1 px-4 py-2 text-white font-semibold rounded-lg text-sm transition-colors shadow-sm ${isExpired ? 'bg-slate-300 text-slate-500 cursor-not-allowed opacity-60' : 'bg-amber-700 hover:bg-amber-600 disabled:bg-slate-300 cursor-pointer'}`}
                >
                  {isExpired ? "Wersja Wygasła" : (editingVehicleId ? "Zapisz Zmiany" : "Zarejestruj Pojazd")}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: ADD NEW OR EDIT REPAIR FOR CURRENT VEHICLE */}
      {isAddRepairOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="bg-white rounded-2xl w-full max-w-2xl overflow-hidden shadow-2xl border border-slate-100 flex flex-col max-h-[90vh]">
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
                    {editingRepairId ? 'Edytuj kartę naprawy' : 'Nowa karta naprawy'}
                  </h3>
                  <p className="text-xs font-semibold text-slate-500">
                    {setupData?.companyName || 'Warsztat'} &bull; {selectedVehicle?.brand} {selectedVehicle?.model} ({selectedVehicle?.licensePlate})
                  </p>
                </div>
              </div>
              <button
                onClick={closeRepairModal}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg hover:bg-slate-200/50 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Sub-tabs Header: Przyjęcie / Wydanie */}
            <div className="flex border-b border-slate-200 bg-slate-100/90 px-6 pt-2.5 gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setModalSubTab('przyjecie')}
                className={`px-4 py-2.5 font-black text-xs rounded-t-xl transition-all flex items-center gap-2 cursor-pointer border-t border-x ${
                  modalSubTab === 'przyjecie'
                    ? 'bg-white text-amber-700 border-slate-200 -mb-px shadow-xs'
                    : 'bg-slate-200/60 text-slate-600 border-transparent hover:text-slate-900 hover:bg-slate-200'
                }`}
              >
                <FileText className="w-4 h-4 text-amber-600" />
                <span>Przyjęcie</span>
              </button>

              <button
                type="button"
                onClick={() => setModalSubTab('wydanie')}
                className={`px-4 py-2.5 font-black text-xs rounded-t-xl transition-all flex items-center gap-2 cursor-pointer border-t border-x ${
                  modalSubTab === 'wydanie'
                    ? 'bg-white text-emerald-700 border-slate-200 -mb-px shadow-xs'
                    : 'bg-slate-200/60 text-slate-600 border-transparent hover:text-slate-900 hover:bg-slate-200'
                }`}
              >
                <CheckCircle className="w-4 h-4 text-emerald-600" />
                <span>Wydanie</span>
              </button>
            </div>

            {/* Form */}
            <form onSubmit={handleRepairSubmit} className="p-6 overflow-y-auto space-y-4 text-left">
              {modalSubTab === 'przyjecie' ? (
                <div className="space-y-4 animate-fade-in">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                      Co (Tytuł zlecenia / Główna usterka) *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="np. Wymiana klocków hamulcowych przód"
                      value={repairTitle}
                      onChange={(e) => setRepairTitle(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-amber-700 focus:border-amber-700 text-sm font-semibold text-slate-800"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                      Data i godzina zlecenia *
                    </label>
                    <input
                      type="datetime-local"
                      required
                      value={repairDate}
                      onChange={(e) => setRepairDate(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-amber-700 focus:border-amber-700 text-sm font-semibold text-slate-800"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                      Treść (Opis problemu / Szczegóły zgłoszenia)
                    </label>
                    <textarea
                      rows={4}
                      placeholder="Wpisz opis usterki, zakres planowanych prac lub zgłoszenie klienta..."
                      value={repairDescription}
                      onChange={(e) => setRepairDescription(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-amber-700 focus:border-amber-700 text-sm text-slate-800"
                    />
                  </div>

                  {/* Szacowane koszty naprawy (widełki PLN) */}
                  <div className="grid grid-cols-2 gap-3 p-3.5 bg-amber-50/70 border border-amber-200/80 rounded-xl">
                    <div className="col-span-2">
                      <label className="block text-xs font-bold text-amber-900 uppercase tracking-wider mb-0.5">
                        Szacowane koszty naprawy (widełki PLN - opcjonalnie)
                      </label>
                      <p className="text-[11px] text-amber-700 font-medium">
                        Szacunkowy koszt naprawy podawany klientowi przy przyjęciu pojazdu. Jeśli podany, pojawi się na protokole wydruku zgłoszenia.
                      </p>
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Kwota od (Min zł)
                      </label>
                      <input
                        type="number"
                        min="0"
                        step="10"
                        placeholder="np. 200"
                        value={estimatedCostMin}
                        onChange={(e) => setEstimatedCostMin(e.target.value === '' ? '' : Number(e.target.value))}
                        className="w-full px-3 py-1.5 border border-amber-200 rounded-lg bg-white focus:outline-hidden focus:ring-2 focus:ring-amber-700 text-sm font-bold text-slate-800"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Kwota do (Max zł)
                      </label>
                      <input
                        type="number"
                        min="0"
                        step="10"
                        placeholder="np. 500"
                        value={estimatedCostMax}
                        onChange={(e) => setEstimatedCostMax(e.target.value === '' ? '' : Number(e.target.value))}
                        className="w-full px-3 py-1.5 border border-amber-200 rounded-lg bg-white focus:outline-hidden focus:ring-2 focus:ring-amber-700 text-sm font-bold text-slate-800"
                      />
                    </div>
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
                        Wykonane czynności
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          const template = `1. Wykonano diagnostykę i sprawdzono układ.\n2. Przeprowadzono wymianę i montaż wymaganych części.\n3. Wykonano testy sprawnościowe i jazdę próbną.\n4. Pojazd sprawny i gotowy do odbioru.`;
                          setRepairCompletedDetails(prev => prev ? `${prev}\n\n${template}` : template);
                        }}
                        className="text-[11px] font-extrabold text-amber-700 hover:text-amber-800 hover:underline flex items-center gap-1 cursor-pointer"
                      >
                        + Wstaw szablon wykonanych prac
                      </button>
                    </div>
                    <textarea
                      rows={5}
                      placeholder="Wpisz pełny opis wykonanych czynności, wymienionych podzespołów oraz zalecenia dla klienta..."
                      value={repairCompletedDetails}
                      onChange={(e) => setRepairCompletedDetails(e.target.value)}
                      className="w-full px-3.5 py-3 border border-slate-200 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-emerald-600 focus:border-emerald-600 text-sm font-semibold text-slate-800 leading-relaxed placeholder-slate-400 bg-slate-50/50"
                    />
                  </div>

                  {/* KOSZTY ZLECENIA / REPAIR COSTS */}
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
                          value={laborCost === 0 ? '' : laborCost}
                          onChange={(e) => {
                            const val = parseFloat(e.target.value) || 0;
                            setLaborCost(val);
                            const partsTotal = repairParts.reduce((acc, p) => acc + (p.price * p.quantity), 0);
                            setTotalCost(val + partsTotal);
                          }}
                          className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm font-mono font-bold text-slate-800 bg-white focus:ring-2 focus:ring-amber-600"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                          Koszt części z listy (zł)
                        </label>
                        <div className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm font-mono font-bold text-slate-600 bg-slate-100 flex items-center justify-between">
                          <span>{formatCurrency(repairParts.reduce((acc, p) => acc + (p.price * p.quantity), 0))}</span>
                          <span className="text-[10px] text-slate-500 font-sans font-medium">({repairParts.length} pozycji)</span>
                        </div>
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1 flex items-center justify-between">
                        <span>ŁĄCZNY KOSZT CAŁKOWITY (zł) *</span>
                        <span className="text-[10px] text-slate-500 font-normal">Auto-suma lub wpisz własną kwotę</span>
                      </label>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        placeholder="0.00"
                        value={totalCost === 0 ? '' : totalCost}
                        onChange={(e) => {
                          const val = parseFloat(e.target.value) || 0;
                          setTotalCost(val);
                        }}
                        className="w-full px-3 py-2.5 border border-emerald-300 rounded-xl text-sm font-mono font-black text-emerald-800 bg-emerald-50/50 focus:outline-hidden focus:ring-2 focus:ring-emerald-600"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Action Buttons */}
              <div className="flex gap-3 pt-4 border-t border-slate-100 shrink-0">
                <button
                  type="button"
                  onClick={closeRepairModal}
                  className="flex-1 px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded-lg text-sm transition-colors cursor-pointer"
                >
                  Anuluj
                </button>
                <button
                  type="submit"
                  disabled={isExpired}
                  className={`flex-1 px-4 py-2 text-white font-semibold rounded-lg text-sm transition-colors shadow-sm ${isExpired ? 'bg-slate-300 text-slate-500 cursor-not-allowed opacity-60' : 'bg-amber-700 hover:bg-amber-600 cursor-pointer'}`}
                >
                  {isExpired ? "Wersja Wygasła" : (editingRepairId ? "Zapisz zmiany" : "Dodaj kartę naprawy")}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      </div>

      {/* 4. REAL PRINT LAYOUT FOR BROWSER (Hidden on screen, visible during printing) */}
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

            {/* Vehicle, Customer & Service Info */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '20px', borderBottom: '1px solid #ccc', paddingBottom: '20px', marginBottom: '25px', fontSize: '12px' }}>
              <div>
                <h4 style={{ textTransform: 'uppercase', fontSize: '10px', color: '#888', margin: '0 0 8px 0', letterSpacing: '0.5px', fontWeight: 'bold' }}>
                  Dane Pojazdu
                </h4>
                <p style={{ fontSize: '14px', fontWeight: 'bold', margin: '0 0 8px 0' }}>
                  {selectedVehicle?.brand} {selectedVehicle?.model}
                </p>
                <p style={{ margin: '4px 0' }}><strong>Nr rejestracyjny:</strong> {selectedVehicle?.licensePlate}</p>
                <p style={{ margin: '4px 0' }}><strong>VIN:</strong> <span style={{ fontFamily: 'monospace' }}>{selectedVehicle?.vin}</span></p>
                <p style={{ margin: '4px 0' }}><strong>Rok produkcji:</strong> {selectedVehicle?.year}</p>
                {selectedVehicle?.engine && <p style={{ margin: '4px 0' }}><strong>Silnik:</strong> {selectedVehicle?.engine}</p>}
              </div>
              <div>
                <h4 style={{ textTransform: 'uppercase', fontSize: '10px', color: '#888', margin: '0 0 8px 0', letterSpacing: '0.5px', fontWeight: 'bold' }}>
                  Dane Klienta
                </h4>
                <p style={{ fontSize: '14px', fontWeight: 'bold', margin: '0 0 8px 0' }}>
                  {selectedVehicle?.ownerName}
                </p>
                <p style={{ margin: '4px 0' }}><strong>Telefon:</strong> {formatPhoneNumber(selectedVehicle?.ownerPhone || '')}</p>
                <p style={{ margin: '4px 0' }}><strong>Status zlecenia:</strong> <strong>{printRepair.status}</strong></p>
              </div>
              <div>
                <h4 style={{ textTransform: 'uppercase', fontSize: '10px', color: '#888', margin: '0 0 8px 0', letterSpacing: '0.5px', fontWeight: 'bold' }}>
                  Serwis / Wykonawca
                </h4>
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
                <p style={{ fontSize: '14px', fontWeight: 'bold', margin: '0 0 4px 0', color: '#0f172a' }}>
                  {setupData?.companyName || 'MOTO-KARTOTEKA'}
                </p>
                {setupData?.nip && <p style={{ margin: '3px 0', fontSize: '11px', color: '#334155' }}><strong>NIP:</strong> {setupData.nip}</p>}
                {setupData?.address && <p style={{ margin: '3px 0', fontSize: '11px', color: '#334155' }}><strong>Adres:</strong> {setupData.address}</p>}
                {setupData?.companyPhone && <p style={{ margin: '3px 0', fontSize: '11px', color: '#334155' }}><strong>Telefon:</strong> {setupData.companyPhone}</p>}
                {(setupData?.companyEmail || setupData?.reqEmail) && <p style={{ margin: '3px 0', fontSize: '11px', color: '#334155' }}><strong>E-mail:</strong> {setupData.companyEmail || setupData.reqEmail}</p>}
              </div>
            </div>

            {/* Title & Description */}
            <div style={{ marginBottom: '25px' }}>
              <h4 style={{ textTransform: 'uppercase', fontSize: '10px', color: '#888', borderBottom: '1px solid #eee', paddingBottom: '4px', margin: '0 0 10px 0', letterSpacing: '0.5px', fontWeight: 'bold' }}>
                {printRepairTab === 'zgloszenie' ? 'Zgłoszenie Klienta' : 'Zostało Wykonane'}
              </h4>
              <p style={{ fontSize: '14px', fontWeight: 'bold', margin: '0 0 8px 0' }}>
                {printRepair.title}
              </p>
              <p style={{ fontSize: '12px', color: '#333', lineHeight: '1.6', whiteSpace: 'pre-line', padding: '12px', backgroundColor: '#f9f9f9', border: '1px solid #ddd', borderRadius: '6px', margin: 0 }}>
                {printRepairTab === 'zgloszenie' 
                  ? (printRepair.description || 'Brak opisu zgłoszenia klienta.') 
                  : (printRepair.completedDetails || 'Brak opisu wykonanych prac. Zlecenie w trakcie realizacji.')}
              </p>
              {printRepairTab === 'wykonane' && printRepair.diagnosticsFileName && (
                <>
                  <p style={{ fontSize: '11px', color: '#4b5563', marginTop: '8px', fontStyle: 'italic', display: 'flex', alignItems: 'center', gap: '4px' }}>
                    <span>📎</span> <strong>Załączony plik diagnostyczny:</strong> {printRepair.diagnosticsFileName}
                  </p>
                  {printRepair.diagnosticsFileContent && renderDiagnosticsContent(printRepair.diagnosticsFileName, printRepair.diagnosticsFileContent, true)}
                </>
              )}
            </div>

            {printRepairTab === 'zgloszenie' ? (
              (printRepair.estimatedCostMin !== undefined || printRepair.estimatedCostMax !== undefined) ? (
                <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '30px' }}>
                  <div style={{ width: '280px', fontSize: '12px', backgroundColor: '#fffdf5', padding: '12px 15px', border: '1px solid #faebcc', borderRadius: '6px' }}>
                    <div style={{ fontWeight: 'bold', color: '#8a6d3b', marginBottom: '4px', textTransform: 'uppercase', fontSize: '10px', letterSpacing: '0.5px' }}>
                      Szacowane koszty naprawy:
                    </div>
                    <div style={{ fontSize: '14px', fontWeight: 'bold', fontFamily: 'monospace', color: '#b45309' }}>
                      {printRepair.estimatedCostMin !== undefined && printRepair.estimatedCostMax !== undefined ? (
                        printRepair.estimatedCostMin === printRepair.estimatedCostMax 
                          ? formatCurrency(printRepair.estimatedCostMin)
                          : `${formatCurrency(printRepair.estimatedCostMin)} - ${formatCurrency(printRepair.estimatedCostMax)}`
                      ) : printRepair.estimatedCostMin !== undefined ? (
                        `Od ${formatCurrency(printRepair.estimatedCostMin)}`
                      ) : (
                        `Do ${formatCurrency(printRepair.estimatedCostMax!)}`
                      )}
                    </div>
                  </div>
                </div>
              ) : null
            ) : (
              <>
                {/* Parts Used */}
                {printRepair.partsUsed && printRepair.partsUsed.length > 0 && (
                  <div style={{ marginBottom: '25px' }}>
                    <h4 style={{ textTransform: 'uppercase', fontSize: '10px', color: '#888', borderBottom: '1px solid #eee', paddingBottom: '4px', margin: '0 0 10px 0', letterSpacing: '0.5px', fontWeight: 'bold' }}>
                      Użyte Części i Materiały
                    </h4>
                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px', textAlign: 'left' }}>
                      <thead>
                        <tr style={{ borderBottom: '1px solid #ddd', color: '#666', fontWeight: 'bold' }}>
                          <th style={{ padding: '8px 0' }}>Nazwa części</th>
                          <th style={{ padding: '8px 0' }}>Kod części</th>
                          <th style={{ padding: '8px 0', textAlign: 'right' }}>Ilość</th>
                          {!hideUnitPrice && <th style={{ padding: '8px 0', textAlign: 'right' }}>Cena jedn.</th>}
                          {!hideUnitPrice && <th style={{ padding: '8px 0', textAlign: 'right' }}>Razem</th>}
                        </tr>
                      </thead>
                      <tbody>
                        {printRepair.partsUsed.map((part, index) => (
                          <tr key={index} style={{ borderBottom: '1px solid #eee' }}>
                            <td style={{ padding: '8px 0', fontWeight: 'bold' }}>{part.name}</td>
                            <td style={{ padding: '8px 0', fontFamily: 'monospace', fontSize: '10px' }}>{part.code}</td>
                            <td style={{ padding: '8px 0', textAlign: 'right' }}>{part.quantity} szt.</td>
                            {!hideUnitPrice && <td style={{ padding: '8px 0', textAlign: 'right', fontFamily: 'monospace' }}>{formatCurrency(part.price)}</td>}
                            {!hideUnitPrice && <td style={{ padding: '8px 0', textAlign: 'right', fontFamily: 'monospace', fontWeight: 'bold' }}>{formatCurrency(part.price * part.quantity)}</td>}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                {/* Financial Summary */}
                <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '40px' }}>
                  <div style={{ width: '250px', fontSize: '12px', backgroundColor: '#f9f9f9', padding: '15px', border: '1px solid #ddd', borderRadius: '6px' }}>
                    {printRepair.laborCost > 0 && (
                      <div style={{ display: 'flex', justifyContent: 'space-between', margin: '4px 0' }}>
                        <span style={{ color: '#666' }}>Koszty robocizny:</span>
                        <span style={{ fontFamily: 'monospace', fontWeight: 'bold' }}>{formatCurrency(printRepair.laborCost)}</span>
                      </div>
                    )}
                    {!hideUnitPrice && (
                      <div style={{ display: 'flex', justifyContent: 'space-between', margin: '4px 0' }}>
                        <span style={{ color: '#666' }}>Koszty części:</span>
                        <span style={{ fontFamily: 'monospace', fontWeight: 'bold' }}>{formatCurrency(printRepair.partsCost)}</span>
                      </div>
                    )}
                    <div style={{ display: 'flex', justifyContent: 'space-between', margin: '8px 0 0 0', paddingTop: '8px', borderTop: '1px solid #ccc', fontSize: '14px', fontWeight: 'bold' }}>
                      <span>ŁĄCZNY KOSZT:</span>
                      <span style={{ fontFamily: 'monospace', color: '#15803d' }}>{formatCurrency(printRepair.cost)}</span>
                    </div>
                  </div>
                </div>
              </>
            )}

            {/* Signatures */}
            <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '60px', borderTop: '1px dashed #ccc', paddingTop: '30px', fontSize: '12px', color: '#666' }}>
              <div style={{ width: '200px', textAlign: 'center' }}>
                <div style={{ borderBottom: '1px solid #aaa', height: '30px', marginBottom: '8px' }} />
                Podpis Klienta
              </div>
              <div style={{ width: '200px', textAlign: 'center' }}>
                <div style={{ borderBottom: '1px solid #aaa', height: '30px', marginBottom: '8px' }} />
                Podpis Serwisanta
              </div>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* 5. PRINT PREVIEW MODAL (ON-SCREEN DIALOG) */}
      {printRepair && (
        <div className="fixed inset-0 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-fade-in no-print">
          <div className="bg-slate-900 border-2 border-slate-800 rounded-2xl max-w-3xl w-full max-h-[90vh] flex flex-col shadow-2xl">
            {/* Modal Header */}
            <div className="p-5 border-b border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Printer className="w-5 h-5 text-amber-500" />
                <h3 className="font-black text-white text-base font-sans">Podgląd Wydruku Dokumentu</h3>
              </div>
              
              {/* Checkbox "Ukryj ceny jednostkowe" directly in the header! */}
              <div className="flex items-center gap-2 bg-slate-950 px-3 py-1.5 rounded-lg border border-slate-800 text-xs text-slate-300 ml-auto mr-4">
                <input
                  id="checkbox-hide-unit-price-preview"
                  type="checkbox"
                  checked={hideUnitPrice}
                  onChange={(e) => handleHideUnitPriceChange(e.target.checked)}
                  className="w-4 h-4 rounded border-slate-700 text-amber-600 focus:ring-amber-500 bg-slate-900 cursor-pointer"
                />
                <label htmlFor="checkbox-hide-unit-price-preview" className="cursor-pointer font-semibold select-none">
                  Ukryj ceny jedn.
                </label>
              </div>

              <button
                onClick={() => setPrintRepair(null)}
                className="p-1.5 hover:bg-slate-800 text-slate-400 hover:text-white rounded-lg transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Sub-Tabs Navigation (Przyjęcie vs Wydanie) */}
            <div className="flex border-b border-slate-800 bg-slate-950 px-5 pt-3 gap-3">
              <button
                type="button"
                onClick={() => setPrintRepairTab('zgloszenie')}
                className={`flex-1 py-2.5 px-4 font-extrabold text-xs sm:text-sm rounded-t-xl transition-all border-t border-x flex items-center justify-center gap-2 cursor-pointer ${
                  printRepairTab === 'zgloszenie'
                    ? 'bg-slate-900 text-amber-400 border-amber-500/80 shadow-md ring-1 ring-amber-500/20'
                    : 'bg-slate-950 text-slate-400 border-slate-800/80 hover:text-slate-200 hover:bg-slate-900/50'
                }`}
              >
                <FileText className={`w-4 h-4 ${printRepairTab === 'zgloszenie' ? 'text-amber-400' : 'text-slate-500'}`} />
                <span>1. PRZYJĘCIE POJAZDU</span>
              </button>
              
              <button
                type="button"
                onClick={() => setPrintRepairTab('wykonane')}
                className={`flex-1 py-2.5 px-4 font-extrabold text-xs sm:text-sm rounded-t-xl transition-all border-t border-x flex items-center justify-center gap-2 cursor-pointer ${
                  printRepairTab === 'wykonane'
                    ? 'bg-slate-900 text-emerald-400 border-emerald-500/80 shadow-md ring-1 ring-emerald-500/20'
                    : 'bg-slate-950 text-slate-400 border-slate-800/80 hover:text-slate-200 hover:bg-slate-900/50'
                }`}
              >
                <CheckCircle className={`w-4 h-4 ${printRepairTab === 'wykonane' ? 'text-emerald-400' : 'text-slate-500'}`} />
                <span>2. WYDANIE POJAZDU</span>
              </button>
            </div>

            {/* Modal Body (Scrollable preview) */}
            <div className="p-6 overflow-y-auto bg-slate-950/50 flex-1 flex justify-center">
              {/* Paper replica */}
              <div className="bg-white text-black p-8 sm:p-10 rounded-xl shadow-xl w-full max-w-2xl font-sans min-h-[29.7cm] flex flex-col justify-between">
                <div className="space-y-8">
                  {/* Workshop brand */}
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

                  {/* Vehicle, Owner and Service Details side-by-side */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 text-xs border-b border-slate-200 pb-5">
                    <div className="space-y-2">
                      <h4 className="font-extrabold uppercase tracking-wide text-slate-500 text-[10px]">Dane Pojazdu</h4>
                      <p className="text-sm font-black text-slate-900">{selectedVehicle?.brand} {selectedVehicle?.model}</p>
                      <div className="space-y-1 font-medium text-slate-700">
                        <p><span className="font-bold text-slate-900">Nr rejestracyjny:</span> {selectedVehicle?.licensePlate}</p>
                        <p><span className="font-bold text-slate-900">VIN:</span> <span className="font-mono">{selectedVehicle?.vin}</span></p>
                        <p><span className="font-bold text-slate-900">Rok produkcji:</span> {selectedVehicle?.year}</p>
                        {selectedVehicle?.engine && <p><span className="font-bold text-slate-900">Silnik:</span> {selectedVehicle?.engine}</p>}
                      </div>
                    </div>
                    <div className="space-y-2">
                      <h4 className="font-extrabold uppercase tracking-wide text-slate-500 text-[10px]">Dane Klienta</h4>
                      <p className="text-sm font-black text-slate-900">{selectedVehicle?.ownerName}</p>
                      <div className="space-y-1 font-medium text-slate-700">
                        <p><span className="font-bold text-slate-900">Telefon:</span> {formatPhoneNumber(selectedVehicle?.ownerPhone || '')}</p>
                        <p><span className="font-bold text-slate-900">Status zlecenia:</span> <span className="font-bold text-amber-700">{printRepair.status}</span></p>
                      </div>
                    </div>
                    <div className="space-y-2">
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
                      <div className="space-y-1 font-medium text-slate-700">
                        {setupData?.nip && <p><span className="font-bold text-slate-900">NIP:</span> {setupData.nip}</p>}
                        {setupData?.address && <p><span className="font-bold text-slate-900">Adres:</span> {setupData.address}</p>}
                        {setupData?.companyPhone && <p><span className="font-bold text-slate-900">Telefon:</span> {setupData.companyPhone}</p>}
                        {(setupData?.companyEmail || setupData?.reqEmail) && <p><span className="font-bold text-slate-900">E-mail:</span> {setupData.companyEmail || setupData.reqEmail}</p>}
                      </div>
                    </div>
                  </div>

                  {/* Repair Description */}
                  <div className="space-y-3">
                    <h4 className="font-extrabold uppercase tracking-wide text-slate-500 text-[10px] border-b border-slate-100 pb-1">
                      {printRepairTab === 'zgloszenie' ? 'Zgłoszenie Klienta' : 'Zostało Wykonane'}
                    </h4>
                    <p className="text-base font-extrabold text-slate-900">{printRepair.title}</p>
                    <p className="text-xs text-slate-700 leading-relaxed font-medium whitespace-pre-line bg-slate-50 p-4 rounded-lg border border-slate-150">
                      {printRepairTab === 'zgloszenie' 
                        ? (printRepair.description || 'Brak opisu zgłoszenia klienta.') 
                        : (printRepair.completedDetails || 'Brak opisu wykonanych prac. Zlecenie w trakcie realizacji.')}
                    </p>
                    {printRepairTab === 'wykonane' && printRepair.diagnosticsFileName && (
                      <>
                        <p className="text-[11px] text-slate-500 font-medium italic flex items-center gap-1 mt-2 bg-slate-50 border border-slate-150 rounded-lg p-2.5">
                          <span>📎</span> <strong>Załączony plik diagnostyczny:</strong> {printRepair.diagnosticsFileName}
                        </p>
                        {printRepair.diagnosticsFileContent && renderDiagnosticsContent(printRepair.diagnosticsFileName, printRepair.diagnosticsFileContent, false)}
                      </>
                    )}
                  </div>

                  {printRepairTab === 'zgloszenie' ? (
                    (printRepair.estimatedCostMin !== undefined || printRepair.estimatedCostMax !== undefined) ? (
                      <div className="bg-amber-50 p-4 rounded-xl border border-amber-200 flex justify-between items-center text-xs ml-auto max-w-sm">
                        <div className="space-y-1 font-bold text-amber-800 uppercase tracking-wider text-[10px]">
                          Szacowane koszty naprawy:
                        </div>
                        <div className="text-sm text-amber-700 font-black font-mono">
                          {printRepair.estimatedCostMin !== undefined && printRepair.estimatedCostMax !== undefined ? (
                            printRepair.estimatedCostMin === printRepair.estimatedCostMax 
                              ? formatCurrency(printRepair.estimatedCostMin)
                              : `${formatCurrency(printRepair.estimatedCostMin)} - ${formatCurrency(printRepair.estimatedCostMax)}`
                          ) : printRepair.estimatedCostMin !== undefined ? (
                            `Od ${formatCurrency(printRepair.estimatedCostMin)}`
                          ) : (
                            `Do ${formatCurrency(printRepair.estimatedCostMax!)}`
                          )}
                        </div>
                      </div>
                    ) : null
                  ) : (
                    <>
                      {/* Parts used table */}
                      {printRepair.partsUsed && printRepair.partsUsed.length > 0 && (
                        <div className="space-y-3">
                          <h4 className="font-extrabold uppercase tracking-wide text-slate-500 text-[10px] border-b border-slate-100 pb-1">Użyte Części i Materiały</h4>
                          <table className="w-full text-left text-xs">
                            <thead>
                              <tr className="border-b border-slate-200 text-slate-500 font-bold">
                                <th className="py-2">Nazwa części</th>
                                <th className="py-2">Kod części</th>
                                <th className="py-2 text-right">Ilość</th>
                                {!hideUnitPrice && <th className="py-2 text-right">Cena jedn.</th>}
                                {!hideUnitPrice && <th className="py-2 text-right">Razem</th>}
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                              {printRepair.partsUsed.map((part, index) => (
                                <tr key={index}>
                                  <td className="py-2 text-slate-900 font-bold">{part.name}</td>
                                  <td className="py-2 font-mono text-[10px]">{part.code}</td>
                                  <td className="py-2 text-right">{part.quantity} szt.</td>
                                  {!hideUnitPrice && <td className="py-2 text-right font-mono">{formatCurrency(part.price)}</td>}
                                  {!hideUnitPrice && <td className="py-2 text-right font-mono text-slate-900 font-bold">{formatCurrency(part.price * part.quantity)}</td>}
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}

                      {/* Financial Summary */}
                      <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 flex justify-between items-center text-xs ml-auto max-w-sm">
                        <div className="space-y-1 font-bold text-slate-500">
                          {printRepair.laborCost > 0 && <p>Koszty robocizny:</p>}
                          {!hideUnitPrice && <p>Koszty części:</p>}
                          <p className="text-sm text-slate-900 font-extrabold">ŁĄCZNY KOSZT:</p>
                        </div>
                        <div className="space-y-1 text-right font-mono font-bold text-slate-800">
                          {printRepair.laborCost > 0 && <p>{formatCurrency(printRepair.laborCost)}</p>}
                          {!hideUnitPrice && <p>{formatCurrency(printRepair.partsCost)}</p>}
                          <p className="text-sm text-emerald-700 font-black">{formatCurrency(printRepair.cost)}</p>
                        </div>
                      </div>
                    </>
                  )}
                </div>

                {/* Signatures section (bottom) */}
                <div className="grid grid-cols-2 gap-12 pt-16 border-t border-dashed border-slate-300 mt-12 text-center text-xs text-slate-500 font-medium">
                  <div>
                    <div className="border-b border-slate-300 h-10 w-44 mx-auto" />
                    <p className="mt-2">Podpis Klienta</p>
                  </div>
                  <div>
                    <div className="border-b border-slate-300 h-10 w-44 mx-auto" />
                    <p className="mt-2">Podpis Serwisanta</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Modal Footer (Actions) */}
            <div className="p-5 border-t border-slate-800 flex flex-col md:flex-row items-center justify-between gap-4 bg-slate-900">
              <div className="flex items-start gap-2 max-w-md text-[11px] text-slate-400 text-left">
                <AlertCircle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                <p className="leading-normal font-medium">
                  <strong>Wskazówka:</strong> Jeśli okno drukowania nie otwiera się wewnątrz ramki, kliknij ikonę <strong>Otwórz w nowej karcie</strong> w prawym górnym rogu panelu AI Studio, a następnie spróbuj ponownie.
                </p>
              </div>
              <div className="flex items-center gap-3 w-full md:w-auto justify-end shrink-0">
                <button
                  onClick={() => setPrintRepair(null)}
                  className="px-5 py-2.5 bg-slate-950 hover:bg-slate-800 border-2 border-slate-850 text-xs text-slate-300 font-bold rounded-xl transition-colors cursor-pointer"
                >
                  Zamknij
                </button>
                <button
                  onClick={handlePrint}
                  className={`px-5 py-2.5 text-white font-bold border rounded-xl text-xs transition-colors cursor-pointer flex items-center gap-1.5 shadow-sm ${
                    printRepairTab === 'zgloszenie'
                      ? 'bg-amber-700 hover:bg-amber-600 border-amber-800'
                      : 'bg-emerald-700 hover:bg-emerald-600 border-emerald-800'
                  }`}
                >
                  <Printer className="w-4 h-4" />
                  Drukuj ({printRepairTab === 'zgloszenie' ? 'Protokół Przyjęcia' : 'Protokół Wydania'})
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 6. CUSTOM CONFIRMATION MODAL */}
      {deleteTarget && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in no-print">
          <div className="bg-slate-900 border-2 border-slate-800 rounded-2xl max-w-md w-full p-6 space-y-6 shadow-2xl">
            <div className="flex items-start gap-3">
              <div className="p-3 bg-red-950 text-red-500 rounded-xl border border-red-900 shrink-0">
                <ShieldAlert className="w-6 h-6 stroke-[2.5]" />
              </div>
              <div className="space-y-1.5">
                <h3 className="text-base font-black text-white font-sans tracking-tight">
                  Czy jesteś pewny?
                </h3>
                <p className="text-xs text-slate-300 leading-relaxed font-semibold">
                  Czy na pewno chcesz usunąć {deleteTarget.type === 'vehicle' ? 'pojazd wraz z CAŁĄ historią napraw' : 'kartę naprawy'}?
                </p>
                <div className="p-2.5 bg-slate-950 rounded-lg border border-slate-850">
                  <span className="font-mono text-xs text-slate-200 block font-bold break-all">
                    {deleteTarget.name}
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
                className="px-4 py-2 bg-slate-950 hover:bg-slate-800 border-2 border-slate-850 text-xs text-slate-300 font-bold rounded-xl transition-colors cursor-pointer"
              >
                Anuluj
              </button>
              <button
                onClick={() => {
                  if (!isExpired) {
                    if (deleteTarget.type === 'vehicle') {
                      onDeleteVehicle(deleteTarget.id);
                      setSelectedVehicleId('');
                    } else {
                      onDeleteRepair(deleteTarget.id);
                    }
                  }
                  setDeleteTarget(null);
                }}
                disabled={isExpired}
                className={`px-4 py-2 border-2 text-xs font-black rounded-xl transition-colors ${isExpired ? 'bg-slate-800 border-slate-700 text-slate-500 cursor-not-allowed opacity-60' : 'bg-red-600 hover:bg-red-500 border-red-800 cursor-pointer'}`}
              >
                {isExpired ? "Wersja Wygasła" : "Tak, usuń całkowicie"}
              </button>
            </div>
          </div>
        </div>
      )}

    </>
  );
}
