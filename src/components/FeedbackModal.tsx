import React, { useState } from 'react';
import { MessageSquare, X, Check, Copy, Loader2, Send } from 'lucide-react';
import { sendUnifiedEmail } from '../utils';

interface FeedbackModalProps {
  isOpen: boolean;
  onClose: () => void;
  appVersion: string;
  setupData: {
    companyName: string;
    nip: string;
    tier: 'demo' | 'professional';
    companyPhone?: string;
    reqEmail?: string;
    reqPhone?: string;
  };
  showToast: (message: string, type: 'success' | 'error' | 'warning') => void;
}

export default function FeedbackModal({
  isOpen,
  onClose,
  appVersion,
  setupData,
  showToast
}: FeedbackModalProps) {
  const [description, setDescription] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [isCopied, setIsCopied] = useState(false);

  if (!isOpen) return null;

  const targetEmail = 'kadwaolsztyn@gmail.com';

  const getReportingContactInfo = () => {
    // Attempt setupData first, fallback to individual localStorage keys, and lastly permanent data
    const email = setupData.reqEmail || localStorage.getItem('moto_reqEmail') || (() => {
      try {
        const rawPerm = localStorage.getItem('moto_permanent_company_data');
        if (rawPerm) {
          const parsed = JSON.parse(rawPerm);
          return parsed.reqEmail || '';
        }
      } catch {}
      return '';
    })() || '';

    const phone = setupData.reqPhone || setupData.companyPhone || localStorage.getItem('moto_reqPhone') || localStorage.getItem('moto_companyPhone') || (() => {
      try {
        const rawPerm = localStorage.getItem('moto_permanent_company_data');
        if (rawPerm) {
          const parsed = JSON.parse(rawPerm);
          return parsed.reqPhone || parsed.companyPhone || '';
        }
      } catch {}
      return '';
    })() || '';

    return { email, phone };
  };

  const getDiagnosticInfo = () => {
    const contact = getReportingContactInfo();
    return `--- DANE DIAGNOSTYCZNE ---
Program: MOTO-KARTOTEKA PRO
Wersja: ${appVersion}
Licencja: ${setupData.tier === 'professional' ? 'PROFESJONALNA (PRO)' : 'WERSJA TESTOWA (DEMO)'}
Firma: ${setupData.companyName || 'Nie skonfigurowano'}
NIP: ${setupData.nip || 'Brak'}
E-mail kontaktowy: ${contact.email || 'Brak'}
Telefon kontaktowy: ${contact.phone || 'Brak'}
System operacyjny: ${navigator.platform || 'Nieznany'}
Przeglądarka: ${navigator.userAgent || 'Nieznany'}
Data zgłoszenia: ${new Date().toLocaleString('pl-PL')}
--------------------------`;
  };

  const getFullReportText = () => {
    return `MOTO-KARTOTEKA PRO - NOWE ZGŁOSZENIE

OPIS ZGŁOSZENIA:
${description || '(Brak opisu)'}

${getDiagnosticInfo()}`;
  };

  // Direct fully-automated background delivery
  const handleSendDirect = async () => {
    if (!description.trim()) {
      showToast('Wprowadź treść zgłoszenia przed wysłaniem!', 'warning');
      return;
    }

    setIsSending(true);
    const contact = getReportingContactInfo();
    try {
      const sendResult = await sendUnifiedEmail({
        subject: `[MOTO-KARTOTEKA v${appVersion}] Nowe zgłoszenie błędu/sugestii`,
        clientFields: {
          warsztat: setupData.companyName || 'Brak nazwy',
          nip: setupData.nip || 'Brak NIP',
          wersja: appVersion,
          licencja: setupData.tier === 'professional' ? 'PROFESJONALNA (PRO)' : 'WERSJA TESTOWA (DEMO)',
          kontakt_email: contact.email || 'Brak e-maila',
          kontakt_telefon: contact.phone || 'Brak telefonu',
          opis_problemu: description,
          system_diagnostyczny: getDiagnosticInfo(),
        },
        toEmail: targetEmail
      });

      if (sendResult.success) {
        showToast(sendResult.message || 'Zgłoszenie zostało pomyślnie wysłane!', 'success');
        setDescription('');
        setTimeout(() => {
          onClose();
        }, 1200);
      } else {
        throw new Error(sendResult.error || 'Błąd serwera wysyłkowego.');
      }
    } catch (err: any) {
      console.error('Error submitting form:', err);
      showToast(err.message || 'Wystąpił błąd wysyłania w tle. Spróbuj skopiować treść i przesłać tradycyjnie.', 'error');
    } finally {
      setIsSending(false);
    }
  };

  const handleCopyToClipboard = () => {
    if (!description.trim()) {
      showToast('Wprowadź treść do skopiowania!', 'warning');
      return;
    }
    const text = getFullReportText();
    navigator.clipboard.writeText(text)
      .then(() => {
        setIsCopied(true);
        showToast('Skopiowano treść wraz z diagnostyką!', 'success');
        setTimeout(() => setIsCopied(false), 3000);
      })
      .catch((err) => {
        console.error('Błąd kopiowania:', err);
        showToast('Nie udało się skopiować.', 'error');
      });
  };

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 z-50 animate-fade-in font-sans text-neutral-300">
      <div className="bg-neutral-950 border border-neutral-800 rounded-2xl w-full max-w-md overflow-hidden shadow-2xl flex flex-col">
        
        {/* Header */}
        <div className="px-4.5 py-3.5 border-b border-neutral-800 flex items-center justify-between bg-neutral-900/60">
          <div className="flex items-center gap-2">
            <MessageSquare className="w-4.5 h-4.5 text-amber-500" />
            <span className="font-bold text-white tracking-tight text-xs uppercase">Szybkie zgłoszenie ulepszenia / błędu</span>
          </div>
          <button 
            onClick={onClose}
            className="text-neutral-400 hover:text-white hover:bg-neutral-800 p-1 rounded-lg transition-all cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Content */}
        <div className="p-4.5 space-y-4">
          
          <div className="space-y-1.5">
            <label className="text-[10px] uppercase tracking-wider font-bold text-neutral-500 font-mono">Opisz krótko swój pomysł lub napotkany błąd:</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Napisz tutaj co chciałbyś ulepszyć lub co nie działa prawidłowo..."
              rows={6}
              className="w-full bg-neutral-900/40 border border-neutral-800 rounded-xl p-3 text-xs text-white placeholder-neutral-600 focus:outline-hidden focus:border-amber-500 transition-all font-sans leading-relaxed resize-none"
              autoFocus
              disabled={isSending}
            />
          </div>

          {/* Quick Info Badge */}
          <div className="bg-neutral-900/30 border border-neutral-800/60 rounded-xl px-3.5 py-2.5 text-[10px] text-neutral-500 flex flex-col gap-0.5 leading-relaxed">
            <p className="font-semibold text-neutral-400">Dołączane automatycznie:</p>
            <p>MOTO-KARTOTEKA PRO v{appVersion} • {setupData.companyName || 'Brak firmy'} {setupData.nip ? `• NIP: ${setupData.nip}` : ''}</p>
            {(() => {
              const contact = getReportingContactInfo();
              if (contact.email || contact.phone) {
                return (
                  <p className="text-neutral-400 font-medium mt-0.5">
                    Kontakt: {contact.email || 'Brak e-maila'} {contact.phone ? ` • Tel: ${contact.phone}` : ''}
                  </p>
                );
              }
              return null;
            })()}
          </div>

          <div className="text-[9px] text-neutral-500 text-center italic">
            *Zgłoszenie trafi bezpośrednio na skrzynkę e-mail autora: <span className="text-neutral-400 font-mono">kadwaolsztyn@gmail.com</span>
          </div>

        </div>

        {/* Actions Footer */}
        <div className="px-4.5 py-3.5 border-t border-neutral-800 bg-neutral-900/40 flex flex-col gap-2">
          
          {/* Main Direct Send Button */}
          <button
            type="button"
            disabled={isSending}
            onClick={handleSendDirect}
            className={`w-full py-2.5 px-4 bg-amber-600 hover:bg-amber-500 active:bg-amber-700 disabled:bg-neutral-800 text-white font-bold rounded-xl text-xs transition-all flex items-center justify-center gap-2 cursor-pointer shadow-md`}
          >
            {isSending ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Wysyłanie bezpośrednie w tle...</span>
              </>
            ) : (
              <>
                <Send className="w-3.5 h-3.5" />
                <span>Wyślij zgłoszenie bezpośrednio</span>
              </>
            )}
          </button>

          {/* Fallback Copy Option */}
          <button
            type="button"
            onClick={handleCopyToClipboard}
            className="w-full py-1.5 bg-neutral-950 hover:bg-neutral-900 active:bg-black border border-neutral-800 text-[10px] text-neutral-400 font-medium rounded-lg transition-all flex items-center justify-center gap-1 cursor-pointer"
          >
            {isCopied ? '✓ Skopiowano zgłoszenie do schowka!' : 'Lub skopiuj pełną treść ręcznie'}
          </button>

        </div>

      </div>
    </div>
  );
}
