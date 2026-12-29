/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

interface VinInfo {
  brand: string;
  year: number;
  possibleModels: string[];
  suggestedModel?: string;
  suggestedEngine?: string;
  suggestedEngineDesignation?: string;
  bodyType?: string;
  driveType?: string;
  transmission?: string;
  fuelType?: string;
  powerHp?: string;
  factoryLocation?: string;
  equipmentVersion?: string;
  engineCapacity?: string;
}

const WMI_BRANDS: Record<string, { brand: string; models: string[] }> = {
  'WVW': { brand: 'Volkswagen', models: ['Passat', 'Golf', 'Tiguan', 'Polo', 'Touran', 'Sharan', 'Arteon', 'Jetta'] },
  'WVG': { brand: 'Volkswagen', models: ['Tiguan', 'Touareg'] },
  'WV1': { brand: 'Volkswagen', models: ['Transporter', 'Caddy', 'Crafter', 'Multivan'] },
  'WV2': { brand: 'Volkswagen', models: ['Transporter', 'Caddy', 'Crafter', 'Multivan'] },
  'WAU': { brand: 'Audi', models: ['A4', 'A3', 'A6', 'Q5', 'A5', 'Q7', 'A8', 'TT'] },
  'TRU': { brand: 'Audi', models: ['TT', 'A3', 'R8'] },
  'WUA': { brand: 'Audi', models: ['RS3', 'RS4', 'RS5', 'RS6', 'RS7', 'R8', 'Q3 RS'] },
  'TMB': { brand: 'Skoda', models: ['Octavia', 'Fabia', 'Superb', 'Karoq', 'Kodiaq', 'Kamiq', 'Rapid'] },
  'TMP': { brand: 'Skoda', models: ['Octavia', 'Fabia', 'Superb', 'Rapid'] },
  'VSS': { brand: 'SEAT', models: ['Leon', 'Ibiza', 'Altea', 'Ateca', 'Arona', 'Alhambra', 'Toledo', 'Tarraco'] },
  'VSE': { brand: 'SEAT', models: ['Leon', 'Ibiza', 'Alhambra'] },
  'WBA': { brand: 'BMW', models: ['Seria 3', 'Seria 5', 'X5', 'X3', 'Seria 1', 'Seria 7', 'X6'] },
  'WBS': { brand: 'BMW M', models: ['M3', 'M5', 'X5 M'] },
  'WDB': { brand: 'Mercedes-Benz', models: ['Klasa C', 'Klasa E', 'Klasa S', 'GLC', 'GLE', 'Sprinter', 'A-Klasa'] },
  'WDD': { brand: 'Mercedes-Benz', models: ['Klasa C', 'Klasa E', 'Klasa A', 'CLA', 'GLA', 'GLC', 'B-Klasa'] },
  'W1K': { brand: 'Mercedes-Benz', models: ['Klasa C', 'Klasa E', 'A-Klasa', 'GLC'] },
  'VF7': { brand: 'Citroen', models: ['C3', 'C4', 'C5', 'Berlingo', 'C4 Picasso', 'C5 Aircross', 'C3 Picasso'] },
  'VF3': { brand: 'Peugeot', models: ['206', '207', '208', '307', '308', '508', '3008', 'Partner', '5008', '506'] },
  'W0L': { brand: 'Opel', models: ['Astra', 'Corsa', 'Insignia', 'Vectra', 'Zafira', 'Meriva', 'Mokka', 'Signum'] },
  'W0V': { brand: 'Opel', models: ['Astra', 'Corsa', 'Insignia', 'Crossland', 'Grandland'] },
  'YV1': { brand: 'Volvo', models: ['XC60', 'V40', 'S60', 'XC90', 'V60', 'S80', 'XC40'] },
  'YV2': { brand: 'Volvo', models: ['XC60', 'V60', 'V40', 'S60'] },
  'ZAR': { brand: 'Alfa Romeo', models: ['159', 'Giulietta', 'Giulia', 'Stelvio', 'Mito'] },
  'KL1': { brand: 'Chevrolet', models: ['Aveo', 'Cruze', 'Captiva', 'Orlando', 'Spark'] },
  'KL2': { brand: 'Chevrolet', models: ['Cruze', 'Aveo', 'Orlando'] },
  'JA3': { brand: 'Mitsubishi', models: ['Outlander', 'Lancer', 'ASX', 'Colt', 'Pajero', 'Space Star'] },
  'JMB': { brand: 'Mitsubishi', models: ['Outlander', 'Lancer', 'ASX', 'Colt', 'Pajero', 'Space Star', 'L200'] },
  'JMY': { brand: 'Mitsubishi', models: ['Outlander', 'Lancer', 'ASX', 'Colt', 'Pajero', 'Space Star'] },
  'JM3': { brand: 'Mitsubishi', models: ['Outlander', 'Lancer', 'ASX', 'Colt', 'Pajero', 'Space Star'] },
  'XMC': { brand: 'Mitsubishi', models: ['Colt', 'Space Star', 'Lancer'] },
  'MMA': { brand: 'Mitsubishi', models: ['L200', 'Space Star', 'ASX'] },
  'ML3': { brand: 'Mitsubishi', models: ['L200', 'Space Star', 'ASX'] },
  '4A3': { brand: 'Mitsubishi', models: ['Outlander', 'Lancer', 'ASX', 'Eclipse Cross', 'Space Star'] },
  '4A4': { brand: 'Mitsubishi', models: ['Outlander', 'Lancer', 'ASX', 'Eclipse Cross', 'Space Star'] },
  'SJN': { brand: 'Nissan', models: ['Qashqai', 'Juke', 'X-Trail', 'Micra', 'Navara', 'Note', 'Almera'] },
  'JHM': { brand: 'Honda', models: ['Civic', 'Accord', 'CR-V', 'HR-V', 'Jazz'] },
  'SHH': { brand: 'Honda', models: ['Civic', 'CR-V', 'Jazz'] },
  'SHS': { brand: 'Honda', models: ['Civic', 'CR-V'] },
  'JT1': { brand: 'Toyota', models: ['Corolla', 'Yaris', 'Avensis', 'RAV4', 'Prius', 'Auris', 'Camry', 'C-HR', 'Verso', 'Land Cruiser'] },
  'JT2': { brand: 'Toyota', models: ['Corolla', 'Yaris', 'Avensis', 'RAV4', 'Prius', 'Auris', 'Camry', 'C-HR', 'Verso', 'Land Cruiser'] },
  'JT3': { brand: 'Toyota', models: ['Corolla', 'Yaris', 'Avensis', 'RAV4', 'Prius', 'Auris', 'Camry', 'C-HR', 'Verso', 'Land Cruiser'] },
  'JT7': { brand: 'Toyota', models: ['Corolla', 'Yaris', 'Avensis', 'RAV4', 'Prius', 'Auris', 'Camry', 'C-HR', 'Verso', 'Land Cruiser'] },
  'JTD': { brand: 'Toyota', models: ['Corolla', 'Yaris', 'Avensis', 'RAV4', 'Prius', 'Auris', 'Camry', 'C-HR', 'Verso', 'Land Cruiser'] },
  'JTE': { brand: 'Toyota', models: ['Corolla', 'Yaris', 'Avensis', 'RAV4', 'Prius', 'Auris', 'Camry', 'C-HR', 'Verso', 'Land Cruiser'] },
  'JTF': { brand: 'Toyota', models: ['Corolla', 'Yaris', 'Avensis', 'RAV4', 'Prius', 'Auris', 'Camry', 'C-HR', 'Verso', 'Land Cruiser'] },
  'SB1': { brand: 'Toyota', models: ['Corolla', 'Auris', 'Avensis', 'Verso'] },
  'VNK': { brand: 'Toyota', models: ['Yaris'] },
  'NMT': { brand: 'Toyota', models: ['Corolla', 'Verso', 'C-HR'] },
  'AHT': { brand: 'Toyota', models: ['Hilux', 'Land Cruiser'] },
  'KMH': { brand: 'Hyundai', models: ['i30', 'i20', 'Tucson', 'Santa Fe', 'i40', 'Kona', 'Elantra', 'i10'] },
  'KM8': { brand: 'Hyundai', models: ['Tucson', 'Santa Fe', 'Kona'] },
  'KNA': { brand: 'Kia', models: ['Ceed', 'Sportage', 'Rio', 'Sorento', 'Stonic', 'Niro', 'Picanto', 'Optima'] },
  'U5Y': { brand: 'Kia', models: ['Ceed', 'Sportage', 'Rio', 'Venga'] },
  'ZFA': { brand: 'Fiat', models: ['500', 'Punto', 'Tipo', 'Ducato', 'Panda', 'Bravo', 'Doblo', 'Grande Punto'] },
  'WF0': { brand: 'Ford', models: ['Focus', 'Fiesta', 'Mondeo', 'Kuga', 'S-Max', 'C-Max', 'Transit', 'Galaxy'] },
  'WFO': { brand: 'Ford', models: ['Focus', 'Fiesta', 'Mondeo', 'Kuga'] },
  'UU1': { brand: 'Dacia', models: ['Duster', 'Sandero', 'Logan', 'Lodgy', 'Dokker'] },
  'VF1': { brand: 'Renault', models: ['Clio', 'Megane', 'Scenic', 'Laguna', 'Trafic', 'Captur', 'Kadjar', 'Master'] },
  'WP0': { brand: 'Porsche', models: ['911', 'Cayenne', 'Panamera', 'Macan', 'Boxster', 'Cayman'] },
  'WP1': { brand: 'Porsche', models: ['911', 'Cayenne', 'Panamera', 'Macan', 'Boxster'] },
  'JTH': { brand: 'Lexus', models: ['RX', 'NX', 'UX', 'IS', 'ES', 'GS', 'LS', 'CT'] },
  '2TH': { brand: 'Lexus', models: ['RX', 'NX', 'UX', 'IS', 'ES', 'GS', 'LS', 'CT'] },
  '5TB': { brand: 'Lexus', models: ['RX', 'NX', 'UX', 'IS', 'ES', 'GS', 'LS', 'CT'] },
  'SAL': { brand: 'Land Rover', models: ['Freelander', 'Discovery', 'Range Rover Sport', 'Range Rover', 'Defender', 'Discovery Sport', 'Range Rover Evoque'] },
  '1J4': { brand: 'Jeep', models: ['Grand Cherokee', 'Cherokee', 'Wrangler', 'Compass', 'Renegade'] },
  '1C4': { brand: 'Jeep', models: ['Grand Cherokee', 'Cherokee', 'Wrangler', 'Compass', 'Renegade'] },
  '1J8': { brand: 'Jeep', models: ['Grand Cherokee', 'Cherokee', 'Wrangler', 'Compass', 'Renegade'] },
  '1C8': { brand: 'Jeep', models: ['Grand Cherokee', 'Cherokee', 'Wrangler', 'Compass', 'Renegade'] },
  '3C4': { brand: 'Jeep', models: ['Grand Cherokee', 'Cherokee', 'Wrangler', 'Compass', 'Renegade'] },
  '2C4': { brand: 'Jeep', models: ['Grand Cherokee', 'Cherokee', 'Wrangler', 'Compass', 'Renegade'] },
  '1B3': { brand: 'Dodge', models: ['Caliber', 'Journey', 'Charger', 'Challenger', 'Durango', 'Ram'] },
  '1D3': { brand: 'Dodge', models: ['Caliber', 'Journey', 'Charger', 'Challenger', 'Durango', 'Ram'] },
  '2B3': { brand: 'Dodge', models: ['Caliber', 'Journey', 'Charger', 'Challenger', 'Durango', 'Ram'] },
  '2D3': { brand: 'Dodge', models: ['Caliber', 'Journey', 'Charger', 'Challenger', 'Durango', 'Ram'] },
  '3B3': { brand: 'Dodge', models: ['Caliber', 'Journey', 'Charger', 'Challenger', 'Durango', 'Ram'] },
  '3D3': { brand: 'Dodge', models: ['Caliber', 'Journey', 'Charger', 'Challenger', 'Durango', 'Ram'] },
  '1C3': { brand: 'Dodge', models: ['Caliber', 'Journey', 'Charger', 'Challenger', 'Durango', 'Ram'] },
  '2C3': { brand: 'Dodge', models: ['Caliber', 'Journey', 'Charger', 'Challenger', 'Durango', 'Ram'] },
  '3C3': { brand: 'Dodge', models: ['Caliber', 'Journey', 'Charger', 'Challenger', 'Durango', 'Ram'] },
  '1D4': { brand: 'Dodge', models: ['Caliber', 'Journey', 'Charger', 'Challenger', 'Durango', 'Ram'] },
  '2D4': { brand: 'Dodge', models: ['Caliber', 'Journey', 'Charger', 'Challenger', 'Durango', 'Ram'] },
  '3D4': { brand: 'Dodge', models: ['Caliber', 'Journey', 'Charger', 'Challenger', 'Durango', 'Ram'] },
  'JM1': { brand: 'Mazda', models: ['Mazda 6', 'Mazda 3', 'CX-5', 'CX-3', 'MX-5', 'Mazda 2', 'CX-30'] },
  'YS3': { brand: 'Saab', models: ['9-3', '9-5'] }
};

const YEAR_CODES: Record<string, number> = {
  'V': 1997, 'W': 1998, 'X': 1999,
  'Y': 2000, '1': 2001, '2': 2002, '3': 2003, '4': 2004, '5': 2005, '6': 2006, '7': 2007, '8': 2008, '9': 2009,
  'A': 2010, 'B': 2011, 'C': 2012, 'D': 2013, 'E': 2014, 'F': 2015, 'G': 2016, 'H': 2017, 'J': 2018, 'K': 2019,
  'L': 2020, 'M': 2021, 'N': 2022, 'P': 2023, 'R': 2024, 'S': 2025, 'T': 2026
};

/**
 * Decodes the VIN number to extract brand, year, and model options
 */
export function decodeVIN(vin: string): VinInfo | null {
  const cleanedVin = vin.toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (cleanedVin.length < 3) return null;

  // Search WMI
  let brand = 'Nieznana marka';
  let possibleModels: string[] = [];

  // Match 3 characters first
  const wmi3 = cleanedVin.substring(0, 3);
  if (WMI_BRANDS[wmi3]) {
    brand = WMI_BRANDS[wmi3].brand;
    possibleModels = WMI_BRANDS[wmi3].models;
  } else {
    // Match 2 characters
    const wmi2 = cleanedVin.substring(0, 2);
    const key = Object.keys(WMI_BRANDS).find(k => k.startsWith(wmi2));
    if (key && WMI_BRANDS[key]) {
      brand = WMI_BRANDS[key].brand;
      possibleModels = WMI_BRANDS[key].models;
    }
  }

  // Fallback for other Toyota WMI codes
  if (brand === 'Nieznana marka') {
    if (wmi3.startsWith('JT') || ['SB1', 'VNK', 'NMT', 'AHT', '4T1', '5TD', '5YF', '2T1', '3H1', 'MRH', 'MHF'].includes(wmi3)) {
      brand = 'Toyota';
      possibleModels = ['Corolla', 'Yaris', 'Avensis', 'RAV4', 'Prius', 'Auris', 'Camry', 'C-HR', 'Verso', 'Land Cruiser'];
    }
  }

  // Decode Year from 10th character (index 9)
  let year = new Date().getFullYear();
  if (cleanedVin.length >= 10) {
    const char10 = cleanedVin.charAt(9);
    if (YEAR_CODES[char10]) {
      year = YEAR_CODES[char10];
    }
  }

  // Advanced Local Model, Engine & Code Suggestion based on VDS and chassis patterns
  let suggestedModel = '';
  let suggestedEngine = '';
  let suggestedEngineDesignation = '';
  let bodyType = '';
  let driveType = '';
  let transmission = '';
  let fuelType = '';
  let powerHp = '';
  let factoryLocation = '';
  let equipmentVersion = '';
  let engineCapacity = '';

  if (cleanedVin.length >= 8) {
    const vds = cleanedVin.substring(3, 8);
    const char78 = cleanedVin.substring(6, 8); // Characters 7 and 8 (commonly platform/model in VAG)
    const char46 = cleanedVin.substring(3, 6); // Characters 4 to 6 (commonly platform in Mercedes)
    const char47 = cleanedVin.substring(3, 7); // Characters 4 to 7 (commonly model in Renault)

    // Opel Fallbacks (W0L / W0V)
    if (brand === 'Opel') {
      fuelType = 'Benzyna';
      driveType = 'Na przednie koła (FWD)';
      transmission = 'Manualna 5-biegowa';
      bodyType = 'Hatchback';

      if (cleanedVin.includes('A04') || vds.includes('0L') || vds.startsWith('0')) {
        suggestedModel = 'Astra H';
        suggestedEngine = '1.6 Ecotec (115 KM)';
        suggestedEngineDesignation = 'Z16XER';
        engineCapacity = '1598 cm³';
        powerHp = '115 KM';
        bodyType = 'Hatchback / Kombi';
        transmission = 'Manualna 5-biegowa';
      } else if (cleanedVin.includes('PD') || cleanedVin.includes('PE') || cleanedVin.includes('PF') || vds.includes('0P')) {
        suggestedModel = 'Astra J';
        suggestedEngine = '1.4 Turbo (140 KM)';
        suggestedEngineDesignation = 'A14NET';
        engineCapacity = '1364 cm³';
        powerHp = '140 KM';
        fuelType = 'Benzyna';
        bodyType = 'Hatchback / Kombi';
        transmission = 'Manualna 6-biegowa';
      } else if (cleanedVin.includes('B') && year >= 2015) {
        suggestedModel = 'Astra K';
        suggestedEngine = '1.4 Ecotec (125 KM)';
        suggestedEngineDesignation = 'B14XFT';
        engineCapacity = '1399 cm³';
        powerHp = '125 KM';
        bodyType = 'Hatchback / Kombi';
        transmission = 'Manualna 6-biegowa';
      } else if (vds.includes('G09') || cleanedVin.includes('OG-A')) {
        suggestedModel = 'Insignia A';
        suggestedEngine = '2.0 CDTI (160 KM)';
        suggestedEngineDesignation = 'A20DTH';
        engineCapacity = '1956 cm³';
        powerHp = '160 KM';
        fuelType = 'Diesel';
        bodyType = 'Sedan / Liftback / Kombi';
        transmission = 'Manualna 6-biegowa';
      } else if (cleanedVin.includes('Z-B')) {
        suggestedModel = 'Insignia B';
        suggestedEngine = '2.0 CDTI (170 KM)';
        suggestedEngineDesignation = 'B20DTH';
        engineCapacity = '1956 cm³';
        powerHp = '170 KM';
        fuelType = 'Diesel';
        bodyType = 'Liftback / Kombi';
        transmission = 'Manualna 6-biegowa';
      } else if (cleanedVin.includes('X01')) {
        suggestedModel = 'Corsa C';
        suggestedEngine = '1.2 16V (75 KM)';
        suggestedEngineDesignation = 'Z12XE';
        engineCapacity = '1199 cm³';
        powerHp = '75 KM';
      } else if (cleanedVin.includes('S07')) {
        suggestedModel = 'Corsa D';
        suggestedEngine = '1.4 Ecotec (90 KM)';
        suggestedEngineDesignation = 'Z14XEP';
        engineCapacity = '1364 cm³';
        powerHp = '90 KM';
      } else if (cleanedVin.includes('X15')) {
        suggestedModel = 'Corsa E';
        suggestedEngine = '1.4 Turbo (100 KM)';
        suggestedEngineDesignation = 'B14NEH';
        engineCapacity = '1364 cm³';
        powerHp = '100 KM';
      } else if (cleanedVin.includes('X03')) {
        suggestedModel = 'Meriva A';
        suggestedEngine = '1.6 16V (105 KM)';
        suggestedEngineDesignation = 'Z16XEP';
        engineCapacity = '1598 cm³';
        powerHp = '105 KM';
        bodyType = 'Minivan';
      } else if (cleanedVin.includes('S10')) {
        suggestedModel = 'Meriva B';
        suggestedEngine = '1.4 Turbo (120 KM)';
        suggestedEngineDesignation = 'A14NEL';
        engineCapacity = '1364 cm³';
        powerHp = '120 KM';
        bodyType = 'Minivan';
        transmission = 'Manualna 6-biegowa';
      } else if (cleanedVin.includes('J-Y') || vds.startsWith('0Z')) {
        suggestedModel = 'Vectra C';
        suggestedEngine = '1.8 16V (122 KM)';
        suggestedEngineDesignation = 'Z18XE';
        engineCapacity = '1796 cm³';
        powerHp = '122 KM';
        bodyType = 'Sedan / Liftback / Kombi';
      }
    }
    
    // Volkswagen / Audi / Skoda / Seat (VAG) Fallbacks
    else if (['Volkswagen', 'Audi', 'Skoda', 'SEAT'].includes(brand)) {
      fuelType = 'Diesel';
      driveType = 'Na przednie koła (FWD)';
      transmission = 'Manualna 6-biegowa';
      bodyType = 'Hatchback';

      // Match platform / models via char78
      if (char78 === '1K' || char78 === '5K') {
        suggestedModel = brand === 'Volkswagen' ? 'Golf VI' : (brand === 'SEAT' ? 'Leon II' : 'Octavia II');
        suggestedEngine = '2.0 TDI (140 KM)';
        suggestedEngineDesignation = 'CBAB';
        engineCapacity = '1968 cm³';
        powerHp = '140 KM';
        bodyType = brand === 'Volkswagen' ? 'Hatchback' : 'Hatchback';
      } else if (char78 === '5G') {
        suggestedModel = 'Golf VII';
        suggestedEngine = '2.0 TDI (150 KM)';
        suggestedEngineDesignation = 'CRLB';
        engineCapacity = '1968 cm³';
        powerHp = '150 KM';
      } else if (char78 === '5E') {
        suggestedModel = 'Octavia III';
        suggestedEngine = '2.0 TDI (150 KM)';
        suggestedEngineDesignation = 'CRLB';
        engineCapacity = '1968 cm³';
        powerHp = '150 KM';
        bodyType = 'Kombi / Liftback';
      } else if (char78 === '1Z') {
        suggestedModel = 'Octavia II';
        suggestedEngine = '1.9 TDI (105 KM)';
        suggestedEngineDesignation = 'BLS';
        engineCapacity = '1896 cm³';
        powerHp = '105 KM';
        bodyType = 'Kombi / Liftback';
        transmission = 'Manualna 5-biegowa';
      } else if (char78 === '5F') {
        suggestedModel = 'Leon III';
        suggestedEngine = '1.4 TSI (150 KM)';
        suggestedEngineDesignation = 'CHPA';
        engineCapacity = '1395 cm³';
        powerHp = '150 KM';
        fuelType = 'Benzyna';
      } else if (char78 === '3C') {
        suggestedModel = 'Passat B6';
        suggestedEngine = '2.0 TDI (140 KM)';
        suggestedEngineDesignation = 'BMP';
        engineCapacity = '1968 cm³';
        powerHp = '140 KM';
        bodyType = 'Sedan / Kombi';
      } else if (char78 === '3G') {
        suggestedModel = 'Passat B8';
        suggestedEngine = '2.0 TDI (150 KM)';
        suggestedEngineDesignation = 'DFGA';
        engineCapacity = '1968 cm³';
        powerHp = '150 KM';
        bodyType = 'Kombi / Sedan';
      } else if (char78 === '8E') {
        suggestedModel = 'A4 B7';
        suggestedEngine = '2.0 TDI (140 KM)';
        suggestedEngineDesignation = 'BPW';
        engineCapacity = '1968 cm³';
        powerHp = '140 KM';
        bodyType = 'Kombi (Avant) / Sedan';
      } else if (char78 === '8K') {
        suggestedModel = 'A4 B8';
        suggestedEngine = '2.0 TDI (143 KM)';
        suggestedEngineDesignation = 'CAGA';
        engineCapacity = '1968 cm³';
        powerHp = '143 KM';
        bodyType = 'Kombi (Avant) / Sedan';
      } else if (char78 === '8W') {
        suggestedModel = 'A4 B9';
        suggestedEngine = '2.0 TDI (150 KM)';
        suggestedEngineDesignation = 'DEUA';
        engineCapacity = '1968 cm³';
        powerHp = '150 KM';
        bodyType = 'Kombi (Avant) / Sedan';
      } else if (char78 === '8P') {
        suggestedModel = 'A3 8P';
        suggestedEngine = '1.9 TDI (105 KM)';
        suggestedEngineDesignation = 'BLS';
        engineCapacity = '1896 cm³';
        powerHp = '105 KM';
        transmission = 'Manualna 5-biegowa';
      } else if (char78 === '8V') {
        suggestedModel = 'A3 8V';
        suggestedEngine = '2.0 TDI (150 KM)';
        suggestedEngineDesignation = 'CRUA';
        engineCapacity = '1968 cm³';
        powerHp = '150 KM';
      } else if (char78 === '4F') {
        suggestedModel = 'A6 C6';
        suggestedEngine = '3.0 TDI V6 (233 KM)';
        suggestedEngineDesignation = 'ASB';
        engineCapacity = '2967 cm³';
        powerHp = '233 KM';
        driveType = 'Stały napęd 4x4 (Quattro)';
        bodyType = 'Kombi (Avant) / Sedan';
        transmission = 'Automatyczna (Tiptronic)';
      } else if (char78 === '4G') {
        suggestedModel = 'A6 C7';
        suggestedEngine = '3.0 TDI V6 (245 KM)';
        suggestedEngineDesignation = 'CDUD';
        engineCapacity = '2967 cm³';
        powerHp = '245 KM';
        driveType = 'Stały napęd 4x4 (Quattro)';
        bodyType = 'Kombi (Avant) / Sedan';
        transmission = 'Automatyczna (S-tronic)';
      }
    }

    // BMW Fallbacks
    else if (brand === 'BMW' || brand === 'BMW M') {
      fuelType = 'Diesel';
      driveType = 'Na tylne koła (RWD)';
      transmission = 'Manualna 6-biegowa';
      bodyType = 'Sedan';

      if (cleanedVin.includes('E46')) {
        suggestedModel = 'Seria 3 (E46)';
        suggestedEngine = '2.0d (150 KM)';
        suggestedEngineDesignation = 'M47D20';
        engineCapacity = '1995 cm³';
        powerHp = '150 KM';
        bodyType = 'Sedan / Kombi / Coupe';
      } else if (cleanedVin.includes('E90') || cleanedVin.includes('E91') || cleanedVin.includes('E92') || cleanedVin.includes('E93')) {
        suggestedModel = 'Seria 3 (E90)';
        suggestedEngine = '2.0d (177 KM)';
        suggestedEngineDesignation = 'N47D20';
        engineCapacity = '1995 cm³';
        powerHp = '177 KM';
        bodyType = 'Sedan / Kombi / Coupe';
      } else if (cleanedVin.includes('F30') || cleanedVin.includes('F31') || cleanedVin.includes('F34')) {
        suggestedModel = 'Seria 3 (F30)';
        suggestedEngine = '2.0d (184 KM)';
        suggestedEngineDesignation = 'N47D20C';
        engineCapacity = '1995 cm³';
        powerHp = '184 KM';
        bodyType = 'Sedan / Kombi';
      } else if (cleanedVin.includes('E39')) {
        suggestedModel = 'Seria 5 (E39)';
        suggestedEngine = '3.0d (193 KM)';
        suggestedEngineDesignation = 'M57D30';
        engineCapacity = '2926 cm³';
        powerHp = '193 KM';
        bodyType = 'Sedan / Kombi (Touring)';
        transmission = 'Manualna 5-biegowa';
      } else if (cleanedVin.includes('E60') || cleanedVin.includes('E61')) {
        suggestedModel = 'Seria 5 (E60)';
        suggestedEngine = '3.0d (231 KM)';
        suggestedEngineDesignation = 'M57D30TÜ2';
        engineCapacity = '2993 cm³';
        powerHp = '231 KM';
        bodyType = 'Sedan / Kombi (Touring)';
        transmission = 'Automatyczna (Steptronic)';
      } else if (cleanedVin.includes('F10') || cleanedVin.includes('F11')) {
        suggestedModel = 'Seria 5 (F10)';
        suggestedEngine = '2.0d (184 KM)';
        suggestedEngineDesignation = 'N47D20D';
        engineCapacity = '1995 cm³';
        powerHp = '184 KM';
        bodyType = 'Sedan / Kombi (Touring)';
        transmission = 'Automatyczna 8-biegowa';
      }
    }

    // Mercedes-Benz Fallbacks
    else if (brand === 'Mercedes-Benz') {
      fuelType = 'Diesel';
      driveType = 'Na tylne koła (RWD)';
      transmission = 'Automatyczna 7-biegowa';
      bodyType = 'Sedan';

      if (char46 === '203') {
        suggestedModel = 'Klasa C (W203)';
        suggestedEngine = '2.2 CDI (150 KM)';
        suggestedEngineDesignation = 'OM646';
        engineCapacity = '2148 cm³';
        powerHp = '150 KM';
        bodyType = 'Sedan / Kombi / Sportcoupe';
        transmission = 'Manualna 6-biegowa';
      } else if (char46 === '204') {
        suggestedModel = 'Klasa C (W204)';
        suggestedEngine = '2.2 CDI (170 KM)';
        suggestedEngineDesignation = 'OM651';
        engineCapacity = '2143 cm³';
        powerHp = '170 KM';
        bodyType = 'Sedan / Kombi';
      } else if (char46 === '205') {
        suggestedModel = 'Klasa C (W205)';
        suggestedEngine = '2.2 BlueTEC (170 KM)';
        suggestedEngineDesignation = 'OM651';
        engineCapacity = '2143 cm³';
        powerHp = '170 KM';
        bodyType = 'Sedan / Kombi';
        transmission = 'Automatyczna 9G-Tronic';
      } else if (char46 === '211') {
        suggestedModel = 'Klasa E (W211)';
        suggestedEngine = '2.2 CDI (150 KM)';
        suggestedEngineDesignation = 'OM646';
        engineCapacity = '2148 cm³';
        powerHp = '150 KM';
        bodyType = 'Sedan / Kombi';
        transmission = 'Automatyczna 5-biegowa';
      } else if (char46 === '212') {
        suggestedModel = 'Klasa E (W212)';
        suggestedEngine = '2.2 CDI (170 KM)';
        suggestedEngineDesignation = 'OM651';
        engineCapacity = '2143 cm³';
        powerHp = '170 KM';
        bodyType = 'Sedan / Kombi';
      } else if (char46 === '169') {
        suggestedModel = 'Klasa A (W169)';
        suggestedEngine = '1.5 Benzyna (95 KM)';
        suggestedEngineDesignation = 'M266';
        engineCapacity = '1498 cm³';
        powerHp = '95 KM';
        fuelType = 'Benzyna';
        bodyType = 'Hatchback';
        driveType = 'Na przednie koła (FWD)';
        transmission = 'Manualna 5-biegowa';
      } else if (char46 === '245') {
        suggestedModel = 'Klasa B (W245)';
        suggestedEngine = '1.8 CDI (109 KM)';
        suggestedEngineDesignation = 'OM640';
        engineCapacity = '1991 cm³';
        powerHp = '109 KM';
        bodyType = 'Minivan';
        driveType = 'Na przednie koła (FWD)';
        transmission = 'Manualna 6-biegowa';
      }
    }

    // French PSA Cars (Peugeot / Citroen)
    else if (brand === 'Peugeot' || brand === 'Citroen') {
      fuelType = 'Diesel';
      driveType = 'Na przednie koła (FWD)';
      transmission = 'Manualna 6-biegowa';
      bodyType = 'Hatchback';

      if (cleanedVin.includes('8D')) {
        suggestedModel = brand === 'Peugeot' ? 'Peugeot 508 I' : 'Citroen C5 II';
        suggestedEngine = '2.0 HDi (140 KM)';
        suggestedEngineDesignation = 'RHR';
        engineCapacity = '1997 cm³';
        powerHp = '140 KM';
        bodyType = 'Sedan / Kombi';
      } else if (cleanedVin.includes('RD') || cleanedVin.includes('RE')) {
        suggestedModel = 'Citroen C5 II';
        suggestedEngine = '2.0 HDi (140 KM)';
        suggestedEngineDesignation = 'RHF';
        engineCapacity = '1997 cm³';
        powerHp = '140 KM';
        bodyType = 'Sedan / Tourer (Kombi)';
      } else if (cleanedVin.includes('3A') || cleanedVin.includes('3C') || cleanedVin.includes('3E') || cleanedVin.includes('3H')) {
        suggestedModel = 'Peugeot 307';
        suggestedEngine = '1.6 HDi (110 KM)';
        suggestedEngineDesignation = '9HZ';
        engineCapacity = '1560 cm³';
        powerHp = '110 KM';
        bodyType = 'Hatchback / Kombi / SW';
        transmission = 'Manualna 5-biegowa';
      } else if (cleanedVin.includes('4A') || cleanedVin.includes('4C') || cleanedVin.includes('4E') || cleanedVin.includes('4H')) {
        suggestedModel = 'Peugeot 308 I';
        suggestedEngine = '1.6 HDi (110 KM)';
        suggestedEngineDesignation = '9HZ';
        engineCapacity = '1560 cm³';
        powerHp = '110 KM';
        bodyType = 'Hatchback / SW';
      } else if (cleanedVin.includes('L3') || cleanedVin.includes('L4') || cleanedVin.includes('LB')) {
        suggestedModel = 'Peugeot 308 II';
        suggestedEngine = '1.6 BlueHDi (120 KM)';
        suggestedEngineDesignation = 'BHZ';
        engineCapacity = '1560 cm³';
        powerHp = '120 KM';
        bodyType = 'Hatchback / SW';
      } else if (cleanedVin.includes('WA') || cleanedVin.includes('WC')) {
        suggestedModel = 'Peugeot 207';
        suggestedEngine = '1.4 Benzyna (90 KM)';
        suggestedEngineDesignation = 'KFU';
        engineCapacity = '1360 cm³';
        powerHp = '90 KM';
        fuelType = 'Benzyna';
        transmission = 'Manualna 5-biegowa';
      } else if (cleanedVin.includes('LA') || cleanedVin.includes('LC')) {
        suggestedModel = 'Citroen C4 I';
        suggestedEngine = '1.6 Benzyna (109 KM)';
        suggestedEngineDesignation = 'NFU';
        engineCapacity = '1587 cm³';
        powerHp = '109 KM';
        fuelType = 'Benzyna';
        transmission = 'Manualna 5-biegowa';
      } else if (cleanedVin.includes('UA') || cleanedVin.includes('UD')) {
        suggestedModel = 'Citroen C4 Picasso I';
        suggestedEngine = '1.6 HDi (110 KM)';
        suggestedEngineDesignation = '9HZ';
        engineCapacity = '1560 cm³';
        powerHp = '110 KM';
        bodyType = 'Minivan';
      }
    }

    // Renault / Dacia
    else if (brand === 'Renault' || brand === 'Dacia') {
      fuelType = 'Benzyna';
      driveType = 'Na przednie koła (FWD)';
      transmission = 'Manualna 5-biegowa';
      bodyType = 'Hatchback';

      if (char47 === 'BM0' || char47 === 'CM0' || char47 === 'KM0') {
        suggestedModel = 'Megane II';
        suggestedEngine = '1.6 16V (113 KM)';
        suggestedEngineDesignation = 'K4M';
        engineCapacity = '1598 cm³';
        powerHp = '113 KM';
        bodyType = 'Hatchback / Grandtour (Kombi)';
      } else if (char47 === 'BZ0' || char47 === 'KZ0' || char47 === 'DZ0') {
        suggestedModel = 'Megane III';
        suggestedEngine = '1.5 dCi (110 KM)';
        suggestedEngineDesignation = 'K9K';
        engineCapacity = '1461 cm³';
        powerHp = '110 KM';
        fuelType = 'Diesel';
        bodyType = 'Hatchback / Grandtour (Kombi)';
        transmission = 'Manualna 6-biegowa';
      } else if (char47 === 'JM0' || char47 === 'JM1') {
        suggestedModel = 'Scenic II';
        suggestedEngine = '1.6 16V (113 KM)';
        suggestedEngineDesignation = 'K4M';
        engineCapacity = '1598 cm³';
        powerHp = '113 KM';
        bodyType = 'Minivan';
      } else if (char47 === 'JZ0' || char47 === 'JZ1') {
        suggestedModel = 'Scenic III';
        suggestedEngine = '1.5 dCi (110 KM)';
        suggestedEngineDesignation = 'K9K';
        engineCapacity = '1461 cm³';
        powerHp = '110 KM';
        fuelType = 'Diesel';
        bodyType = 'Minivan';
        transmission = 'Manualna 6-biegowa';
      } else if (char47 === 'BG0' || char47 === 'KG0') {
        suggestedModel = 'Laguna II';
        suggestedEngine = '1.9 dCi (120 KM)';
        suggestedEngineDesignation = 'F9Q';
        engineCapacity = '1870 cm³';
        powerHp = '120 KM';
        fuelType = 'Diesel';
        bodyType = 'Liftback / Grandtour (Kombi)';
        transmission = 'Manualna 6-biegowa';
      } else if (char47 === 'BT0' || char47 === 'KT0') {
        suggestedModel = 'Laguna III';
        suggestedEngine = '2.0 dCi (150 KM)';
        suggestedEngineDesignation = 'M9R';
        engineCapacity = '1995 cm³';
        powerHp = '150 KM';
        fuelType = 'Diesel';
        bodyType = 'Liftback / Grandtour (Kombi)';
        transmission = 'Manualna 6-biegowa';
      } else if (cleanedVin.includes('HSD')) {
        suggestedModel = 'Duster I';
        suggestedEngine = '1.6 16V (105 KM)';
        suggestedEngineDesignation = 'K4M';
        engineCapacity = '1598 cm³';
        powerHp = '105 KM';
        bodyType = 'SUV';
      } else if (cleanedVin.includes('HJD')) {
        suggestedModel = 'Duster II';
        suggestedEngine = '1.5 dCi (115 KM)';
        suggestedEngineDesignation = 'K9K';
        engineCapacity = '1461 cm³';
        powerHp = '115 KM';
        fuelType = 'Diesel';
        bodyType = 'SUV';
        transmission = 'Manualna 6-biegowa';
      }
    }

    // Toyota
    else if (brand === 'Toyota') {
      fuelType = 'Benzyna';
      driveType = 'Na przednie koła (FWD)';
      transmission = 'Manualna 5-biegowa';
      bodyType = 'Hatchback';

      if (cleanedVin.includes('ZT25') || cleanedVin.includes('ST25') || cleanedVin.includes('ADT25')) {
        suggestedModel = 'Avensis II (T25)';
        suggestedEngine = '1.8 VVT-i (129 KM)';
        suggestedEngineDesignation = '1ZZ-FE';
        engineCapacity = '1794 cm³';
        powerHp = '129 KM';
        bodyType = 'Sedan / Liftback / Kombi';
      } else if (cleanedVin.includes('ZT27') || cleanedVin.includes('ST27') || cleanedVin.includes('WWT27')) {
        suggestedModel = 'Avensis III (T27)';
        suggestedEngine = '1.8 Valvematic (147 KM)';
        suggestedEngineDesignation = '2ZR-FAE';
        engineCapacity = '1798 cm³';
        powerHp = '147 KM';
        bodyType = 'Sedan / Kombi';
        transmission = 'Manualna 6-biegowa';
      } else if (cleanedVin.includes('ZZE12') || cleanedVin.includes('CDE12')) {
        suggestedModel = 'Corolla E12';
        suggestedEngine = '1.6 VVT-i (110 KM)';
        suggestedEngineDesignation = '3ZZ-FE';
        engineCapacity = '1598 cm³';
        powerHp = '110 KM';
        bodyType = 'Hatchback / Kombi / Sedan';
      } else if (cleanedVin.includes('ZRE15') || cleanedVin.includes('ADE15') || cleanedVin.includes('NDE15')) {
        suggestedModel = 'Auris I';
        suggestedEngine = '1.6 Dual VVT-i (124 KM)';
        suggestedEngineDesignation = '1ZR-FE';
        engineCapacity = '1598 cm³';
        powerHp = '124 KM';
      } else if (cleanedVin.includes('ZRE18') || cleanedVin.includes('ADE18') || cleanedVin.includes('NRE18')) {
        suggestedModel = 'Auris II';
        suggestedEngine = '1.8 Hybrid (136 KM)';
        suggestedEngineDesignation = '2ZR-FXE';
        engineCapacity = '1798 cm³';
        powerHp = '136 KM';
        fuelType = 'Hybryda';
        transmission = 'Automatyczna (e-CVT)';
      } else if (cleanedVin.includes('SCP9') || cleanedVin.includes('KSP9') || cleanedVin.includes('NLP9')) {
        suggestedModel = 'Yaris II';
        suggestedEngine = '1.30 VVT-i (87 KM)';
        suggestedEngineDesignation = '2SZ-FE';
        engineCapacity = '1298 cm³';
        powerHp = '87 KM';
      }
    }

    // Ford
    else if (brand === 'Ford') {
      fuelType = 'Benzyna';
      driveType = 'Na przednie koła (FWD)';
      transmission = 'Manualna 5-biegowa';
      bodyType = 'Hatchback';

      if (cleanedVin.includes('DA3')) {
        suggestedModel = 'Focus MK2';
        suggestedEngine = '1.6 16V (100 KM)';
        suggestedEngineDesignation = 'HWDA';
        engineCapacity = '1596 cm³';
        powerHp = '100 KM';
        bodyType = 'Hatchback / Kombi / Sedan';
      } else if (cleanedVin.includes('DYB')) {
        suggestedModel = 'Focus MK3';
        suggestedEngine = '1.6 TDCi (115 KM)';
        suggestedEngineDesignation = 'T1DB';
        engineCapacity = '1560 cm³';
        powerHp = '115 KM';
        fuelType = 'Diesel';
        bodyType = 'Hatchback / Kombi';
        transmission = 'Manualna 6-biegowa';
      } else if (cleanedVin.includes('BA7')) {
        suggestedModel = 'Mondeo MK4';
        suggestedEngine = '2.0 TDCi (140 KM)';
        suggestedEngineDesignation = 'QXBA';
        engineCapacity = '1997 cm³';
        powerHp = '140 KM';
        fuelType = 'Diesel';
        bodyType = 'Liftback / Kombi / Sedan';
        transmission = 'Manualna 6-biegowa';
      } else if (cleanedVin.includes('CNG')) {
        suggestedModel = 'Mondeo MK5';
        suggestedEngine = '2.0 TDCi (150 KM)';
        suggestedEngineDesignation = 'T7CE';
        engineCapacity = '1997 cm³';
        powerHp = '150 KM';
        fuelType = 'Diesel';
        bodyType = 'Liftback / Kombi';
        transmission = 'Manualna 6-biegowa';
      } else if (cleanedVin.includes('JA8') || cleanedVin.includes('JR8')) {
        suggestedModel = 'Fiesta MK7';
        suggestedEngine = '1.25 16V (82 KM)';
        suggestedEngineDesignation = 'SNJA';
        engineCapacity = '1242 cm³';
        powerHp = '82 KM';
      }
    }

    // Kia / Hyundai
    else if (brand === 'Kia' || brand === 'Hyundai') {
      fuelType = 'Diesel';
      driveType = 'Na przednie koła (FWD)';
      transmission = 'Manualna 6-biegowa';
      bodyType = 'Hatchback';

      if (cleanedVin.includes('ED')) {
        suggestedModel = 'Ceed I';
        suggestedEngine = '1.6 CRDi (115 KM)';
        suggestedEngineDesignation = 'D4FB';
        engineCapacity = '1582 cm³';
        powerHp = '115 KM';
        bodyType = 'Hatchback / Kombi (SW)';
      } else if (cleanedVin.includes('JD')) {
        suggestedModel = 'Ceed II';
        suggestedEngine = '1.6 CRDi (110 KM)';
        suggestedEngineDesignation = 'D4FB';
        engineCapacity = '1582 cm³';
        powerHp = '110 KM';
        bodyType = 'Hatchback / Kombi (SW)';
      } else if (cleanedVin.includes('FD')) {
        suggestedModel = 'i30 I';
        suggestedEngine = '1.6 CRDi (115 KM)';
        suggestedEngineDesignation = 'D4FB';
        engineCapacity = '1582 cm³';
        powerHp = '115 KM';
        bodyType = 'Hatchback / Kombi';
      } else if (cleanedVin.includes('GD')) {
        suggestedModel = 'i30 II';
        suggestedEngine = '1.6 CRDi (110 KM)';
        suggestedEngineDesignation = 'D4FB';
        engineCapacity = '1582 cm³';
        powerHp = '110 KM';
        bodyType = 'Hatchback / Kombi';
      } else if (cleanedVin.includes('SL') || cleanedVin.includes('QL')) {
        suggestedModel = brand === 'Kia' ? 'Sportage III' : 'ix35';
        suggestedEngine = '1.7 CRDi (115 KM)';
        suggestedEngineDesignation = 'D4FD';
        engineCapacity = '1685 cm³';
        powerHp = '115 KM';
        bodyType = 'SUV';
      }
    }
  }

  // Set country of production based on WMI
  if (cleanedVin.length >= 2) {
    const wmi2 = cleanedVin.substring(0, 2);
    const countryMap: Record<string, string> = {
      'WP': 'Niemcy', 'W0': 'Niemcy', 'WA': 'Niemcy', 'W1': 'Niemcy', 'WD': 'Niemcy', 'WV': 'Niemcy',
      'TM': 'Czechy', 'VS': 'Hiszpania', 'VF': 'Francja', 'UU': 'Rumunia', 'ZA': 'Włochy', 'Z0': 'Włochy',
      'JN': 'Japonia', 'JT': 'Japonia', 'JM': 'Japonia', 'JS': 'Japonia', 'KL': 'Korea Południowa',
      'KM': 'Korea Południowa', 'KN': 'Korea Południowa', 'SH': 'Wielka Brytania', 'SJ': 'Wielka Brytania',
      'SB': 'Wielka Brytania', '1F': 'USA', '1D': 'USA', '1G': 'USA', '1C': 'USA', '2F': 'Kanada',
      '2G': 'Kanada', '3G': 'Meksyk', '3C': 'Meksyk', 'PL': 'Polska', 'SU': 'Polska'
    };
    if (countryMap[wmi2]) {
      factoryLocation = countryMap[wmi2];
    } else {
      const firstChar = cleanedVin.charAt(0);
      if (firstChar === 'S') factoryLocation = 'Wielka Brytania';
      else if (firstChar === 'W') factoryLocation = 'Niemcy';
      else if (firstChar === 'J') factoryLocation = 'Japonia';
      else if (firstChar === 'K') factoryLocation = 'Korea Południowa';
      else if (['1', '2', '3', '4', '5'].includes(firstChar)) factoryLocation = 'Ameryka Północna';
      else if (['L', 'M', 'N', 'P', 'R'].includes(firstChar)) factoryLocation = 'Azja';
      else if (['V', 'X', 'Y', 'Z'].includes(firstChar)) factoryLocation = 'Europa';
    }
  }

  // Pre-fill model list if we found a suggested local model
  if (suggestedModel && !possibleModels.includes(suggestedModel)) {
    possibleModels = [suggestedModel, ...possibleModels];
  }

  return {
    brand,
    year,
    possibleModels,
    suggestedModel: suggestedModel || (possibleModels[0] || ''),
    suggestedEngine: suggestedEngine || '',
    suggestedEngineDesignation: suggestedEngineDesignation || '',
    bodyType,
    driveType,
    transmission,
    fuelType,
    powerHp,
    factoryLocation,
    equipmentVersion,
    engineCapacity: engineCapacity || ''
  };
}

/**
 * Validates a VIN number (17 alphanumeric characters, excluding I, O, Q)
 */
export function validateVIN(vin: string): boolean {
  const cleanedVin = vin.toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (cleanedVin.length !== 17) return false;
  
  // VIN must not contain I, O, Q
  return !/[IOQ]/.test(cleanedVin);
}

/**
 * Formats phone numbers to Polish or general visual format
 */
export function formatPhoneNumber(phone: string): string {
  const cleaned = phone.replace(/\D/g, '');
  if (cleaned.length === 9) {
    return `${cleaned.slice(0, 3)} ${cleaned.slice(3, 6)} ${cleaned.slice(6, 9)}`;
  } else if (cleaned.length === 11 && cleaned.startsWith('48')) {
    return `+48 ${cleaned.slice(2, 5)} ${cleaned.slice(5, 8)} ${cleaned.slice(8, 11)}`;
  }
  return phone;
}

/**
 * Formats currency in PLN
 */
export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('pl-PL', { style: 'currency', currency: 'PLN' }).format(amount);
}

/**
 * Formats Date to Polish locales
 */
export function formatDate(dateString: string): string {
  if (!dateString) return '';
  try {
    const trimmed = dateString.trim();
    // YYYY-MM-DD date-only string
    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
      const [year, month, day] = trimmed.split('-').map(Number);
      const date = new Date(year, month - 1, day);
      return date.toLocaleDateString('pl-PL', {
        year: 'numeric',
        month: 'long',
        day: 'numeric'
      });
    }

    const date = new Date(trimmed);
    if (isNaN(date.getTime())) return dateString;

    return date.toLocaleDateString('pl-PL', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  } catch (e) {
    return dateString;
  }
}

/**
 * Custom robust string hash function (similar to FNV-1a / DJB2 combination)
 */
export function simpleHash(str: string): string {
  let hash = 2166136261; // FNV-1a 32-bit offset basis
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    // Multiply by FNV-1a 32-bit prime (16777619)
    hash += (hash << 1) + (hash << 4) + (hash << 7) + (hash << 8) + (hash << 24);
  }
  return Math.abs(hash).toString(16).toUpperCase().padStart(8, '0');
}

/**
 * Generates a professional license key tied to the company NIP and Name
 */
export function generateLicenseKey(nip: string, companyName: string): string {
  const cleanNip = nip.replace(/[^A-Z0-9]/gi, '').toUpperCase();
  const cleanName = companyName.trim().substring(0, 10).toUpperCase().replace(/[^A-Z0-9]/gi, '');
  
  // A secure salt used for licensing
  const salt = "MOTO-KARTOTEKA-2026-ENTERPRISE-SECRET-SALT-X9Y2";
  
  // Hash parts
  const nipHash = simpleHash(`${cleanNip}-${salt}`);
  const nameHash = simpleHash(`${cleanName}-${salt}`);
  
  const part1 = nipHash.substring(0, 4);
  const part2 = nameHash.substring(0, 4);
  const part3 = nipHash.substring(4, 8);
  const part4 = simpleHash(`${part1}-${part2}-${part3}-${salt}`).substring(0, 4);
  
  return `MOTO-${part1}-${part2}-${part3}-${part4}`;
}

/**
 * Validates whether a license key matches the company's NIP and Name
 */
export function validateLicenseKey(licenseKey: string, nip: string, companyName: string): boolean {
  if (!licenseKey) return false;
  const expectedKey = generateLicenseKey(nip, companyName);
  return licenseKey.trim().toUpperCase() === expectedKey;
}

/**
 * Helper to get a cookie value
 */
export function getCookie(name: string): string | null {
  if (typeof document === 'undefined') return null;
  const value = `; ${document.cookie}`;
  const parts = value.split(`; ${name}=`);
  if (parts.length === 2) return parts.pop()?.split(';').shift() || null;
  return null;
}

/**
 * Helper to set a cookie value
 */
export function setCookie(name: string, value: string, days = 3650) {
  if (typeof document === 'undefined') return;
  const d = new Date();
  d.setTime(d.getTime() + (days * 24 * 60 * 60 * 1000));
  const expires = `expires=${d.toUTCString()}`;
  document.cookie = `${name}=${value};${expires};path=/;SameSite=Lax`;
}

/**
 * Gets the resilient trial start date from multiple sources (localStorage, cookies)
 */
export function getResilientTrialStartDate(): number | null {
  const sources = [
    localStorage.getItem('__moto_system_anchor__'),
    localStorage.getItem('_db_v2_migration_tick'),
    getCookie('__moto_tr_st__')
  ];
  
  const validTimestamps = sources
    .map(val => (val ? parseInt(val, 10) : NaN))
    .filter(num => !isNaN(num) && num > 0);
    
  if (validTimestamps.length > 0) {
    // Return the earliest timestamp to prevent resetting by clearing just one source
    return Math.min(...validTimestamps);
  }
  return null;
}

/**
 * Sets the resilient trial start date in multiple locations
 */
export function setResilientTrialStartDate(timestamp: number) {
  const tsStr = timestamp.toString();
  localStorage.setItem('__moto_system_anchor__', tsStr);
  localStorage.setItem('_db_v2_migration_tick', tsStr);
  setCookie('__moto_tr_st__', tsStr);
}

/**
 * Set tamper flag
 */
export function setResilientTamper() {
  localStorage.setItem('__moto_system_tamper__', 'true');
  setCookie('__moto_system_tamper__', 'true');
}

/**
 * Get tamper status
 */
export function getResilientTamper(): boolean {
  return localStorage.getItem('__moto_system_tamper__') === 'true' || getCookie('__moto_system_tamper__') === 'true';
}

/**
 * Check if the trial has expired or has been tampered with
 */
export interface TrialStatus {
  isExpired: boolean;
  daysLeft: number;
  hoursLeft: number;
  minutesLeft: number;
  secondsLeft: number;
  totalSecondsLeft: number;
}

export function getDetailedTrialStatus(): TrialStatus {
  if (getResilientTamper()) {
    return { isExpired: true, daysLeft: 0, hoursLeft: 0, minutesLeft: 0, secondsLeft: 0, totalSecondsLeft: 0 };
  }

  // System clock tampering check
  const now = Date.now();
  const lastTickStr = localStorage.getItem('__moto_last_tick__');
  const lastTick = lastTickStr ? parseInt(lastTickStr, 10) : 0;
  
  if (lastTick > 0 && now < lastTick - 600000) { // 10 minutes tolerance
    setResilientTamper();
    return { isExpired: true, daysLeft: 0, hoursLeft: 0, minutesLeft: 0, secondsLeft: 0, totalSecondsLeft: 0 };
  }
  
  // Save current tick for future tamper checks
  localStorage.setItem('__moto_last_tick__', now.toString());

  let startDate = getResilientTrialStartDate();
  if (!startDate) {
    startDate = Date.now();
    setResilientTrialStartDate(startDate);
  }

  const diffMs = now - startDate;
  const totalDurationMs = 14 * 24 * 60 * 60 * 1000;
  const remainingMs = totalDurationMs - diffMs;

  if (remainingMs <= 0) {
    return { isExpired: true, daysLeft: 0, hoursLeft: 0, minutesLeft: 0, secondsLeft: 0, totalSecondsLeft: 0 };
  }

  const totalSecondsLeft = Math.floor(remainingMs / 1000);
  const daysLeft = Math.floor(totalSecondsLeft / (24 * 3600));
  const hoursLeft = Math.floor((totalSecondsLeft % (24 * 3600)) / 3600);
  const minutesLeft = Math.floor((totalSecondsLeft % 3600) / 60);
  const secondsLeft = totalSecondsLeft % 60;

  return {
    isExpired: false,
    daysLeft,
    hoursLeft,
    minutesLeft,
    secondsLeft,
    totalSecondsLeft
  };
}

export function isTrialExpired(): boolean {
  return getDetailedTrialStatus().isExpired;
}

export function normalizeSearchString(str: string | undefined | null): string {
  if (!str) return '';
  return str
    .toLowerCase()
    .replace(/ł/g, 'l')
    .replace(/Ł/g, 'l')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

export interface SearchFields {
  text?: (string | number | undefined | null)[];
  codes?: (string | number | undefined | null)[];
}

const BRAND_ALIASES: Record<string, string[]> = {
  'vw': ['volkswagen'],
  'volkswagen': ['vw'],
  'merc': ['mercedes', 'mercedes-benz'],
  'mercedes': ['merc', 'mercedes-benz'],
  'chevy': ['chevrolet'],
  'chevrolet': ['chevy'],
  'alfa': ['alfa romeo'],
  'bmw': ['bawarja', 'bimmer']
};

/**
 * Advanced, high-precision matching logic for vehicles, repairs, parts, clients, blacklist and calendar events.
 * Eliminates false positives by distinguishing general text fields from code/phone/number identifier fields,
 * and requiring exact component or word matches for codes and short numbers.
 */
export function matchSearchQuery(
  fieldsInput: SearchFields | string | (string | number | undefined | null)[],
  query: string
): boolean {
  if (!query || !query.trim()) return true;

  const normQuery = normalizeSearchString(query);
  if (!normQuery) return true;

  let textFields: string[] = [];
  let codeFields: string[] = [];

  if (fieldsInput && typeof fieldsInput === 'object' && !Array.isArray(fieldsInput)) {
    const fObj = fieldsInput as SearchFields;
    textFields = (fObj.text || []).map(f => (f !== undefined && f !== null ? String(f) : '')).filter(Boolean);
    codeFields = (fObj.codes || []).map(f => (f !== undefined && f !== null ? String(f) : '')).filter(Boolean);
  } else if (Array.isArray(fieldsInput)) {
    textFields = fieldsInput.map(f => (f !== undefined && f !== null ? String(f) : '')).filter(Boolean);
  } else if (typeof fieldsInput === 'string') {
    textFields = [fieldsInput];
  }

  // Pre-normalize text fields
  const normTextFields = textFields.map(f => normalizeSearchString(f)).filter(Boolean);

  // Pre-normalize code fields and break them down into raw string, clean string, and sub-components
  const codeObjects = codeFields.map(f => {
    const raw = normalizeSearchString(f);
    const clean = raw.replace(/[^a-z0-9]/g, '');
    const components = raw.split(/[^a-z0-9]+/).filter(Boolean);
    return { raw, clean, components };
  }).filter(c => c.raw.length > 0);

  // Tokenize multi-word search query
  const queryTokens = normQuery.split(/\s+/).filter(Boolean);
  if (queryTokens.length === 0) return true;

  // EVERY query token must match at least one text or code field
  return queryTokens.every(token => {
    // Skip country code '+48' or '48' if part of multi-token query
    if ((token === '48' || token === '+48') && queryTokens.length > 1) {
      return true;
    }

    let tokenVariants = [token];
    if (token.startsWith('#')) {
      const strippedHash = token.replace(/^#+/, '');
      if (strippedHash) tokenVariants.push(strippedHash);
    }
    const cleanOnlyToken = token.replace(/[^a-z0-9]/gi, '');
    if (cleanOnlyToken && !tokenVariants.includes(cleanOnlyToken)) {
      tokenVariants.push(cleanOnlyToken);
    }
    if (BRAND_ALIASES[token]) {
      tokenVariants.push(...BRAND_ALIASES[token]);
    }

    return tokenVariants.some(variant => {
      const varNorm = normalizeSearchString(variant);
      if (!varNorm) return false;
      const varClean = varNorm.replace(/[^a-z0-9]/g, '');

      // 1. Text fields matching:
      const textMatch = normTextFields.some(fieldNorm => {
        if (!fieldNorm) return false;
        if (fieldNorm.includes(varNorm)) {
          // If token is a single character, ensure it matches a word boundary or starts a word
          if (varNorm.length === 1) {
            const words = fieldNorm.split(/\s+/);
            return words.some(w => w.startsWith(varNorm));
          }
          return true;
        }
        return false;
      });
      if (textMatch) return true;

      // 2. Code fields matching:
      const codeMatch = codeObjects.some(c => {
        // A) Raw exact substring match (e.g. "NPR/0001" or "+48 501" or "WI 123")
        if (c.raw.includes(varNorm)) {
          // If varNorm is very short (1-2 chars), check if it's a discrete component or prefix
          if (varNorm.length <= 2) {
            return c.components.some(comp => comp === varNorm || comp.startsWith(varNorm));
          }
          return true;
        }

        if (!varClean) return false;

        // B) Exact clean match (e.g. "WI12345" === "wi12345" or "501202303" === "501202303")
        if (c.clean === varClean) return true;

        // C) Component match (e.g. repair number "NPR/0001/2026" has components "npr", "0001", "2026")
        const compMatch = c.components.some(comp => {
          if (comp === varClean) return true;
          // Number comparison: e.g. query "1" or "01" matches component "0001"
          const compNum = parseInt(comp, 10);
          const varNum = parseInt(varClean, 10);
          if (!isNaN(compNum) && !isNaN(varNum) && compNum === varNum) {
            return true;
          }
          if (varClean.length >= 3 && comp.startsWith(varClean)) return true;
          return false;
        });
        if (compMatch) return true;

        // D) Substring clean match ONLY for long clean codes (e.g. license plates, phone numbers, VINs)
        if (varClean.length >= 3) {
          if (c.clean.startsWith(varClean) || c.clean.endsWith(varClean)) return true;
        }
        if (varClean.length >= 4 && c.clean.length >= 6) {
          if (c.clean.includes(varClean)) return true;
        }

        return false;
      });

      return codeMatch;
    });
  });
}

let globalAudioCtx: AudioContext | null = null;

function getSharedAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!globalAudioCtx) {
    const AudioCtxClass = window.AudioContext || (window as any).webkitAudioContext;
    if (AudioCtxClass) {
      globalAudioCtx = new AudioCtxClass();
    }
  }
  if (globalAudioCtx && globalAudioCtx.state === 'suspended') {
    globalAudioCtx.resume().catch(() => {});
  }
  return globalAudioCtx;
}

if (typeof window !== 'undefined') {
  const unlockAudio = () => {
    const ctx = getSharedAudioContext();
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
  };
  ['click', 'touchstart', 'keydown', 'pointerdown'].forEach(evt => {
    window.addEventListener(evt, unlockAudio, { passive: true });
  });
}

function playChimes(ctx: AudioContext) {
  try {
    const now = ctx.currentTime;

    // Sequence of vibrant alarm notes (E5 -> G#5 -> B5 -> E6) repeated twice
    const notes = [
      { freq: 659.25, start: 0, duration: 0.25, vol: 0.5 },    // E5
      { freq: 830.61, start: 0.15, duration: 0.25, vol: 0.5 }, // G#5
      { freq: 987.77, start: 0.30, duration: 0.25, vol: 0.6 }, // B5
      { freq: 1318.51, start: 0.45, duration: 0.5, vol: 0.7 }, // E6
      
      // Repeat burst
      { freq: 659.25, start: 0.8, duration: 0.25, vol: 0.5 },
      { freq: 830.61, start: 0.95, duration: 0.25, vol: 0.5 },
      { freq: 987.77, start: 1.10, duration: 0.25, vol: 0.6 },
      { freq: 1318.51, start: 1.25, duration: 0.6, vol: 0.8 },
    ];

    notes.forEach(note => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      
      osc.type = 'triangle'; // Richer and louder sound than pure sine
      osc.frequency.setValueAtTime(note.freq, now + note.start);
      
      gain.gain.setValueAtTime(0.0001, now + note.start);
      gain.gain.linearRampToValueAtTime(note.vol, now + note.start + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + note.start + note.duration);
      
      osc.connect(gain);
      gain.connect(ctx.destination);
      
      osc.start(now + note.start);
      osc.stop(now + note.start + note.duration);
    });
  } catch (err) {
    console.warn('Error playing chimes:', err);
  }
}

/**
 * Synthesizes an audible alarm chime reminder alert using Web Audio API.
 */
export function playReminderSound() {
  try {
    const ctx = getSharedAudioContext();
    if (!ctx) return;

    if (ctx.state === 'suspended') {
      ctx.resume().then(() => playChimes(ctx)).catch(() => playChimes(ctx));
    } else {
      playChimes(ctx);
    }
  } catch (e) {
    console.warn('Audio synthesis unavailable or blocked:', e);
  }
}

/**
 * Normalizes any date string (YYYY-MM-DD, DD.MM.YYYY, DD/MM/YYYY, etc.) to canonical 'YYYY-MM-DD'.
 */
export function normalizeDateStr(dStr: string): string {
  if (!dStr) return '';
  const clean = dStr.trim();
  let y = 0, m = 0, d = 0;
  if (clean.includes('-')) {
    const parts = clean.split('-').map(Number);
    if (parts[0] > 1000) { y = parts[0]; m = parts[1]; d = parts[2]; }
    else { d = parts[0]; m = parts[1]; y = parts[2]; }
  } else if (clean.includes('.')) {
    const parts = clean.split('.').map(Number);
    if (parts[0] > 1000) { y = parts[0]; m = parts[1]; d = parts[2]; }
    else { d = parts[0]; m = parts[1]; y = parts[2]; }
  } else if (clean.includes('/')) {
    const parts = clean.split('/').map(Number);
    if (parts[0] > 1000) { y = parts[0]; m = parts[1]; d = parts[2]; }
    else { d = parts[0]; m = parts[1]; y = parts[2]; }
  }
  if (!y || !m || !d || isNaN(y) || isNaN(m) || isNaN(d)) return clean;
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

/**
 * Returns offset in minutes for calendar reminder codes.
 */
export function getReminderOffsetMinutes(reminderCode: string): number | null {
  if (!reminderCode || reminderCode === 'none' || reminderCode === '') return null;
  if (reminderCode === 'at_time' || reminderCode === 'email_booking' || reminderCode === 'phone_confirm') return 0;
  if (reminderCode === '5m') return 5;
  if (reminderCode === '10m') return 10;
  if (reminderCode === '15m') return 15;
  if (reminderCode === '30m') return 30;
  if (reminderCode === '45m') return 45;
  if (reminderCode === '1h' || reminderCode === 'phone_day') return 60;
  if (reminderCode === '2h' || reminderCode === '2h_sms') return 120;
  if (reminderCode === '3h' || reminderCode === '3h_sms') return 180;
  if (reminderCode === '12h') return 720;
  if (reminderCode === '24h' || reminderCode === '24h_sms' || reminderCode === 'email_24h') return 1440;
  if (reminderCode === '48h') return 2880;
  return 0;
}

/**
 * Human readable label for reminder codes.
 */
export function getReminderLabel(reminderCode: string): string {
  switch (reminderCode) {
    case 'at_time': return '🔔 Dźwiękowe: W momencie wydarzenia';
    case '5m': return '🔔 Dźwiękowe: 5 minut przed';
    case '10m': return '🔔 Dźwiękowe: 10 minut przed';
    case '15m': return '🔔 Dźwiękowe: 15 minut przed';
    case '30m': return '🔔 Dźwiękowe: 30 minut przed';
    case '45m': return '🔔 Dźwiękowe: 45 minut przed';
    case '1h': return '🔔 Dźwiękowe: 1 godzina przed';
    case '2h':
    case '2h_sms': return '🔔 Dźwiękowe: 2 godziny przed';
    case '3h':
    case '3h_sms': return '🔔 Dźwiękowe: 3 godziny przed';
    case '12h': return '🔔 Dźwiękowe: 12 godzin przed';
    case '24h':
    case '24h_sms': return '🔔 Dźwiękowe: 24 godziny przed';
    case '48h': return '🔔 Dźwiękowe: 48 godzin przed';
    case 'email_24h': return 'E-mail (24h przed)';
    case 'email_booking': return 'Potwierdzenie rezerwacji';
    case 'phone_day': return 'Telefon (w dniu wizyty)';
    case 'phone_confirm': return 'Telefon (potwierdzenie terminu)';
    default: return reminderCode || 'Przypomnienie';
  }
}

export interface SendEmailPayload {
  subject: string;
  body?: string;
  clientFields?: Record<string, string>;
  smtpConfig?: any;
  toEmail?: string;
}

export interface SendEmailResult {
  success: boolean;
  message?: string;
  error?: string;
  provider?: string;
}

/**
 * Universal resilient email sending helper for both web environment and Electron desktop EXE app.
 */
export async function sendUnifiedEmail(payload: SendEmailPayload): Promise<SendEmailResult> {
  const targetEmail = (payload.toEmail || payload.smtpConfig?.toEmail || "kadwaolsztyn@gmail.com").trim();
  const useSmtp = localStorage.getItem('moto_use_smtp') === 'true';
  const smtpConfigRaw = localStorage.getItem('moto_smtp_config');
  let effectiveSmtpConfig = payload.smtpConfig;
  
  if (!effectiveSmtpConfig && useSmtp && smtpConfigRaw) {
    try { effectiveSmtpConfig = JSON.parse(smtpConfigRaw); } catch (e) {}
  }

  const normalizedPayload: SendEmailPayload = {
    ...payload,
    toEmail: targetEmail,
    smtpConfig: effectiveSmtpConfig || undefined
  };

  // 1. Desktop App mode (Electron): Use IPC handler in main.cjs (has native Node nodemailer & fetch, bypasses CORS/file:// restrictions)
  if (typeof window !== 'undefined' && window.electronAPI && typeof (window.electronAPI as any).sendEmail === 'function') {
    try {
      const res = await (window.electronAPI as any).sendEmail(normalizedPayload);
      if (res && res.success) {
        return res;
      }
      if (res && res.error) {
        console.warn("[ELECTRON EMAIL IPC] Returned error:", res.error);
        if (effectiveSmtpConfig) {
          return res;
        }
      }
    } catch (ipcErr: any) {
      console.warn("[ELECTRON EMAIL IPC] Exception:", ipcErr?.message || ipcErr);
    }
  }

  // 2. Direct client-side FormSubmit API POST
  try {
    const fsFields: Record<string, string> = {
      _subject: payload.subject,
      _captcha: "false",
      _template: "table"
    };

    if (payload.clientFields && Object.keys(payload.clientFields).length > 0) {
      Object.assign(fsFields, payload.clientFields);
    } else if (payload.body) {
      fsFields.message = payload.body;
    }

    const fsRes = await fetch(`https://formsubmit.co/ajax/${encodeURIComponent(targetEmail)}`, {
      method: "POST",
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
        'Origin': 'https://moto-kartoteka.app',
        'Referer': 'https://moto-kartoteka.app/'
      },
      body: JSON.stringify(fsFields)
    });

    const fsData = await fsRes.json().catch(() => null);
    const msgStr = String(fsData?.message || fsData?.error || '');

    if (msgStr.toLowerCase().includes('activate') || msgStr.toLowerCase().includes('activation') || msgStr.toLowerCase().includes('actived')) {
      return {
        success: true,
        provider: 'formsubmit_activation_needed',
        message: `FormSubmit wysłał jednorazowy e-mail aktywacyjny na adres ${targetEmail}. Sprawdź swoją skrzynkę odbiorczą (oraz SPAM) i kliknij 'Activate Form'!`
      };
    }

    if (fsRes.ok && (fsData?.success === "true" || fsData?.success === true || msgStr.toLowerCase().includes('successful'))) {
      return {
        success: true,
        provider: 'formsubmit_direct',
        message: `E-mail został pomyślnie wysłany na adres ${targetEmail}!`
      };
    }
  } catch (fsErr) {
    console.warn("[SEND EMAIL] FormSubmit direct fetch error:", fsErr);
  }

  // 3. Server endpoint (/api/send-email-feedback) when running in Express web server
  try {
    const bodyLines = payload.body || (payload.clientFields ? Object.entries(payload.clientFields).map(([k, v]) => `${k}:\n${v}`).join('\n\n') : '');
    const res = await fetch('/api/send-email-feedback', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        subject: payload.subject,
        body: bodyLines,
        clientFields: payload.clientFields,
        toEmail: targetEmail,
        smtpConfig: effectiveSmtpConfig
      })
    });

    if (res.ok) {
      const data = await res.json().catch(() => null);
      if (data && data.success) {
        return {
          success: true,
          provider: data.provider || 'backend_smtp',
          message: data.message || `E-mail został pomyślnie wysłany na adres ${targetEmail}!`
        };
      } else if (data && data.error) {
        return { success: false, error: data.error };
      }
    }
  } catch (apiErr) {
    console.warn("[SEND EMAIL] Backend API error:", apiErr);
  }

  // 4. Web3Forms API fallback
  try {
    const bodyLines = payload.body || (payload.clientFields ? Object.entries(payload.clientFields).map(([k, v]) => `${k}:\n${v}`).join('\n\n') : '');
    const w3Res = await fetch('https://api.web3forms.com/submit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
      body: JSON.stringify({
        access_key: "43a9926d-4767-4d92-bb50-5147be88f217",
        email: targetEmail,
        subject: payload.subject,
        message: bodyLines,
        from_name: "Moto-Kartoteka Terminarz"
      })
    });

    if (w3Res.ok) {
      const w3Data = await w3Res.json().catch(() => null);
      if (w3Data && w3Data.success) {
        return {
          success: true,
          provider: 'web3forms',
          message: `E-mail został pomyślnie wysłany na adres ${targetEmail}!`
        };
      }
    }
  } catch (w3Err) {
    console.warn("[SEND EMAIL] Web3Forms error:", w3Err);
  }

  return {
    success: false,
    error: `Nie udało się automatycznie dostarczyć e-maila na adres ${targetEmail}. Sprawdź połączenie internetowe lub dane serwera SMTP w ustawieniach.`
  };
}

/**
 * Format custom logo string ensuring correct data URI prefix for base64 images
 */
export function formatLogoSrc(logo: string | null | undefined): string | null {
  if (!logo) return null;
  const trimmed = logo.trim();
  if (!trimmed || trimmed === 'null' || trimmed === 'undefined') return null;
  if (trimmed.startsWith('data:image/') || trimmed.startsWith('http://') || trimmed.startsWith('https://') || trimmed.startsWith('blob:')) {
    return trimmed;
  }
  // If raw base64 string without data prefix
  return `data:image/png;base64,${trimmed}`;
}

