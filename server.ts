import express from "express";
import path from "path";
import dotenv from "dotenv";
import fs from "fs";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";
import nodemailer from "nodemailer";

dotenv.config();

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json({ limit: "50mb" }));
  app.use(express.urlencoded({ limit: "50mb", extended: true }));

  // Initialize Gemini AI
  const apiKey = process.env.GEMINI_API_KEY;
  const ai = apiKey ? new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      }
    }
  }) : null;

  async function generateContentWithFallback(prompt: string, responseMimeType?: string): Promise<string> {
    if (!ai) throw new Error("GoogleGenAI is not initialized");
    // We prioritize gemini-3.5-flash as the primary stable model recommended for basic text tasks.
    // We keep gemini-2.5-flash as a secondary fallback.
    const modelsToTry = ["gemini-3.5-flash", "gemini-2.5-flash"];
    let lastError: any = null;
    
    for (const model of modelsToTry) {
      // For each model, we do up to 3 retries with exponential backoff 
      // in case of transient 503 "Service Unavailable" or temporary rate limits.
      const maxRetries = 3;
      
      for (let attempt = 1; attempt <= maxRetries; attempt++) {
        try {
          const response = await ai.models.generateContent({
            model,
            contents: prompt,
            config: responseMimeType ? { responseMimeType } : undefined
          });
          if (response && response.text) {
            return response.text;
          }
        } catch (err: any) {
          const errMsg = err.message || JSON.stringify(err);
          console.warn(`Próba z modelem ${model} (próba ${attempt}/${maxRetries}) nie powiodła się:`, errMsg);
          lastError = err;
          
          if (attempt < maxRetries) {
            // Exponential backoff delay (800ms, then 1600ms)
            const delay = 800 * attempt;
            await new Promise(resolve => setTimeout(resolve, delay));
          }
        }
      }
    }
    throw lastError || new Error("Generowanie treści nie powiodło się dla wszystkich modeli.");
  }

  function cleanAndParseJson(text: string): any {
    let cleaned = text.trim();
    // Strip markdown formatting if any
    if (cleaned.startsWith("```")) {
      cleaned = cleaned.replace(/^```[a-zA-Z]*\s*/, "").replace(/\s*```$/, "");
    }
    cleaned = cleaned.trim();
    return JSON.parse(cleaned);
  }

  // Collective VIN Learning Module
  const LEARNING_FILE = path.join(process.cwd(), "vin_learning.json");

  interface LearnedSpec {
    brand?: string;
    model?: string;
    year?: number;
    engine?: string;
    engineDesignation?: string;
    bodyType?: string;
    driveType?: string;
    transmission?: string;
    factoryLocation?: string;
    equipmentVersion?: string;
    fuelType?: string;
    powerHp?: string;
    possibleModels?: string[];
  }

  interface VinLearningDb {
    exact: Record<string, LearnedSpec>;
    patterns: Record<string, LearnedSpec>;
  }

  function loadLearningDb(): VinLearningDb {
    try {
      if (fs.existsSync(LEARNING_FILE)) {
        const data = fs.readFileSync(LEARNING_FILE, "utf-8");
        return JSON.parse(data);
      }
    } catch (err) {
      console.error("Error reading VIN learning database:", err);
    }
    return { exact: {}, patterns: {} };
  }

  function saveLearningDb(db: VinLearningDb) {
    try {
      fs.writeFileSync(LEARNING_FILE, JSON.stringify(db, null, 2), "utf-8");
    } catch (err) {
      console.error("Error writing VIN learning database:", err);
    }
  }

  const YEAR_CODES_SERVER: Record<string, number> = {
    'V': 1997, 'W': 1998, 'X': 1999,
    'Y': 2000, '1': 2001, '2': 2002, '3': 2003, '4': 2004, '5': 2005, '6': 2006, '7': 2007, '8': 2008, '9': 2009,
    'A': 2010, 'B': 2011, 'C': 2012, 'D': 2013, 'E': 2014, 'F': 2015, 'G': 2016, 'H': 2017, 'J': 2018, 'K': 2019,
    'L': 2020, 'M': 2021, 'N': 2022, 'P': 2023, 'R': 2024, 'S': 2025, 'T': 2026
  };

  // API Route for VIN Decoding
  app.post("/api/decode-vin", async (req, res) => {
    try {
      const { vin, localSuggestion } = req.body;

      if (!vin) {
        return res.status(400).json({ error: "Numer VIN jest wymagany" });
      }

      const cleanedVin = vin.toUpperCase().replace(/[^A-Z0-9]/g, '');

      // Check collective learning database first
      const db = loadLearningDb();
      
      // 1. Exact match has priority 1
      if (db.exact[cleanedVin]) {
        console.log(`[LEARNING] Correcting decode with exact matching spec for: ${cleanedVin}`);
        return res.json({
          ...db.exact[cleanedVin],
          decodedBy: 'collective'
        });
      }

      // 2. Pattern match (WMI + VDS + Year) has priority 2
      if (cleanedVin.length >= 10) {
        const yearChar = cleanedVin.charAt(9);
        const patternKey = cleanedVin.substring(0, 8) + "_" + yearChar;
        if (db.patterns[patternKey]) {
          console.log(`[LEARNING] Correcting decode with pattern matching spec for similar car: ${patternKey}`);
          return res.json({
            ...db.patterns[patternKey],
            decodedBy: 'collective'
          });
        }
      }

      // Local fallback representation
      const fallbackData = {
        brand: (localSuggestion && localSuggestion.brand) || "Nieznana marka",
        model: (localSuggestion && localSuggestion.suggestedModel) || (localSuggestion && localSuggestion.possibleModels && localSuggestion.possibleModels[0]) || "Nieznany model",
        year: (localSuggestion && localSuggestion.year) || new Date().getFullYear(),
        engine: (localSuggestion && localSuggestion.suggestedEngine) || "Nieznany silnik",
        engineDesignation: (localSuggestion && localSuggestion.suggestedEngineDesignation) || "Nieznane oznaczenie",
        possibleModels: (localSuggestion && localSuggestion.possibleModels) || [],
        bodyType: (localSuggestion && localSuggestion.bodyType) || "Sedan / Hatchback / Kombi",
        driveType: (localSuggestion && localSuggestion.driveType) || "Na przednie koła (FWD)",
        transmission: (localSuggestion && localSuggestion.transmission) || "Manualna 6-biegowa",
        factoryLocation: "",
        equipmentVersion: "",
        fuelType: "Benzyna / Diesel",
        powerHp: ""
      };

      // 1. Try fetching official vehicle specification from NHTSA API
      let nhtsaData: any = null;
      try {
        const nhtsaResponse = await fetch(`https://vpic.nhtsa.dot.gov/api/vehicles/DecodeVinValues/${encodeURIComponent(vin)}?format=json`);
        if (nhtsaResponse.ok) {
          const nhtsaJson = await nhtsaResponse.json();
          if (nhtsaJson.Results && nhtsaJson.Results[0]) {
            const result = nhtsaJson.Results[0];
            // Verify if NHTSA successfully identified the brand (Make)
            if (result.Make && result.Make.trim() !== "") {
              nhtsaData = result;
              console.log(`NHTSA successfully decoded VIN: ${vin} -> Make: ${result.Make}, Model: ${result.Model}, Year: ${result.ModelYear}`);
            }
          }
        }
      } catch (nhtsaErr) {
        console.warn("Błąd podczas pobierania danych z bazy NHTSA (używam bezpośredniego dekodowania AI):", nhtsaErr);
      }

      if (!ai) {
        console.warn("Brak skonfigurowanego klucza API Gemini. Zwracam lokalną lub NHTSA sugestię.");
        if (nhtsaData) {
          const nBrand = nhtsaData.Make.charAt(0) + nhtsaData.Make.slice(1).toLowerCase();
          return res.json({
            brand: nBrand,
            model: nhtsaData.Model || "Nieznany model",
            year: Number(nhtsaData.ModelYear) || new Date().getFullYear(),
            engine: nhtsaData.DisplacementL ? `${nhtsaData.DisplacementL}L ${nhtsaData.FuelTypePrimary || ""}` : "Nieznany silnik",
            engineDesignation: "",
            possibleModels: nhtsaData.Model ? [nhtsaData.Model] : [],
            bodyType: nhtsaData.BodyClass || "Sedan / Hatchback / Kombi",
            driveType: nhtsaData.DriveType || "Na przednie koła (FWD)",
            transmission: nhtsaData.TransmissionStyle || "Manualna",
            factoryLocation: nhtsaData.PlantCountry || "",
            equipmentVersion: nhtsaData.Trim || "",
            fuelType: nhtsaData.FuelTypePrimary || "",
            powerHp: nhtsaData.EngineHP ? `${nhtsaData.EngineHP} KM` : "",
            decodedBy: 'local'
          });
        }
        return res.json({ ...fallbackData, decodedBy: 'local' });
      }

      // Build context from NHTSA
      let nhtsaHint = "";
      if (nhtsaData) {
        nhtsaHint = `
DANE Z OFICJALNEJ BAZY HOMOLOGACYJNEJ (NHTSA):
- Marka (Make): ${nhtsaData.Make}
- Model fabryczny (Model): ${nhtsaData.Model}
- Rok modelowy (Model Year): ${nhtsaData.ModelYear}
- Pojemność silnika (Displacement): ${nhtsaData.DisplacementL} L
- Moc silnika (HP): ${nhtsaData.EngineHP} KM
- Rodzaj paliwa (Fuel Type): ${nhtsaData.FuelTypePrimary}
- Typ nadwozia (Body Class): ${nhtsaData.BodyClass}
- Układ napędowy (Drive Type): ${nhtsaData.DriveType}
- Miejsce produkcji: ${nhtsaData.PlantCity || ""}, ${nhtsaData.PlantCountry || ""}
`;
      }

      const prompt = `Zdekoduj 17-znakowy numer VIN pojazdu i zwróć precyzyjne dane techniczne.
Numer VIN do dekodowania: ${vin}
${nhtsaHint}

SZCZEGÓŁOWE WYTYCZNE DEKODOWANIA DLA EUROPEJSKIEGO I POLSKIEGO RYNKU MOTORYZACYJNEGO:
1. Zanalizuj strukturę kodu VIN:
   - Znaki 1-3 (WMI): Precyzyjnie określają producenta oraz kraj produkcji (np. WAU = Audi Niemcy, WVW/WVG = VW Niemcy, TMB = Skoda Czechy, VSS = SEAT Hiszpania, WBA = BMW Niemcy, WDB/WDD = Mercedes-Benz Niemcy, W0L/W0V = Opel Niemcy, VF3 = Peugeot Francja, VF7 = Citroen Francja, VF1 = Renault Francja, UU1 = Dacia Rumunia, WF0 = Ford Niemcy, JT1/SB1/VNK = Toyota, KNA/U5Y = Kia, KMH = Hyundai, YV1 = Volvo Szwecja).
   - Znaki 4-9 (VDS): Określają typ pojazdu, model i silnik.
     * Dla Grupy VAG (Audi, VW, Skoda, Seat) znaki 7-8 określają platformę/model (np. "1K" lub "5K" -> Golf 5/6, Leon 2, Octavia 2; "5G" -> Golf VII; "CD" -> Golf VIII; "5E" -> Octavia III; "1Z" -> Octavia II; "5F" -> Leon III; "3C" -> Passat B6/B7; "3G" -> Passat B8; "8E" -> Audi A4 B6/B7; "8K" -> Audi A4 B8; "8W" -> Audi A4 B9; "4F" -> Audi A6 C6; "4G" -> Audi A6 C7).
     * Dla Mercedes-Benz znaki 4-6 określają podwozie (np. "203" -> C-klasa W203, "204" -> W204, "205" -> W205, "211" -> E-klasa W211, "212" -> W212).
     * Dla Opel znaki 4-9 lub znaki w VDS określają model (np. "A04" -> Astra H, "PD/PE/PF" -> Astra J, "BK/BF/BG" -> Astra K, "G09" -> Insignia A, "Z-B" -> Insignia B, "S07" -> Corsa D, "X15" -> Corsa E).
     * Dla Renault znaki 4-7 określają typ (np. "BM0/CM0/KM0" -> Megane II, "BZ0/KZ0/DZ0" -> Megane III, "BG0/KG0" -> Laguna II, "BT0/KT0" -> Laguna III, "JM0/JM1" -> Scenic II, "JZ0/JZ1" -> Scenic III).
   - Znak 10 (VIS): Określa rok modelowy (np. V=1997, Y=2000, 1=2001, 9=2009, A=2010, F=2015, K=2019, L=2020, M=2021, N=2022, P=2023, R=2024, S=2025, T=2026).
2. Ustal właściwą, handlową nazwę marki i modelu obowiązującą w Europie i Polsce (np. zamiast ogólnego "Astra" napisz "Astra H", "Astra J", "Astra K", "Astra L"; zamiast "Golf" napisz "Golf V", "Golf VI", "Golf VII", "Golf VIII" itp.).
3. Znajdź dokładne handlowe i mechaniczne kody/oznaczenia silników (unikalny 3- lub 4-literowy kod silnika stosowany przez producenta, np. "BXE", "BSE", "AVF", "CAYC", "CRLB", "A14NET", "Z19DTH", "Z16XEP", "B16DTH", "Z18XER", "ASB", "OM651", "K4M", "K9K" itp.) i przypisz go do pola "engineDesignation".
4. Nazwy pola "engine" powinny być sformułowane czytelnie po polsku z podaniem pojemności oraz mocy w koniach mechanicznych (KM), np. "1.9 TDI (105 KM)", "1.4 Turbo (140 KM)", "1.6 MPI (102 KM)", "2.0 TDI (150 KM)", "2.2 CDI (170 KM)".
5. Zwróć szczególną uwagę na dopasowanie typu nadwozia (bodyType), rodzaju napędu (driveType), rodzaju paliwa (fuelType) i mocy (powerHp) do rzeczywistej specyfikacji wybranego modelu/silnika.

Zwróć wynik wyłącznie jako poprawny, dobrze sformatowany obiekt JSON o schemacie:
{
  "brand": "np. Opel",
  "model": "np. Astra J",
  "year": 2012,
  "engine": "np. 1.4 Turbo (140 KM)",
  "engineDesignation": "np. A14NET",
  "possibleModels": ["Astra J Sedan", "Astra J Hatchback"],
  "bodyType": "np. Sedan / Kombi / Hatchback / SUV / Coupe",
  "driveType": "np. Na przednie koła (FWD) / Na cztery koła (AWD) / Na tylne koła (RWD)",
  "transmission": "np. Manualna 6-biegowa / Automatyczna",
  "factoryLocation": "np. Gliwice, Polska",
  "equipmentVersion": "np. Cosmo / Enjoy / S-line / Highline",
  "fuelType": "np. Benzyna / Diesel / Benzyna + LPG / Hybryda",
  "powerHp": "np. 140 KM"
}
Upewnij się, że "year" jest liczbą, a pozostałe pola są ciągami znaków. Używaj poprawnego języka polskiego.`;

      let parsedData;
      let decodedBy: 'ai' | 'local' = 'ai';
      try {
        const text = await generateContentWithFallback(prompt, "application/json");
        const aiData = cleanAndParseJson(text);
        parsedData = {
          brand: aiData.brand || fallbackData.brand,
          model: aiData.model || fallbackData.model,
          year: aiData.year ? Number(aiData.year) : fallbackData.year,
          engine: aiData.engine || fallbackData.engine,
          engineDesignation: aiData.engineDesignation || fallbackData.engineDesignation,
          possibleModels: Array.isArray(aiData.possibleModels) ? aiData.possibleModels : (aiData.model ? [aiData.model] : fallbackData.possibleModels),
          bodyType: aiData.bodyType || fallbackData.bodyType,
          driveType: aiData.driveType || fallbackData.driveType,
          transmission: aiData.transmission || fallbackData.transmission,
          factoryLocation: aiData.factoryLocation || "",
          equipmentVersion: aiData.equipmentVersion || "",
          fuelType: aiData.fuelType || fallbackData.fuelType,
          powerHp: aiData.powerHp || ""
        };
      } catch (geminiError: any) {
        console.warn("Błąd podczas odpytywania Gemini API do dekodowania VIN, używam lokalnego dekodera:", geminiError.message || geminiError);
        parsedData = fallbackData;
        decodedBy = 'local';
      }

      res.json({ ...parsedData, decodedBy });
    } catch (error: any) {
      console.error("General error decoding VIN, using ultimate fallback:", error);
      const fallbackBrand = (req.body.localSuggestion && req.body.localSuggestion.brand) || "Nieznana marka";
      res.json({
        brand: fallbackBrand,
        model: (req.body.localSuggestion && req.body.localSuggestion.suggestedModel) || "Nieznany model",
        year: (req.body.localSuggestion && req.body.localSuggestion.year) || new Date().getFullYear(),
        engine: (req.body.localSuggestion && req.body.localSuggestion.suggestedEngine) || "Nieznany silnik",
        engineDesignation: (req.body.localSuggestion && req.body.localSuggestion.suggestedEngineDesignation) || "Nieznane oznaczenie",
        possibleModels: (req.body.localSuggestion && req.body.localSuggestion.possibleModels) || [],
        bodyType: "Sedan / Hatchback / Kombi",
        driveType: "Na przednie koła (FWD)",
        transmission: "Manualna 6-biegowa",
        factoryLocation: "",
        equipmentVersion: "",
        fuelType: "Benzyna / Diesel",
        powerHp: "",
        decodedBy: 'local'
      });
    }
  });

  // API Route for VIN Analysis
  app.post("/api/analyze-vin", async (req, res) => {
    const { vin, brand, model, year, engine } = req.body;

    const fallbackAnalysis = {
      technicalData: {
        powerHp: engine && engine.includes("KM") ? engine.substring(engine.indexOf("(") + 1, engine.indexOf(")")).trim() : "140 KM",
        torque: "320 Nm (szacowany)",
        fuelConsumption: "6.2 l / 100km (szacowane średnie)",
        recommendedOil: "Zgodny z zaleceniem producenta (np. 5W-30 o niskiej zawartości popiołów)",
        driveType: "Na przednie koła (FWD)",
        gearbox: "Manualna 6-biegowa / DSG",
        acceleration: "9.2s do 100 km/h (szacowane)"
      },
      typicalFaults: [
        {
          component: "Układ zawieszenia",
          issue: "Zużycie łączników stabilizatora, tulei wahaczy i łożysk amortyzatorów",
          symptoms: "Stuki na nierównościach poprzecznych, precyzja prowadzenia",
          importance: "Średnia"
        },
        {
          component: "Układ elektryczny / Czujniki",
          issue: "Drobne problemy z czujnikami parkowania (PDC), zamkiem centralnym lub mechanicznym składaniem lusterek",
          symptoms: "Błędne odczyty, brak reakcji na przyciski pilotów",
          importance: "Niska"
        },
        {
          component: "Układ hamulcowy",
          issue: "Nierównomierne zużycie tarcz i klocków, korozja tylnych zacisków",
          symptoms: "Lekkie drgania przy delikatnym hamowaniu, pisk",
          importance: "Średnia"
        }
      ],
      serviceIntervals: [
        {
          item: "Wymiana oleju silnikowego wraz z filtrem",
          interval: "Co 10 000 - 15 000 km lub co 1 rok (zalecane zamiast LongLife)"
        },
        {
          item: "Wymiana paska rozrządu (lub kontrola łańcucha)",
          interval: "Co 120 000 - 150 000 km lub co 5 lat"
        },
        {
          item: "Wymiana płynu hamulcowego i chłodniczego",
          interval: "Co 2 lata / co 60 000 km"
        }
      ],
      interestingFacts: [
        `Wybrany model ${brand || "Pojazd"} ${model || ""} to niezwykle ceniony na rynku wtórnym egzemplarz, znany ze swojej praktyczności i doskonałych właściwości jezdnych.`,
        "Dzięki ogromnej dostępności części zamiennych i świetnie znanej mechanikom konstrukcji, koszty utrzymania tego auta należą do najniższych w klasie."
      ],
      summary: `Niezwykle udana konfiguracja modelu ${brand || "pojazdu"} ${model || ""}. Silnik ${engine || "ten"} przy regularnym, właściwym serwisie olejowym gwarantuje wysoką niezawodność, doskonałą dynamikę i bardzo umiarkowany apetyt na paliwo.`
    };

    try {
      if (!vin) {
        return res.status(400).json({ error: "Numer VIN jest wymagany" });
      }

      if (!ai) {
        console.warn("Brak skonfigurowanego klucza API Gemini. Zwracam lokalne dane analizy.");
        return res.json(fallbackAnalysis);
      }

      const prompt = `Przeanalizuj pojazd na podstawie następujących informacji i zwróć szczegółowe dane w języku polskim:
VIN: ${vin}
Marka: ${brand || "Nieznana"}
Model: ${model || "Nieznany"}
Rok produkcji: ${year || "Nieznany"}
Silnik: ${engine || "Nieznany"}

Chcę uzyskać rzetelne i szczegółowe informacje techniczne oraz eksploatacyjne na temat tego konkretnego modelu i rocznika pojazdu.
Wygeneruj:
1. Dokładniejsze dane techniczne (moc KM, moment obrotowy, średnie spalanie, zalecany olej, napęd, skrzynia biegów, przyspieszenie).
2. Najczęstsze typowe usterki i awarie (silnik, elektryka, zawieszenie itp.) z poziomem istotności (Niska, Średnia, Wysoka).
3. Zalecenia serwisowe (interwały wymiany rozrządu, filtrów, płynów eksploatacyjnych).
4. Ciekawostki lub historię tego modelu.
5. Ogólne podsumowanie i opinie kierowców.

Zwróć wynik jako poprawny obiekt JSON o schemacie:
{
  "technicalData": {
    "powerHp": "np. 150 KM",
    "torque": "np. 320 Nm",
    "fuelConsumption": "np. 6.5 l / 100km",
    "recommendedOil": "np. 5W-30 synthetic, specyfikacja VW 507.00",
    "driveType": "np. Na przednie koła (FWD)",
    "gearbox": "np. Manualna 6-biegowa",
    "acceleration": "np. 8.9s do 100 km/h"
  },
  "typicalFaults": [
    {
      "component": "np. Silnik / Osprzęt",
      "issue": "np. Zużycie napinacza łańcucha rozrządu",
      "symptoms": "np. Metaliczne grzechotanie przy zimnym rozruchu",
      "importance": "Wysoka"
    }
  ],
  "serviceIntervals": [
    {
      "item": "np. Wymiana oleju silnikowego",
      "interval": "np. Co 10 000 - 12 000 km lub co 1 rok"
    }
  ],
  "interestingFacts": [
    "np. Ten model zyskał miano legendarnej limuzyny klasy średniej ze względu na ogromny komfort podróżowania."
  ],
  "summary": "Zwięzłe podsumowanie opinii, mocnych stron i ogólnej niezawodności pojazdu."
}`;

      let parsedData;
      try {
        const text = await generateContentWithFallback(prompt, "application/json");
        parsedData = JSON.parse(text);
      } catch (geminiError: any) {
        console.warn("Błąd podczas odpytywania Gemini API do analizy VIN, używam lokalnych danych:", geminiError.message || geminiError);
        parsedData = fallbackAnalysis;
      }

      res.json(parsedData);
    } catch (error: any) {
      console.error("General error analyzing VIN, using ultimate fallback:", error);
      res.json(fallbackAnalysis);
    }
  });

  // API Route for registering VIN learning/correction
  app.post("/api/learn-vin", (req, res) => {
    try {
      const {
        vin, brand, model, year, engine, engineDesignation,
        bodyType, driveType, transmission, factoryLocation,
        equipmentVersion, fuelType, powerHp
      } = req.body;

      if (!vin || vin.length !== 17) {
        return res.status(400).json({ error: "Niepoprawny numer VIN" });
      }

      const cleanedVin = vin.toUpperCase().replace(/[^A-Z0-9]/g, '');
      const db = loadLearningDb();

      const spec: LearnedSpec = {
        brand: brand || undefined,
        model: model || undefined,
        year: year ? Number(year) : undefined,
        engine: engine || undefined,
        engineDesignation: engineDesignation || undefined,
        bodyType: bodyType || undefined,
        driveType: driveType || undefined,
        transmission: transmission || undefined,
        factoryLocation: factoryLocation || undefined,
        equipmentVersion: equipmentVersion || undefined,
        fuelType: fuelType || undefined,
        powerHp: powerHp || undefined,
        possibleModels: model ? [model] : []
      };

      // Save as exact match
      db.exact[cleanedVin] = spec;

      // Save as pattern match for similar cars (first 8 chars + 10th char)
      if (cleanedVin.length >= 10) {
        const yearChar = cleanedVin.charAt(9);
        const patternKey = cleanedVin.substring(0, 8) + "_" + yearChar;
        db.patterns[patternKey] = spec;
        console.log(`[LEARNING] Saved collective pattern correction for: ${patternKey}`);
      }

      saveLearningDb(db);
      console.log(`[LEARNING] Successfully learned new VIN spec for: ${cleanedVin}`);
      res.json({ success: true, message: "Korekta zapisana w zbiorowej bazie wiedzy" });
    } catch (error: any) {
      console.error("Error saving learned VIN correction:", error);
      res.status(500).json({ error: "Błąd serwera podczas zapisu korekty" });
    }
  });

  function cleanVersionString(v: string | number): string {
    if (!v) return '';
    const match = String(v).match(/\d+(?:\.\d+)*[a-zA-Z]*/);
    if (!match) return '';
    const numPart = match[0].match(/^\d+(?:\.\d+)*/)?.[0] || '';
    const suffixPart = match[0].slice(numPart.length).toUpperCase();
    return `${numPart}${suffixPart}`;
  }

  // Dynamic helper to get current version from package.json
  function getCurrentAppVersion(): string {
    try {
      const pkgPath = path.join(process.cwd(), "package.json");
      if (fs.existsSync(pkgPath)) {
        const pkg = JSON.parse(fs.readFileSync(pkgPath, "utf-8"));
        if (pkg && pkg.version) {
          const cleaned = cleanVersionString(pkg.version);
          if (cleaned && cleaned !== "0.0.0") return cleaned;
        }
      }
    } catch (err) {
      console.error("Error reading package.json version:", err);
    }
    return "26.12.26A";
  }

  function parseVersionParts(v: string) {
    const cleaned = cleanVersionString(v);
    const numMatch = cleaned.match(/^\d+(?:\.\d+)*/);
    const nums = numMatch ? numMatch[0].split('.').map(p => parseInt(p, 10) || 0) : [];
    const suffix = numMatch ? cleaned.slice(numMatch[0].length) : '';
    return { nums, suffix };
  }

  function isVersionNewer(latest: string, current: string): boolean {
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
  }

  async function fetchWithTimeout(url: string, options: RequestInit = {}, timeoutMs = 8000): Promise<Response> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      return await fetch(url, { ...options, signal: controller.signal });
    } finally {
      clearTimeout(timer);
    }
  }

  function decodeXmlEntities(str: string): string {
    return String(str || '')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&amp;/g, '&')
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  interface UpdateFileInfo {
    name: string;
    size: string;
    category: string;
    downloadUrl: string;
  }

  async function fetchExpandedAssetsServer(repoOwner: string, repoName: string, tag: string): Promise<UpdateFileInfo[]> {
    const files: UpdateFileInfo[] = [];
    if (!tag) return files;
    try {
      const assetsUrl = `https://github.com/${repoOwner}/${repoName}/releases/expanded_assets/${encodeURIComponent(tag)}`;
      const res = await fetchWithTimeout(assetsUrl, { headers: { "User-Agent": "Moto-Kartoteka-Updater" } }, 8000);
      if (!res.ok) return files;
      const html = await res.text();
      const linkRegex = /href="([^"]*\/releases\/download\/[^"]+)"/gi;
      const seen = new Set<string>();
      let m: RegExpExecArray | null;
      while ((m = linkRegex.exec(html)) !== null) {
        const relHref = m[1];
        const fullUrl = relHref.startsWith('http') ? relHref : `https://github.com${relHref}`;
        if (seen.has(fullUrl)) continue;
        seen.add(fullUrl);
        const rawName = decodeURIComponent(relHref.split('/').pop() || '');
        if (!rawName || rawName.endsWith('.blockmap') || rawName.endsWith('.yml')) continue;
        files.push({
          name: rawName,
          size: "Instalator",
          category: rawName.toLowerCase().endsWith(".exe") ? "Aplikacja (EXE)" : "Paczka",
          downloadUrl: fullUrl
        });
      }
    } catch (err: any) {
      console.warn("Nie udało się pobrać zasobów z expanded_assets:", err?.message || err);
    }
    return files;
  }

  async function fetchAtomLatestServer(repoOwner: string, repoName: string) {
    try {
      const atomUrl = `https://github.com/${repoOwner}/${repoName}/releases.atom?_t=${Date.now()}`;
      const res = await fetchWithTimeout(atomUrl, { headers: { "User-Agent": "Moto-Kartoteka-Updater" } }, 8000);
      if (!res.ok) return null;
      const xml = await res.text();
      const entryMatch = xml.match(/<entry>([\s\S]*?)<\/entry>/i);
      if (!entryMatch) return null;
      const entry = entryMatch[1];
      const linkMatch = entry.match(/href="([^"]*\/releases\/tag\/([^"]+))"/i);
      const titleMatch = entry.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
      const contentMatch = entry.match(/<content[^>]*>([\s\S]*?)<\/content>/i);
      const tag = linkMatch ? decodeURIComponent(linkMatch[2]).trim() : (titleMatch ? decodeXmlEntities(titleMatch[1]) : '');
      const rawNotes = contentMatch ? decodeXmlEntities(contentMatch[1]) : '';
      const changelog = rawNotes && rawNotes.toLowerCase() !== 'no content.'
        ? rawNotes.split(/\s*[•\n\r]+\s*/).map(s => s.trim()).filter(Boolean).slice(0, 10)
        : [];
      return {
        tag,
        version: cleanVersionString(tag || (titleMatch ? titleMatch[1] : '')),
        changelog
      };
    } catch (err: any) {
      console.warn("Nie udało się odczytać releases.atom:", err?.message || err);
      return null;
    }
  }

  // API Route for checking program updates (Real GitHub Integration with rate-limit-free fallbacks)
  app.get("/api/check-program-update", async (req, res) => {
    try {
      const repoOwner = "kadwaolsztyn-afk";
      const repoName = ".github-workflows-release.yml";
      const currentVersion = getCurrentAppVersion();

      let latestVersion = "";
      let changelogLines: string[] = [];
      let files: UpdateFileInfo[] = [];
      let source = "";

      // 1. Oficjalne API GitHub
      try {
        const githubUrl = `https://api.github.com/repos/${repoOwner}/${repoName}/releases/latest`;
        const response = await fetchWithTimeout(githubUrl, {
          headers: {
            "User-Agent": "Moto-Kartoteka-Updater",
            "Accept": "application/vnd.github.v3+json",
            "Cache-Control": "no-cache"
          }
        }, 7000);

        if (response.ok) {
          const releaseData = await response.json();
          const tag = releaseData.tag_name ? String(releaseData.tag_name).trim() : '';
          latestVersion = cleanVersionString(tag || releaseData.name || '');

          if (latestVersion) {
            source = "api";
            changelogLines = releaseData.body
              ? String(releaseData.body)
                  .split(/\r?\n/)
                  .map((line: string) => line.replace(/^-\s*/, "").replace(/^\*\s*/, "").trim())
                  .filter((line: string) => line.length > 0)
                  .slice(0, 10)
              : ["Wydano stabilną kompilację oprogramowania."];

            interface GitHubAsset {
              name: string;
              size: number;
              browser_download_url: string;
            }

            const assets = (releaseData.assets || []).filter((a: GitHubAsset) => a?.name && !a.name.endsWith('.blockmap') && !a.name.endsWith('.yml'));
            files = assets.length > 0
              ? assets.map((asset: GitHubAsset) => {
                  const sizeInMB = (asset.size / (1024 * 1024)).toFixed(2);
                  let category = "Plik główny";
                  if (asset.name.toLowerCase().endsWith(".exe")) category = "Aplikacja (EXE)";
                  else if (asset.name.toLowerCase().endsWith(".zip")) category = "Archiwum (ZIP)";
                  return {
                    name: asset.name,
                    size: `${sizeInMB} MB`,
                    category,
                    downloadUrl: asset.browser_download_url
                  };
                })
              : [{
                  name: `Moto-Kartoteka-Setup-${latestVersion}.exe`,
                  size: "Zależna od wersji",
                  category: "Aplikacja (EXE)",
                  downloadUrl: releaseData.html_url
                }];
          }
        } else {
          console.warn(`GitHub API /releases/latest zwróciło HTTP ${response.status} — używam źródła zapasowego.`);
        }
      } catch (apiErr: any) {
        console.warn("Błąd zapytania do api.github.com — używam źródła zapasowego:", apiErr?.message || apiErr);
      }

      // 2. Fallback: GitHub Web Redirect + Expanded Assets + Atom (bez limitów API)
      if (!latestVersion) {
        try {
          const latestPageUrl = `https://github.com/${repoOwner}/${repoName}/releases/latest`;
          const pageRes = await fetchWithTimeout(latestPageUrl, {
            headers: { "User-Agent": "Moto-Kartoteka-Updater" },
            redirect: "follow"
          }, 8000);

          if (pageRes.ok) {
            const finalUrl = pageRes.url || '';
            const tagMatch = finalUrl.match(/\/releases\/tag\/([^/?#]+)/i);
            let tag = tagMatch ? decodeURIComponent(tagMatch[1]).trim() : '';
            if (!tag) {
              const html = await pageRes.text();
              const htmlTagMatch = html.match(/\/releases\/tag\/([^"/?#]+)/i);
              if (htmlTagMatch) tag = decodeURIComponent(htmlTagMatch[1]).trim();
            }

            if (tag) {
              latestVersion = cleanVersionString(tag);
              if (latestVersion) {
                source = "web";
                const [expandedFiles, atomEntry] = await Promise.all([
                  fetchExpandedAssetsServer(repoOwner, repoName, tag),
                  fetchAtomLatestServer(repoOwner, repoName)
                ]);
                files = expandedFiles.length > 0
                  ? expandedFiles
                  : [{
                      name: `Moto-Kartoteka-Setup-${latestVersion}.exe`,
                      size: "Instalator",
                      category: "Aplikacja (EXE)",
                      downloadUrl: `https://github.com/${repoOwner}/${repoName}/releases/download/${encodeURIComponent(tag)}/Moto-Kartoteka-Setup-${latestVersion}.exe`
                    }];
                changelogLines = (atomEntry && atomEntry.changelog.length > 0)
                  ? atomEntry.changelog
                  : [`Wydano wersję ${latestVersion} (tag ${tag}).`];
              }
            }
          }
        } catch (webErr: any) {
          console.warn("Błąd zapasowego sprawdzenia przez GitHub WWW:", webErr?.message || webErr);
        }
      }

      // 3. Drugi fallback: releases.atom
      if (!latestVersion) {
        const atomEntry = await fetchAtomLatestServer(repoOwner, repoName);
        if (atomEntry && atomEntry.version) {
          source = "atom";
          latestVersion = atomEntry.version;
          const expandedFiles = atomEntry.tag
            ? await fetchExpandedAssetsServer(repoOwner, repoName, atomEntry.tag)
            : [];
          files = expandedFiles.length > 0
            ? expandedFiles
            : [{
                name: `Moto-Kartoteka-Setup-${latestVersion}.exe`,
                size: "Instalator",
                category: "Aplikacja (EXE)",
                downloadUrl: `https://github.com/${repoOwner}/${repoName}/releases/download/${encodeURIComponent(atomEntry.tag || `v${latestVersion}`)}/Moto-Kartoteka-Setup-${latestVersion}.exe`
              }];
          changelogLines = atomEntry.changelog.length > 0
            ? atomEntry.changelog
            : [`Wydano wersję ${latestVersion}.`];
        }
      }

      if (!latestVersion) {
        return res.status(503).json({
          success: false,
          currentVersion,
          error: "Nie udało się połączyć z repozytorium GitHub. Spróbuj ponownie za chwilę."
        });
      }

      const isNewAvailable = isVersionNewer(latestVersion, currentVersion);

      res.json({
        success: true,
        source,
        currentVersion,
        latestVersion,
        isNewAvailable,
        required: isNewAvailable,
        changelog: changelogLines.length > 0 ? changelogLines : ["Wydano stabilną kompilację oprogramowania."],
        files
      });

    } catch (error: any) {
      console.error("Błąd integracji GitHub Updater:", error);
      res.status(500).json({ success: false, error: "Błąd podczas odpytywania serwera aktualizacji GitHub" });
    }
  });

  // API Routes for Background Backup
  app.post("/api/backup", (req, res) => {
    try {
      const backupData = req.body;
      const backupFilePath = path.join(process.cwd(), "workshop_backup.json");
      fs.writeFileSync(backupFilePath, JSON.stringify(backupData, null, 2), "utf-8");
      res.json({ success: true, message: "Kopia zapasowa zapisana na serwerze" });
    } catch (error: any) {
      console.error("Błąd podczas zapisu kopii zapasowej na serwerze:", error);
      res.status(500).json({ error: "Nie udało się zapisać kopii zapasowej na serwerze", details: error.message });
    }
  });

  app.get("/api/backup", (req, res) => {
    try {
      const backupFilePath = path.join(process.cwd(), "workshop_backup.json");
      if (fs.existsSync(backupFilePath)) {
        const fileContent = fs.readFileSync(backupFilePath, "utf-8");
        const parsedData = JSON.parse(fileContent);
        res.json({ success: true, data: parsedData });
      } else {
        res.status(404).json({ success: false, error: "Brak pliku kopii zapasowej na serwerze" });
      }
    } catch (error: any) {
      console.error("Błąd podczas odczytu kopii zapasowej z serwera:", error);
      res.status(500).json({ error: "Nie udało się odczytać kopii zapasowej z serwera", details: error.message });
    }
  });

  // API Route for sending automated email reports in background
  app.post("/api/send-email-feedback", async (req, res) => {
    try {
      const { subject, body, clientFields, smtpConfig, toEmail } = req.body;
      
      if (!subject || (!body && !clientFields)) {
        return res.status(400).json({ success: false, error: "Brak tematu lub treści wiadomości." });
      }

      const targetEmail = (toEmail || smtpConfig?.toEmail || "kadwaolsztyn@gmail.com").trim();

      // 1. Try sending via SMTP if credentials are provided
      if (smtpConfig && smtpConfig.host && smtpConfig.auth?.user && smtpConfig.auth?.pass) {
        try {
          console.log(`[EMAIL SEND] Próba wysyłki przez serwer SMTP (${smtpConfig.host}:${smtpConfig.port}) do ${targetEmail}...`);
          const portNum = parseInt(smtpConfig.port, 10) || 587;
          const isSecure = smtpConfig.secure !== undefined ? Boolean(smtpConfig.secure) : (portNum === 465);

          const transporter = nodemailer.createTransport({
            host: smtpConfig.host.trim(),
            port: portNum,
            secure: isSecure,
            auth: {
              user: smtpConfig.auth.user.trim(),
              pass: smtpConfig.auth.pass,
            },
            tls: {
              rejectUnauthorized: false
            },
            connectionTimeout: 10000,
            greetingTimeout: 10000,
            socketTimeout: 10000
          });

          const mailOptions = {
            from: `"${smtpConfig.senderName || 'MOTO-KARTOTEKA'}" <${smtpConfig.auth.user.trim()}>`,
            to: targetEmail,
            subject: subject,
            text: body,
          };

          const info = await transporter.sendMail(mailOptions);
          console.log("E-mail został pomyślnie wysłany przez SMTP w tle:", info.messageId);
          return res.json({ 
            success: true, 
            messageId: info.messageId, 
            provider: 'smtp',
            message: `Wiadomość e-mail została pomyślnie wysłana przez Twój serwer SMTP (${smtpConfig.host})!`
          });
        } catch (smtpErr: any) {
          console.warn("Błąd wysyłki przez SMTP:", smtpErr.message || smtpErr);
          // If the user explicitly provided SMTP credentials, report the SMTP error directly
          return res.status(400).json({ 
            success: false, 
            error: `Błąd serwera SMTP (${smtpConfig.host}): ${smtpErr.message || 'Niepoprawne dane logowania lub port'}. Sprawdź login, hasło aplikacji i port SMTP.` 
          });
        }
      }

      // 2. Direct delivery via FormSubmit API endpoint
      console.log(`[EMAIL SEND] Wysyłanie e-maila do ${targetEmail} przez FormSubmit...`);
      try {
        const fsPayload: Record<string, any> = {
          _subject: subject,
          _captcha: "false",
          _template: "table"
        };

        if (clientFields && typeof clientFields === 'object' && Object.keys(clientFields).length > 0) {
          Object.assign(fsPayload, clientFields);
        } else {
          fsPayload.message = body;
        }

        const fsResponse = await fetch(`https://formsubmit.co/ajax/${encodeURIComponent(targetEmail)}`, {
          method: "POST",
          headers: { 
            'Content-Type': 'application/json',
            'Accept': 'application/json',
            'Origin': 'https://moto-kartoteka.app',
            'Referer': 'https://moto-kartoteka.app/'
          },
          body: JSON.stringify(fsPayload)
        });

        const fsText = await fsResponse.text();
        let fsData: any = null;
        try {
          fsData = JSON.parse(fsText);
        } catch (e) {
          fsData = { raw: fsText };
        }

        console.log("[EMAIL SEND] Odpowiedź z FormSubmit:", fsResponse.status, fsData);

        const responseMsg = String(fsData?.message || fsData?.error || fsText || '');

        // Handle case where FormSubmit requires first-time email activation
        if (responseMsg.toLowerCase().includes('activate') || responseMsg.toLowerCase().includes('activation') || responseMsg.toLowerCase().includes('actived')) {
          return res.json({
            success: true,
            provider: 'formsubmit_activation_needed',
            message: `FormSubmit wysłał jednorazowy e-mail aktywacyjny na adres ${targetEmail}! Sprawdź skrzynkę odbiorczą (oraz SPAM) i kliknij link "Activate Form". Po kliknięciu e-maile będą przychodzić automatycznie.`
          });
        }

        if (fsResponse.ok && (fsData?.success === "true" || fsData?.success === true || responseMsg.toLowerCase().includes('successful'))) {
          return res.json({ 
            success: true, 
            provider: 'formsubmit', 
            message: fsData.message || `E-mail został pomyślnie wysłany na adres ${targetEmail}!`,
            details: fsData 
          });
        }
      } catch (fsErr: any) {
        console.warn("[EMAIL SEND] Błąd FormSubmit API:", fsErr.message);
      }

      // 3. Fallback delivery via Web3Forms API
      console.log(`[EMAIL SEND] Próba awaryjna przez Web3Forms...`);
      try {
        const w3fResponse = await fetch('https://api.web3forms.com/submit', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
          body: JSON.stringify({
            access_key: "43a9926d-4767-4d92-bb50-5147be88f217", // Public Web3Forms fallback key
            email: targetEmail,
            subject: subject,
            message: body,
            from_name: "Moto-Kartoteka Terminarz"
          })
        });

        const w3fData = await w3fResponse.json();
        console.log("[EMAIL SEND] Odpowiedź z Web3Forms:", w3fResponse.status, w3fData);

        if (w3fResponse.ok && w3fData.success) {
          return res.json({
            success: true,
            provider: 'web3forms',
            message: `E-mail został pomyślnie dostarczony na adres ${targetEmail} przez awaryjny serwis pocztowy!`
          });
        }
      } catch (w3fErr: any) {
        console.warn("[EMAIL SEND] Błąd Web3Forms API:", w3fErr.message);
      }

      return res.status(500).json({ 
        success: false, 
        error: `Nie udało się automatycznie wysłać wiadomości e-mail do ${targetEmail}. Zalecamy skonfigurowanie własnego serwera SMTP (np. WP, Onet, Gmail) w ustawieniach powiadomień terminarza.` 
      });

    } catch (error: any) {
      console.error("Błąd podczas automatycznej wysyłki e-maila w tle:", error);
      res.status(500).json({ success: false, error: error.message || "Wystąpił błąd podczas wysyłania e-maila." });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
