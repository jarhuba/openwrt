## Netgear Nighthawk X10 R9000 / XR700 — OpenWrt Main (`alpine/generic` DSA, Linux 6.18)

<p align="center">
  <img src="docs/img/r9000-card.svg" alt="Netgear Nighthawk X10 R9000 LuCI Hardware Panel" width="780" />
</p>

Custom OpenWrt `main` branch for **Netgear Nighthawk X10 R9000** (and compatible **XR700**) on the **Annapurna Labs Alpine AL314** SoC (Quad-core ARMv7 Cortex-A15 @ 1.7 GHz, 1 GiB RAM, 512 MiB NAND, Linux `6.18.68`), rebased cleanly on latest OpenWrt `main` and **[PR #24057](https://github.com/openwrt/openwrt/pull/24057)**.

### Key Features & Verified Hardware Support

- **10G SFP+ & Dual Cascaded QCA8337 DSA Switches (`qca8k`):**
  - 10G SFP+ (`al_eth` MSI-X quirk + 64-bit byte counters) and all 6× GbE LAN + 1× GbE WAN ports across both cascaded QCA8337 switches (`switch0` + `switch1` NULL-PHY & `dsa,member=<1 0>` fix).
  - **`al_eth` stability & automatic PCIe FLR recovery:** hardened TX checksum/TSO offload checks for DSA conduits/ICMPv6/IPv6 extensions (`al_eth_features_check` + `skb_checksum_help()` fallback), TX ring & NAPI SMP barrier fixes, and automatic `al_eth_function_reset()` FLR recovery from Group D UDMA `ABORT` (`M2S_STRM_COMPL_MISMATCH`) and `NETDEV WATCHDOG` timeouts (verified at **71 ms** live fault-injection recovery with MDIO & DSA promiscuous mode preserved, **945 Mbps** post-FLR `iperf3`, `0` drops).
  - **14 hardware-offloaded White + Amber port LEDs** (`qca8k` `netdev` trigger with `offloaded=1`) controllable via UCI/LuCI (`auto`, `steady`, `amber`, `white`, `off`).
  - Official PR `#24057` / stock Netgear **NAND layout** (`ubi = 0x1ca80000`, `reserve = 16 MiB @ 0x1f000000`).
- **Tri-Band Wi-Fi (`2.4 GHz` → `5 GHz` → `60 GHz` 802.11ad WiGig):**
  - Dual `ath10k` QCA9984 (`2.4 GHz` & `5 GHz`) with hwmon thermal sensors, **per-antenna `A1–A4` chainmask control** (non-contiguous chainmask patch + HT/VHT cap refresh for hardware repair/workaround), and on-device **Factory ART `board-2.bin` builder** (`r9000-art-bdf` — extracts & XOR-verifies this unit's own `/dev/mtd2` `ART` partition with zero proprietary blobs in git).
  - `wil6210` Sparrow B0 **60 GHz WiGig AP** (`backports-7.2` AP bring-up & boot warning fix), native Sparrow hardware LED (`led_id=2` via `led_classdev`), and on-demand **60 GHz link-loss watchdog** (`r9000-wigig-wd`, runs only while 60 GHz is enabled).
- **Hardware Cryptographic Acceleration (`al_crypto`, PCI `0000:00:04.0`):**
  - Full Linux `6.18` port & bugfixes (`kmod-crypto-hw-alpine`, `AutoLoad 90`) supporting 22 hardware algorithms (`AES ECB/CBC/CTR`, `3DES`, `MD5/SHA1/SHA256/SHA384/SHA512`, `HMAC`, `AEAD authenc`, `CRC32C`).
  - Verified **182/182 bit-exact** vs CPU (`0` kernel warnings), reaching up to **848 MB/s** AES-128-CBC (**14.1×** vs CPU NEON), **859 MB/s** AES-256-CTR (**10.1×**), and **688 MB/s** 4-thread OpenSSL `AF_ALG` — see **[docs/AL-CRYPTO-BENCHMARKS.md](docs/AL-CRYPTO-BENCHMARKS.md)**.
- **Full LED, Button & Active Cooling Control:**
  - Native **4× blue paddle antenna LEDs** (`blue:antenna` via `leds-pca` on PCA9554), split `2.4 GHz` / `5 GHz` / `60 GHz` Wi-Fi LEDs, USB 1/2 triggers, Night Mode, and `alpine-fan-control` v2 (`g762` PWM/RPM thermal curve).
  - Front **Wi-Fi button (left):** toggles Fan Turbo Boost (illuminates `white:wlan-1` while active); **WPS button (right):** toggles 24-hour Guest 2.4 GHz Wi-Fi with per-BSS `guest-rssi-guard` range limiter.
- **LuCI Hardware Control Center (`luci-app-r9000`, EN + PL):**
  - Live interactive R9000 SVG panel (ports, antennas, blue paddle LEDs, USB 1/2, SFP+, sorted `2.4 → 5 → 60 GHz` bands, fan/temps), fan curve tuning, hardware LED modes, 60 GHz watchdog, Factory ART calibration, and per-antenna Wi-Fi Repair.
- **Included Ready-to-Use Stack (`configs/r9000.diffconfig`):**
  - Full OpenSSL stack (`wpad-openssl`, `luci-ssl-openssl`, `libopenssl-afalg`), Argon v3.2.1 theme, USB 3.0 NAS (`ksmbd`, `minidlna`, `wsdd2`, `avahi`, `smartmontools`, `hd-idle`), B.A.T.M.A.N.-adv + `usteer` roaming, RTL-SDR `dump1090` ADS-B radar, `librespeed-go`, `ttyd`, and `luci-app-statistics`.

### Documentation & Benchmarks

- 🔐 **[`al_crypto` Hardware Crypto Benchmarks (AL314, Linux 6.18)](docs/AL-CRYPTO-BENCHMARKS.md)** — bit-exact verification (182/182 vectors), kernel `tcrypt` & userspace OpenSSL `AF_ALG` tables, and full Linux 6.18 fix summary.

### Building for Netgear R9000

```bash
./scripts/feeds update -a && ./scripts/feeds install -a
git clone -b v3.2.1 https://github.com/jerrykuku/luci-theme-argon.git package/openwrt-packages/luci-theme-argon
cp configs/r9000.diffconfig .config
make defconfig
make -j$(nproc)
```

Outputs are generated in `bin/targets/alpine/generic/`:
- `openwrt-alpine-generic-netgear_r9000-squashfs-sysupgrade.bin` (OpenWrt `sysupgrade`)
- `openwrt-alpine-generic-netgear_r9000-squashfs-factory.img` (stock Netgear / TFTP recovery)

> **Note on 60 GHz (`wil6210`) firmware:** Proprietary firmware files (`/lib/firmware/wil6210.fw` and `wil6210.brd`) are not stored in this repository. Copy them to the router and add both paths to `/etc/sysupgrade.conf` to preserve 60 GHz support across upgrades.

### Credits & Upstream Attribution

This branch builds upon **[OpenWrt (`openwrt/openwrt`)](https://github.com/openwrt/openwrt)** (`GPL-2.0`) and **[PR #24057 (`sanderpqr/openwrt`)](https://github.com/openwrt/openwrt/pull/24057)** (`alpine/generic` target + DSA support for Netgear R9000/XR700 & Check Point L-71/L-72), preserving original licenses, copyright headers, and git history from:
- **[Sander van Deijck (`sanderpqr/openwrt`)](https://github.com/sanderpqr/openwrt)** — upstream `alpine/generic` Linux 6.18 target, `al_eth` 64-bit stats, and `qca8k` DSA integration for Netgear R9000/XR700.
- **[Alexander Egorenkov (`egorenar/openwrt`)](https://github.com/egorenar/openwrt)** — original Netgear R9000 / Annapurna Labs Alpine DTS, kernel work, and Linux 6.6 `al_crypto` port (forward-ported & fixed for Linux 6.18 here).
- **Kenneth Kasilag** (`GPL-3.0`) — original `alpine-fan-control` daemon & R9000 GPIO LED/button DTS work.
- **[Jerry KuKu (`jerrykuku/luci-theme-argon`)](https://github.com/jerrykuku/luci-theme-argon)** (`Apache-2.0`) — Argon v3.2.1 LuCI theme.

### Support This Project

Optional donations support custom integration, `luci-app-r9000`, and testing here. To support upstream OpenWrt directly, visit [openwrt.org/donate](https://openwrt.org/donate).

- ❤️ **GitHub Sponsors:** [github.com/sponsors/jarhuba](https://github.com/sponsors/jarhuba)
- ☕ **Buy Me a Coffee (International — USD / Cards / Apple & Google Pay):** [buymeacoffee.com/jarhuba](https://buymeacoffee.com/jarhuba)
- ☕ **BuyCoffee.to (Poland — BLIK / PLN / Cards):** [buycoffee.to/jaroslaw-huba](https://buycoffee.to/jaroslaw-huba)

<table>
  <tr>
    <td align="center">
      <a href="https://buymeacoffee.com/jarhuba" target="_blank" rel="noopener noreferrer">
        <img src="docs/buymeacoffee-qr.png" alt="Buy Me a Coffee QR — jarhuba" width="160" />
      </a><br />
      <sub><strong>Buy Me a Coffee</strong> (International)</sub>
    </td>
    <td align="center">
      <a href="https://buycoffee.to/jaroslaw-huba" target="_blank" rel="noopener noreferrer">
        <img src="docs/buycoffee-qr.png" alt="BuyCoffee.to QR — Jaroslaw Huba" width="140" />
      </a><br />
      <sub><strong>BuyCoffee.to</strong> (Poland / BLIK)</sub>
    </td>
  </tr>
</table>

---

![OpenWrt logo](include/logo.png)

OpenWrt Project is a Linux operating system targeting embedded devices. Instead
of trying to create a single, static firmware, OpenWrt provides a fully
writable filesystem with package management. This frees you from the
application selection and configuration provided by the vendor and allows you
to customize the device through the use of packages to suit any application.
For developers, OpenWrt is the framework to build an application without having
to build a complete firmware around it; for users this means the ability for
full customization, to use the device in ways never envisioned.

Sunshine!

## Download

Built firmware images are available for many architectures and come with a
package selection to be used as WiFi home router. To quickly find a factory
image usable to migrate from a vendor stock firmware to OpenWrt, try the
*Firmware Selector*.

* [OpenWrt Firmware Selector](https://firmware-selector.openwrt.org/)

If your device is supported, please follow the **Info** link to see install
instructions or consult the support resources listed below.

##

An advanced user may require additional or specific package. (Toolchain, SDK, ...) For everything else than simple firmware download, try the wiki download page:

* [OpenWrt Wiki Download](https://openwrt.org/downloads)

## Development

To build your own firmware you need a GNU/Linux, BSD or macOS system (case
sensitive filesystem required). Cygwin is unsupported because of the lack of a
case sensitive file system.

### Requirements

You need the following tools to compile OpenWrt, the package names vary between
distributions. A complete list with distribution specific packages is found in
the [Build System Setup](https://openwrt.org/docs/guide-developer/build-system/install-buildsystem)
documentation.

```
binutils bzip2 diff find flex gawk gcc-6+ getopt grep install libc-dev libz-dev
make4.1+ perl python3.8+ rsync subversion unzip which
```

### Quickstart

1. Run `./scripts/feeds update -a` to obtain all the latest package definitions
   defined in feeds.conf / feeds.conf.default

2. Run `./scripts/feeds install -a` to install symlinks for all obtained
   packages into package/feeds/

3. Run `make menuconfig` to select your preferred configuration for the
   toolchain, target system & firmware packages.

4. Run `make` to build your firmware. This will download all sources, build the
   cross-compile toolchain and then cross-compile the GNU/Linux kernel & all chosen
   applications for your target system.

### Related Repositories

The main repository uses multiple sub-repositories to manage packages of
different categories. All packages are installed via the OpenWrt package
manager called `opkg`. If you're looking to develop the web interface or port
packages to OpenWrt, please find the fitting repository below.

* [LuCI Web Interface](https://github.com/openwrt/luci): Modern and modular
  interface to control the device via a web browser.

* [OpenWrt Packages](https://github.com/openwrt/packages): Community repository
  of ported packages.

* [OpenWrt Routing](https://github.com/openwrt/routing): Packages specifically
  focused on (mesh) routing.

* [OpenWrt Video](https://github.com/openwrt/video): Packages specifically
  focused on display servers and clients (Xorg and Wayland).

## Support Information

For a list of supported devices see the [OpenWrt Hardware Database](https://openwrt.org/supported_devices)

### Documentation

* [Quick Start Guide](https://openwrt.org/docs/guide-quick-start/start)
* [User Guide](https://openwrt.org/docs/guide-user/start)
* [Developer Documentation](https://openwrt.org/docs/guide-developer/start)
* [Technical Reference](https://openwrt.org/docs/techref/start)

### Support Community

* [Forum](https://forum.openwrt.org): For usage, projects, discussions and hardware advise.
* [Support Chat](https://webchat.oftc.net/#openwrt): Channel `#openwrt` on **oftc.net**.

### Developer Community

* [Bug Reports](https://bugs.openwrt.org): Report bugs in OpenWrt
* [Dev Mailing List](https://lists.openwrt.org/mailman/listinfo/openwrt-devel): Send patches
* [Dev Chat](https://webchat.oftc.net/#openwrt-devel): Channel `#openwrt-devel` on **oftc.net**.

## License

OpenWrt is licensed under GPL-2.0
