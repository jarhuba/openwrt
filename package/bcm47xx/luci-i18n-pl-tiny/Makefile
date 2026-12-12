include $(TOPDIR)/rules.mk

PKG_NAME:=luci-i18n-pl-tiny
PKG_VERSION:=24.10
PKG_RELEASE:=1
PKG_LICENSE:=Apache-2.0
PKG_BUILD_DEPENDS:=luci-base/host

include $(INCLUDE_DIR)/package.mk

define Package/luci-i18n-pl-tiny
  SECTION:=luci
  CATEGORY:=LuCI
  SUBMENU:=6. Translations
  TITLE:=Trimmed Polish (PL) translation for WRT54GL LuCI + Argon + App
  DEPENDS:=+luci-base +luci-app-wrt54gl
  PKGARCH:=all
endef

define Package/luci-i18n-pl-tiny/description
  Flash-optimized Polish (pl) translation catalog for Linksys WRT54GL 4/16
  builds: filters luci-base base.po strictly to strings used by the installed
  LuCI modules (base, status, network, system, argon) and bundles the full
  luci-app-wrt54gl Polish catalog, saving ~25 KiB XZ vs stock luci-i18n-base-pl.
endef

define Build/Compile
	mkdir -p $(PKG_BUILD_DIR)
	python3 ./files/filter_po.py \
		"$(TOPDIR)" \
		"$(TOPDIR)/feeds/luci/modules/luci-base/po/pl/base.po" \
		"$(PKG_BUILD_DIR)/base.pl.po"
	$(STAGING_DIR_HOSTPKG)/bin/po2lmo \
		"$(PKG_BUILD_DIR)/base.pl.po" \
		"$(PKG_BUILD_DIR)/base.pl.lmo"
	$(STAGING_DIR_HOSTPKG)/bin/po2lmo \
		"$(TOPDIR)/package/bcm47xx/luci-app-wrt54gl/po/pl/wrt54gl.po" \
		"$(PKG_BUILD_DIR)/wrt54gl.pl.lmo"
endef

define Package/luci-i18n-pl-tiny/install
	$(INSTALL_DIR) $(1)/usr/lib/lua/luci/i18n $(1)/etc/uci-defaults
	$(INSTALL_DATA) $(PKG_BUILD_DIR)/base.pl.lmo $(1)/usr/lib/lua/luci/i18n/base.pl.lmo
	$(INSTALL_DATA) $(PKG_BUILD_DIR)/wrt54gl.pl.lmo $(1)/usr/lib/lua/luci/i18n/wrt54gl.pl.lmo
	$(INSTALL_BIN) ./files/40_luci-i18n-pl-tiny $(1)/etc/uci-defaults/40_luci-i18n-pl-tiny
endef

$(eval $(call BuildPackage,luci-i18n-pl-tiny))
