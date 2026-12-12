# Linksys WRT54GL v1.1 — Hardware Upgrade & Modding Guide

A practical reference of real hardware modifications supported by the **Linksys WRT54GL v1.1** mainboard (Broadcom **BCM5352E**, 16 MiB SDR SDRAM, 4 MiB CFI NOR Flash, CFE `3.91.37.0`) and how each upgrade applies to this **OpenWrt 24.10 (Linux 6.6 LTS)** firmware build.

> **Disclaimer:** Opening the enclosure and soldering on the PCB are performed at your own risk. Always back up `mtd0` (`boot`/CFE) and `mtd6` (`nvram`) first, and verify `boot_wait=on` in NVRAM before making hardware changes.

---

## Quick Comparison

| Modification | Difficulty | Soldering | Real-World Benefit in OpenWrt 24.10 |
| :--- | :---: | :---: | :--- |
| **1. Passive heatsink + CPU OC (`216–250 MHz`)** | Easy | None | **+8% to +25% CPU & SDRAM clock** — faster LuCI, SSH, SquashFS, and Wi-Fi |
| **2. Fresh 12V PSU + Low-ESR recapping** | Easy / Medium | Through-hole (THT) | Rock-solid power stability on a 20-year-old board (especially under OC / Wi-Fi) |
| **3. External RP-TNC antennas** | Easy | None | Improved 2.4 GHz range and diversity reception |
| **4. 3.3V TTL Serial UART console (`JP2`)** | Easy | Pin header (THT) | Live CFE & kernel boot logs, effortless recovery from failed OC/flash |
| **5. EJTAG header (`JP1`)** | Medium | Pin header (THT) | Unbricking a corrupted CFE bootloader or programming a blank Flash chip |
| **6. GPIO SD/microSD card reader (SPI)** | Medium | Wires to GPIO pads | Gigabytes of storage for Extroot/logs/swap (repurposes DMZ/SES LEDs & button) |
| **7. RAM upgrade: `16 → 32 MiB` (or `64 MiB`)** | Advanced | SMD TSOP-54 (hot air) | **Biggest usability boost** — eliminates RAM pressure, ~18 MiB free live RAM |
| **8. Flash upgrade: `4 → 8 MiB` (or `16 MiB`)** | Advanced | SMD TSOP-48 + programmer/JTAG | Room for full router features: `nftables`, `dnsmasq`, IPv6, WireGuard, `opkg` |

---

## 1. Passive Heatsink on BCM5352E + CPU Overclocking (`clkfreq`)

The **Broadcom BCM5352E** SoC runs at **200 MHz** stock (**100 MHz** bus & SDRAM). The stock CFE bootloader includes a pre-calculated PLL multiplier table up to **250 MHz** (125 MHz SDRAM):

- **`200 MHz`** — stock (100 MHz SDRAM)
- **`216 MHz`** (+8%) — almost 100% of units are rock-solid even without a heatsink
- **`225 MHz`** (+12.5%) — typically stable without a heatsink
- **`238 MHz`** (+19%) — noticeably warmer; a heatsink is recommended
- **`250 MHz`** (+25%) — highest safe step in the stock CFE table; **passive heatsink strongly recommended**

### Heatsink Installation
- Attach a low-profile aluminum or copper heatsink (around **`20×20×8 mm`** to `25×25×10 mm`) to the central **BCM5352E** package using thermal adhesive tape (e.g., 3M 8810) or thermal epoxy.
- Leave adequate clearance beneath the top shell (~12–14 mm) so the upper louver vents remain unobstructed.

### Safe Clock Configuration
In this firmware build you can adjust CPU frequency directly from the browser in **Status → WRT54GL Info** (click the **`⚡ 200 MHz`** badge on the router graphic) or via SSH:

```sh
nvram set clkfreq=216
nvram set sdram_ncdl=0x0
nvram commit
reboot
```

> **Critical:** Whenever you change `clkfreq`, **always reset `sdram_ncdl=0x0`** before committing so CFE safely recalibrates SDRAM delay timings for the new bus speed on reboot. The built-in `luci-app-wrt54gl` overclock modal does this automatically. Step up gradually (`200 → 216 → 225 → 238 → 250 MHz`).

---

## 2. Power Supply Refresh (12V DC Adapter & Low-ESR Capacitors)

WRT54GL v1.1 boards are around 20 years old, and switching regulators run continuously inside a warm enclosure:
- **External PSU:** Original `12V / 1A` adapters (`5.5 × 2.1 mm` barrel plug, center-positive) often develop dried output capacitors and heavy ripple. Replacing it with a quality modern **`12V / 1.5–2A`** switching PSU fixes many seemingly "software" freezes.
- **On-board electrolytic capacitors:** Inspect the power-section capacitors for bulging or leakage and recap with **`105°C` Low-ESR** parts (e.g., Panasonic FR/FM, Nichicon HE/PW, Rubycon ZLH).

---

## 3. External RP-TNC Antennas

The WRT54GL v1.1 provides two detachable **RP-TNC** antenna connectors with full hardware TX/RX diversity in `b43`:
- Replace the stock ~2 dBi rubber-duck antennas with higher-gain `5–7 dBi` omnidirectional antennas or a directional panel/Yagi antenna for point-to-point links.
- Note the connector standard: **RP-TNC** (Reverse Polarity TNC), not RP-SMA. If using modern RP-SMA antennas, use a short `RP-TNC male → RP-SMA female` adapter or pigtail.

---

## 4. 3.3V TTL Serial UART Console (`JP2`)

The WRT54GL v1.1 PCB includes an unpopulated 10-pin header (**`JP2`**) carrying two **3.3V TTL** UART ports (`115200 baud, 8N1, no flow control`). The primary CFE and Linux console is on **`UART 0`**:

| `JP2` Pin | Signal (`UART 0` — Console) | Signal (`UART 1`) | Notes |
| :---: | :--- | :--- | :--- |
| **1** | — | `+3.3V` | **Do not connect** to USB-TTL adapter VCC |
| **2** | `+3.3V` | — | **Do not connect** to USB-TTL adapter VCC |
| **3** | — | `TX_1` | Secondary UART |
| **4** | **`TX_0`** | — | Connect to **`RX`** on 3.3V USB-TTL adapter |
| **5** | — | `RX_1` | Secondary UART |
| **6** | **`RX_0`** | — | Connect to **`TX`** on 3.3V USB-TTL adapter |
| **7** | — | NC | Not connected |
| **8** | NC | — | Not connected |
| **9** | — | `GND` | Ground |
| **10** | **`GND`** | — | Connect to **`GND`** on 3.3V USB-TTL adapter |

> **Warning:** Logic levels are strictly **3.3V TTL**. Connecting a native `±12V` RS-232 port or a `5V` adapter will permanently damage the BCM5352E. Use a 3.3V USB-TTL adapter (CP2102, 3.3V FT232RL, or 3.3V CH340G) and wire only **`TX_0`, `RX_0`, and `GND`**.

---

## 5. EJTAG Header (`JP1`)

The unpopulated 12-pin header (**`JP1`**) provides low-level MIPS EJTAG access for unbricking a corrupted CFE bootloader or programming a freshly soldered blank Flash chip:

| `JP1` Pin | Signal | `JP1` Pin | Signal |
| :---: | :--- | :---: | :--- |
| **1** | `nTRST` | **2** | `GND` |
| **3** | `TDI` | **4** | `GND` |
| **5** | `TDO` | **6** | `GND` |
| **7** | `TMS` | **8** | `GND` |
| **9** | `TCK` | **10** | `GND` |
| **11** | `nSRST` | **12** | `GND` |

Works with standard USB-JTAG adapters supporting MIPS EJTAG (e.g., FT2232H with OpenOCD or `tjtag`).

---

## 6. GPIO SD / microSD Card Mod (SPI Bit-Banging)

Although the BCM5352E lacks USB and hardware SPI controllers, an SD/microSD slot can be wired to 4 GPIOs in SPI bit-banging mode (repurposing the DMZ LED and front SES LEDs/button):

| BCM5352E GPIO | Stock PCB Function | SPI Signal | Standard SD Card Pin |
| :---: | :--- | :--- | :--- |
| **GPIO 2** | Cisco SES White LED | `DI` (`MOSI` / `CMD`) | Pin 2 |
| **GPIO 3** | Cisco SES Amber LED | `CLK` | Pin 5 |
| **GPIO 4** | Front Cisco SES Button | `DO` (`MISO` / `DAT0`) | Pin 7 |
| **GPIO 7** | `DMZ` LED | `CS` (`DAT3`) | Pin 1 |
| *Power* | On-board **`3.3V`** rail | `VDD` | Pin 4 (**3.3V only!**) |
| *Ground* | Board ground plane | `VSS` (`GND`) | Pin 3 & Pin 6 |

**OpenWrt 24.10 software notes:**
- Requires enabling `kmod-mmc-over-gpio` (or `CONFIG_MMC_SPI` + `spi-gpio`), `kmod-fs-ext4`, and `block-mount` — on a stock 4 MiB flash this requires trading off LuCI or Wi-Fi, or pairing with an 8 MiB Flash upgrade.

---

## 7. RAM Upgrade: `16 MiB → 32 MiB` (or `64 MiB`)

The WRT54GL v1.1 uses a **single** 16-bit SDR SDRAM chip in a **TSOP-54** package (stock: `128 Mbit` = `8M × 16` = **16 MiB**, e.g., Hynix `HY57V281620` / Mira / ESMT).

### Recommended Target: `32 MiB` (1× `256 Mbit`, `16M × 16`, 3.3V SDR SDRAM TSOP-54)
- **Compatible chips:** Hynix `HY57V561620FTP` / `HY57V561620CT`, Samsung `K4S561632E` / `K4S561632H`, Micron `MT48LC16M16A2`, ISSI `IS42S16160B` / `IS42S16160D` (≥ 133 MHz / `-7` or `-75`, 3.3V, TSOP-II 54-pin).
- **Geometry:** `4 banks × 13 rows × 9 columns` (address line `A12` is already routed on the WRT54GL v1.1 PCB; column width stays 9-bit, matching stock `sdram_init=0x010b`).
- **Post-swap activation:** Reset SDRAM delay calibration (`nvram set sdram_ncdl=0x0 && nvram commit && reboot`) so CFE probes and initializes the full **32 MiB**.
- **In this OpenWrt 24.10 build:** Works out of the box with zero kernel changes — Linux automatically reports ~28.5 MiB `MemTotal` (up from 12.4 MiB), removing memory pressure entirely so ZRAM can be shrunk or disabled.

### Maximum Target: `64 MiB` (1× `512 Mbit`, `32M × 16`, 3.3V SDR SDRAM TSOP-54)
- **Compatible chips:** Micron `MT48LC32M16A2` (rarer 3.3V 512 Mbit SDR TSOP-54 chip using 10-bit column addressing).
- **Required CFE/NVRAM parameters:** Update column width from 9-bit to 10-bit:
  ```sh
  nvram set sdram_init=0x0113
  nvram set sdram_ncdl=0x0
  nvram commit
  reboot
  ```
- To ensure a hard reset does not revert NVRAM back to `sdram_init=0x010b`, also patch the default NVRAM table inside your `mtd0` CFE backup and reflash it (only attempt with a verified CFE backup and UART/EJTAG access).

---

## 8. Flash Upgrade: `4 MiB → 8 MiB` or `16 MiB`

The stock board uses a 16-bit parallel **CFI NOR Flash (`4 MiB`)** in a **TSOP-48** package (64 KiB eraseblocks, AMD/Fujitsu command set).

### Compatible Replacement Chips (TSOP-48, 3.3V, 16-bit CFI NOR)
- **`8 MiB` (64 Mbit):** Spansion/Cypress `S29GL064N` (AMD/Fujitsu command set — works directly with this kernel!), or Intel/Numonyx `JS28F640J3` / `TE28F640J3` (requires enabling `CONFIG_MTD_CFI_INTELEXT=y` in [config-default](../target/linux/bcm47xx/legacy/config-default)).
- **`16 MiB` (128 Mbit):** Spansion/Cypress `S29GL128N` / `S29GL128P` (verify that address line `A22` is routed on your board revision before soldering; `8 MiB` works without trace mods).

### High-Level Procedure
1. Back up the live bootloader and NVRAM before desoldering the original chip:
   ```sh
   dd if=/dev/mtd0ro of=/tmp/cfe.bin
   dd if=/dev/mtd6ro of=/tmp/nvram.bin
   ```
   Copy both files safely to your host PC.
2. Pre-program the replacement chip using an external programmer (e.g., TL866II / T48 with TSOP-48 adapter):
   - Write `cfe.bin` at offset `0x000000`.
   - Write `nvram.bin` into the **last 64 KiB eraseblock** of the new chip (`0x7f0000` for 8 MiB, `0xff0000` for 16 MiB — the `bcm47xxpart` parser locates NVRAM at the end of flash).
   - *(Alternatively, solder a blank chip and flash CFE via EJTAG `JP1`.)*
3. In this repository, increase `IMAGE_SIZE` for `linksys_wrt54gl` in `target/linux/bcm47xx/image/legacy.mk` (e.g., from `3461k` to `7680k` for 8 MiB) and enable full router packages in `configs/wrt54gl-ap.diffconfig` (`dnsmasq`, `firewall4`/`nftables`, IPv6, WireGuard, `opkg`, etc.).

---

## Recommended Upgrade Path

1. **Quick win (no soldering):** Attach a small passive heatsink to the BCM5352E + enable **`216–225 MHz`** (or `250 MHz` with heatsink) via **Status → WRT54GL Info** + use a fresh 12V PSU.
2. **Hobbyist bench mod (standard iron):** Solder a 3.3V UART pin header on `JP2` and inspect/recap aged power capacitors with Low-ESR replacements.
3. **Ultimate WRT54GL (hot-air rework):** Upgrade RAM to **`32 MiB`** (`HY57V561620`/`K4S561632`) and Flash to **`8 MiB`** (`S29GL064N`) — turning a 2005 classic into a full-featured OpenWrt 24.10 router with NAT, DHCP, firewall, Argon LuCI, and WPA3 Wi-Fi.

---

## ☕ Support this project

If this firmware build and hardware guide helped breathe new life into your classic WRT54GL (or another router from this repository), consider supporting my work:

- ❤️ **GitHub Sponsors:** [github.com/sponsors/jarhuba](https://github.com/sponsors/jarhuba)
- ☕ **Buy Me a Coffee (International — USD / Cards / Apple & Google Pay):** [buymeacoffee.com/jarhuba](https://buymeacoffee.com/jarhuba)
- ☕ **BuyCoffee.to (Poland — BLIK / PLN / Cards):** [buycoffee.to/jaroslaw-huba](https://buycoffee.to/jaroslaw-huba)

<table>
  <tr>
    <td align="center">
      <a href="https://buymeacoffee.com/jarhuba" target="_blank" rel="noopener noreferrer">
        <img src="buymeacoffee-qr.png" alt="Buy Me a Coffee QR — jarhuba" width="180" />
      </a><br />
      <sub><strong>Buy Me a Coffee</strong> (International)</sub>
    </td>
    <td align="center">
      <a href="https://buycoffee.to/jaroslaw-huba" target="_blank" rel="noopener noreferrer">
        <img src="buycoffee-qr.png" alt="BuyCoffee.to QR — Jaroslaw Huba" width="160" />
      </a><br />
      <sub><strong>BuyCoffee.to</strong> (Poland / BLIK)</sub>
    </td>
  </tr>
</table>
