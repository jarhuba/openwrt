# OpenWrt Custom Router Builds (`jarhuba/openwrt`)

Custom, hardware-tuned OpenWrt firmware branches with automated GitHub Actions builds, custom LuCI hardware dashboards, and verified releases for multiple routers.

## Supported Routers & Branches (Alphabetical)

<table>
  <thead>
    <tr>
      <th align="center">Router</th>
      <th>Branch</th>
      <th>Target / SoC</th>
      <th>OpenWrt / Kernel</th>
      <th>Key Highlights</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td align="center" width="260">
        <a href="https://github.com/jarhuba/openwrt/tree/bananapi-bpi-r4-main">
          <img src="docs/img/bpi-r4-card.svg" alt="Banana Pi BPI-R4" width="245" />
        </a><br />
        <strong>Banana Pi BPI-R4</strong>
      </td>
      <td><a href="https://github.com/jarhuba/openwrt/tree/bananapi-bpi-r4-main"><code>bananapi-bpi-r4-main</code></a></td>
      <td><code>mediatek/filogic</code><br />MT7988A, 4 GiB RAM</td>
      <td><code>main</code><br />Linux 6.18</td>
      <td>Wi-Fi 7 BE14, 2× 10G SFP+, 4× GbE, NVMe &amp; Docker ready, <code>luci-app-bpir4</code>, Argon v3.2.1, 100% OpenSSL</td>
    </tr>
    <tr>
      <td align="center" width="260" rowspan="2">
        <a href="https://github.com/jarhuba/openwrt/tree/linksys-wrt54gl-24.10">
          <img src="docs/img/wrt54gl-card.svg" alt="Linksys WRT54GL v1.1" width="245" />
        </a><br />
        <strong>Linksys WRT54GL v1.0/v1.1</strong>
      </td>
      <td><a href="https://github.com/jarhuba/openwrt/tree/linksys-wrt54gl-24.10"><code>linksys-wrt54gl-24.10</code></a></td>
      <td><code>bcm47xx/legacy</code><br />BCM5352E, 4 MiB Flash / 16 MiB RAM</td>
      <td><code>24.10</code><br />Linux 6.6.164</td>
      <td><strong>Stable:</strong> WPA2/WPA3-SAE + 802.11r/v/w, tuned <code>zsmalloc</code> + 8 MiB ZRAM, 64 KiB SquashFS + 320 KiB JFFS2, Argon Tiny (PL/EN), Web Console, interactive Front/Back SVG + RP-TNC antenna switcher + CFE <code>clkfreq</code> OC, <a href="https://github.com/jarhuba/openwrt/blob/linksys-wrt54gl-24.10/docs/WRT54GL-HARDWARE-MODS.md">Hardware Mods Guide</a></td>
    </tr>
    <tr>
      <td><a href="https://github.com/jarhuba/openwrt/tree/linksys-wrt54gl-main"><code>linksys-wrt54gl-main</code></a></td>
      <td><code>bcm47xx/legacy</code><br />BCM5352E, 4 MiB Flash / 16 MiB RAM</td>
      <td><code>main</code><br />Linux 6.18</td>
      <td><strong>Experimental:</strong> OpenWrt <code>main</code> (GCC 15) on stock 4/16 hardware — atomic dual-slot A/B <code>wrtcfg</code> (2×64 KiB, replacing JFFS2), 128 KiB SquashFS, <code>iw-mini</code>, WPA2/WPA3-SAE + 802.11r/v/w, Argon Tiny (PL/EN), RP-TNC antenna switcher, Web Console, <a href="https://github.com/jarhuba/openwrt/blob/linksys-wrt54gl-main/docs/WRT54GL-MAIN-OPTIMIZATION.md">Optimization &amp; Architecture Reference</a></td>
    </tr>
    <tr>
      <td align="center" width="260" rowspan="3">
        <a href="https://github.com/jarhuba/openwrt/tree/netgear-r9000-25.12">
          <img src="docs/img/r9000-card.svg" alt="Netgear Nighthawk X10 R9000" width="245" />
        </a><br />
        <strong>Netgear Nighthawk X10 R9000</strong>
      </td>
      <td><a href="https://github.com/jarhuba/openwrt/tree/netgear-r9000-25.12"><code>netgear-r9000-25.12</code></a></td>
      <td><code>alpine/generic</code><br />AL31400</td>
      <td><code>25.12</code><br />Linux 6.12</td>
      <td><code>luci-app-r9000</code> interactive X-chassis dashboard, PWM fan hysteresis control, LED night mode, 10G SFP+, USB NAS &amp; RTL-SDR, Argon v3.2.1, full OpenSSL</td>
    </tr>
    <tr>
      <td><a href="https://github.com/jarhuba/openwrt/tree/netgear-r9000-main"><code>netgear-r9000-main</code></a></td>
      <td><code>alpine/generic</code><br />AL31400</td>
      <td><code>main</code><br />Linux 6.18</td>
      <td>Latest OpenWrt <code>main</code> tracking branch with <code>luci-app-r9000</code>, Argon v3.2.1, full OpenSSL</td>
    </tr>
    <tr>
      <td><a href="https://github.com/jarhuba/openwrt/tree/netgear-r9000-main-al31400"><code>netgear-r9000-main-al31400</code></a></td>
      <td><code>alpine/al31400</code><br />AL31400</td>
      <td><code>main</code><br />Linux 6.18</td>
      <td>Next-gen <code>alpine/al31400</code> subtarget port for R9000 with <code>luci-app-r9000</code>, Argon v3.2.1, full OpenSSL</td>
    </tr>
    <tr>
      <td align="center" width="260">
        <a href="https://github.com/jarhuba/openwrt/tree/xiaomi-ax6000-main">
          <img src="docs/img/ax6000-card.svg" alt="Xiaomi AX6000 RA72" width="245" />
        </a><br />
        <strong>Xiaomi AX6000 (RA72)</strong>
      </td>
      <td><a href="https://github.com/jarhuba/openwrt/tree/xiaomi-ax6000-main"><code>xiaomi-ax6000-main</code></a></td>
      <td><code>qualcommax/ipq50xx</code><br />IPQ5018</td>
      <td><code>main</code><br />Linux 6.18</td>
      <td><code>luci-app-ax6000</code> 7-antenna wedge dashboard, 2.5G WAN, Wi-Fi 6 + AIoT, LuCI (PL/EN), 100% OpenSSL stack</td>
    </tr>
  </tbody>
</table>

## Downloads & Documentation

- 📦 **Firmware Releases:** [GitHub Releases](https://github.com/jarhuba/openwrt/releases)
- 🔧 **Linksys WRT54GL v1.1 Hardware Upgrade & Modding Guide:** [docs/WRT54GL-HARDWARE-MODS.md](https://github.com/jarhuba/openwrt/blob/linksys-wrt54gl-24.10/docs/WRT54GL-HARDWARE-MODS.md)
- 🧪 **Linksys WRT54GL on OpenWrt `main` (Linux 6.18) Optimization & Architecture Reference:** [docs/WRT54GL-MAIN-OPTIMIZATION.md](https://github.com/jarhuba/openwrt/blob/linksys-wrt54gl-main/docs/WRT54GL-MAIN-OPTIMIZATION.md)
- 💬 **Discussion, Feedback & Test Reports (OpenWrt Forum):** [Community Builds Thread (#256304)](https://forum.openwrt.org/t/community-builds-tuned-openwrt-builds-for-banana-pi-bpi-r4-netgear-r9000-xiaomi-ax6000-ra72-linksys-wrt54gl-v1-1/256304)

## Credits, Upstream Projects & Licensing

This repository is a fork of **[OpenWrt (`openwrt/openwrt`)](https://github.com/openwrt/openwrt)** (`GPL-2.0`) and preserves all upstream git history, original `LICENSE` files, copyright notices, and patch `From:` / `Signed-off-by:` attribution headers. Significant third-party open-source work used across these router branches includes:

- **[OpenWrt Project & Contributors](https://github.com/openwrt/openwrt)** (`GPL-2.0` / `Apache-2.0`) — core OS, LuCI web framework & translations, buildsystem, and feeds (`openwrt/packages`, `openwrt/luci`).
- **[Jerry KuKu (`jerrykuku/luci-theme-argon`)](https://github.com/jerrykuku/luci-theme-argon)** (`Apache-2.0`) — Argon v3.2.1 LuCI theme (used in R9000, BPI-R4, and AX6000 builds, and as the base for the 4 MiB flash derivative `luci-theme-argon-tiny` with full Apache-2.0 `LICENSE` & `NOTICE` preserved).
- **[Alexander Egorenkov (`egorenar/openwrt`)](https://github.com/egorenar/openwrt)** (`GPL-2.0`) — foundational Netgear Nighthawk X10 R9000 / Annapurna Labs Alpine (`alpine/generic`) target, DTS, and kernel patches.
- **[Sander van Deijck (`sanderpqr/openwrt`)](https://github.com/sanderpqr/openwrt)** (`GPL-2.0`) — `alpine/al31400` subtarget and Check Point L-71/L-72 platform support (base for `netgear-r9000-main-al31400`).
- **Kenneth Kasilag** (`GPL-3.0`) — original `alpine-fan-control` daemon and Netgear R9000 GPIO LED/button DTS definitions.
- **Andy Boxer** — BMIPS3300 VIPT cache-alias, post-DMA L1/RAC flush, and `b44`/`b43` RX SKB tailroom stability patches for Linksys WRT54GL.
- **Linux kernel, `mt76`, `ath10k`/`ath11k`, `hostapd`, and OpenWrt community patch authors** (including Daniel Golle, Manikanta Pubbisetty, and others — every backported patch retains its original `From:` and `Signed-off-by:` lines).

## Support This Project

Optional donations support integration, custom LuCI dashboards, test hardware, and documentation maintained here. I only maintain builds for routers I can test on real hardware — if you'd like to donate a spare router or contribute toward test hardware, feel free to reach out via the [OpenWrt Forum thread](https://forum.openwrt.org/t/community-builds-tuned-openwrt-builds-for-banana-pi-bpi-r4-netgear-r9000-xiaomi-ax6000-ra72-linksys-wrt54gl-v1-1/256304) or GitHub Issues first to check compatibility. To support upstream OpenWrt directly, please see [openwrt.org/donate](https://openwrt.org/donate).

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
