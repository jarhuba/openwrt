include $(TOPDIR)/rules.mk

PKG_NAME:=wrt54gl-tuning
PKG_VERSION:=2.1.0
PKG_RELEASE:=3
PKG_LICENSE:=GPL-2.0-only

include $(INCLUDE_DIR)/package.mk

define Package/wrt54gl-tuning
  SECTION:=utils
  CATEGORY:=Base system
  TITLE:=Linksys WRT54GL 4/16 RAM/ZRAM, A/B Config & Dumb AP Tuning
  DEPENDS:=@TARGET_bcm47xx_legacy
endef

define Package/wrt54gl-tuning/description
  Ultra-lightweight ZRAM swap init (8 MiB LZO-RLE), atomic dual-slot A/B
  NOR flash config store (wrtcfg, replacing JFFS2), low-memory VM sysctls,
  5-port BCM5325E Dumb AP switch layout, and IPv4-only uHTTPd tuning for
  stock Linksys WRT54GL (4 MiB Flash / 16 MiB RAM).
endef

define Build/Compile
	$(TARGET_CC) $(TARGET_CFLAGS) $(TARGET_LDFLAGS) -Os -Wall -Wextra \
		-o $(PKG_BUILD_DIR)/wrtcfg ./src/wrtcfg.c
endef

define Package/wrt54gl-tuning/install
	$(INSTALL_DIR) $(1)/etc/init.d $(1)/etc/uci-defaults $(1)/etc/sysctl.d $(1)/lib/preinit $(1)/usr/sbin $(1)/usr/share/wrt54gl
	$(INSTALL_BIN) $(PKG_BUILD_DIR)/wrtcfg $(1)/usr/sbin/wrtcfg
	$(INSTALL_BIN) ./files/wrtcfg-sync $(1)/usr/sbin/wrtcfg-sync
	$(INSTALL_BIN) ./files/firstboot.wrt54gl $(1)/usr/sbin/wrtcfg-reset
	$(INSTALL_BIN) ./files/iw-mini.uc $(1)/usr/sbin/iw-mini
	$(INSTALL_BIN) ./files/reset.button $(1)/usr/share/wrt54gl/reset.button
	$(INSTALL_BIN) ./files/wrtcfg.init $(1)/etc/init.d/wrtcfg
	$(INSTALL_BIN) ./files/zram-swap.init $(1)/etc/init.d/zram-swap
	$(INSTALL_BIN) ./files/90_wrt54gl_tuning $(1)/etc/uci-defaults/90_wrt54gl_tuning
	$(INSTALL_DATA) ./files/99-wrt54gl.conf $(1)/etc/sysctl.d/99-wrt54gl.conf
	$(INSTALL_DATA) ./files/85_zram_swap $(1)/lib/preinit/85_zram_swap
	$(INSTALL_DATA) ./files/86_wrt54gl_cfgab $(1)/lib/preinit/86_wrt54gl_cfgab
endef

define Package/wrt54gl-tuning/postinst
#!/bin/sh
[ -n "$${IPKG_INSTROOT}" ] || exit 0
# Prune dead LuCI views/icons for uninstalled Dumb-AP subsystems (dnsmasq,
# firewall/nftables/iptables/conntrack, DSA bridge-vlan, ip-full routes,
# block-mount, DSL, VPN/tunnel icons) and unused autoloaded crypto/LED modules
# to reclaim flash slack (enabling smaller SquashFS blocks) and +120 KiB RAM.
rm -f \
	"$${IPKG_INSTROOT}/www/luci-static/resources/view/network/dhcp.js" \
	"$${IPKG_INSTROOT}/www/luci-static/resources/view/network/dns.js" \
	"$${IPKG_INSTROOT}/www/luci-static/resources/view/network/switch-vlan.js" \
	"$${IPKG_INSTROOT}/www/luci-static/resources/view/network/switch-vlan.css" \
	"$${IPKG_INSTROOT}/www/luci-static/resources/view/status/connections.js" \
	"$${IPKG_INSTROOT}/www/luci-static/resources/svg/connections.svg" \
	"$${IPKG_INSTROOT}/www/luci-static/resources/view/status/routesj.js" \
	"$${IPKG_INSTROOT}/www/luci-static/resources/view/status/nftables.js" \
	"$${IPKG_INSTROOT}/www/luci-static/resources/view/status/iptables.js" \
	"$${IPKG_INSTROOT}/www/luci-static/resources/view/status/css/dsl.css" \
	"$${IPKG_INSTROOT}/www/luci-static/resources/view/system/mounts.js" \
	"$${IPKG_INSTROOT}/www/luci-static/resources/view/system/repokeys.js" \
	"$${IPKG_INSTROOT}/www/luci-static/resources/view/system/plugins.js" \
	"$${IPKG_INSTROOT}/www/luci-static/resources/view/system/crontab.js" \
	"$${IPKG_INSTROOT}/www/luci-static/resources/view/system/led-trigger/heartbeat.js" \
	"$${IPKG_INSTROOT}/www/luci-static/resources/view/status/include/40_dhcp.js" \
	"$${IPKG_INSTROOT}/www/luci-static/resources/view/status/include/50_dsl.js" \
	"$${IPKG_INSTROOT}/www/luci-static/resources/tools/dnsrecordhandlers.js" \
	"$${IPKG_INSTROOT}/www/luci-static/resources/icons/tunnel.svg" \
	"$${IPKG_INSTROOT}/www/luci-static/resources/icons/tunnel_disabled.svg" \
	"$${IPKG_INSTROOT}/www/luci-static/resources/icons/wireguard.svg" \
	"$${IPKG_INSTROOT}/www/luci-static/resources/icons/wireguard_disabled.svg" \
	"$${IPKG_INSTROOT}/www/luci-static/resources/icons/vrf.svg" \
	"$${IPKG_INSTROOT}/www/luci-static/resources/icons/vrf_disabled.svg" \
	"$${IPKG_INSTROOT}/www/luci-static/resources/icons/alias.svg" \
	"$${IPKG_INSTROOT}/www/luci-static/resources/icons/alias_disabled.svg" \
	"$${IPKG_INSTROOT}/www/luci-static/resources/icons/port_pse_up.svg" \
	"$${IPKG_INSTROOT}/www/luci-static/resources/icons/port_pse_down.svg" \
	"$${IPKG_INSTROOT}"/lib/modules/*/sha3_generic.ko \
	"$${IPKG_INSTROOT}"/lib/modules/*/sha512_generic.ko \
	"$${IPKG_INSTROOT}"/lib/modules/*/sha512.ko \
	"$${IPKG_INSTROOT}"/lib/modules/*/libsha512.ko \
	"$${IPKG_INSTROOT}"/lib/modules/*/drbg.ko \
	"$${IPKG_INSTROOT}"/lib/modules/*/jitterentropy_rng.ko \
	"$${IPKG_INSTROOT}"/lib/modules/*/hmac.ko \
	"$${IPKG_INSTROOT}"/lib/modules/*/geniv.ko \
	"$${IPKG_INSTROOT}"/lib/modules/*/seqiv.ko \
	"$${IPKG_INSTROOT}"/lib/modules/*/rng.ko \
	"$${IPKG_INSTROOT}/etc/modules.d/09-crypto-rng" \
	"$${IPKG_INSTROOT}/etc/modules.d/09-crypto-seqiv" \
	"$${IPKG_INSTROOT}/etc/modules.d/09-crypto-geniv" \
	"$${IPKG_INSTROOT}/etc/modules.d/09-crypto-hmac" \
	"$${IPKG_INSTROOT}/etc/modules.d/09-crypto-sha3" \
	"$${IPKG_INSTROOT}/etc/modules.d/09-crypto-sha512" \
	"$${IPKG_INSTROOT}/etc/modules.d/60-leds-gpio" \
	"$${IPKG_INSTROOT}/etc/modules-boot.d/60-leds-gpio" \
	"$${IPKG_INSTROOT}/etc/rc.d/S25packet_steering" \
	"$${IPKG_INSTROOT}/etc/init.d/packet_steering" \
	"$${IPKG_INSTROOT}/usr/libexec/network/packet-steering.uc" \
	"$${IPKG_INSTROOT}/lib/netifd/hostapd.sh" \
	"$${IPKG_INSTROOT}/usr/bin/udbg" \
	"$${IPKG_INSTROOT}/usr/sbin/iw" \
	"$${IPKG_INSTROOT}/etc/hotplug.d/ieee80211/11-ath12k-trigger" \
	"$${IPKG_INSTROOT}/lib/apk/db/installed" \
	"$${IPKG_INSTROOT}"/lib/apk/packages/*.list || true
[ -f "$${IPKG_INSTROOT}/usr/share/wifi_devices.json" ] && printf '{"pci":[],"compatible":{}}\n' > "$${IPKG_INSTROOT}/usr/share/wifi_devices.json" || true
# Hide dead System menu entries for removed apk/usign/crond/plugins views
if command -v python3 >/dev/null 2>&1 && [ -f "$${IPKG_INSTROOT}/usr/share/luci/menu.d/luci-mod-system.json" ]; then
	python3 -c 'import json,sys; p=sys.argv[1]; d=json.load(open(p)); [d.pop(k,None) for k in ("admin/system/admin/repokeys","admin/system/plugins","admin/system/crontab")]; json.dump(d,open(p,"w"),separators=(",",":"))' "$${IPKG_INSTROOT}/usr/share/luci/menu.d/luci-mod-system.json" || true
fi
[ -x "$${IPKG_INSTROOT}/usr/sbin/iw-mini" ] && ln -sf iw-mini "$${IPKG_INSTROOT}/usr/sbin/iw" || true
# Wire atomic A/B wrtcfg factory reset into /sbin/firstboot and rear RESET button
[ -x "$${IPKG_INSTROOT}/usr/sbin/wrtcfg-reset" ] && ln -sf /usr/sbin/wrtcfg-reset "$${IPKG_INSTROOT}/sbin/firstboot" || true
[ -f "$${IPKG_INSTROOT}/usr/share/wrt54gl/reset.button" ] && cp -f "$${IPKG_INSTROOT}/usr/share/wrt54gl/reset.button" "$${IPKG_INSTROOT}/etc/rc.button/reset" && chmod 0755 "$${IPKG_INSTROOT}/etc/rc.button/reset" || true
# Replace 150 KiB of bloated legacy Inkscape Tango icons with crisp flat SVGs (~8.5 KiB XZ saved)
ICONS="$${IPKG_INSTROOT}/www/luci-static/resources/icons"
if [ -d "$$ICONS" ]; then
	wsvg() { printf '%s\n' "$$2" > "$$ICONS/$$1"; }
	wsvg port_up.svg '<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#16a34a" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 9v4m3-4v4m4-4v4m3-4v4M9 17h6"/></svg>'
	wsvg port_down.svg '<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 9v4m3-4v4m4-4v4m3-4v4M9 17h6"/></svg>'
	ln -sf port_up.svg "$$ICONS/ethernet.svg"
	ln -sf port_down.svg "$$ICONS/ethernet_disabled.svg"
	wsvg bridge.svg '<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#2563eb" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="14" width="6" height="6" rx="1"/><rect x="16" y="14" width="6" height="6" rx="1"/><rect x="9" y="4" width="6" height="6" rx="1"/><path d="M5 14v-2h14v2M12 10v2"/></svg>'
	wsvg bridge_disabled.svg '<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="14" width="6" height="6" rx="1"/><rect x="16" y="14" width="6" height="6" rx="1"/><rect x="9" y="4" width="6" height="6" rx="1"/><path d="M5 14v-2h14v2M12 10v2"/></svg>'
	wsvg switch.svg '<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#2563eb" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="7" width="20" height="10" rx="2"/><path d="M6 12h.01M10 12h.01M14 12h.01M18 12h.01"/></svg>'
	wsvg switch_disabled.svg '<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="7" width="20" height="10" rx="2"/><path d="M6 12h.01M10 12h.01M14 12h.01M18 12h.01"/></svg>'
	ln -sf switch.svg "$$ICONS/vlan.svg"
	ln -sf switch_disabled.svg "$$ICONS/vlan_disabled.svg"
	wsvg wifi.svg '<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#2563eb" stroke-width="2" stroke-linecap="round"><path d="M5 12.5a10 10 0 0 1 14 0M8.5 16a5 5 0 0 1 7 0"/><circle cx="12" cy="19.5" r="1" fill="#2563eb"/></svg>'
	wsvg wifi_disabled.svg '<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" stroke-width="2" stroke-linecap="round"><path d="M5 12.5a10 10 0 0 1 14 0M8.5 16a5 5 0 0 1 7 0M3 3l18 18"/><circle cx="12" cy="19.5" r="1" fill="#94a3b8"/></svg>'
	wsvg signal-none.svg '<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" stroke-width="2" stroke-linecap="round"><path d="M4 18h2M9 18h2M14 18h2M19 18h2M4 4l16 16"/></svg>'
	wsvg signal-000-000.svg '<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" fill="#cbd5e1"><rect x="3" y="15" width="3" height="5" rx="1"/><rect x="8" y="12" width="3" height="8" rx="1"/><rect x="13" y="8" width="3" height="12" rx="1"/><rect x="18" y="4" width="3" height="16" rx="1"/></svg>'
	wsvg signal-000-025.svg '<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" fill="#cbd5e1"><rect x="3" y="15" width="3" height="5" rx="1" fill="#ef4444"/><rect x="8" y="12" width="3" height="8" rx="1"/><rect x="13" y="8" width="3" height="12" rx="1"/><rect x="18" y="4" width="3" height="16" rx="1"/></svg>'
	wsvg signal-025-050.svg '<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" fill="#cbd5e1"><rect x="3" y="15" width="3" height="5" rx="1" fill="#f59e0b"/><rect x="8" y="12" width="3" height="8" rx="1" fill="#f59e0b"/><rect x="13" y="8" width="3" height="12" rx="1"/><rect x="18" y="4" width="3" height="16" rx="1"/></svg>'
	wsvg signal-050-075.svg '<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" fill="#cbd5e1"><rect x="3" y="15" width="3" height="5" rx="1" fill="#22c55e"/><rect x="8" y="12" width="3" height="8" rx="1" fill="#22c55e"/><rect x="13" y="8" width="3" height="12" rx="1" fill="#22c55e"/><rect x="18" y="4" width="3" height="16" rx="1"/></svg>'
	wsvg signal-075-100.svg '<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" fill="#22c55e"><rect x="3" y="15" width="3" height="5" rx="1"/><rect x="8" y="12" width="3" height="8" rx="1"/><rect x="13" y="8" width="3" height="12" rx="1"/><rect x="18" y="4" width="3" height="16" rx="1"/></svg>'
fi
exit 0
endef

$(eval $(call BuildPackage,wrt54gl-tuning))
