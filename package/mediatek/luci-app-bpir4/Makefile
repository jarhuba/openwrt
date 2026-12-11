#
# Copyright (C) 2026 OpenWrt BPI-R4 Contributors
#

include $(TOPDIR)/rules.mk

LUCI_TITLE:=Banana Pi BPI-R4 Info & Fan Control
LUCI_DESCRIPTION:=Modern LuCI JS/ucode hardware dashboard and PWM fan controller for Banana Pi BPI-R4 (MT7988A + Wi-Fi 7 BE14) featuring metal-case SVG visualization, 6 antennas, 2x 10G SFP+ DDM/DOM diagnostics, 4x GbE ports, MT7996 tri-band/MLO/EEPROM telemetry, PWM fan thermal curve, NVMe/USB SMART & RS485 serial detection, LED night mode, and Argon branding.
LUCI_DEPENDS:=+luci-base +rpcd-mod-ucode +ucode-mod-fs +ucode-mod-nl80211 +ucode-mod-uci +bpir4-fan-control
PKG_VERSION:=1.0.0
PKG_RELEASE:=2
PKG_PO_VERSION:=$(PKG_VERSION)-r$(PKG_RELEASE)
PKG_LICENSE:=GPL-3.0

# Preserve modern CSS custom properties and @keyframes animations
LUCI_MINIFY_CSS:=0

define Package/luci-app-bpir4/conffiles
/etc/config/bpir4
endef

ifneq ($(wildcard $(TOPDIR)/feeds/luci/luci.mk),)
include $(TOPDIR)/feeds/luci/luci.mk
endif

# call BuildPackage - OpenWrt buildroot signature
