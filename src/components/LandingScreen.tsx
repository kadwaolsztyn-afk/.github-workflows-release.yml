import React, { useState, useEffect } from 'react';
import { Logo } from './Logo';
import { ShieldCheck, ArrowRight, Building2, FileText, MapPin, Key, Upload, Check, AlertCircle, Clock, Lock, Unlock, Download, Sparkles, Copy, Phone, Mail, Loader2, Send } from 'lucide-react';
import { validateLicenseKey, generateLicenseKey, isTrialExpired, getResilientTrialStartDate, setResilientTrialStartDate, getDetailedTrialStatus, TrialStatus } from '../utils';

interface LandingScreenProps {
  onComplete: (setupData: {
    tier: 'demo' | 'professional';
    companyName: string;
    nip: string;
    address: string;
    companyPhone: string;
    companyEmail?: string;
    customLogo: string | null;
    licenseKey: string;
    reqEmail?: string;
    reqPhone?: string;
  }) => void;
}

export const LandingScreen: React.FC<LandingScreenProps> = ({ onComplete }) => {
  const [tier, setTier] = useState<'demo' | 'professional'>('demo');
  const [trialIsExpired, setTrialIsExpired] = useState(false);
  const [trialStatus, setTrialStatus] = useState<TrialStatus>(getDetailedTrialStatus());

  useEffect(() => {
    setTrialIsExpired(isTrialExpired());
    const interval = setInterval(() => {
      const status = getDetailedTrialStatus();
      setTrialStatus(status);
      setTrialIsExpired(status.isExpired);
    }, 1000);
    return () => clearInterval(interval);
  }, []);
  // Helper to retrieve permanent/individual/setup data
  const getInitialValue = (key: string, field: string, defaultValue: string = ''): string => {
    // 1. Check setup_data JSON first
    try {
      const rawSetup = localStorage.getItem('moto_setup_data');
      if (rawSetup) {
        const parsed = JSON.parse(rawSetup);
        if (parsed[field] !== undefined && parsed[field] !== null && parsed[field] !== '') {
          return parsed[field];
        }
      }
    } catch {}

    // 2. Check permanent JSON
    try {
      const rawPerm = localStorage.getItem('moto_permanent_company_data');
      if (rawPerm) {
        const parsed = JSON.parse(rawPerm);
        if (parsed[field] !== undefined && parsed[field] !== null && parsed[field] !== '') {
          return parsed[field];
        }
      }
    } catch {}

    // 3. Check individual localStorage key
    const val = localStorage.getItem(key);
    if (val !== null && val !== undefined && val !== '') {
      return val;
    }

    return defaultValue;
  };

  const getInitialLogo = (): string | null => {
    try {
      const rawPerm = localStorage.getItem('moto_permanent_company_data');
      if (rawPerm) {
        const parsed = JSON.parse(rawPerm);
        if (parsed.customLogo) return parsed.customLogo;
      }
    } catch {}

    const val = localStorage.getItem('moto_customLogo');
    if (val) return val;

    try {
      const rawSetup = localStorage.getItem('moto_setup_data');
      if (rawSetup) {
        const parsed = JSON.parse(rawSetup);
        if (parsed.customLogo) return parsed.customLogo;
      }
    } catch {}

    return null;
  };

  const [companyName, setCompanyName] = useState(() => getInitialValue('moto_companyName', 'companyName', ''));
  const [nip, setNip] = useState(() => getInitialValue('moto_nip', 'nip', ''));
  const [address, setAddress] = useState(() => getInitialValue('moto_address', 'address', ''));
  const [companyPhone, setCompanyPhone] = useState(() => getInitialValue('moto_companyPhone', 'companyPhone', ''));
  const [companyEmail, setCompanyEmail] = useState(() => getInitialValue('moto_companyEmail', 'companyEmail', '') || getInitialValue('moto_reqEmail', 'reqEmail', ''));
  const [customLogo, setCustomLogo] = useState<string | null>(() => getInitialLogo());
  const [logoMeta, setLogoMeta] = useState<{
    originalSize: string;
    optimizedWidth: number;
    optimizedHeight: number;
  } | null>(() => {
    try {
      const rawPerm = localStorage.getItem('moto_permanent_company_data');
      if (rawPerm) {
        const parsed = JSON.parse(rawPerm);
        if (parsed.logoMeta) return parsed.logoMeta;
      }
    } catch {}
    try {
      const stored = localStorage.getItem('moto_logoMeta');
      if (stored) return JSON.parse(stored);
    } catch {}
    try {
      const rawSetup = localStorage.getItem('moto_setup_data');
      if (rawSetup) {
        const parsed = JSON.parse(rawSetup);
        if (parsed.logoMeta) return parsed.logoMeta;
      }
    } catch {}
    return null;
  });
  const [licenseKey, setLicenseKey] = useState(() => getInitialValue('moto_licenseKey', 'licenseKey', ''));
  const [error, setError] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState(false);

  // Admin License Generator states
  const [showAdminPanel, setShowAdminPanel] = useState(false);
  const [adminPassword, setAdminPassword] = useState('');
  const [isAdminUnlocked, setIsAdminUnlocked] = useState(false);
  const [adminNip, setAdminNip] = useState('');
  const [adminCompanyName, setAdminCompanyName] = useState('');
  const [generatedKey, setGeneratedKey] = useState('');
  const [copied, setCopied] = useState(false);
  const [adminError, setAdminError] = useState<string | null>(null);

  // License Request States
  const [showLicenseRequestForm, setShowLicenseRequestForm] = useState(false);
  const [reqEmail, setReqEmail] = useState(() => localStorage.getItem('moto_reqEmail') || '');
  const [reqPhone, setReqPhone] = useState(() => localStorage.getItem('moto_reqPhone') || '');
  const [isSendingRequest, setIsSendingRequest] = useState(false);
  const [requestSuccessMessage, setRequestSuccessMessage] = useState<string | null>(null);

  // Sync state to permanent & individual localStorage items
  const updatePermanentField = (field: string, value: any) => {
    try {
      const raw = localStorage.getItem('moto_permanent_company_data') || '{}';
      const parsed = JSON.parse(raw);
      parsed[field] = value;
      localStorage.setItem('moto_permanent_company_data', JSON.stringify(parsed));
    } catch {}
  };

  useEffect(() => {
    localStorage.setItem('moto_companyName', companyName);
    updatePermanentField('companyName', companyName);
  }, [companyName]);

  useEffect(() => {
    localStorage.setItem('moto_nip', nip);
    updatePermanentField('nip', nip);
  }, [nip]);

  useEffect(() => {
    localStorage.setItem('moto_address', address);
    updatePermanentField('address', address);
  }, [address]);

  useEffect(() => {
    localStorage.setItem('moto_companyPhone', companyPhone);
    updatePermanentField('companyPhone', companyPhone);
  }, [companyPhone]);

  useEffect(() => {
    localStorage.setItem('moto_companyEmail', companyEmail);
    updatePermanentField('companyEmail', companyEmail);
    if (companyEmail && !reqEmail) {
      setReqEmail(companyEmail);
    }
  }, [companyEmail]);

  useEffect(() => {
    if (customLogo) {
      localStorage.setItem('moto_customLogo', customLogo);
      updatePermanentField('customLogo', customLogo);
      if (window.electronAPI?.saveCompanyData) {
        window.electronAPI.saveCompanyData({
          companyName,
          nip,
          address,
          companyPhone,
          companyEmail,
          customLogo
        });
      }
    }
  }, [customLogo, companyName, nip, address, companyPhone, companyEmail]);

  const handleRemoveLogo = (e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    setCustomLogo(null);
    setLogoMeta(null);
    localStorage.removeItem('moto_customLogo');
    localStorage.removeItem('moto_logoMeta');
    updatePermanentField('customLogo', null);
    updatePermanentField('logoMeta', null);
    if (window.electronAPI?.saveCompanyData) {
      window.electronAPI.saveCompanyData({
        companyName,
        nip,
        address,
        companyPhone,
        companyEmail,
        customLogo: null
      });
    }
  };

  useEffect(() => {
    if (logoMeta) {
      localStorage.setItem('moto_logoMeta', JSON.stringify(logoMeta));
      updatePermanentField('logoMeta', logoMeta);
    } else {
      localStorage.removeItem('moto_logoMeta');
      updatePermanentField('logoMeta', null);
    }
  }, [logoMeta]);

  useEffect(() => {
    localStorage.setItem('moto_licenseKey', licenseKey);
    updatePermanentField('licenseKey', licenseKey);
  }, [licenseKey]);

  useEffect(() => {
    localStorage.setItem('moto_reqEmail', reqEmail);
    updatePermanentField('reqEmail', reqEmail);
  }, [reqEmail]);

  useEffect(() => {
    localStorage.setItem('moto_reqPhone', reqPhone);
    updatePermanentField('reqPhone', reqPhone);
  }, [reqPhone]);

  const handleRequestLicense = async (e: React.MouseEvent) => {
    e.preventDefault();
    setError(null);
    setRequestSuccessMessage(null);

    if (!companyName.trim()) {
      setError('Błąd zgłoszenia: Aby zamówić licencję, wpisz najpierw Nazwę firmy w formularzu powyżej.');
      return;
    }
    if (!nip.trim()) {
      setError('Błąd zgłoszenia: Aby zamówić licencję, wpisz najpierw numer NIP w formularzu powyżej.');
      return;
    }
    if (!address.trim()) {
      setError('Błąd zgłoszenia: Aby zamówić licencję, wpisz najpierw Adres firmy w formularzu powyżej.');
      return;
    }
    if (!companyPhone.trim()) {
      setError('Błąd zgłoszenia: Aby zamówić licencję, wpisz najpierw Numer telefonu firmy w formularzu powyżej.');
      return;
    }
    const effectiveEmail = reqEmail.trim() || companyEmail.trim();
    if (!effectiveEmail) {
      setError('Błąd zgłoszenia: Podaj adres e-mail do kontaktu, abyśmy mogli odesłać klucz.');
      return;
    }
    const effectivePhone = reqPhone.trim() || companyPhone.trim();
    if (!effectivePhone) {
      setError('Błąd zgłoszenia: Podaj numer telefonu do kontaktu, abyśmy mogli odesłać klucz.');
      return;
    }

    setIsSendingRequest(true);
    try {
      // Direct post via FormSubmit.co just like the working Feedback form
      const response = await fetch(`https://formsubmit.co/ajax/kadwaolsztyn@gmail.com`, {
        method: "POST",
        headers: { 
          'Content-Type': 'application/json',
          'Accept': 'application/json'
        },
        body: JSON.stringify({
          _subject: `[ZAMÓWIENIE LICENCJI PRO] ${companyName} (NIP: ${nip})`,
          nazwa_firmy: companyName,
          nip: nip,
          adres_firmy: address,
          telefon_firmy: companyPhone,
          email_firmy: companyEmail || effectiveEmail,
          posiada_logo: customLogo ? 'TAK (załadowano)' : 'NIE',
          kontakt_email: effectiveEmail,
          kontakt_telefon: effectivePhone,
          wersja_programu: '26.12.26A',
          data_zamowienia: new Date().toLocaleString('pl-PL'),
          system_info: `Platform: ${navigator.platform}, UserAgent: ${navigator.userAgent}`
        })
      });

      if (response.ok) {
        setRequestSuccessMessage(`✓ Zgłoszenie zostało wysłane pomyślnie! Wygenerowana licencja zostanie odesłana na adres e-mail: ${effectiveEmail} oraz SMS-em na numer: ${effectivePhone}.`);
        setShowLicenseRequestForm(false);
      } else {
        throw new Error('Błąd serwera wysyłkowego FormSubmit.');
      }
    } catch (err) {
      console.error('Error submitting license request:', err);
      setError('Wystąpił błąd podczas bezpośredniej wysyłki wniosku. Spróbuj skontaktować się bezpośrednio pod adresem: kadwaolsztyn@gmail.com');
    } finally {
      setIsSendingRequest(false);
    }
  };

  // Handle Logo Upload (Base64 + High Quality Auto Canvas Conversion)
  const handleLogoUpload = (file: File) => {
    if (!file.type.startsWith('image/')) {
      setError('Wybrany plik musi być obrazem.');
      return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      if (e.target?.result) {
        const img = new Image();
        img.src = e.target.result as string;
        img.onload = () => {
          // Dynamic conversion to highly professional resolution to keep reports crisp
          const targetWidth = 800; // Optimal high-DPI width for print layouts
          const targetHeight = 240; // Optimal high-DPI height for print layouts
          
          let width = img.width;
          let height = img.height;
          
          if (width > targetWidth || height > targetHeight) {
            const ratio = Math.min(targetWidth / width, targetHeight / height);
            width = Math.round(width * ratio);
            height = Math.round(height * ratio);
          }

          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          
          if (ctx) {
            ctx.imageSmoothingEnabled = true;
            ctx.imageSmoothingQuality = 'high';
            ctx.drawImage(img, 0, 0, width, height);
            
            // Get data URL with high quality PNG (retains transparency)
            const base64Data = canvas.toDataURL('image/png');
            setCustomLogo(base64Data);
            setLogoMeta({
              originalSize: `${(file.size / 1024).toFixed(1)} KB`,
              optimizedWidth: width,
              optimizedHeight: height
            });
            setError(null);
          } else {
            setCustomLogo(e.target.result as string);
            setError(null);
          }
        };
        img.onerror = () => {
          setError('Nie udało się załadować pliku obrazu. Spróbuj użyć innego formatu (PNG, JPG, WebP).');
        };
      }
    };
    reader.readAsDataURL(file);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      handleLogoUpload(e.target.files[0]);
    }
  };

  // Drag and drop handlers
  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleLogoUpload(e.dataTransfer.files[0]);
    }
  };

  // Handle Form Submission
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (tier === 'demo') {
      const expired = isTrialExpired();
      if (expired) {
        setError('Ochrona licencyjna: 14-dniowy bezpłatny okres próbny na tym komputerze wygasł i został zablokowany. Aby kontynuować korzystanie z systemu MOTO-KARTOTEKA, wybierz wersję Profesjonalną i wprowadź prawidłowy kod licencji.');
        return;
      }
      // Initialize trial date if it doesn't exist yet
      if (!getResilientTrialStartDate()) {
        setResilientTrialStartDate(Date.now());
      }
    }

    if (tier === 'professional') {
      if (!companyName.trim()) {
        setError('Proszę podać nazwę firmy.');
        return;
      }
      if (!nip.trim()) {
        setError('Proszę podać numer NIP.');
        return;
      }
      if (!address.trim()) {
        setError('Proszę podać adres firmy.');
        return;
      }
      if (!companyPhone.trim()) {
        setError('Proszę podać numer telefonu.');
        return;
      }
      if (!companyEmail.trim() && !reqEmail.trim()) {
        setError('Proszę podać adres e-mail firmy.');
        return;
      }
      if (!licenseKey.trim()) {
        setError('Wpisz kod licencji Professional, aby aktywować pełną wersję.');
        return;
      }
      if (!validateLicenseKey(licenseKey, nip, companyName)) {
        setError('Błąd aktywacji: Podany kod licencji jest nieprawidłowy dla podanych danych firmy (NIP i nazwy). Upewnij się, że dane są dokładne lub wygeneruj nowy klucz w Panelu Administratora poniżej.');
        return;
      }
    }

    // Call callback with filled values
    onComplete({
      tier,
      companyName: companyName.trim() ? companyName : (tier === 'professional' ? '' : 'Warsztat Testowy Demo'),
      nip: nip.trim() ? nip : (tier === 'professional' ? '' : '000-000-00-00'),
      address: address.trim() ? address : (tier === 'professional' ? '' : 'Wersja Demonstracyjna'),
      companyPhone: companyPhone.trim() ? companyPhone : '',
      companyEmail: companyEmail.trim() ? companyEmail : (reqEmail.trim() ? reqEmail : ''),
      customLogo: customLogo,
      licenseKey: tier === 'professional' ? licenseKey : '',
      reqEmail: reqEmail.trim() ? reqEmail : (companyEmail.trim() ? companyEmail : (localStorage.getItem('moto_reqEmail') || '')),
      reqPhone: reqPhone.trim() ? reqPhone : (localStorage.getItem('moto_reqPhone') || ''),
    });
  };

  // Admin handlers
  const handleAdminUnlock = (e: React.FormEvent) => {
    e.preventDefault();
    setAdminError(null);
    if (adminPassword === '505690291') {
      setIsAdminUnlocked(true);
      setAdminError(null);
    } else {
      setAdminError('Niepoprawne hasło administratora.');
    }
  };

  const handleGenerateAdminKey = (e: React.FormEvent) => {
    e.preventDefault();
    setAdminError(null);
    if (!adminNip.trim()) {
      setAdminError('Podaj numer NIP.');
      return;
    }
    if (!adminCompanyName.trim()) {
      setAdminError('Podaj nazwę firmy.');
      return;
    }
    const key = generateLicenseKey(adminNip, adminCompanyName);
    setGeneratedKey(key);
    setCopied(false);
  };

  const handleCopyKey = () => {
    navigator.clipboard.writeText(generatedKey);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownloadGenerator = () => {
    const htmlContent = `<!DOCTYPE html>
<html lang="pl">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Generator Licencji • MOTO-KARTOTEKA</title>
    <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;900&family=JetBrains+Mono:wght@400;700&display=swap" rel="stylesheet">
    <style>
        body {
            font-family: 'Inter', sans-serif;
            background-color: #020617;
            color: #f8fafc;
            margin: 0;
            padding: 40px 20px;
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            min-height: 100vh;
            box-sizing: border-box;
        }
        .card {
            background-color: #0f172a;
            border: 2px solid #1e293b;
            border-radius: 24px;
            padding: 32px;
            width: 100%;
            max-width: 500px;
            box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.5);
            text-align: center;
        }
        .logo {
            font-size: 28px;
            font-weight: 900;
            margin-bottom: 8px;
            letter-spacing: -0.5px;
            text-transform: uppercase;
        }
        .logo .part1 { color: #f8fafc; }
        .logo .part2 { color: #ea580c; }
        .tagline {
            font-size: 11px;
            text-transform: uppercase;
            letter-spacing: 1.5px;
            color: #94a3b8;
            margin-bottom: 32px;
            font-weight: 600;
        }
        .form-group {
            text-align: left;
            margin-bottom: 20px;
        }
        label {
            display: block;
            font-size: 11px;
            font-weight: 700;
            text-transform: uppercase;
            letter-spacing: 1px;
            color: #cbd5e1;
            margin-bottom: 8px;
        }
        input {
            width: 100%;
            padding: 12px 16px;
            background-color: #020617;
            border: 1px solid #334155;
            border-radius: 12px;
            color: #f8fafc;
            font-size: 14px;
            font-weight: 500;
            box-sizing: border-box;
        }
        input:focus {
            outline: none;
            border-color: #ea580c;
            box-shadow: 0 0 0 2px rgba(234, 88, 12, 0.2);
        }
        button {
            width: 100%;
            padding: 14px;
            background-color: #ea580c;
            border: none;
            border-radius: 12px;
            color: #ffffff;
            font-size: 14px;
            font-weight: 700;
            cursor: pointer;
            transition: all 0.2s;
            margin-top: 10px;
        }
        button:hover {
            background-color: #f97316;
        }
        .result-box {
            margin-top: 32px;
            background-color: #020617;
            border: 1px solid #1e293b;
            border-radius: 16px;
            padding: 20px;
            text-align: left;
            display: none;
        }
        .result-title {
            font-size: 10px;
            font-weight: 700;
            color: #ea580c;
            text-transform: uppercase;
            letter-spacing: 1px;
            margin-bottom: 12px;
        }
        .key-display {
            font-family: 'JetBrains Mono', monospace;
            font-size: 16px;
            font-weight: 700;
            background-color: #0f172a;
            border: 1px solid #334155;
            padding: 12px;
            border-radius: 8px;
            color: #38bdf8;
            word-break: break-all;
            text-align: center;
            margin-bottom: 12px;
        }
        .copy-btn {
            background-color: #1e293b;
            color: #cbd5e1;
            font-size: 12px;
            padding: 8px;
            border-radius: 8px;
            border: 1px solid #334155;
            cursor: pointer;
            transition: all 0.2s;
        }
        .copy-btn:hover {
            background-color: #334155;
            color: #ffffff;
        }
        .footer {
            margin-top: 24px;
            font-size: 10px;
            color: #475569;
            font-family: 'JetBrains Mono', monospace;
        }
    </style>
</head>
<body>
    <div class="card">
        <div class="logo"><span class="part1">MOTO</span><span class="part2">-KARTOTEKA</span></div>
        <div class="tagline">Generator Licencji Professional (Offline)</div>
        
        <form id="gen-form">
            <div class="form-group">
                <label for="nip">Numer NIP warsztatu</label>
                <input type="text" id="nip" placeholder="np. 1234567890" required>
            </div>
            <div class="form-group">
                <label for="name">Nazwa firmy / warsztatu</label>
                <input type="text" id="name" placeholder="np. MOTO-TECH S.C." required>
            </div>
            <button type="submit">Generuj Kod Licencji</button>
        </form>

        <div id="result" class="result-box">
            <div class="result-title">Wygenerowany Klucz Aktywacyjny</div>
            <div id="key-text" class="key-display">MOTO-XXXX-YYYY-ZZZZ-WWWW</div>
            <button type="button" id="copy-btn" class="copy-btn">Kopiuj do schowka</button>
        </div>
    </div>
    <div class="footer">
        PRODUCENT: DYNAMIC SOLUTIONS • WERSJA PRO 26.12.26A • OFFLINE SECURE
    </div>

    <script>
        function simpleHash(str) {
            let hash = 2166136261;
            for (let i = 0; i < str.length; i++) {
                hash ^= str.charCodeAt(i);
                hash += (hash << 1) + (hash << 4) + (hash << 7) + (hash << 8) + (hash << 24);
            }
            return Math.abs(hash).toString(16).toUpperCase().padStart(8, '0');
        }

        function generateKey(nip, companyName) {
            const cleanNip = nip.replace(/[^A-Z0-9]/gi, '').toUpperCase();
            const cleanName = companyName.trim().substring(0, 10).toUpperCase().replace(/[^A-Z0-9]/gi, '');
            const salt = "MOTO-KARTOTEKA-2026-ENTERPRISE-SECRET-SALT-X9Y2";
            
            const nipHash = simpleHash(cleanNip + '-' + salt);
            const nameHash = simpleHash(cleanName + '-' + salt);
            
            const part1 = nipHash.substring(0, 4);
            const part2 = nameHash.substring(0, 4);
            const part3 = nipHash.substring(4, 8);
            const part4 = simpleHash(part1 + '-' + part2 + '-' + part3 + '-' + salt).substring(0, 4);
            
            return 'MOTO-' + part1 + '-' + part2 + '-' + part3 + '-' + part4;
        }

        const form = document.getElementById('gen-form');
        const resultDiv = document.getElementById('result');
        const keyText = document.getElementById('key-text');
        const copyBtn = document.getElementById('copy-btn');

        form.addEventListener('submit', function(e) {
            e.preventDefault();
            const nipVal = document.getElementById('nip').value;
            const nameVal = document.getElementById('name').value;
            const key = generateKey(nipVal, nameVal);
            
            keyText.textContent = key;
            resultDiv.style.display = 'block';
            copyBtn.textContent = 'Kopiuj do schowka';
        });

        copyBtn.addEventListener('click', function() {
            navigator.clipboard.writeText(keyText.textContent);
            copyBtn.textContent = 'Skopiowano!';
            setTimeout(() => {
                copyBtn.textContent = 'Kopiuj do schowka';
            }, 2000);
        });
    </script>
</body>
</html>`;

    const blob = new Blob([htmlContent], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'generator-licencji-moto-kartoteka.html';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center p-4 sm:p-6 md:p-8 text-slate-100 selection:bg-amber-700 selection:text-white relative overflow-hidden">
      {/* Background Decorative Tech Gradients */}
      <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] rounded-full bg-amber-600/5 blur-[120px] pointer-events-none" />
      <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] rounded-full bg-blue-600/10 blur-[120px] pointer-events-none" />

      {/* Primary Container Card */}
      <div className="w-full max-w-xl bg-slate-900 border-2 border-slate-800 rounded-3xl p-6 sm:p-8 md:p-10 shadow-2xl relative z-10 flex flex-col items-center animate-fade-in">
        
        {/* Original Logo Section */}
        <div className="mb-6 flex flex-col items-center">
          <Logo size={110} glow={true} className="hover:scale-105 transition-transform duration-300" />
          <div className="text-center mt-4">
            <div className="text-[10px] font-mono font-bold tracking-[0.3em] text-amber-500 uppercase">
              DYNAMIC SOLUTIONS
            </div>
            <h1 className="text-2xl sm:text-3xl font-black font-sans tracking-tight text-white mt-1">
              MOTO<span className="text-amber-500">-KARTOTEKA</span>
            </h1>
            <p className="text-xs text-slate-400 font-medium max-w-sm mt-1.5 leading-relaxed">
              Zintegrowany panel aktywacyjny i konfiguracja środowiska roboczego systemu zarządzania serwisem.
            </p>
          </div>
        </div>

        {/* Custom Toggle Selector: Demo vs Professional */}
        <div className="w-full bg-slate-950/80 p-1.5 rounded-2xl border-2 border-slate-850 flex mb-8">
          <button
            type="button"
            onClick={() => {
              setTier('demo');
              setError(null);
            }}
            className={`flex-1 py-3 px-4 rounded-xl text-xs sm:text-sm font-bold transition-all duration-250 flex items-center justify-center gap-2 cursor-pointer ${
              tier === 'demo'
                ? 'bg-amber-700 text-white shadow-md border border-amber-850'
                : 'text-slate-400 hover:text-white hover:bg-slate-900/50'
            }`}
          >
            <ShieldCheck className="w-4 h-4 shrink-0 text-white" />
            <span>
              Demo 14 dni {trialIsExpired ? <span className="text-red-400 text-[10px] font-extrabold uppercase tracking-widest ml-1 bg-red-950/80 px-2 py-0.5 rounded border border-red-900/40">Wygasła</span> : 'za darmo'}
            </span>
          </button>
          
          <button
            type="button"
            onClick={() => {
              setTier('professional');
              setError(null);
            }}
            className={`flex-1 py-3 px-4 rounded-xl text-xs sm:text-sm font-bold transition-all duration-250 flex items-center justify-center gap-2 cursor-pointer ${
              tier === 'professional'
                ? 'bg-amber-700 text-white shadow-md border border-amber-850'
                : 'text-slate-400 hover:text-white hover:bg-slate-900/50'
            }`}
          >
            <Building2 className="w-4 h-4 shrink-0" />
            Wersja Profesjonalna
          </button>
        </div>

        {/* Error notification display */}
        {error && (
          <div className="w-full mb-6 p-3.5 rounded-xl bg-red-950/85 border border-red-800 text-red-200 text-xs flex gap-2.5 items-start">
            <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
            <p className="font-semibold leading-relaxed">{error}</p>
          </div>
        )}

        {/* Onboarding form */}
        <form onSubmit={handleSubmit} className="w-full space-y-5">
          
          {/* RENDER DEMO INFO IF DEMO SELECTED */}
          {tier === 'demo' && (
            <div className="bg-slate-950/40 border border-slate-800/80 rounded-2xl p-5 text-center space-y-3.5">
              <div className={`inline-flex p-3 ${trialIsExpired ? 'bg-red-500/10 text-red-500 border-red-500/20' : 'bg-amber-500/10 text-amber-500 border-amber-500/20'} rounded-full border`}>
                <Clock className={`w-6 h-6 ${trialIsExpired ? '' : 'animate-pulse'}`} />
              </div>
              <div>
                <h3 className="text-sm font-black text-slate-100">Tryb Demonstracyjny (14 dni)</h3>
                {!trialIsExpired ? (
                  <div className="mt-2 inline-flex items-center gap-1 bg-amber-500/10 border border-amber-500/35 px-3 py-1 rounded-full text-amber-400 font-mono text-[11px] font-black tracking-wide">
                    POZOSTAŁO: {trialStatus.daysLeft}d {trialStatus.hoursLeft}g {trialStatus.minutesLeft}m {trialStatus.secondsLeft}s
                  </div>
                ) : (
                  <div className="mt-2 inline-flex items-center gap-1 bg-red-500/10 border border-red-500/35 px-3 py-1 rounded-full text-red-400 font-mono text-[11px] font-black tracking-wide">
                    OKRES PRÓBNY WYGASŁ (ZABLOKOWANO)
                  </div>
                )}
                <p className="text-xs text-slate-400 leading-relaxed max-w-sm mx-auto mt-2">
                  Uzyskaj bezpłatny, pełny dostęp do bazy pojazdów, historii napraw, wyszukiwarki VIN oraz magazynu części bez żadnych zobowiązań.
                </p>
              </div>
              <div className="pt-2 text-[10px] font-mono text-slate-500 uppercase tracking-widest">
                {trialIsExpired ? 'Wybierz wersję Professional, aby odblokować' : 'Aktywacja jednym kliknięciem'}
              </div>
            </div>
          )}

          {/* SHARED CORPORATE DETAILS SECTION */}
          <div className="space-y-4 animate-fade-in text-slate-900">
            {tier === 'demo' && (
              <div className="border-t border-slate-800/80 pt-4 mt-2">
                <span className="text-[11px] font-black text-amber-500 uppercase tracking-widest block mb-1">
                  Dane Twojego warsztatu (opcjonalne w wersji Demo)
                </span>
                <p className="text-[10px] text-slate-400 leading-normal mb-3">
                  Wypełnienie tych danych spersonalizuje nagłówki, raporty i dokumenty w programie.
                </p>
              </div>
            )}
              
              {/* Company Name */}
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-300 uppercase tracking-wide">
                  Nazwa firmy {tier === 'professional' && <span className="text-red-500">*</span>}
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-2.5 text-slate-400">
                    <Building2 className="w-4 h-4" />
                  </span>
                  <input
                    type="text"
                    required={tier === 'professional'}
                    placeholder="np. Moto-Tech S.C."
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    className="w-full pl-9 pr-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-sm font-medium text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-700 focus:border-amber-700"
                  />
                </div>
              </div>

              {/* NIP and License Key Row */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* NIP */}
                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-slate-300 uppercase tracking-wide">
                    NIP {tier === 'professional' && <span className="text-red-500">*</span>}
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-2.5 text-slate-400">
                      <FileText className="w-4 h-4" />
                    </span>
                    <input
                      type="text"
                      required={tier === 'professional'}
                      placeholder="np. 1234567890"
                      value={nip}
                      onChange={(e) => setNip(e.target.value)}
                      className="w-full pl-9 pr-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-sm font-medium text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-700 focus:border-amber-700"
                    />
                  </div>
                </div>

                {/* License Key */}
                {tier === 'professional' ? (
                  <div className="space-y-1.5">
                    <label className="block text-xs font-bold text-slate-300 uppercase tracking-wide">
                      Kod Licencji <span className="text-red-500">*</span>
                    </label>
                    <div className="relative">
                      <span className="absolute left-3 top-2.5 text-slate-400">
                        <Key className="w-4 h-4 text-amber-500" />
                      </span>
                      <input
                        type="text"
                        required
                        placeholder="np. LIC-MOTO-XXXX"
                        value={licenseKey}
                        onChange={(e) => setLicenseKey(e.target.value)}
                        className="w-full pl-9 pr-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-sm font-mono font-bold text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-700 focus:border-amber-700"
                      />
                    </div>
                  </div>
                ) : (
                  <div className="space-y-1.5 hidden sm:block opacity-40">
                    <label className="block text-xs font-bold text-slate-500 uppercase tracking-wide">
                      Kod Licencji
                    </label>
                    <div className="py-2.5 px-3.5 bg-slate-950/20 border border-slate-800 text-slate-500 rounded-xl text-xs font-medium italic select-none">
                      Wymagany tylko w wersji PRO
                    </div>
                  </div>
                )}
              </div>

              {/* Address */}
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-300 uppercase tracking-wide">
                  Adres firmy {tier === 'professional' && <span className="text-red-500">*</span>}
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-2.5 text-slate-400">
                    <MapPin className="w-4 h-4" />
                  </span>
                  <input
                    type="text"
                    required={tier === 'professional'}
                    placeholder="ul. Akacjowa 12, 10-250 Olsztyn"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    className="w-full pl-9 pr-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-sm font-medium text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-700 focus:border-amber-700"
                  />
                </div>
              </div>

              {/* Phone Number and Email Row */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Phone Number */}
                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-slate-300 uppercase tracking-wide">
                    Numer telefonu firmy {tier === 'professional' && <span className="text-red-500">*</span>}
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-2.5 text-slate-400">
                      <Phone className="w-4 h-4" />
                    </span>
                    <input
                      type="tel"
                      required={tier === 'professional'}
                      placeholder="np. +48 500 600 700"
                      value={companyPhone}
                      onChange={(e) => setCompanyPhone(e.target.value)}
                      className="w-full pl-9 pr-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-sm font-medium text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-700 focus:border-amber-700"
                    />
                  </div>
                </div>

                {/* Company Email */}
                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-slate-300 uppercase tracking-wide">
                    Adres e-mail firmy {tier === 'professional' && <span className="text-red-500">*</span>}
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-2.5 text-slate-400">
                      <Mail className="w-4 h-4" />
                    </span>
                    <input
                      type="email"
                      required={tier === 'professional'}
                      placeholder="np. warsztat@firma.pl"
                      value={companyEmail}
                      onChange={(e) => {
                        setCompanyEmail(e.target.value);
                        if (!reqEmail) setReqEmail(e.target.value);
                      }}
                      className="w-full pl-9 pr-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-sm font-medium text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-700 focus:border-amber-700"
                    />
                  </div>
                </div>
              </div>

              {/* Logo Upload Zone */}
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-300 uppercase tracking-wide">
                  Logo firmy (Opcjonalne)
                </label>
                
                <div
                  onDragEnter={handleDrag}
                  onDragOver={handleDrag}
                  onDragLeave={handleDrag}
                  onDrop={handleDrop}
                  className={`border-2 border-dashed rounded-2xl p-4 transition-all duration-200 text-center flex flex-col items-center justify-center min-h-[90px] relative ${
                    dragActive 
                      ? 'border-amber-500 bg-amber-500/5' 
                      : customLogo 
                      ? 'border-emerald-600 bg-emerald-950/10' 
                      : 'border-slate-700 hover:border-slate-500 bg-slate-950/30'
                  }`}
                >
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleFileChange}
                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-20"
                    id="company-logo-input"
                  />
                  
                  {customLogo ? (
                    <div className="flex flex-col gap-3 text-left w-full">
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <div className="bg-emerald-900/40 border border-emerald-800 p-1.5 rounded-lg text-emerald-400">
                            <Check className="w-5 h-5" />
                          </div>
                          <div>
                            <p className="text-xs font-bold text-emerald-400">
                              Logo zaimportowane pomyślnie
                            </p>
                            <p className="text-[10px] text-slate-400">Przeciągnij nowy plik, aby zastąpić.</p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={handleRemoveLogo}
                          className="relative z-30 px-3 py-1.5 bg-red-950/60 hover:bg-red-900/80 border border-red-800 text-red-300 hover:text-white rounded-lg text-[11px] font-bold transition-all cursor-pointer shrink-0"
                        >
                          Usuń logo
                        </button>
                      </div>

                      {/* Display information about automatic conversion & high DPI */}
                      <div className="bg-slate-950/60 border border-slate-800 rounded-xl p-3 text-[11px] space-y-1.5 text-slate-300 font-medium">
                        <p className="font-bold text-amber-500">⚡ Automatyczna optymalizacja obrazu:</p>
                        <p className="leading-relaxed">
                          Skonwertowano do wysokiej rozdzielczości wydruku: <span className="text-white font-mono font-bold">{logoMeta?.optimizedWidth || 800} x {logoMeta?.optimizedHeight || 240} px</span>. Krawędzie zostały wygładzone (Anti-Aliasing High Quality), aby logotyp był idealnie ostry i czytelny na wydruku raportów.
                        </p>
                      </div>

                      {/* Double Preview Box: App vs Print */}
                      <div className="grid grid-cols-2 gap-3 mt-1.5">
                        <div className="bg-slate-950 border border-slate-800 rounded-xl p-3 flex flex-col items-center justify-center text-center">
                          <span className="text-[9px] font-bold text-slate-500 uppercase tracking-wider mb-2">Podgląd w aplikacji</span>
                          <div className="bg-slate-900 border border-slate-800 p-2 rounded-lg flex items-center justify-center h-14 w-full">
                            <img src={customLogo} alt="Logo App" className="max-h-full max-w-full object-contain" referrerPolicy="no-referrer" />
                          </div>
                        </div>

                        <div className="bg-slate-100 border border-slate-300 rounded-xl p-3 flex flex-col items-center justify-center text-center">
                          <span className="text-[9px] font-bold text-slate-600 uppercase tracking-wider mb-2">Podgląd na wydruku</span>
                          <div className="bg-white border border-slate-200 p-2 rounded-lg flex items-center justify-center h-14 w-full">
                            <img src={customLogo} alt="Logo Print" className="max-h-full max-w-full object-contain" referrerPolicy="no-referrer" />
                          </div>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      <Upload className="w-6 h-6 mx-auto text-amber-500" />
                      <p className="text-xs font-bold text-slate-200">Przeciągnij logo lub kliknij tutaj</p>
                      <p className="text-[10px] text-slate-400 max-w-sm mx-auto leading-normal">
                        <strong>Zalecenie:</strong> Logotyp poziomy, min. 500px szerokości, z ciemnymi napisami dla pełnej czytelności na białym papierze. System automatycznie przeskaluje i wygładzi grafikę do druku.
                      </p>
                    </div>
                  )}
                </div>
              </div>

              {/* License Request Toggle Button & Sub-Form */}
              <div className="bg-slate-950/60 border border-slate-800 rounded-2xl p-4 space-y-3 mt-2 text-left">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Key className="w-4 h-4 text-amber-500 shrink-0" />
                    <span className="text-xs font-bold text-slate-300 uppercase tracking-wider">Nie masz kodu licencji?</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setShowLicenseRequestForm(!showLicenseRequestForm);
                      if (!reqPhone && companyPhone) {
                        setReqPhone(companyPhone);
                      }
                    }}
                    className="text-xs text-amber-500 hover:text-amber-400 font-bold transition-all underline decoration-dotted underline-offset-4 cursor-pointer"
                  >
                    {showLicenseRequestForm ? 'Ukryj formularz zakupu' : 'Kup licencję (Zamów klucz)'}
                  </button>
                </div>

                {requestSuccessMessage && (
                  <div className="p-3 bg-emerald-950/80 border border-emerald-800 text-emerald-200 text-xs rounded-xl flex gap-2 items-start font-medium leading-relaxed">
                    <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                    <span>{requestSuccessMessage}</span>
                  </div>
                )}

                {showLicenseRequestForm && (
                  <div className="space-y-3.5 pt-2 border-t border-slate-800/80 animate-fade-in text-slate-100 font-sans">
                    <p className="text-[11px] text-slate-400 leading-relaxed">
                      Po wypełnieniu powyższych danych firmowych, wprowadź e-mail oraz numer telefonu poniżej, na które mamy odesłać wygenerowaną licencję. Po kliknięciu <strong>„Kup licencję”</strong>, komplet danych z całego formularza zostanie wysłany bezpośrednio do administratora e-mailem.
                    </p>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-slate-900">
                      {/* Contact Email */}
                      <div className="space-y-1.5">
                        <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wide">
                          E-mail do kontaktu
                        </label>
                        <div className="relative">
                          <span className="absolute left-3 top-2.5 text-slate-500">
                            <Mail className="w-3.5 h-3.5" />
                          </span>
                          <input
                            type="email"
                            placeholder="np. warsztat@gmail.com"
                            value={reqEmail}
                            onChange={(e) => setReqEmail(e.target.value)}
                            className="w-full pl-8 pr-3 py-1.5 bg-slate-950 border border-slate-700 rounded-lg text-xs font-medium text-white placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-amber-500 focus:border-amber-500"
                          />
                        </div>
                      </div>

                      {/* Contact Phone */}
                      <div className="space-y-1.5">
                        <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wide">
                          Telefon do kontaktu
                        </label>
                        <div className="relative">
                          <span className="absolute left-3 top-2.5 text-slate-500">
                            <Phone className="w-3.5 h-3.5" />
                          </span>
                          <input
                            type="tel"
                            placeholder="np. 501202303"
                            value={reqPhone}
                            onChange={(e) => setReqPhone(e.target.value)}
                            className="w-full pl-8 pr-3 py-1.5 bg-slate-950 border border-slate-700 rounded-lg text-xs font-medium text-white placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-amber-500 focus:border-amber-500"
                          />
                        </div>
                      </div>
                    </div>

                    {/* Submit Button */}
                    <button
                      type="button"
                      disabled={isSendingRequest}
                      onClick={handleRequestLicense}
                      className="w-full py-2.5 px-4 bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 disabled:bg-slate-800 text-white font-black rounded-xl text-xs uppercase tracking-wider transition-all flex items-center justify-center gap-2 cursor-pointer shadow-md animate-fade-in"
                    >
                      {isSendingRequest ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          <span>Wysyłanie danych w tle...</span>
                        </>
                      ) : (
                        <>
                          <Send className="w-3.5 h-3.5" />
                          <span>Kup licencję</span>
                        </>
                      )}
                    </button>
                  </div>
                )}
              </div>

          </div>

          {/* Next (Dalej) Button */}
          <button
            id="btn-onboarding-continue"
            type="submit"
            className="w-full mt-4 bg-amber-700 hover:bg-amber-600 active:bg-amber-850 text-white py-3.5 px-6 rounded-2xl text-sm font-bold tracking-wide transition-all shadow-md flex items-center justify-center gap-2 cursor-pointer border border-amber-800"
          >
            {tier === 'demo' ? 'Uruchom wersję Demo' : 'Aktywuj i przejdź do aplikacji'}
            <ArrowRight className="w-4 h-4 stroke-[2.5]" />
          </button>

        </form>

      </div>

      {/* Subtle Admin Panel Trigger Button */}
      <div className="mt-8 relative z-10 flex flex-col items-center">
        <button
          type="button"
          onClick={() => setShowAdminPanel(!showAdminPanel)}
          className="text-xs text-slate-500 hover:text-slate-300 transition-colors flex items-center gap-2 font-semibold bg-slate-900/40 hover:bg-slate-900/80 px-4 py-2.5 rounded-xl border border-slate-800/60 cursor-pointer"
          title={showAdminPanel ? "Zamknij Panel Administratora" : "Panel Administratora (Generator Licencji)"}
        >
          <Lock className="w-4 h-4 text-amber-500" />
          <Key className="w-4 h-4 text-amber-500" />
        </button>

        {/* ADMIN PANEL DRAWER/CARD */}
        {showAdminPanel && (
          <div className="w-full max-w-xl bg-slate-900 border-2 border-slate-800 rounded-3xl p-6 sm:p-8 mt-4 shadow-2xl relative z-10 flex flex-col items-center animate-fade-in">
            <div className="flex items-center gap-2 mb-4">
              <Key className="w-5 h-5 text-amber-500" />
              <h2 className="text-lg font-black tracking-tight text-white uppercase">Generator Licencji MOTO-KARTOTEKA</h2>
            </div>
            <p className="text-xs text-slate-400 text-center max-w-md mb-6 leading-relaxed">
              To bezpieczne narzędzie administratora służy do generowania kluczy licencyjnych dla wersji Professional. Klucz jest stale powiązany z numerem NIP oraz nazwą firmy warsztatu.
            </p>

            {!isAdminUnlocked ? (
              /* PASSWORD PROMPT */
              <form onSubmit={handleAdminUnlock} className="w-full max-w-sm space-y-4">
                <div className="space-y-1.5">
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wide text-center">
                    Wprowadź hasło administratora programu
                  </label>
                  <input
                    type="password"
                    required
                    placeholder="Wprowadź hasło"
                    value={adminPassword}
                    onChange={(e) => setAdminPassword(e.target.value)}
                    className="w-full px-4 py-2.5 bg-slate-950 border border-slate-700 rounded-xl text-sm font-medium text-white text-center focus:outline-none focus:ring-2 focus:ring-amber-700"
                  />

                </div>

                {adminError && (
                  <p className="text-xs text-red-400 text-center font-medium bg-red-950/40 p-2 rounded-lg border border-red-900/30">
                    {adminError}
                  </p>
                )}

                <button
                  type="submit"
                  className="w-full bg-slate-800 hover:bg-slate-750 text-white font-bold py-2.5 rounded-xl text-xs uppercase tracking-wider transition-colors cursor-pointer border border-slate-700"
                >
                  Odblokuj Generator
                </button>
              </form>
            ) : (
              /* UNLOCKED GENERATOR INTERFACE */
              <div className="w-full space-y-6">
                <form onSubmit={handleGenerateAdminKey} className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {/* NIP */}
                    <div className="space-y-1.5">
                      <label className="block text-xs font-bold text-slate-300 uppercase tracking-wide">
                        NIP warsztatu klienta
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="np. 7742918854"
                        value={adminNip}
                        onChange={(e) => setAdminNip(e.target.value)}
                        className="w-full px-3.5 py-2 bg-slate-950 border border-slate-700 rounded-xl text-sm font-medium text-white focus:outline-none focus:ring-2 focus:ring-amber-700"
                      />
                    </div>

                    {/* COMPANY NAME */}
                    <div className="space-y-1.5">
                      <label className="block text-xs font-bold text-slate-300 uppercase tracking-wide">
                        Nazwa firmy klienta
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="np. Moto-Tech S.C."
                        value={adminCompanyName}
                        onChange={(e) => setAdminCompanyName(e.target.value)}
                        className="w-full px-3.5 py-2 bg-slate-950 border border-slate-700 rounded-xl text-sm font-medium text-white focus:outline-none focus:ring-2 focus:ring-amber-700"
                      />
                    </div>
                  </div>

                  {adminError && (
                    <p className="text-xs text-red-400 font-medium bg-red-950/40 p-2 rounded-lg border border-red-900/30 text-center">
                      {adminError}
                    </p>
                  )}

                  <div className="flex flex-col sm:flex-row gap-3">
                    <button
                      type="submit"
                      className="flex-1 bg-amber-700 hover:bg-amber-600 text-white font-bold py-2.5 rounded-xl text-xs uppercase tracking-wider transition-colors cursor-pointer border border-amber-800 flex items-center justify-center gap-1.5"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      Generuj Kod Licencyjny
                    </button>

                    <button
                      type="button"
                      onClick={handleDownloadGenerator}
                      className="bg-slate-800 hover:bg-slate-750 text-slate-200 hover:text-white font-bold py-2.5 px-4 rounded-xl text-xs uppercase tracking-wider transition-colors cursor-pointer border border-slate-700 flex items-center justify-center gap-1.5"
                      title="Pobierz ten generator jako osobną, offline'ową aplikację HTML na swój komputer!"
                    >
                      <Download className="w-3.5 h-3.5 text-amber-500" />
                      Pobierz Zewnętrzny Generator (HTML)
                    </button>
                  </div>
                </form>

                {/* GENERATED KEY DISPLAY */}
                {generatedKey && (
                  <div className="bg-slate-950/80 border border-slate-800 p-4 rounded-2xl space-y-3 animate-scale-in">
                    <div className="text-[10px] font-bold text-amber-500 uppercase tracking-widest text-center">
                      Wygenerowany Klucz Professional
                    </div>
                    <div className="bg-slate-900 border border-slate-800 py-3 px-4 rounded-xl text-center select-all">
                      <code className="text-lg font-mono font-bold text-sky-400 tracking-wider">
                        {generatedKey}
                      </code>
                    </div>
                    <div className="flex justify-center">
                      <button
                        type="button"
                        onClick={handleCopyKey}
                        className="bg-slate-800 hover:bg-slate-700 text-xs font-bold py-1.5 px-4 rounded-lg flex items-center gap-1.5 transition-colors cursor-pointer border border-slate-750"
                      >
                        {copied ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-emerald-400" />
                            <span className="text-emerald-400">Skopiowano!</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5 text-slate-400" />
                            <span className="text-slate-300">Skopiuj do schowka</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
      
      {/* Small informative license footer */}
      <div className="mt-6 text-slate-600 text-[11px] font-mono select-none text-center space-y-1">
        <div>MOTO-KARTOTEKA ENGINE PRO 26.12.26A • COPYRIGHT © 2026 DYNAMIC SOLUTIONS</div>
        <div className="text-slate-500">© Fhu KaDWA NIP 8451859929 • Kontakt e-mail: kadwaolsztyn@gmail.com</div>
      </div>
    </div>
  );
};
