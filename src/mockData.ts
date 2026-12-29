/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Vehicle, Repair, Part, BlacklistEntry } from './types';

export const INITIAL_VEHICLES: Vehicle[] = [
  {
    id: 'v-1',
    vin: 'WVWZZZ3CZ8E123456',
    brand: 'Volkswagen',
    model: 'Passat B6',
    year: 2008,
    engine: '2.0 TDI (140 KM)',
    licensePlate: 'NE 45890',
    ownerName: 'Jan Kowalski',
    ownerPhone: '501202303',
    createdAt: '2026-06-01T10:00:00.000Z'
  },
  {
    id: 'v-2',
    vin: 'WAUZZZ8K9CA987654',
    brand: 'Audi',
    model: 'A4 B8 Avant',
    year: 2012,
    engine: '1.8 TFSI (170 KM)',
    licensePlate: 'GD 772XW',
    ownerName: 'Marek Nowak',
    ownerPhone: '602303404',
    createdAt: '2026-06-10T11:30:00.000Z'
  },
  {
    id: 'v-3',
    vin: 'WBAUX31040D555666',
    brand: 'BMW',
    model: 'X3 F25',
    year: 2014,
    engine: '2.0d (184 KM)',
    licensePlate: 'EL 991CC',
    ownerName: 'Tomasz Wiśniewski',
    ownerPhone: '730880990',
    createdAt: '2026-06-20T14:15:00.000Z'
  }
];

export const INITIAL_REPAIRS: Repair[] = [
  {
    id: 'r-1',
    repairNumber: '26601',
    vehicleId: 'v-1',
    title: 'Wymiana rozrządu, filtrów i oleju',
    description: 'Kompletny zestaw rozrządu z pompą wody (Ina). Filtry powietrza, kabinowy, paliwa i oleju (Mann). Olej Castrol Edge 5W30.',
    status: 'Zakończone',
    createdAt: '2026-06-10T08:00:00.000Z',
    completedAt: '2026-06-11T16:30:00.000Z',
    laborCost: 650,
    partsCost: 820,
    cost: 1470,
    partsUsed: [
      { partId: 'p-1', name: 'Zestaw rozrządu INA', code: '530 0550 10', quantity: 1, price: 450 },
      { partId: 'p-2', name: 'Filtr oleju Bosch', code: 'F 026 407 006', quantity: 1, price: 40 },
      { partId: 'p-3', name: 'Olej Castrol Edge 5W30 5L', code: 'CAS-5W30-5L', quantity: 1, price: 230 },
      { partId: 'p-4', name: 'Filtr powietrza Mann', code: 'C 35 154', quantity: 1, price: 100 }
    ]
  },
  {
    id: 'r-2',
    repairNumber: '26602',
    vehicleId: 'v-1',
    title: 'Wymiana klocków i tarcz przód',
    description: 'Klient skarżył się na bicie podczas hamowania. Tarcze mocno zużyte, klocki prawie do zera. Założono tarcze i klocki TRW.',
    status: 'Zakończone',
    createdAt: '2026-06-20T09:15:00.000Z',
    completedAt: '2026-06-20T14:00:00.000Z',
    laborCost: 250,
    partsCost: 580,
    cost: 830,
    partsUsed: [
      { partId: 'p-5', name: 'Tarcze hamulcowe TRW (para)', code: 'DF4464S', quantity: 1, price: 420 },
      { partId: 'p-6', name: 'Klocki hamulcowe TRW przód', code: 'GDB1550', quantity: 1, price: 160 }
    ]
  },
  {
    id: 'r-3',
    repairNumber: '26603',
    vehicleId: 'v-2',
    title: 'Diagnostyka wypadania zapłonu i wymiana świec',
    description: 'Silnik nierówno pracuje na biegu jałowym. Błąd wypadania zapłonu cylinder 2. Wymiana świec zapłonowych NGK i cewki na cylindrze 2.',
    status: 'W trakcie',
    createdAt: '2026-06-26T10:00:00.000Z',
    laborCost: 150,
    partsCost: 380,
    cost: 530,
    partsUsed: [
      { partId: 'p-7', name: 'Świece zapłonowe NGK (4 szt.)', code: 'PFR7S8EG', quantity: 1, price: 180 },
      { partId: 'p-8', name: 'Cewka zapłonowa Bosch', code: '0 221 604 115', quantity: 1, price: 200 }
    ]
  },
  {
    id: 'r-4',
    repairNumber: '26604',
    vehicleId: 'v-3',
    title: 'Wymiana amortyzatorów i sprężyn tył',
    description: 'Prawy tylny amortyzator wylany. Wymiana kompletu amortyzatorów tył Sachs ze sprężynami Lesjöfors i nowymi odbojami.',
    status: 'Oczekuje',
    createdAt: '2026-06-27T08:30:00.000Z',
    laborCost: 400,
    partsCost: 950,
    cost: 1350,
    partsUsed: []
  },
  {
    id: 'r-5',
    repairNumber: '26605',
    vehicleId: '',
    clientName: 'Jan Kowalski',
    clientPhone: '601234567',
    shippingAddress: 'ul. Długa 12, 10-001 Olsztyn',
    title: 'Regeneracja alternatora i rozrusznika',
    description: 'Dostarczono sam alternator i rozrusznik do kompleksowej regeneracji. Wymiana łożysk, komutatora oraz szczotek.',
    status: 'W trakcie',
    createdAt: '2026-07-01T10:00:00.000Z',
    laborCost: 200,
    partsCost: 180,
    cost: 380,
    partsUsed: []
  },
  {
    id: 'r-6',
    repairNumber: '26606',
    vehicleId: '',
    clientName: 'Piotr Nowak',
    clientPhone: '502345678',
    shippingAddress: 'ul. Leśna 5, 10-002 Olsztyn',
    title: 'Planowanie głowicy i serwis wtryskiwaczy',
    description: 'Serwis dostarczonej głowicy silnika po przegrzaniu. Sprawdzenie szczelności płaszcza wodnego, planowanie i wymiana uszczelniaczy.',
    status: 'Zakończone',
    completedAt: '2026-06-17T15:00:00.000Z',
    createdAt: '2026-06-15T12:00:00.000Z',
    laborCost: 450,
    partsCost: 250,
    cost: 700,
    partsUsed: []
  }
];

export const INITIAL_PARTS: Part[] = [
  {
    id: 'p-1',
    name: 'Zestaw rozrządu INA',
    code: '530 0550 10',
    quantity: 3,
    price: 450,
    location: 'Regał A-12',
    image: 'https://images.unsplash.com/photo-1517524206127-48bbd363f3d7?w=300&auto=format&fit=crop&q=60&ixlib=rb-4.0.3',
    additionalInfo: 'Zawiera pompę wody, pasek oraz rolkę napinającą. Pasuje do silników 2.0 TDI VAG.',
    monitorStock: true,
    minQuantity: 3
  },
  {
    id: 'p-2',
    name: 'Filtr oleju Bosch',
    code: 'F 026 407 006',
    quantity: 12,
    price: 40,
    location: 'Szafka B-3',
    image: 'https://images.unsplash.com/photo-1486006920555-c77dce18193b?w=300&auto=format&fit=crop&q=60&ixlib=rb-4.0.3',
    additionalInfo: 'Filtr wkład z uszczelkami. Dedykowany do silników 1.6 - 2.0 HDi/TDCi.',
    monitorStock: true,
    minQuantity: 5
  },
  {
    id: 'p-3',
    name: 'Olej Castrol Edge 5W30 5L',
    code: 'CAS-5W30-5L',
    quantity: 8,
    price: 230,
    location: 'Półka C-1',
    image: 'https://images.unsplash.com/photo-1619642751034-765dfdf7c58e?w=300&auto=format&fit=crop&q=60&ixlib=rb-4.0.3',
    additionalInfo: 'Specyfikacja VW 504.00/507.00, BMW Longlife-04. Oryginalnie zapakowane bańki 5L.',
    monitorStock: true,
    minQuantity: 4
  },
  {
    id: 'p-4',
    name: 'Filtr powietrza Mann',
    code: 'C 35 154',
    quantity: 2,
    price: 100,
    location: 'Szafka B-4',
    image: 'https://images.unsplash.com/photo-1507133750040-4a8f57021571?w=300&auto=format&fit=crop&q=60&ixlib=rb-4.0.3',
    additionalInfo: 'Z włókniną wstępną dla trudnych warunków zapylenia.',
    monitorStock: true,
    minQuantity: 3
  },
  {
    id: 'p-5',
    name: 'Tarcze hamulcowe TRW (para)',
    code: 'DF4464S',
    quantity: 4,
    price: 420,
    location: 'Regał D-2',
    image: 'https://images.unsplash.com/photo-1486006920555-c77dce18193b?w=300&auto=format&fit=crop&q=60&ixlib=rb-4.0.3',
    additionalInfo: 'Wentylowane, średnica 312mm, grubość 25mm. Oś przednia.'
  },
  {
    id: 'p-6',
    name: 'Klocki hamulcowe TRW przód',
    code: 'GDB1550',
    quantity: 6,
    price: 160,
    location: 'Regał D-3',
    image: 'https://images.unsplash.com/photo-1517524206127-48bbd363f3d7?w=300&auto=format&fit=crop&q=60&ixlib=rb-4.0.3',
    additionalInfo: 'Komplet ze czujnikiem zużycia klocków.'
  },
  {
    id: 'p-7',
    name: 'Świece zapłonowe NGK komplet 4 szt.',
    code: 'PFR7S8EG',
    quantity: 15,
    price: 180,
    location: 'Szafka B-1',
    image: 'https://images.unsplash.com/photo-1517524206127-48bbd363f3d7?w=300&auto=format&fit=crop&q=60&ixlib=rb-4.0.3'
  },
  {
    id: 'p-8',
    name: 'Cewka zapłonowa Bosch',
    code: '0 221 604 115',
    quantity: 4,
    price: 200,
    location: 'Szafka B-2',
    image: 'https://images.unsplash.com/photo-1517524206127-48bbd363f3d7?w=300&auto=format&fit=crop&q=60&ixlib=rb-4.0.3'
  }
];

export const INITIAL_BLACKLIST: BlacklistEntry[] = [
  {
    id: 'bl-1',
    phoneNumber: '501202303',
    description: 'Jan Kowalski (ten od Passata v-1) - Zawsze targuje się o każdą złotówkę, ma pretensje o czas oczekiwania i twierdzi, że "części w internecie są tańsze". Uwaga przy wycenie.',
    createdAt: '2026-05-15T10:30:00.000Z'
  },
  {
    id: 'bl-2',
    phoneNumber: '666777888',
    description: 'Tomasz Grabowski - Nie odebrał zamówionej na wymiar rury wydechowej i uszczelki. Nie odbiera telefonów, zablokował numer warsztatu. Koszt części 350 zł do straty.',
    createdAt: '2026-06-01T12:00:00.000Z'
  }
];

// Helper to load data
export function getSavedData<T>(key: string, initialData: T): T {
  const data = localStorage.getItem(key);
  if (!data) {
    localStorage.setItem(key, JSON.stringify(initialData));
    return initialData;
  }
  try {
    return JSON.parse(data) as T;
  } catch (e) {
    return initialData;
  }
}

// Helper to save data
export function saveData<T>(key: string, data: T): void {
  localStorage.setItem(key, JSON.stringify(data));
}
