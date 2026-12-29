/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface Vehicle {
  id: string;
  vin: string;
  brand: string;
  model: string;
  year: number;
  engine: string;
  licensePlate: string;
  mileage?: number;
  engineDesignation?: string;
  ownerName: string;
  ownerPhone: string;
  bodyType?: string;
  driveType?: string;
  transmission?: string;
  factoryLocation?: string;
  equipmentVersion?: string;
  fuelType?: string;
  powerHp?: string;
  engineCapacity?: string;
  createdAt?: string;
}

export type RepairStatus = 'Oczekuje' | 'W trakcie' | 'Zakończone' | 'Anulowane';

export interface PartUsed {
  partId: string;
  name: string;
  code: string;
  quantity: number;
  price: number;
}

export interface Repair {
  id: string;
  vehicleId: string;
  title: string;
  description: string;
  completedDetails?: string;
  status: RepairStatus;
  createdAt: string;
  completedAt?: string;
  cost: number; // labor cost + parts cost
  partsCost: number;
  laborCost: number;
  estimatedCostMin?: number;
  estimatedCostMax?: number;
  partsUsed: PartUsed[];
  diagnosticsFileName?: string;
  diagnosticsFileContent?: string; // base64 string
  clientName?: string;
  clientPhone?: string;
  shippingAddress?: string;
  repairNumber?: string;
}

export interface Part {
  id: string;
  name: string;
  code: string; // numer części
  quantity: number;
  price: number; // cena sprzedaży
  location: string; // lokalizacja w magazynie np. Regał A-12
  image?: string; // base64 string or placeholder URL
  additionalInfo?: string; // informacje dodatkowe / uwagi
  monitorStock?: boolean; // czy monitorować stan magazynowy (okienko z ptaszkiem)
  minQuantity?: number; // minimalny bezpieczny stan magazynowy (domyślnie 3)
}

export interface BlacklistEntry {
  id: string;
  phoneNumber: string;
  description: string;
  createdAt: string;
}

export interface CalendarEvent {
  id: string;
  title: string;
  description: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:MM
  clientName: string;
  clientPhone: string;
  vehicleInfo: string;
  licensePlate: string;
  status: 'Oczekuje' | 'W trakcie' | 'Zakończone' | 'Anulowane';
  createdAt: string;
  reminder1?: string;
  reminder2?: string;
  sendEmailReminder?: boolean;
}
