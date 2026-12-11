include $(TOPDIR)/rules.mk

PKG_NAME:=wrt54gl-tuning
PKG_VERSION:=1.0.0
PKG_RELEASE:=1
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
	$(INSTALL_DIR) $(1)/etc/init.d $(1)/etc/uci-defaults
	$(INSTALL_BIN) ./files/zram-swap.init $(1)/etc/init.d/zram-swap
	$(INSTALL_BIN) ./files/90_wrt54gl_tuning $(1)/etc/uci-defaults/90_wrt54gl_tuning
endef

$(eval $(call BuildPackage,wrt54gl-tuning))
