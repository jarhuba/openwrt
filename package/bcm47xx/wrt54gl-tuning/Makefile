include $(TOPDIR)/rules.mk

PKG_NAME:=wrt54gl-tuning
PKG_VERSION:=1.0.0
PKG_RELEASE:=8
PKG_LICENSE:=GPL-2.0-only

include $(INCLUDE_DIR)/package.mk

define Package/wrt54gl-tuning
  SECTION:=utils
  CATEGORY:=Base system
  TITLE:=Linksys WRT54GL 4/16 RAM/ZRAM & Dumb AP Tuning
  DEPENDS:=@TARGET_bcm47xx_legacy
endef

define Package/wrt54gl-tuning/description
  Ultra-lightweight ZRAM swap init (8 MiB LZO-RLE), low-memory VM sysctls,
  5-port BCM5325E Dumb AP switch layout, and IPv4-only uHTTPd tuning for
  stock Linksys WRT54GL (4 MiB Flash / 16 MiB RAM).
endef

define Build/Compile
endef

define Package/wrt54gl-tuning/install
	$(INSTALL_DIR) $(1)/etc/init.d $(1)/etc/uci-defaults $(1)/etc/sysctl.d $(1)/lib/preinit
	$(INSTALL_BIN) ./files/zram-swap.init $(1)/etc/init.d/zram-swap
	$(INSTALL_BIN) ./files/90_wrt54gl_tuning $(1)/etc/uci-defaults/90_wrt54gl_tuning
	$(INSTALL_DATA) ./files/99-wrt54gl.conf $(1)/etc/sysctl.d/99-wrt54gl.conf
	$(INSTALL_DATA) ./files/85_zram_swap $(1)/lib/preinit/85_zram_swap
endef

define Package/wrt54gl-tuning/postinst
#!/bin/sh
[ -n "$${IPKG_INSTROOT}" ] || exit 0
# Prune dead LuCI views/icons for uninstalled Dumb-AP subsystems (dnsmasq,
# firewall/nftables/iptables/conntrack, block-mount, DSL, VPN/tunnel icons)
# and unused autoloaded crypto/LED modules so 64 KiB SquashFS blocks fit
# with >= 320 KiB writable JFFS2 /overlay and +120 KiB extra kernel RAM.
rm -f \
	"$${IPKG_INSTROOT}/www/luci-static/resources/view/network/dhcp.js" \
	"$${IPKG_INSTROOT}/www/luci-static/resources/view/status/nftables.js" \
	"$${IPKG_INSTROOT}/www/luci-static/resources/view/status/iptables.js" \
	"$${IPKG_INSTROOT}/www/luci-static/resources/view/system/mounts.js" \
	"$${IPKG_INSTROOT}/www/luci-static/resources/view/system/repokeys.js.o" \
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
	"$${IPKG_INSTROOT}"/lib/modules/*/sha3_generic.ko \
	"$${IPKG_INSTROOT}"/lib/modules/*/sha512_generic.ko \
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
	"$${IPKG_INSTROOT}/etc/modules.d/09-crypto-cmac" \
	"$${IPKG_INSTROOT}/etc/modules.d/60-leds-gpio" \
	"$${IPKG_INSTROOT}/etc/modules-boot.d/60-leds-gpio" || true
# Deduplicate byte-identical Ethernet/port SVG icons
if [ -f "$${IPKG_INSTROOT}/www/luci-static/resources/icons/port_up.svg" ]; then
	ln -sf port_up.svg "$${IPKG_INSTROOT}/www/luci-static/resources/icons/ethernet.svg"
fi
if [ -f "$${IPKG_INSTROOT}/www/luci-static/resources/icons/port_down.svg" ]; then
	ln -sf port_down.svg "$${IPKG_INSTROOT}/www/luci-static/resources/icons/ethernet_disabled.svg"
fi
exit 0
endef

$(eval $(call BuildPackage,wrt54gl-tuning))
