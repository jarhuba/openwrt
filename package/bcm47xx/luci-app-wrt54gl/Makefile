#
# Copyright (C) 2026 OpenWrt WRT54GL Contributors
#

include $(TOPDIR)/rules.mk

LUCI_TITLE:=Linksys WRT54GL Info, Live Logs & Web Console
LUCI_DESCRIPTION:=Ultra-lightweight LuCI JS/ucode hardware panel and zero-daemon web console for Linksys WRT54GL (BCM5352E, 4 MiB Flash / 16 MiB RAM) with iconic blue/black dual-antenna SVG visualization, RAM/ZRAM/Flash telemetry, BCM5325E 5-port switch status, b43 Wi-Fi status, Cisco SES/DMZ/WLAN LED controls, live logread/dmesg viewer, interactive shell console, and SVG favicon.
LUCI_DEPENDS:=+luci-base +rpcd-mod-ucode +ucode-mod-fs +ucode-mod-nl80211
PKG_VERSION:=1.0.0
PKG_RELEASE:=10
PKG_LICENSE:=GPL-3.0

ifneq ($(wildcard $(TOPDIR)/feeds/luci/luci.mk),)
include $(TOPDIR)/feeds/luci/luci.mk
endif

# call BuildPackage - OpenWrt buildroot signature
