# Linksys WRT54GL v1.1 — Przewodnik modyfikacji i upgrade'ów sprzętowych

Kompendium realnych modyfikacji sprzętowych możliwych na płycie głównej **Linksys WRT54GL v1.1** (Broadcom **BCM5352E**, 16 MiB SDR SDRAM, 4 MiB CFI NOR Flash, CFE `3.91.37.0`) oraz ich przełożenia na ten projekt **OpenWrt 24.10 (Linux 6.6 LTS)**.

> **Uwaga:** Wszystkie modyfikacje wymagające otwarcia obudowy i lutowania wykonujesz na własną odpowiedzialność. Zawsze przed pracami sprzętowymi wykonaj kopię zapasową `mtd0` (`boot`/CFE) oraz `mtd6` (`nvram`) i upewnij się, że w NVRAM jest ustawione `boot_wait=on`.

---

## Szybkie porównanie modyfikacji

| Modyfikacja | Trudność | Lutowanie | Realny zysk w OpenWrt 24.10 |
| :--- | :---: | :---: | :--- |
| **1. Pasywny radiator + OC CPU (`216–250 MHz`)** | Łatwa | Brak | **+8% do +25% wydajności CPU i SDRAM** — szybsze LuCI, SSH, SquashFS i Wi-Fi |
| **2. Świeży zasilacz 12V + wymiana kondensatorów** | Łatwa / Średnia | THT (przewlekane) | Maksymalna stabilność 20-letniej płyty (szczególnie przy OC i pełnym obciążeniu Wi-Fi) |
| **3. Anteny zewnętrzne RP-TNC** | Łatwa | Brak | Lepszy zasięg i stabilność 2.4 GHz (odkręcane złącza RP-TNC z diversity) |
| **4. Konsola szeregowa UART 3.3V (`JP2`)** | Łatwa | Goldpiny THT | Pełny podgląd startu CFE i jądra, wygodne ratowanie po nieudanym OC/flashu |
| **5. Złącze EJTAG (`JP1`)** | Średnia | Goldpiny THT | Odzyskiwanie całkowicie uceglonego bootloadera CFE i programowanie czystego Flasha |
| **6. Czytnik kart SD/microSD na GPIO (SPI)** | Średnia | Kable do padów GPIO | Gigabajty pamięci na Extroot/logi/swap (kosztem diody DMZ i przycisku/diod SES) |
| **7. Upgrade RAM: `16 → 32 MiB` (lub `64 MiB`)** | Zaawansowana | SMD TSOP-54 (hot-air) | **Największy skok komfortu** — znika presja RAM, ~18 MiB wolnej pamięci na żywo |
| **8. Upgrade Flash: `4 → 8 MiB` (lub `16 MiB`)** | Zaawansowana | SMD TSOP-48 + programator/JTAG | Miejsce na pełny router: `nftables`, `dnsmasq`, IPv6, WireGuard, `opkg` |

---

## 1. Pasywny radiator na BCM5352E + podkręcanie CPU (`clkfreq`)

Układ **Broadcom BCM5352E** pracuje fabrycznie z zegarem **200 MHz** (magistrala i SDRAM **100 MHz**). Bootloader CFE w WRT54GL v1.1 zawiera gotową tabelę mnożników PLL do **250 MHz** (SDRAM 125 MHz):

- **`200 MHz`** — fabryczne (SDRAM 100 MHz)
- **`216 MHz`** (+8%) — praktycznie 100% egzemplarzy działa stabilnie nawet bez radiatora
- **`225 MHz`** (+12,5%) — zwykle stabilne bez radiatora
- **`238 MHz`** (+19%) — wyraźniejszy wzrost temperatury, zalecany radiator
- **`250 MHz`** (+25%) — maksymalny bezpieczny krok fabrycznej tabeli CFE, **zalecany pasywny radiator**

### Jak zamontować radiator
- Przyklej niski radiator aluminiowy lub miedziany (ok. **`20×20×8 mm`** do `25×25×10 mm`) na centralny układ **BCM5352E** przy użyciu taśmy termoprzewodzącej (np. 3M 8810) lub kleju termoprzewodzącego.
- Zwróć uwagę na wysokość radiatora względem górnej części obudowy (zapas ok. 12–14 mm) i otwory wentylacyjne pokrywy.

### Jak bezpiecznie zmienić taktowanie
W tym buildzie możesz to zrobić bezpośrednio z przeglądarki w **Status → WRT54GL Info** (klikalny wskaźnik **`⚡ 200 MHz`** na obudowie) albo przez SSH:

```sh
nvram set clkfreq=216
nvram set sdram_ncdl=0x0
nvram commit
reboot
```

> **Krytyczne:** przy każdej zmianie `clkfreq` **zawsze zeruj `sdram_ncdl=0x0`**, aby CFE po restarcie ponownie skalibrował opóźnienia SDRAM pod wyższy zegar. Panel LuCI w `luci-app-wrt54gl` robi to automatycznie. Zegar podnoś stopniowo (`200 → 216 → 225 → 238 → 250 MHz`).

---

## 2. Regeneracja zasilania (kondensatory + zasilacz 12V DC)

WRT54GL v1.1 ma już ok. 20 lat, a przetwornice impulsowe na płycie pracują ciągle w ciepłej obudowie:
- **Zasilacz:** oryginalny zasilacz `12V / 1A` (wtyk `5.5 × 2.1 mm`, plus w środku) często ma już spuchnięty kondensator wyjściowy i duże tętnienia. Wymiana na nowy, markowy zasilacz impulsowy **`12V / 1.5–2A`** eliminuje wiele pozornie „programowych” zawieszeń.
- **Kondensatory elektrolityczne na PCB:** przy okazji otwarcia obudowy warto skontrolować kondensatory w sekcji zasilania (pod kątem wybrzuszeń lub wylania) i wymienić je na wersje **Low-ESR `105°C`** (np. Panasonic FR/FM, Nichicon HE/PW, Rubycon ZLH).

---

## 3. Anteny zewnętrzne RP-TNC

WRT54GL v1.1 wyposażony jest w dwa pełne złącza **RP-TNC** (z obsługą sprzętowego diversity w sterowniku `b43`):
- Można odkręcić fabryczne anteny (~2 dBi) i zastąpić je wyższej jakości antenami dookólnymi `5–7 dBi` lub podpiąć antenę kierunkową (panel/yagi) do linków punkt-punkt.
- Uwaga na polaryzację złącza: to **RP-TNC** (Reverse Polarity TNC), a nie popularne RP-SMA — w razie użycia nowoczesnych anten RP-SMA wystarczy krótki pigtail/adapter `RP-TNC męski → RP-SMA żeński`.

---

## 4. Konsola szeregowa UART 3.3V TTL (`JP2`)

Na płycie WRT54GL v1.1 znajduje się nieobsadzone 10-pinowe złącze **`JP2`** z wyprowadzonymi dwoma portami szeregowymi **3.3V TTL** (`115200 baud, 8N1, brak kontroli przepływu`). Główna konsola CFE i OpenWrt działa na **`UART 0`**:

| Pin `JP2` | Sygnał (`UART 0` — konsola) | Sygnał (`UART 1`) | Uwagi |
| :---: | :--- | :--- | :--- |
| **1** | — | `+3.3V` | **Nie podłączać** do VCC adaptera USB-TTL |
| **2** | `+3.3V` | — | **Nie podłączać** do VCC adaptera USB-TTL |
| **3** | — | `TX_1` | Drugi UART |
| **4** | **`TX_0`** | — | Podłącz do **`RX`** adaptera USB-TTL 3.3V |
| **5** | — | `RX_1` | Drugi UART |
| **6** | **`RX_0`** | — | Podłącz do **`TX`** adaptera USB-TTL 3.3V |
| **7** | — | NC | Niepodłączony |
| **8** | NC | — | Niepodłączony |
| **9** | — | `GND` | Masa |
| **10** | **`GND`** | — | Podłącz do **`GND`** adaptera USB-TTL 3.3V |

> **Ostrzeżenie:** Poziomy logiczne to **3.3V TTL**. Podłączenie bezpośrednio do klasycznego portu RS-232 (`±12V`) lub adaptera `5V` uszkodzi BCM5352E. Użyj adaptera 3.3V (np. CP2102, FT232RL ustawiony na 3.3V, CH340G 3.3V) i łącz wyłącznie **`TX_0`, `RX_0` i `GND`**.

---

## 5. Złącze EJTAG (`JP1`)

Nieobsadzone 12-pinowe złącze **`JP1`** pozwala na niskopoziomowy dostęp do procesora i bezpośrednie programowanie pamięci Flash przy uszkodzonym bootloaderze CFE lub po wlutowaniu czystej, większej kości Flash:

| Pin `JP1` | Sygnał | Pin `JP1` | Sygnał |
| :---: | :--- | :---: | :--- |
| **1** | `nTRST` | **2** | `GND` |
| **3** | `TDI` | **4** | `GND` |
| **5** | `TDO` | **6** | `GND` |
| **7** | `TMS` | **8** | `GND` |
| **9** | `TCK` | **10** | `GND` |
| **11** | `nSRST` | **12** | `GND` |

Do komunikacji można użyć prostego programatora USB-JTAG obsługującego MIPS EJTAG (np. opartego na FT2232H z OpenOCD / `tjtag`).

---

## 6. Mod karty SD / microSD przez GPIO (SPI)

BCM5352E nie ma kontrolera USB ani sprzętowego SPI, ale można podłączyć gniazdo SD/microSD w trybie SPI bit-banging na 4 wolnych liniach GPIO (kosztem diod SES/DMZ i przycisku przedniego):

| GPIO BCM5352E | Domyślna funkcja na PCB | Sygnał SPI | Pin karty SD (standard) |
| :---: | :--- | :--- | :--- |
| **GPIO 2** | Biała dioda Cisco SES | `DI` (`MOSI` / `CMD`) | Pin 2 |
| **GPIO 3** | Pomarańczowa dioda Cisco SES | `CLK` | Pin 5 |
| **GPIO 4** | Przycisk przedni Cisco SES | `DO` (`MISO` / `DAT0`) | Pin 7 |
| **GPIO 7** | Dioda `DMZ` | `CS` (`DAT3`) | Pin 1 |
| *Zasilanie* | Szyna **`3.3V`** na PCB | `VDD` | Pin 4 (**wyłącznie 3.3V!**) |
| *Masa* | Masa płyty | `VSS` (`GND`) | Pin 3 i Pin 6 |

**Wymagania programowe w OpenWrt 24.10:**
- Włączenie w kernelu/pakietach: `kmod-mmc-over-gpio` (lub `CONFIG_MMC_SPI` + `spi-gpio`), `kmod-fs-ext4` oraz `block-mount` — ze względu na rozmiar sterowników na fabrycznym 4 MiB flashu wymagałoby to rezygnacji z LuCI lub Wi-Fi, albo wcześniejszego upgrade'u Flasha do 8 MiB.

---

## 7. Upgrade pamięci RAM: `16 MiB → 32 MiB` (lub `64 MiB`)

WRT54GL v1.1 ma **jedną** 16-bitową kość SDR SDRAM w obudowie **TSOP-54** (fabrycznie `128 Mbit` = `8M × 16` = **16 MiB**, np. Hynix `HY57V281620` / Mira / ESMT).

### Wariant zalecany: `32 MiB` (1× `256 Mbit`, `16M × 16`, 3.3V SDR SDRAM TSOP-54)
- **Przykładowe zgodne kości:** Hynix `HY57V561620FTP` / `HY57V561620CT`, Samsung `K4S561632E` / `K4S561632H`, Micron `MT48LC16M16A2`, ISSI `IS42S16160B` / `IS42S16160D` (taktowanie ≥ 133 MHz / `-7` lub `-75`, 3.3V, obudowa TSOP-II 54-pin).
- **Geometria:** `4 banki × 13 wierszy × 9 kolumn` (linia adresowa `A12` jest wyprowadzona na płycie WRT54GL v1.1; szerokość kolumn pozostaje 9-bitowa, jak w fabrycznym `sdram_init=0x010b`).
- **Uruchomienie po wlutowaniu:** wyzeruj opóźnienia SDRAM (`nvram set sdram_ncdl=0x0 && nvram commit && reboot`), aby CFE wykrył pełne **32 MiB**.
- **W tym buildzie OpenWrt 24.10:** nie wymaga żadnych zmian w kernelu — Linux automatycznie zobaczy ~28,5 MiB `MemTotal` (zamiast 12,4 MiB). Można wtedy wyłączyć lub zmniejszyć ZRAM i całkowicie zlikwidować swapowanie.

### Wariant ekstremalny: `64 MiB` (1× `512 Mbit`, `32M × 16`, 3.3V SDR SDRAM TSOP-54)
- **Przykładowe kości:** Micron `MT48LC32M16A2` (rzadsza i droższa kość 3.3V SDR 512 Mbit TSOP-54, 10-bitowe kolumny).
- **Wymagane ustawienia CFE/NVRAM:** zmiana szerokości kolumn z 9-bitowej na 10-bitową:
  ```sh
  nvram set sdram_init=0x0113
  nvram set sdram_ncdl=0x0
  nvram commit
  reboot
  ```
- Aby twardy reset przyciskiem nie przywrócił domyślnego `sdram_init=0x010b`, konieczna jest dodatkowo edycja domyślnego bloku NVRAM w samym obrazie CFE (`mtd0`) i jego ponowne wgranie (wyłącznie przy posiadaniu kopii CFE i dostępu UART/EJTAG!).

---

## 8. Upgrade pamięci Flash: `4 MiB → 8 MiB` lub `16 MiB`

Fabrycznie płyta korzysta z 16-bitowej równoległej pamięci **CFI NOR Flash `4 MiB`** w obudowie **TSOP-48** (sektory 64 KiB, zestaw komend AMD/Fujitsu).

### Zgodne kości zamienne (TSOP-48, 3.3V, 16-bit CFI NOR)
- **`8 MiB` (64 Mbit):** Spansion/Cypress `S29GL064N` (zestaw AMD/Fujitsu — działa od razu z naszym kernelem!), ew. Intel/Numonyx `JS28F640J3` / `TE28F640J3` (wymaga włączenia `CONFIG_MTD_CFI_INTELEXT=y` w [config-default](../target/linux/bcm47xx/legacy/config-default)).
- **`16 MiB` (128 Mbit):** Spansion/Cypress `S29GL128N` / `S29GL128P` (uwaga: sprawdź przed wlutowaniem, czy linia adresowa `A22` jest podłączona na Twojej rewizji PCB — `8 MiB` działa bez dodatkowych przeróbek ścieżek).

### Procedura w skrócie
1. Przed wylutowaniem starej kości zrób pełną kopię z działającego routera:
   ```sh
   dd if=/dev/mtd0ro of=/tmp/cfe.bin
   dd if=/dev/mtd6ro of=/tmp/nvram.bin
   ```
   i skopiuj oba pliki na komputer.
2. Zaprogramuj nową kość przed wlutowaniem w programatorze zewnętrznym (np. TL866II / T48 z adapterem TSOP-48):
   - `cfe.bin` na offset `0x000000`,
   - `nvram.bin` na **ostatni sektor 64 KiB** nowej pamięci (`0x7f0000` dla 8 MiB, `0xff0000` dla 16 MiB — parser `bcm47xxpart` szuka NVRAM na końcu układu!),
   - (alternatywnie wlutuj czystą kość i wgraj CFE przez EJTAG `JP1`).
3. W naszym repozytorium zwiększ limit obrazu w `target/linux/bcm47xx/image/legacy.mk` (`IMAGE_SIZE` dla `linksys_wrt54gl` z `3461k` na np. `7680k` dla 8 MiB) i odblokuj w `configs/wrt54gl-ap.diffconfig` potrzebne pakiety (`dnsmasq`, `firewall4`/`nftables`, IPv6, WireGuard, `opkg`, itp.).

---

## Rekomendowana ścieżka rozbudowy

1. **Na dziś (bez ryzyka):** mały radiator na BCM5352E + OC **`216–225 MHz`** (lub `250 MHz` z radiatorem) przez panel **Status → WRT54GL Info** + świeży zasilacz 12V.
2. **Dla majsterkowicza (lutownica kolbowa):** goldpiny UART `JP2` + ewentualna wymiana kondensatorów Low-ESR.
3. **Pełny „Ultimate WRT54GL” (hot-air):** wymiana RAM na **`32 MiB`** (`HY57V561620`/`K4S561632`) + Flash na **`8 MiB`** (`S29GL064N`) — taki WRT54GL bez trudu udźwignie pełnoprawny OpenWrt 24.10 z routowaniem, NAT, DHCP, firewallem, LuCI Argon i Wi-Fi WPA3.

---

## ☕ Wesprzyj projekt / Support this project

Jeśli ten projekt i poradnik pomogły tchnąć nowe życie w Twojego klasycznego WRT54GL (albo inny router z tego repozytorium), możesz postawić mi kawę:

👉 **[buycoffee.to/jaroslaw-huba](https://buycoffee.to/jaroslaw-huba)**

<p align="left">
  <a href="https://buycoffee.to/jaroslaw-huba" target="_blank" rel="noopener noreferrer">
    <img src="buycoffee-qr.png" alt="BuyCoffee.to QR — Jarosław Huba" width="220" />
  </a>
</p>

