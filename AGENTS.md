# Linksys WRT54GL (`linksys-wrt54gl-24.10`) — Build & Tuning Reference

## Hardware Profile (Verified on Live Unit)
- **Model:** Linksys WRT54GL v1.1 (`boardtype=0x0467`, `boardnum=42`, `boardrev=0x10`, `boardflags=0x2558`)
- **SoC / CPU:** Broadcom BCM5352E (BMIPS3300, MIPS32r1 LE, 200 MHz, 16 KiB I-cache, 8 KiB D-cache, no PCI, no SPI sflash, no USB)
- **RAM:** 16 MiB SDRAM (`16384 KiB`)
- **Flash:** 4 MiB parallel AMD/Fujitsu CFI NOR Flash (64 KiB eraseblocks)
  - `mtd0`: `0x000000-0x040000` (`cfe`, 256 KiB, `CFE 3.91.37.0`)
  - `mtd1`: `0x040000-0x3f0000` (`linux`, 3,776 KiB = 59 × 64 KiB blocks)
  - `mtd3`: `0x3f0000-0x400000` (`nvram`, 64 KiB)
- **Switch:** BCM5325E/5350 5-port 10/100 Fast Ethernet (`b44` + `b53` swconfig)
- **Wi-Fi:** Integrated 802.11b/g 2.4 GHz core rev 9 (G-PHY) on SSB (`kmod-b43`)
- **LEDs:** `bcm47xx:green:power`, `bcm47xx:green:dmz`, `bcm47xx:green:wlan`, `bcm47xx:white:wps`, `bcm47xx:orange:wps`
- **Buttons:** `wps` (GPIO 4, front Cisco/SES button), `reset` (GPIO 6)

## Key Source-Level Optimizations & Fixes (All Verified Live on WRT54GL v1.1)
1. **BMIPS3300 / SSB / Bridge stability backports:**
   - `161-bcm47xx-complete-kmap-coherent.patch`, `300-bcm47xx-flush-cache-dup-mm.patch`, `310-bcm47xx-no-highpage.patch` (VIPT cache-alias workarounds)
   - `163-bcm47xx-bmips3300-post-dma-flush.patch` & `164-bcm47xx-bmips3300-rac-flush.patch` (L1 + RAC DMA flushes with BCM5352E `PRId 0x9008` CBR guard in `prom.c` & `< 0xff000000UL` guard in `dma.c`)
   - `165-b44-rx-skb-tailroom-and-ring-diet.patch` (`b44` RX SKB L1 tailroom + copybreak + RX ring trimmed 200→64)
   - `166-bridge-allow-disable-vlan-filtering-without-config.patch` (allows `netifd`'s `IFLA_BR_VLAN_FILTERING=0` when `CONFIG_BRIDGE_VLAN_FILTERING=n`, saving ~35 KiB RAM)
   - `package/kernel/mac80211/patches/brcm/816-b43-rx-skb-tailroom-ssb.patch` (`b43` RX SKB L1 tailroom), `817-b43-reduce-tx-slots-ssb.patch` (`B43_TXRING_SLOTS` 256→64 on SSB-only builds, saving ~65 KiB slab), and `patches/build/310-backports-handle-kmemdup_array-upstream-backport.patch` (Linux `6.6.160+` `kmemdup_array` compat)
   - `167-mm-zsmalloc-small-ram-classes.patch` (`CONFIG_ZSMALLOC_CHAIN_SIZE=2` + `ZS_SIZE_CLASS_DELTA = PAGE_SIZE >> 5` = 128 B under `CONFIG_BASE_SMALL` → 14 merged size classes instead of 119, cutting ZRAM `mem_used_total` from ~2.3 MiB down to ~0.6–0.8 MiB and reclaiming **+1.5 MiB real RAM**)
   - `831-old_gpio_wdt.patch` (`gpio-wdt` probe guard) & `285-ssb-embedded-allow-without-pci.patch` (PCI-less BCM5352E SSB kernel)
   - Legacy `lzma-loader` relocated to `0x80700000`/`0x80800000` (prevents decompressing over high SDRAM on 16 MiB units)
2. **Kernel 6.6.164 & 16 MiB RAM / ZRAM / SquashFS Diet (`target/linux/bcm47xx/legacy/config-default`, `wrt54gl-tuning`):**
   - Linux **`6.6.164`** with `-Os`, `CONFIG_SLUB_TINY=y`, `CONFIG_BASE_SMALL=1`, `# CONFIG_BUG is not set`, `CONFIG_CRC32_SARWATE=y`, 16-bit CFI-only (`MTD_MAP_BANK_WIDTH_2`), `# CONFIG_SERIAL_8250_16550A_VARIANTS` / `DMA`, `LOG_BUF_SHIFT=12`, `CONFIG_INET_TABLE_PERTURB_ORDER=8` (saves 255 KiB pinned RAM), `CONFIG_SQUASHFS_COMPILE_DECOMP_SINGLE=y`, `CONFIG_SQUASHFS_FRAGMENT_CACHE_SIZE=1`, `CONFIG_TARGET_SQUASHFS_BLOCK_SIZE=64` (2× faster cold SquashFS decompression + saves ~800 KiB RAM vs 256 KiB default) — cuts `vmlinux.lzma` by ~54 KiB and increases usable `MemTotal` to `12,444 KiB`
   - Built-in `CONFIG_CRYPTO_CMAC=y` & `CONFIG_LEDS_GPIO=y`, plus `wrt54gl-tuning` offline `postinst` prunes 8 unused autoloaded crypto `.ko`s (`sha3`, `sha512`, `drbg`, `jitterentropy`, `hmac`, `geniv`, `seqiv`, `rng`), dead LuCI views/icons for uninstalled router subsystems (`dnsmasq`, `firewall`/`nftables`/`iptables`, `mounts`, `dsl`, VPN SVGs), and replaces 150 KiB of legacy Tango icons with crisp flat SVGs (`4.8 KiB` raw) — leaving only 6 kernel modules (`+120 KiB` RAM) and fitting 64 KiB SquashFS + `logd` (`-S 16`) + `uhttpd-mod-ucode` + Argon Tiny + `luci-i18n-pl-tiny` (full PL + EN, absent-protocol filtered) inside 3,543,040 B with full `320 KiB` JFFS2 and `~19 KiB` CI safety slack
   - Removed absent hardware & unneeded subsystems (PCI, BCMA, NAND, SFLASH, Intel CFI, USB, ADM6996, EXTIF, GIGE, HIGHMEM, INITRD, GPIO_CDEV, ETHTOOL_NETLINK, IP_MROUTE, IP_ADVANCED_ROUTER, DEBUG_FS, KALLSYMS, IPV6, NETFILTER, NET_SCHED, SECCOMP, etc.)
   - Built-in 8 MiB `ZRAM` (`lzo-rle`) activated in **preinit** (`/lib/preinit/85_zram_swap`, fallback `S05zram-swap`) with `/etc/sysctl.d/99-wrt54gl.conf` (`vm.min_free_kbytes=384`, `vm.watermark_scale_factor=10`, `vm.swappiness=100`, `vm.page-cluster=0`, `vm.vfs_cache_pressure=100`) — achieves 2.3–2.7× real net ZRAM compression (`MemAvailable ~3.2–4.0 MiB`, `Cached ~3.7–4.7 MiB`)
   - `90_wrt54gl_tuning`: disables single-core no-op `packet_steering`, trims Dropbear `RecvWindowSize` (256→24 KiB), enables `uhttpd-mod-ucode` (`ucode_prefix`, `max_requests=2`, `http_keepalive=20`), sets `luci.main.pollinterval=15`, selects `Argon` theme (cleaning stale Bootstrap theme entries), bridges all 5 BCM5325E switch ports (`0 1 2 3 4 5t`), configures `WLAN` (`netdev` on `phy0-ap0`) and `DMZ` LEDs
3. **Wi-Fi & Crypto Diet:**
   - `kmod-b43`: SSB-only, G-PHY-only, squashed strictly to core rev 9 (4 microcode files, ~24 KiB, firmware 666.2)
   - `hostapd-basic-mbedtls`: statically links `libmbedcrypto.a` with `-ffunction-sections -fdata-sections -Wl,--gc-sections` + LTO + `CONFIG_WNM=y` — delivers **WPA2-PSK + WPA3-SAE + 802.11r + 802.11v + 802.11w** with **zero `libmbedtls.so` in flash**
4. **Flash Packing & LuCI (`luci-theme-argon-tiny`):**
   - Dedicated `linksys_wrt54gl` profile using 4-byte `fs_mark_64k` (eliminates 256 KiB dead padding) with strict `IMAGE_SIZE := 3461k` guard ensuring `>= 320 KiB` (5 full eraseblocks) writable JFFS2 `/overlay`, plus `CONFIG_CLEAN_IPKG=y`
   - `luci-theme-argon-tiny` + `luci-i18n-pl-tiny`: ultra-trimmed Argon v3.2.1 theme (`~31 KiB` XZ vs `271 KiB` stock) using system fonts, pure-CSS Linksys Blue radial gradient login backdrop, instant zero-RPC `localStorage` Light/Dark/Auto switcher (`argon-appearance.js`), automatic `mtime/size` JS & translation cache-busting in `head.ut`, 16 minimal SVG icons, pruned LESS stylesheets, plus `luci-i18n-pl-tiny` (~31 KiB XZ vs 56 KiB stock `luci-i18n-base-pl`) providing full **Polish & English** localization across all installed LuCI core views, Argon Tiny, and `luci-app-wrt54gl` (`luci.main.lang='auto'`, switchable in System → Language and Style)
   - `uhttpd` compiled with `-DTLS_SUPPORT=OFF` (HTTP-only LAN UI), `uhttpd-mod-ucode` resident VM, `0023-file-cache-control-luci-static.patch` (`Cache-Control: public, max-age=86400` on `/luci-static/`), modern client-side JS LuCI + `luci-app-wrt54gl` (in-memory TTL caching for `df`/`swconfig`/`nvram`, faithful interactive Front/Back WRT54GL vector SVG with clickable Cisco SES & WLAN Wi-Fi toggle, clickable `⚡ MHz` BCM5352E CFE `clkfreq` overclock modal with automatic `sdram_ncdl=0x0` safeguard for `200/216/225/238/250 MHz`, clickable rear Reset reboot modal, live RJ-45 port plugs/LEDs, favicon, RAM/ZRAM/JFFS2/switch/Wi-Fi telemetry, plus **Status → Console** live `logread`/`dmesg` viewer and zero-daemon interactive shell console with 8s timeout watchdog & 32 KiB cap — warm `/cgi-bin/luci` ~0.5s, `/ubus` `system.info` ~30 ms, `luci.wrt54gl.get_status` ~164 ms)

## Build Commands
```bash
./scripts/feeds update -a && ./scripts/feeds install -a
cp configs/wrt54gl-ap.diffconfig .config
make defconfig
make -j$(nproc)
```
Outputs in `bin/targets/bcm47xx/legacy/`:
- `openwrt-bcm47xx-legacy-linksys_wrt54gl-squashfs.trx` (for `mtd -r write ... linux` or CFE TFTP recovery)
- `openwrt-bcm47xx-legacy-linksys_wrt54gl-squashfs.bin` (with CyberTAN `W54G` header for stock Linksys WebUI / `sysupgrade`)

## Flashing & Recovery Notes
- **Always confirm `boot_wait=on`** in CFE NVRAM before flashing (`nvram get boot_wait`).
- Upgrading between OpenWrt 24.10 builds on 16 MiB RAM (**zero-RAM streaming flash**, avoids filling `tmpfs` with a 3.5 MiB image): stop `uhttpd`/`rpcd`/`sysntpd`/`wpad`, create `tar czf /tmp/sysupgrade.tgz -C / etc/config etc/dropbear etc/shadow etc/passwd etc/group etc/hosts`, verify host image with `otrx check`, and stream via SSH: `ssh root@<ip> 'cat /sbin/mtd /usr/sbin/dropbear /lib/libc.so /lib/libubox.so* >/dev/null 2>&1; mtd -j /tmp/sysupgrade.tgz -r write - firmware' < openwrt-bcm47xx-legacy-linksys_wrt54gl-squashfs.trx` (note: in OpenWrt 24.10 `/proc/mtd`, `mtd1` is named `firmware`, whereas `linux` is only the kernel sub-partition).
- Upgrading from Backfire 10.03.1 (Linux 2.4): **do NOT preserve 2011 `/etc/config`** (`mtd -e linux -r write openwrt-...-squashfs.trx linux` or `sysupgrade -n`), then configure clean OpenWrt 24.10 network & wireless settings.
- **CFE TFTP Recovery:** Set host Ethernet to `192.168.1.2/24`, connect to a LAN port, power-cycle WRT54GL, and TFTP `binary` put `.bin` or `.trx` to `192.168.1.1` within the `wait_time=10` window.

## Hardware Upgrade & Modding Guide
- See [docs/WRT54GL-HARDWARE-MODS.md](docs/WRT54GL-HARDWARE-MODS.md) for WRT54GL v1.1 hardware upgrades (BCM5352E heatsink + `clkfreq` OC, 12V PSU & Low-ESR recapping, RP-TNC antennas, `JP2` 3.3V UART & `JP1` EJTAG pinouts, GPIO SD/MMC SPI mod, `16→32/64 MiB` TSOP-54 SDRAM swap, and `4→8/16 MiB` TSOP-48 CFI NOR Flash upgrade).
