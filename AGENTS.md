# Agent Handoff & Project Context — Netgear R9000 OpenWrt (`netgear-r9000-main`)

> This file is a self-contained handoff note so any AI agent continuing work on this repository from another computer or in the cloud (without live router access) has full verified context.

## 1. Repository & Workflow Rules
- **Active branch:** `netgear-r9000-main` (optional bleeding-edge branch based on upstream OpenWrt `main` / SNAPSHOT, Linux `6.18.66`, `mac80211` backports `7.2`, `apk`, mainline `ath10k`).
- **Companion release branches:**
  - `netgear-r9000-25.12`: OpenWrt `v25.12.6` / Linux `6.12.112` / `apk`.
  - `netgear-r9000-ai`: OpenWrt `v24.10.8` / Linux `6.6.144` / `opkg`.
  - Keep all three branches cleanly separated.
- **Protected baseline branch:** Leave `netgear-r9000` untouched unless the user explicitly asks to update/merge it.
- **User language:** Communicate with the user in **Polish** (concise, technical).
- **No secrets in git:** Never commit Wi-Fi passwords, SSH keys, personal links, or router backups.

---

## 2. Target Hardware & Verified Ground Truth
- **Device:** Netgear Nighthawk X10 R9000 (Annapurna Labs AL31400 quad-core ARM Cortex-A15, 1 GiB RAM, 512 MiB NAND, 10G SFP+ `eth0`, 6x GbE LAN `eth1.1`, 1x GbE WAN `eth2.2`, 2x USB 3.0, dual QCA9984 4x4 Wi-Fi + Wil6210 60 GHz). Shares `target/linux/alpine/files/arch/arm/boot/dts/alpine-netgear.dtsi` with **XR700**.
- **I2C Bus 0 (`i2c-0`, verified on live R9000 with `i2cdetect -y -r 0`):**
  - `0x20` (`UU`): `pca9554` GPIO expander (`gpiochip512`, GPIOs 512–519 live-readable). **Keep `CONFIG_GPIO_PCA953X=y`** in `target/linux/alpine/config-6.18`.
  - `0x3e` (`UU`): `gmt,g761` PWM fan controller (`hwmon0`, supported natively upstream in Linux 6.18 `drivers/hwmon/g762.c`), driven by `alpine-fan-control`.
  - `0x57` (`57`): `ATMLH736` I2C EEPROM (`U23` on PCB; currently not declared in DTS).
  - `0x68` (`--`): **Physically absent.** `bq32k@68` (`bq32000` RTC) removed from `alpine-netgear.dtsi`.
- **Factory MAC layout in `ART` MTD partition (verified live):**
  - `ART+0x00`: `eth1` (LAN) / `label_macaddr`
  - `ART+0x06`: `eth0` (10G SFP+)
  - `ART+0x0c`: `eth2` / `wan` (assigned in `target/linux/alpine/base-files/etc/board.d/02_network`)
  - `ART+0x1000` (5 GHz) and `ART+0x5000` (2.4 GHz): valid `0xffff` XOR checksums; `ath10k` loads `pre-cal-nvmem` + `board-2.bin` (`bmi_id 0:1` for 5 GHz, `0:2` for 2.4 GHz).
- **LEDs & USB ports (verified sysfs):**
  - `white:sfp` (`netdev` on `eth0`), `white:wan` (`switch0`, `port_mask 0x08`), `white:usb1` (`usb1-port1`, `usb2-port1`), `white:usb2` (`usb1-port2`, `usb2-port2`), `white:radio` (`phy1tpt`). Configured in `target/linux/alpine/base-files/etc/board.d/01_leds`.
  - LED Night Mode helper `/usr/bin/r9000-led-ctl` + physical WPS short-press toggle in `/etc/hotplug.d/button/50-r9000-led-toggle` (avoids colliding with `wpad-openssl`'s `/etc/rc.button/wps`).
- **Known hardware issue on user's specific R9000 unit (2.4 GHz RF):**
  - 5 GHz (`phy1`, `0001:03:00.0`) is 100% healthy (`0.008%` RX MPDU errors, full `26 dBm` on DFS ch 100, `0%` channel utilization).
  - 2.4 GHz (`phy2`, `0001:04:00.0`) has a ~30–35 dB hardware attenuation across all 4 chains (`~35%` RX MPDU errors, noise floor `-112/-113 dBm`), identical on both `ath10k-ct` and mainline `ath10k` — **not a software/driver bug**. (PCB multimeter test points if user ever diagnoses hardware: 0Ω jumper `R122` for 2.4 GHz rail vs `R123` for 5 GHz rail near inductor `L26` `4R7`.)

---

## 3. Live Router Role & Critical Safety Rules (If Flashing Later)
- **Role:** 5 GHz AP + 10G SFP+/GbE switch + USB multimedia NAS (`ksmbd`, `wsdd2`, `avahi`, `minidlna`, `hd-idle`, `filebrowser`) + RTL-SDR v3 ADS-B (`dump1090-fa 10.2`, `rtl-sdr`) + mesh failover (`batman-adv` + `usteer`) + web console (`ttyd`) + diagnostics. Main router is a **Banana Pi R4** (`192.168.1.1`).
- **Live IP:** `192.168.1.11/24` (static, DHCP/RA disabled on `lan`).
- **Physical uplink & bridge layout:** The uplink cable from the main router (`192.168.1.1`) was moved off the WAN port (`eth2.2`) to a **LAN port (`eth1.1`)**; `br-lan` should only bridge `eth0` (10G SFP+) and `eth1.1` (LAN) without `eth2.2`.
  - **Safety rule when flashing/resetting:** Do **not** run `sysupgrade -n` while the uplink to Banana Pi R4 is connected unless prepared for local recovery — default OpenWrt config starts on `192.168.1.1` with DHCP enabled (IP conflict with Banana Pi R4 at `192.168.1.1`).

---

## 4. OpenWrt `main` / Linux `6.18.66` Port Notes
- **Base:** Upstream OpenWrt `main` (`6ffeea6a00`, Linux `6.18.66`, `mac80211` backports `7.2`, `linux-firmware 20261124`, `apk`).
- **Linux `6.18.66` patch & driver updates (`target/linux/alpine/`):**
  - Preserves verified R9000/XR700 DTS (`alpine-netgear.dtsi`), `alpine/generic` subtarget, dual QCA8337 switch setup, 10G SFP+ `al_eth`, `mdio-al-gpio`, `al_crypto`, `al_nand`, `al_thermal`, `al_dma`, `al_edac`, and `cpuidle-alpine`.
  - Refreshed all 29 patches in `target/linux/alpine/patches-6.18/` (zero fuzz), including updated `130-ar8327-preserve-port5-status.patch` (DT-only `ar8327.c`/`ar8327.h`) and `150-add-alpine-crypto-support.patch`.
  - Refreshed `target/linux/alpine/config-6.18` (zero `listnewconfig` prompts; keeps `CONFIG_GPIO_PCA953X=y`, `CONFIG_SENSORS_G762=y`, `CONFIG_NVMEM_LAYOUT_U_BOOT_ENV=y`).
  - Disabled `KERNEL_WERROR` in `configs/r9000.diffconfig` and added `ccflags-y += -Wno-error` in the 6 vendor Alpine HAL Makefiles (OpenWrt's default GCC toolchain implies `KERNEL_WERROR=y`, which breaks legacy Annapurna Labs HAL missing prototypes).
  - Updated Alpine kernel drivers for Linux 6.18 APIs & verified full `zImage`, DTBs, and module compilation + `MODPOST` with GCC 14.2:
    - `arch/arm/mach-alpine/alpine_machine.c`: `of_platform_populate(..., of_default_bus_match_table, ...)` -> `of_platform_default_populate(NULL, NULL, NULL)`.
    - `arch/arm/mach-alpine/pcie_of.c`: replaced removed `of_pci_parse_bus_range()` with direct `of_property_read_u32_array(np, "bus-range", ...)`.
    - `drivers/crypto/al/al_crypto_aead.c`: replaced removed `scatterwalk_copychunks()`/`scatterwalk_done()` with `scatterwalk_map_and_copy()`.
- **Backported upstream Linux 7.3/7.4 & OpenWrt PR fixes:**
  - `package/kernel/mac80211/patches/ath10k/993..994`: OpenWrt PR `#26253` (release PCI interrupt mode on probe failure + spread QCA9984 copy-engine MSI vectors over CPUs with clean 1-MSI fallback).
  - `package/kernel/mac80211/patches/ath10k/996..998`: upstream Linux 7.3/7.4 `ath10k` bugfixes (`f78210dd4b` RX failure HW recovery, `1c1a208e65` safe IDR TX cleanup, `51222df62c` WMI 10.4 bundled mgmt TX completion status).
  - `package/kernel/mac80211/patches/subsys/514..515`: OpenWrt PR `#25761` (`phyXtpt` LED counts delivered data only and stays solid below 12 KiB/s idle floor — improves `white:radio`).
  - `package/network/services/hostapd/patches/928-*`: OpenWrt PR `#26652` (defer 802.11r FT PTK installation until association — eliminates false `key addition failed` logs during `usteer` roaming).
  - `package/base-files/files/lib/upgrade/nand.sh`: OpenWrt PR `#26033` (propagate NAND `mtd`/`ubiupdatevol`/`flash_erase`/`nandwrite` failures during `sysupgrade`).
  - `patches/feeds/packages/` (applied via `./scripts/apply-feed-patches.sh`): `openwrt/packages#31426` (`ttyd` early exit fix with `libwebsockets 5.1`) and `openwrt/packages#20206` (`dump1090` config/init switch realignment removing obsolete `--html-dir`).
  - Note: OpenWrt `main` already includes `ksmbd` multi-iovec response signing (`502-v7.3-smb-server-fix-signing-multi-iov-response.patch`) and `xhci` disconnect fixes (`856-02/03-v7.3`).
- **In-tree packages & config:**
  - `package/alpine/alpine-fan-control` (`v2.0.0-r2`), `package/alpine/luci-app-r9000` (`v1.0.0-r2`), `99-dump1090-fix-html-dir`, `configs/r9000.diffconfig` (with `batman-adv`, `usteer`, NAS, minimal `CONFIG_FFMPEG_SELECT_COMPONENTS=y` for `minidlna`, RTL-SDR, Argon v3.2.0, Polish LuCI).

---

## 5. How to Build Cleanly (Other PC or Cloud CI)
```bash
./scripts/feeds update -a
./scripts/apply-feed-patches.sh
./scripts/feeds install -a

# Argon v3 is a single-package repo (cannot be a src-git feed because include/scan.mk expects subdirs)
git clone --depth 1 -b v3.2.0 https://github.com/jerrykuku/luci-theme-argon.git package/openwrt-packages/luci-theme-argon

cp configs/r9000.diffconfig .config
make defconfig

# Tip: if ftpmirror.gnu.org stalls, pass DOWNLOAD_MIRROR="https://sources.openwrt.org"
# Tip: if sources.openwrt.org throttles linux-firmware, pre-fetch it from
#      https://cdn.kernel.org/pub/linux/kernel/firmware/ into dl/
make -j"$(nproc)" download
make -j"$(nproc)"
```
- Note: `CONFIG_LUCI_LANG_pl=y` automatically selects all Polish `luci-i18n-*-pl` packages during `make defconfig`.
- Outputs: `bin/targets/alpine/generic/openwrt-alpine-generic-netgear_r9000-squashfs-sysupgrade.bin` and `factory.img`.
