#
# Copyright (C) 2020-2026 Jerrykuku / OpenWrt WRT54GL Contributors
# Licensed under the Apache License 2.0
#

include $(TOPDIR)/rules.mk

LUCI_TITLE:=Argon Theme (WRT54GL Tiny)
LUCI_DESCRIPTION:=Ultra-lightweight Argon v3 LuCI theme tuned for 4 MiB Flash / 16 MiB RAM (system fonts, CSS gradient login backdrop, pruned plugin CSS, instant localStorage light/dark switcher, Linksys WRT54GL SVG branding).
LUCI_DEPENDS:=+luci-base
PKG_VERSION:=3.2.1
PKG_RELEASE:=4
PKG_LICENSE:=Apache-2.0 MIT

CONFIG_LUCI_CSSTIDY:=
CONFIG_LUCI_UTMIN:=
LUCI_MINIFY_UT:=0

ifneq ($(wildcard $(TOPDIR)/feeds/luci/luci.mk),)
include $(TOPDIR)/feeds/luci/luci.mk
endif

# call BuildPackage - OpenWrt buildroot signature
