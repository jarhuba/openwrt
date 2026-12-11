#
# Copyright (C) 2026 OpenWrt AX6000 Contributors
#

include $(TOPDIR)/rules.mk

LUCI_TITLE:=Xiaomi AX6000 Info (Hardware Overview & Quick Controls)
LUCI_DESCRIPTION:=Modern LuCI JS/ucode hardware overview for Xiaomi Mi AIoT Router AX6000 (RA72) featuring 3D SVG chassis visualization, 7 external blade antennas, 2.5G WAN + 3x 1G LAN ports, front & PHY LEDs, LED night mode, configurable physical Mesh/Reset & SVG buttons, browser favicon/Argon branding, passive SoC/Wi-Fi temperatures, and services.
LUCI_DEPENDS:=+luci-base +rpcd-mod-ucode +ucode-mod-fs +ucode-mod-nl80211 +ucode-mod-uci
PKG_VERSION:=1.2.0
PKG_RELEASE:=1
PKG_PO_VERSION:=$(PKG_VERSION)-r$(PKG_RELEASE)
PKG_LICENSE:=GPL-3.0

# Preserve modern CSS custom properties and @keyframes animations
LUCI_MINIFY_CSS:=0

define Package/luci-app-ax6000/conffiles
/etc/config/ax6000
endef

ifneq ($(wildcard $(TOPDIR)/feeds/luci/luci.mk),)
include $(TOPDIR)/feeds/luci/luci.mk
endif

# call BuildPackage - OpenWrt buildroot signature
