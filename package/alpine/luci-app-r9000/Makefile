#
# Copyright (C) 2026 OpenWrt R9000 Contributors
#

include $(TOPDIR)/rules.mk

LUCI_TITLE:=Netgear R9000 Configuration (Hardware, Fan Tuning & Wi-Fi Repair)
LUCI_DESCRIPTION:=Modern LuCI JS/ucode control panel for Netgear Nighthawk X10 R9000 featuring live hardware status (LEDs, LAN/WAN/SFP+, USB, fan RPM, temperatures), configurable physical & SVG buttons, Fan Tuning curve editor, and Wi-Fi antenna/RF diagnostics.
LUCI_DEPENDS:=+luci-base +alpine-fan-control +rpcd-mod-ucode +ucode-mod-fs +ucode-mod-nl80211 +ucode-mod-uci +swconfig
PKG_VERSION:=1.0.0
PKG_RELEASE:=7
PKG_PO_VERSION:=$(PKG_VERSION)-r$(PKG_RELEASE)
PKG_LICENSE:=GPL-3.0

# Preserve modern CSS custom properties and @keyframes animations
LUCI_MINIFY_CSS:=0

define Package/luci-app-r9000/conffiles
/etc/config/r9000
endef

ifneq ($(wildcard $(TOPDIR)/feeds/luci/luci.mk),)
include $(TOPDIR)/feeds/luci/luci.mk
endif

# call BuildPackage - OpenWrt buildroot signature
