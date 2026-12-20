# Linksys WRT54GL v1.0/v1.1 on OpenWrt `main` (Linux 6.18) — Optimization & Architecture Reference

> [!WARNING]
> **Experimental branch (`linksys-wrt54gl-main`).** This port of OpenWrt `main` (**Linux 6.18.68**, **GCC 15.3.0**) to stock **4 MiB Flash / 16 MiB RAM** Linksys WRT54GL hardware is verified live on a WRT54GL v1.1 unit, but operates with only **~4 KiB** of free flash slack and uses a custom RAM-overlay + atomic A/B flash config architecture (`wrtcfg`) instead of JFFS2.
> For daily production use with automated CI releases and a `320 KiB` JFFS2 overlay, use the stable **`linksys-wrt54gl-24.10`** branch (Linux `6.6 LTS`).

---

## Hardware Baseline

| Parameter | Stock Linksys WRT54GL v1.1 |
| :--- | :--- |
| **SoC / CPU** | Broadcom **BCM5352E** (BMIPS3300, MIPS32r1 LE, 200 MHz, 16 KiB I-cache, 8 KiB D-cache, no PCI, no USB, no SPI flash) |
| **RAM** | **16 MiB** SDRAM (`16,384 KiB` physical) |
| **Flash** | **4 MiB** parallel AMD/Fujitsu 16-bit CFI NOR Flash (`64 × 64 KiB` eraseblocks) |
| **Switch** | Integrated **BCM5325E/5350** 5-port 10/100 Fast Ethernet (`b44` + `b53` swconfig) |
| **Wi-Fi** | Integrated 2.4 GHz 802.11b/g core rev 9 (G-PHY) on SSB (`kmod-b43`, firmware `666.2`) |
| **Role** | Managed **Dumb AP + 5-port switch** with WPA2/WPA3-SAE, 802.11r/v/w, SSH, and modern LuCI HTTP UI |

---

## Overall Flash & RAM Budget Comparison

All `linksys-wrt54gl-main` numbers below were measured directly from build **`r59-1ead3123a6`** running live on a stock WRT54GL v1.1 (with Wi-Fi AP active).

| Metric | Generic OpenWrt `main` (`bcm47xx/legacy`) | `linksys-wrt54gl-24.10` (Stable) | `linksys-wrt54gl-main` (`r59-1ead3123a6`) |
| :--- | :---: | :---: | :---: |
| **Kernel** | Linux `6.18` (standard) | Linux `6.6.164` (diet) | Linux `6.18.68` (extreme diet) |
| **Toolchain** | GCC `15.3.0` / musl `1.2.6` | GCC `13.3` / musl `1.2.5` | GCC `15.3.0` / musl `1.2.6` |
| **`vmlinux.lzma`** | ~`1,900–2,100 KiB` | `1,223 KiB` (`1,252,546 B`) | **`1,284 KiB`** (`1,315,319 B`) |
| **SquashFS RootFS** | ~`3,800–4,500+ KiB` (with LuCI + Wi-Fi) | `2,211 KiB` (`64 KiB` blocks) | **`2,355 KiB`** (`128 KiB` blocks, `2,411,022 B`) |
| **Total `.trx` Image** | **~`5.7–6.5 MiB`** (*~2–2.8 MiB over 4 MiB flash!*) | `3,460 KiB` (`3,543,040 B`) | **`3,644 KiB`** (`3,731,456 B`) |
| **Total `.bin` Image** | — | `3,460 KiB` | **`3,644 KiB`** (`3,731,488 B`) |
| **Flash Slack to Ceiling** | Overflow (`-2.0+ MiB`) | `+19 KiB` (under `3,461 KiB` cap) | **`+4.0 KiB`** (under `3,648 KiB` cap) |
| **Writable Config Store** | JFFS2 (min `320 KiB` = 5 eraseblocks) | JFFS2 (`320 KiB` overlay) | **`wrtcfg` A/B** (`2 × 64 KiB` = `128 KiB` atomic slots) |
| **Usable `MemTotal`** | ~`11,200–11,500 KiB` | `12,444 KiB` | **`12,284 KiB`** |
| **Live `MemAvailable`** | OOM on 16 MiB with LuCI + Wi-Fi | ~`3,200–4,000 KiB` | **`3,184 KiB`** (Wi-Fi AP UP + LuCI ready) |
| **ZRAM Swap** | None | `8 MiB` (`lzo-rle`, `2.3–2.7×` net) | **`8 MiB`** (`lzo-rle`, **`2.03–2.34×`** net) |
| **Loaded Kernel Modules** | ~`20–30+` | `6` | **`6`** (`b43`, `mac80211`, `cfg80211`, `compat`, `cordic`, `gpio_button_hotplug`) |
| **LuCI Cold / Warm Load** | N/A | ~`2.5 s` / ~`0.5 s` | **`4.96 s`** / **`0.65 s`** (down from `16.97 s` on `256 KiB` blocks) |
| **`get_status` RPC Cold / Warm** | N/A | ~`1.5 s` / ~`0.16 s` | **`3.75 s`** / **`0.51 s`** (down from `~25 s` on `256 KiB` blocks) |

---

## 4 MiB NOR Flash Layout

Removing JFFS2 and the legacy 4-byte `fs_mark_64k` marker frees **+192 KiB** of flash for Linux `6.18` + GCC `15` + OpenWrt `main` while keeping user configuration end-anchored and completely untouched across firmware upgrades:

```text
0x000000 ┌───────────────────────────────────────────────┐
         │ mtd0: cfe (Bootloader CFE 3.91.37.0)  256 KiB │  4 × 64 KiB blocks
0x040000 ├───────────────────────────────────────────────┤
         │ mtd1: firmware (TRX ceiling: 3,648 KiB)       │ 57 × 64 KiB blocks (0..56)
         │   • LZMA loader (relocated 0x80700000)        │
         │   • Linux 6.18.68 vmlinux.lzma    1,284 KiB   │
         │   • root.squashfs (128 KiB XZ)    2,355 KiB   │
         │   • Free slack                      4.0 KiB   │
0x3d0000 ├───────────────────────────────────────────────┤  (mtd1 offset 0x390000)
         │ wrtcfg Slot A (gzip tar + CRC32)       64 KiB │  Block 57 — end-anchored
0x3e0000 ├───────────────────────────────────────────────┤  (mtd1 offset 0x3a0000)
         │ wrtcfg Slot B (gzip tar + CRC32)       64 KiB │  Block 58 — end-anchored
0x3f0000 ├───────────────────────────────────────────────┤
         │ mtd3: nvram (CFE environment)          64 KiB │  Block 63
0x400000 └───────────────────────────────────────────────┘
```

---

## 1. What Was Removed vs. Generic OpenWrt `main`

Because the WRT54GL runs as a dedicated **LAN Dumb AP + 5-port switch** behind a primary router, all WAN routing, firewalling, IPv6, package-management, and absent-hardware drivers were cleanly excised.

| Category | Removed Components | Est. Flash Saved (XZ/LZMA) | Est. RAM Saved | Notes |
| :--- | :--- | :---: | :---: | :--- |
| **Package Manager** | `apk-mbedtls` / `opkg`, `usign`, `openwrt-keyring`, `ca-bundle`, `/lib/apk/db/installed`, `*.list` | **~240–320 KiB** | — | No writable overlay for runtime package installs; firmware is rebuilt as a self-contained image |
| **Firewall & Netfilter** | `firewall4`, `nftables-json`, `libnftnl`, `libmnl`, `kmod-nft-*`, `kmod-nf-conntrack*`, `kmod-nf-nat`, `kmod-nf-flow`, `CONFIG_NETFILTER=n` | **~320–400 KiB** | **~500–800 KiB** | Eliminates conntrack hash tables, nftables VM, and LuCI firewall views |
| **IPv6 & WAN Routing** | `CONFIG_IPV6=n`, `odhcp6c`, `odhcpd-ipv6only`, `dnsmasq`, `ppp`, `ppp-mod-pppoe`, `kmod-ppp*`, `IP_MROUTE`, `IP_ADVANCED_ROUTER`, `NET_SCHED`, `BRIDGE_IGMP_SNOOPING`, `BRIDGE_VLAN_FILTERING` | **~350–450 KiB** | **~500–700 KiB** | Pure IPv4 L2 bridge + managed AP; avoids `dnsmasq` & `odhcpd` resident daemons |
| **JFFS2 Filesystem** | `CONFIG_JFFS2_FS=n`, `JFFS2_LZMA/ZLIB/RTIME`, `CONFIG_ZLIB_DEFLATE=n`, `fs_mark_64k` padding | **~80 KiB** kernel + **192 KiB** partition layout | **~150–250 KiB** | Replaced by `wrtcfg` (`2 × 64 KiB` atomic slots) + `ramoverlay` (`/tmp/root`) |
| **Absent SoC Buses & Flash Drivers** | `PCI`, `BCMA`, `USB_SUPPORT`, `NAND` / `BRCMNAND`, `SSB_SFLASH`, `SSB_DRIVER_GIGE`, `ADM6996_PHY`, `MTD_CFI_INTELEXT`, `MTD_MAP_BANK_WIDTH_1/4`, `GPIO_WDT`, `HIGHMEM`, `BLK_DEV_INITRD`, `GPIO_CDEV` | **~220–280 KiB** | **~200–350 KiB** | BCM5352E has no PCI, no BCMA, no USB, no SPI/NAND flash, and strictly 16-bit AMD CFI NOR |
| **Kernel Infra & Debug** | `BPF` / `BPF_SYSCALL` / `BPF_JIT`, `SECCOMP`, `procd-seccomp`, `DEBUG_FS`, `KALLSYMS`, `STACKTRACE`, `FTRACE`, `KPROBES`, `MAGIC_SYSRQ`, `COREDUMP`, `AIO`, `IO_URING`, `CGROUPS`, `NAMESPACES`, `SYSVIPC`, `POSIX_MQUEUE`, `ETHTOOL_NETLINK`, `COMPACTION`, `MIGRATION`, `MODULE_UNLOAD`, `PRINTK_TIME`, `SYMBOLIC_ERRNAME` | **~350–450 KiB** | **~400–600 KiB** | Keeps kernel compact (`1,284 KiB` LZMA) and boosts `MemTotal` to `12,284 KiB` |
| **TLS & HTTPS Userspace** | `libmbedtls.so` (shared lib), `libustream-mbedtls`, `uclient-fetch`, `libuclient`, `px5g-mbedtls`, `urngd`, `urandom-seed`, `getrandom`, `ustp`, `udbg` | **~220–280 KiB** | **~150–250 KiB** | LAN-only HTTP LuCI; crypto for WPA3-SAE is statically GC-linked inside `hostapd` |
| **Unused Autoloaded `.ko` Modules** | Pruned in offline `postinst`: `sha3_generic`, `sha512*`, `drbg`, `jitterentropy_rng`, `hmac`, `geniv`, `seqiv`, `rng` (`CRYPTO_CMAC` & `LEDS_GPIO` built-in instead) | **~25 KiB** | **~120 KiB** | Drops loaded kernel module count to just **6** |
| **Dead LuCI Views & Legacy Icons** | Pruned `dhcp.js`, `dns.js`, `switch-vlan.js`, `connections.js`, `routesj.js`, `nftables.js`, `iptables.js`, `mounts.js`, `40_dhcp.js`, `50_dsl.js`, `dnsrecordhandlers.js`, `hostapd.sh` (`54 KiB` raw), `packet-steering.uc`, `11-ath12k-trigger`, VPN/VRF/PSE SVGs, `luci-app-firewall`, `luci-proto-ipv6/ppp`, `rpcd-mod-rrdns` | **~70–90 KiB** | — | Zero broken UI tabs; eliminates unused JS/CSS assets from SquashFS |

---

## 2. What Was Trimmed or Optimized (Preserving Core Functionality)

| Component | Optimization Applied | What Still Works | Est. Flash / RAM Impact |
| :--- | :--- | :--- | :--- |
| **Linux `6.18.68` Kernel** | `-Os`, `LD_DEAD_CODE_DATA_ELIMINATION=y`, `SLUB_TINY=y`, `BASE_SMALL=y`, `BUG=n`, `CRC32_SARWATE=y`, `CRC_OPTIMIZATIONS=n`, `HARDENED_USERCOPY=n`, `MTD_SPLIT_EROFS_ROOT=n`, `MSDOS/EFI_PARTITION=n`, `LOG_BUF_SHIFT=12` (`4 KiB`), `INET_TABLE_PERTURB_ORDER=8`, single-stream SquashFS (`FRAGMENT_CACHE_SIZE=1`), `8250_16550A_VARIANTS/DMA=n` | Full BCM5352E SoC, `b44` + `b53` switch, `b43` Wi-Fi, ZRAM, GPIOs, LEDs, `dmesg` | **~120 KiB** LZMA kernel saved; **+255 KiB** RAM from `INET_TABLE_PERTURB_ORDER=8` + **~400 KiB** from `SLUB_TINY` & single-stream SquashFS |
| **SquashFS Block Size** | Tuned to **`128 KiB`** (down from `256 KiB` initial `main` experiment; up from `64 KiB` in `24.10`) | Fast random reads across LuCI JS/JSON/ucode files | Costs ~`35 KiB` vs `256 KiB` blocks, but cuts cold LuCI load **`16.97 s → 4.96 s`** and reduces per-block decompression RAM pressure by **50%** |
| **Wi-Fi Driver & Firmware (`kmod-b43`)** | Built strictly for **SSB + G-PHY + core rev 9** (`B43_FW_SQUASH_COREREVS="9"`, `PHYTYPES="G"`, no N/LP/HT/PIO/DEBUG, no `MAC80211_MESH/DEBUGFS/TRACING`) | Full 802.11b/g 2.4 GHz AP with TX/RX antenna diversity, 4 firmware files (`24.1 KiB` raw) | **~300–400 KiB** Flash saved; **~100 KiB** slab RAM saved (`817-b43-reduce-tx-slots-ssb.patch`: TX ring `256 → 64`) |
| **`hostapd-basic-mbedtls`** | Statically links `libmbedcrypto.a` with `-ffunction-sections -fdata-sections -Wl,--gc-sections` + LTO; strips `11AC`/`11AX`/`11BE`/`MBO` & debug messages (`WPA_MSG_MIN_PRIORITY=4`); minimal mbedTLS (`AES`, `CMAC`, `DES`, `NIST_KW`, `SECP256R1`, `RSA_NO_CRT`, no TLS 1.2/1.3) | **WPA2-PSK, WPA3-SAE, 802.11r (FT-PSK/FT-SAE), 802.11v (WNM), 802.11w (PMF)** — `hostapd` binary is `746 KiB` raw with **zero `libmbedtls.so`** | **~220 KiB** Flash saved vs `wpad-basic-mbedtls` + shared `libmbedtls.so` |
| **`iw` → `iw-mini`** | Replaced `iw` (`6.17` C binary, ~`180 KiB` raw) with a **`2.3 KiB` `ucode` `nl80211` shim** (`/usr/sbin/iw-mini` symlinked to `/usr/sbin/iw`) | `iw reg set <CC>`, `iw phy <p> set txpower (auto\|limit\|fixed)\|rts\|frag\|distance`, `iw dev` — all commands used by OpenWrt `main` `wifi-scripts` | **~65 KiB** Flash (XZ) saved |
| **Dropbear SSH (`2026.95`)** | `SMALL_CODE`, `MODERN_ONLY`, server-only (no `dbclient`, agent forwarding, SK/FIDO keys, PQ `sntrup761`/`mlkem768`, ECC, or zlib); `RecvWindowSize` trimmed `256 → 24 KiB` | Modern SSH2 server (`Ed25519` / `Curve25519` / `ChaCha20-Poly1305` / `AES-CTR`) — `152 KiB` raw | **~50 KiB** Flash saved; **~232 KiB** RAM saved per SSH session |
| **`uhttpd` HTTP Server** | Compiled with `-DTLS_SUPPORT=OFF`, resident `uhttpd-mod-ucode` VM, `max_requests=2`, `http_keepalive=20`, `0023-file-cache-control-luci-static.patch` (`max-age=86400`) | Fast persistent LuCI UI (`uhttpd` binary `48.7 KiB` raw) without spawning CGI processes | **~40 KiB** Flash; avoids CGI fork spikes on 16 MiB RAM |
| **LuCI Theme (`luci-theme-argon-tiny`)** | Stripped Argon v3.2.1 using system fonts, pure-CSS Linksys Blue radial gradient login backdrop, pruned LESS, instant `localStorage` Light/Dark/Auto switcher, `mtime/size` cache-busting, 16 minimal flat SVGs replacing `150 KiB` of legacy Tango icons | Complete responsive Argon Light/Dark theme (`159 KiB` raw, **~`31 KiB` XZ** vs `271 KiB` stock Argon) | **~240 KiB** Flash saved vs stock Argon |
| **Translations (`luci-i18n-pl-tiny`)** | Filtered `.lmo` catalogs excluding uninstalled router/firewall/protocol/VPN views (`filter_po.py`) | Complete **English & Polish** UI across LuCI core, Argon Tiny, and `luci-app-wrt54gl` (`87 KiB` raw, **~`30 KiB` XZ** vs `56 KiB` stock) | **~26 KiB** Flash saved |
| **BusyBox (`1.38.0`) & Metadata** | Custom applet profile dropping `vi`, `less`, `nc`, `nslookup`, `traceroute`, `ping6`, `bzip2`, `ar`, `brctl`, `crond`, `diff`, `xargs`, `mkfs.ext2`, `syslogd`; slimmed `/usr/share/wifi_devices.json` (`27 B` vs ~`15 KiB`) | Keeps full interactive shell, `tar`, `gzip`, `swapon`/`mkswap`, `ip`, `grep`, `awk`, `sed`, `logd` (`-S 16`) | **~45 KiB** Flash saved |

---

## 3. What Was Added (Custom Architecture, Patches & Features)

| Component | Description | Purpose & Impact |
| :--- | :--- | :--- |
| **`wrtcfg` Atomic Dual-Slot A/B Store** | Custom C utility (`wrtcfg.c`, `8.0 KiB` binary) + `86_wrt54gl_cfgab` preinit restore + `wrtcfg-sync` + `wrtcfg.init` (`procd`) + `firstboot` & physical `RESET` button wiring | Replaces JFFS2 with two end-anchored `64 KiB` raw MTD slots (`Slot A` / `Slot B`), CRC32 integrity check, monotonic sequence counter, `flock` serialization, `O_SYNC`, `MEMUNLOCK`, byte-exact dedup (skips flash erase if unchanged), post-write verify, 5s debounced `config.change` auto-save (defers during LuCI rollback windows), deterministic `gzip -9n` archive, and `/etc/sysupgrade.conf` support |
| **`167-mm-zsmalloc-small-ram-classes.patch`** | Sets `ZS_SIZE_CLASS_DELTA = PAGE_SIZE >> 5` (`128 B`) under `CONFIG_BASE_SMALL` + `CONFIG_ZSMALLOC_CHAIN_SIZE=2` | Reduces zsmalloc pools from `119` down to **`14` merged size classes**, shrinking ZRAM `mem_used_total` from ~`2.3 MiB` to ~`0.6–0.8 MiB` — reclaiming **+1.5 MiB real RAM** |
| **Preinit `8 MiB` ZRAM & VM Tuning** | `/lib/preinit/85_zram_swap` (`lzo-rle`) + `/etc/sysctl.d/99-wrt54gl.conf` (`min_free_kbytes=384`, `watermark_scale_factor=10`, `swappiness=100`, `page-cluster=0`) | Activates swap *before* `procd`/`netifd`/`hostapd` start, preventing boot-time OOM and eliminating OpenWrt's default `1024 KiB` `min_free_kbytes` direct-reclaim thrashing |
| **BMIPS3300 Cache, DMA & Driver Stability Patches** | `161-complete-kmap-coherent`, `163-bmips3300-post-dma-flush`, `164-bmips3300-rac-flush` (with BCM5352E `PRId 0x9008` CBR guard), `300-flush-cache-dup-mm`, `310-no-highpage`, `165-b44-rx-skb-tailroom-and-ring-diet` (RX ring `200 → 64`), `166-bridge-allow-disable-vlan-filtering-without-config`, `285-ssb-embedded-allow-without-pci`, `831-old_gpio_wdt`, `816-b43-rx-skb-tailroom-ssb`, `817-b43-reduce-tx-slots-ssb` | Eliminates VIPT D-cache aliasing crashes, RAC DMA corruption on BCM5352E, and `netifd` bridge VLAN errors without `CONFIG_BRIDGE_VLAN_FILTERING` |
| **Relocated LZMA Loader** | Relocated `lzma-loader` load/entry addresses to `0x80700000` / `0x80800000` | Prevents decompressing a larger Linux `6.18` kernel over high SDRAM structures on 16 MiB devices |
| **Upstream Community PRs Integrated** | OpenWrt **PR #27680** (`mips: prefetch in memcpy() on non-coherent DMA`) and **PR #27273** (`nvram: limit boardtype 0x467 fixup to Linksys`) | Prevents speculative prefetch DMA corruption on non-coherent MIPS and cleans up `bcm47xx` NVRAM handling |
| **`luci-app-wrt54gl` Dashboard & Console** | Custom LuCI app (`34.9 KiB` raw JS + ucode RPC) with interactive Front & Rear WRT54GL vector SVG, clickable Wi-Fi/SES toggle, clickable **`⚡ MHz`** BCM5352E CFE `clkfreq` OC modal (`200/216/225/238/250 MHz` with automatic `sdram_ncdl=0x0`), clickable rear Reset modal, live RJ-45 port plugs/LEDs, RAM/ZRAM/`wrtcfg` A/B slot status (`Save to Flash` button), plus **Status → Console** (`logread`/`dmesg`/`wrtcfg status` presets + bounded 8s / `32 KiB` interactive shell) | Full hardware visibility and browser management tailored specifically for WRT54GL with in-memory TTL RPC caching |
| **`wrt54gl-tuning` Dumb AP Provisioning** | `90_wrt54gl_tuning` (`uci-defaults`) + `86_wrt54gl_cfgab` applied-defaults tracking (`/etc/.wrtcfg_defaults_done`) | Auto-bridges all 5 BCM5325E ports (`0 1 2 3 4 5t`), configures `WLAN` (`netdev` on `phy0-ap0`) and `DMZ` LEDs, sets `luci.main.pollinterval=15`, disables no-op `packet_steering`, merges new firmware accounts without clobbering user config |

---

## Key Engineering Highlights

1. **Linux 6.18 + WPA3-SAE + Modern Argon UI on 2005 4/16 Hardware**
   Stock OpenWrt dropped 4/32 devices years ago (after OpenWrt 18.06 / Linux 4.14). Fitting **Linux `6.18.68`**, **GCC `15.3.0`**, **WPA3-SAE + 802.11r/v/w**, **Dropbear `2026.95`**, and **modern client-side LuCI with Argon Light/Dark UI + EN/PL translations** into **4 MiB Flash / 16 MiB RAM** leaves **`3.1 MiB` `MemAvailable`** with Wi-Fi actively serving clients.

2. **The `zsmalloc` 14-Class Breakthrough (+1.5 MiB Real RAM)**
   On Linux 6.x with `4 KiB` pages, default `zsmalloc` maintains `119` separate size classes (every `32 B`). On a 16 MiB router, partial pages across dozens of sparse size classes waste ~`1.5 MiB` of precious RAM in internal fragmentation. Widening `ZS_SIZE_CLASS_DELTA` to `128 B` (`14` merged classes) and `CONFIG_ZSMALLOC_CHAIN_SIZE=2` turns ZRAM from a net memory drag into a reliable **2.0–2.3×** RAM multiplier.

3. **Why Atomic Dual-Slot `wrtcfg` Beats JFFS2 on 4 MiB Flash**
   - **Flash economy:** JFFS2 needs at least 5 eraseblocks (`320 KiB`) to mount cleanly *plus* ~`80 KiB` of kernel code (`~400 KiB` total). `wrtcfg` needs `128 KiB` (`2 × 64 KiB`) and **0 bytes** of kernel filesystem code.
   - **Power-loss safety:** Every save writes to the *inactive* slot (`Slot A ↔ Slot B`) with a `WCFG` header, incremented `seq`, payload length, and `CRC32`, then verifies the read-back bytes. Power loss mid-erase or mid-write simply falls back to the intact previous slot on boot.
   - **Wear leveling & dedup:** `wrtcfg-sync` produces a deterministic `gzip -9n` archive and `wrtcfg write` compares it byte-for-byte (`memcmp`) against the active slot — unchanged saves perform **zero flash erases**.
   - **Upgrade persistence:** Because Slot A (`0x3d0000`) and Slot B (`0x3e0000`) are end-anchored and the `.trx` build enforces `IMAGE_SIZE := 3648k` (`< 0x3d0000`), flashing a newer `.trx` image leaves **both config slots untouched** — SSH keys, IP settings, and Wi-Fi credentials survive automatically.

4. **`128 KiB` vs `256 KiB` SquashFS Block Size**
   Early `main` experiments required `256 KiB` SquashFS blocks to fit under `3,648 KiB`, but every cold LuCI file read forced the 200 MHz MIPS CPU to decompress a full `256 KiB` XZ block into RAM (causing `16.97 s` cold page loads and `~25 s` cold RPC calls). Trimming an additional `~35 KiB` across kernel and userspace unlocked **`128 KiB` SquashFS blocks**, slashing cold LuCI load time to **`4.96 s`** and cold `get_status` RPC to **`3.75 s`**.

5. **WRT54GL v1.1 RF TX Power Calibration (`b43`)**
   Hardware NVRAM on WRT54GL v1.1 stores `pa0maxpwr=0x4e` (`78` in Q5.2 format = **`19.5 dBm` / `~89 mW`**). The `b43` G-PHY driver (`phy_g.c`) enforces this PA calibration ceiling regardless of regulatory domain. Consequently, setting country code `PL` (`20 dBm` limit on channels 1–13) already utilizes **100%** of the hardware's linear PA output. Lowering or limiting TX power works cleanly via **Network → Wireless → Edit → Device Configuration → General Setup → Maximum transmit power** (backed by `iw-mini`).

---

## Building, Safe Flashing & Recovery

### Build Commands

```bash
./scripts/feeds update -a && ./scripts/feeds install -a
cp configs/wrt54gl-ap.diffconfig .config
make defconfig
make -j$(nproc)
```

Generated images in `bin/targets/bcm47xx/legacy/`:
- `openwrt-bcm47xx-legacy-linksys_wrt54gl-squashfs.trx` (`<= 3,648 KiB` — for RAM-resident `mtd` or CFE TFTP)
- `openwrt-bcm47xx-legacy-linksys_wrt54gl-squashfs.bin` (with CyberTAN `W54G` header — for CFE TFTP or stock WebUI)

### Safe Flashing via SSH on 16 MiB RAM (100% RAM-Resident `mtd`)

> [!IMPORTANT]
> Always verify `nvram get boot_wait` returns `on` before flashing!
> On `linksys-wrt54gl-main`, `/overlay` runs in RAM (`ramoverlay`) while `/` is mounted directly from SquashFS on `mtd1`. Running `/sbin/mtd` directly from SquashFS risks a mid-flash stall if the kernel evicts code pages from the page cache while `mtd1` is being erased and rewritten.

The verified, 100% safe procedure stages `mtd` and its shared libraries into `tmpfs` (preserving symlinks with `cp -a` to avoid duplicating `libc.so`), stops `uhttpd`/`rpcd`/`log`/`hostapd` to free `5+ MiB` RAM, and streams the `.trx` directly into RAM-resident `mtd` (`0 B` image buffer in `/tmp`), preserving both `wrtcfg` A/B config slots automatically:

```sh
# 1. On the router: stop services, sync wrtcfg, stage RAM-resident mtd (~950 KiB)
nvram get boot_wait   # MUST be 'on'
/usr/sbin/wrtcfg-sync || true
/etc/init.d/uhttpd stop; /etc/init.d/rpcd stop; /etc/init.d/log stop
/sbin/wifi down 2>/dev/null || true; killall hostapd 2>/dev/null || true
rm -rf /tmp/fl && mkdir -p /tmp/fl
cp -a /sbin/mtd /lib/ld-musl-mipsel-sf.so.1 /lib/libc.so /lib/libubox.so* /lib/libgcc_s.so.1 /tmp/fl/
sync; echo 3 > /proc/sys/vm/drop_caches

# 2. From your PC: verify TRX locally, then stream into RAM-resident mtd & reboot
otrx check openwrt-bcm47xx-legacy-linksys_wrt54gl-squashfs.trx
ssh root@<router-ip> "trap '' HUP; exec /tmp/fl/ld-musl-mipsel-sf.so.1 --library-path /tmp/fl /tmp/fl/mtd -r write - firmware" \
  < openwrt-bcm47xx-legacy-linksys_wrt54gl-squashfs.trx
```

### CFE TFTP Recovery

If a flash is interrupted or you want to switch cleanly between `24.10` and `main`:

1. Set your host Ethernet interface to a static IP `192.168.1.2/24` and connect directly to a LAN port on the WRT54GL.
2. Prepare TFTP in `binary` mode targeting `192.168.1.1`.
3. Power-cycle the WRT54GL and wait for ping replies with **`TTL=100`** (CFE bootloader active during the `wait_time` window).
4. Upload the `.bin` image using a **short remote filename** (CFE prefers short names like `code.bin`):
   ```sh
   tftp 192.168.1.1 -m binary -c put openwrt-bcm47xx-legacy-linksys_wrt54gl-squashfs.bin code.bin
   ```
5. Wait ~60 seconds for CFE to write flash and reboot automatically.
