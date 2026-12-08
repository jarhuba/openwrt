# Agent Handoff & Project Context — Netgear R9000 OpenWrt (`netgear-r9000-25.12`)

> This file is a self-contained handoff note so any AI agent continuing work on this repository from another computer or in the cloud (without live router access) has full verified context.

## 1. Repository & Workflow Rules
- **Active branch:** `netgear-r9000-25.12` (based on official OpenWrt `v25.12.6`, Linux `6.12.112`, `apk`, GCC `14.3.0`, mainline `ath10k`).
- **Companion branch (`24.10.x`):** `netgear-r9000-ai` tracks OpenWrt `v24.10.8` / Linux `6.6.144` / `opkg`. Keep both release branches cleanly separated.
- **Protected baseline branch:** Leave `netgear-r9000` untouched unless the user explicitly asks to update/merge it.
- **User language:** Communicate with the user in **Polish** (concise, technical).
- **No secrets in git:** Never commit Wi-Fi passwords, SSH keys, personal links, or router backups.

---

## 2. Target Hardware & Verified Ground Truth
- **Device:** Netgear Nighthawk X10 R9000 (Annapurna Labs AL31400 quad-core ARM Cortex-A15, 1 GiB RAM, 512 MiB NAND, 10G SFP+ `eth0`, 6x GbE LAN `eth1.1`, 1x GbE WAN `eth2.2`, 2x USB 3.0, dual QCA9984 4x4 Wi-Fi + Wil6210 60 GHz). Shares `target/linux/alpine/files/arch/arm/boot/dts/alpine-netgear.dtsi` with **XR700**.
- **I2C Bus 0 (`i2c-0`, verified on live R9000 with `i2cdetect -y -r 0`):**
  - `0x20` (`UU`): `pca9554` GPIO expander (`gpiochip512`, GPIOs 512–519 live-readable). **Keep `CONFIG_GPIO_PCA953X=y`** in `target/linux/alpine/config-6.12`.
  - `0x3e` (`UU`): `gmt,g761` PWM fan controller (`hwmon0`, supported natively upstream in Linux 6.12 `drivers/hwmon/g762.c`), driven by `alpine-fan-control`.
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
- **Role:** 5 GHz AP + 10G SFP+/GbE switch + USB multimedia NAS (`ksmbd`, `wsdd2`, `avahi`, `minidlna`, `hd-idle`, `filebrowser`) + RTL-SDR v3 ADS-B (`dump1090-fa 10.2`, `rtl-sdr`) + web console (`ttyd`) + diagnostics. Main router is a **Banana Pi R4** (`192.168.1.1`).
- **Live IP:** `192.168.1.11/24` (static, DHCP/RA disabled on `lan`).
- **Physical uplink & bridge layout:** The uplink cable from the main router (`192.168.1.1`) was moved off the WAN port (`eth2.2`) to a **LAN port (`eth1.1`)**; `br-lan` should only bridge `eth0` (10G SFP+) and `eth1.1` (LAN) without `eth2.2`.
  - **Safety rule when flashing/resetting:** Do **not** run `sysupgrade -n` while the uplink to Banana Pi R4 is connected unless prepared for local recovery — default OpenWrt config starts on `192.168.1.1` with DHCP enabled (IP conflict with Banana Pi R4 at `192.168.1.1`).

---

## 4. OpenWrt `v25.12.6` / Linux `6.12.112` Port Notes
- **Relocated U-Boot envtools:** `package/boot/uboot-tools/uboot-envtools/files/alpine` (moved from `package/boot/uboot-envtools/` in OpenWrt 25.12).
- **Package manager:** `apk` (`CONFIG_USE_APK=y`). Both `luci-app-r9000` (`1.0.0-r2`, `PKG_PO_VERSION:=1.0.0-r2`) and `luci-theme-argon` (`v3.2.0`) use valid APK version formats. Zero `luci-compat` / Lua 5.1.
- **Linux `6.12.112` patch & driver updates (`target/linux/alpine/`):**
  - Dropped obsolete `160-add-alpine-fan-speed-controller-support.patch` (`gmt,g761` is upstream in Linux 6.12 `drivers/hwmon/g762.c`).
  - Refreshed `120-add-alpine-ethernet-support.patch` and `140-add-alpine-thermal-support.patch` for Linux 6.12 Makefile contexts; refreshed `config-6.12` (including `CONFIG_NVMEM_LAYOUT_U_BOOT_ENV=y`, `CONFIG_DMA_NEED_SYNC=y`, `CONFIG_DMA_OPS_HELPERS=y`; zero `listnewconfig` prompts).
  - Updated Alpine kernel drivers for Linux 6.12 APIs & verified clean compilation + `MODPOST` with GCC 14.2:
    - `arch/arm/mach-alpine/pcie_of.c`: added `<linux/platform_device.h>` and `<linux/of_device.h>`.
    - `drivers/mtd/nand/raw/al/al_nand.c`, `drivers/net/mdio/mdio-al-gpio.c`, `drivers/thermal/al/al_thermal.c`: `platform_driver.remove` returning `void`.
    - `drivers/thermal/al/al_thermal.c`: replaced opaque `tz->devdata` with `thermal_zone_device_priv(tz)`.
    - `drivers/crypto/al/al_crypto_hash.c`, `al_crypto_crc.c`: replaced removed `ahash->init(req)` with `crypto_ahash_init(req)`.
    - `drivers/net/ethernet/al/al_eth.c`: `napi_reschedule` -> `napi_schedule`, `strlcpy` -> `strscpy`, `ethtool_eee` -> `ethtool_keee`, Linux 6.8+ `ethtool_rxfh_param` signature for `get_rxfh`/`set_rxfh`.
- **In-tree packages & fixes:**
  - `package/alpine/alpine-fan-control` (`v2.0.0-r2`): dynamic `g761` hwmon lookup, configurable hysteresis (`2°C` default), fixed `procd` init.
  - `package/alpine/luci-app-r9000` (`v1.0.0-r2`): 3-tab LuCI JS/ucode **R9000 Configuration** (live SVG Hardware Overview + LED Night Mode + USB mounts & standby-safe SMART health; Fan Tuning with curve & hysteresis; Wi-Fi Repair with contiguous `ath10k` chainmask selector & RF diagnostics) + Polish translation (`luci-i18n-r9000-pl`).
  - `target/linux/alpine/base-files/etc/uci-defaults/99-dump1090-fix-html-dir`: strips unsupported `--html-dir` for FlightAware `dump1090-fa 10.2`.
  - **Mesh failover & roaming (`configs/r9000.diffconfig`):** `kmod-batman-adv` (B.A.T.M.A.N. V, BLA, DAT, MCAST), `batctl-full`, `luci-proto-batman-adv`, `usteer`, `luci-app-usteer` (default `wpad-openssl` full variant already includes `CONFIG_MESH=y`, WPA3-SAE, 802.11r/k/v).

---

## 5. How to Build Cleanly (Other PC or Cloud CI)
```bash
./scripts/feeds update -a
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
