# Moto-Kartoteka PRO

Profesjonalny program warsztatowy z bazą pojazdów, historią napraw, magazynem części, terminarzem wizyt oraz czarną listą klientów.

## Pobieranie gotowego instalatora Windows (`.exe`)

Najnowsza wersja instalacyjna programu (`.exe`) jest budowana i dodawana automatycznie po każdej aktualizacji kodu w zakładce **Releases** tego repozytorium:

- **[Pobierz najnowszą wersję instalatora (.exe)](https://github.com/kadwaolsztyn-afk/.github-workflows-release.yml/releases/latest)**

Po otwarciu strony kliknij plik **`Moto-Kartoteka-Setup-<wersja>.exe`** w sekcji **Assets** i uruchom instalator na komputerze z systemem Windows.

## Ostrzeżenie Windows Defender / SmartScreen przy pierwszej instalacji

Jeśli instalator nie jest jeszcze podpisany płatnym certyfikatem **Code Signing (OV/EV / Azure Trusted Signing)**, system Windows może przy pierwszym uruchomieniu wyświetlić komunikat SmartScreen lub ostrzeżenie heurystyczne:

1. **Pierwsze uruchomienie na Windows:** kliknij **Więcej informacji** → **Uruchom mimo to** (lub sprawdź sumę kontrolną `.sha256` dostępną przy wydaniu).
2. **Zgłoszenie fałszywego alarmu do Microsoft (bezpłatne):** możesz przesłać plik `.exe` do analizy w serwisie [Microsoft Security Intelligence](https://www.microsoft.com/en-us/wdsi/filesubmission) jako *Incorrectly detected as malware*, co usuwa ostrzeżenie heurystyczne dla tej kompilacji.
3. **Stałe wyeliminowanie ostrzeżenia dla wszystkich kolejnych wydań:** dodaj w ustawieniach repozytorium GitHub (**Settings → Secrets and variables → Actions**) sekrety `CSC_LINK` (certyfikat `.pfx` zakodowany w Base64) oraz `CSC_KEY_PASSWORD` — workflow automatycznie podpisze każdy kolejny plik `.exe`.
