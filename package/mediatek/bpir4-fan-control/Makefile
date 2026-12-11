#
# Copyright (C) 2026 OpenWrt BPI-R4 Contributors
#

include $(TOPDIR)/rules.mk

PKG_NAME:=bpir4-fan-control
PKG_VERSION:=1.0.0
PKG_RELEASE:=1
PKG_LICENSE:=GPL-3.0

PKG_BUILD_DIR:=$(BUILD_DIR)/$(PKG_NAME)

include $(INCLUDE_DIR)/package.mk

define Package/bpir4-fan-control
  SECTION:=utils
  CATEGORY:=Utilities
  TITLE:=PWM fan control daemon for Banana Pi BPI-R4 (MT7988A + BE14)
  DEPENDS:=@TARGET_mediatek_filogic +kmod-hwmon-pwmfan
  PKGARCH:=all
endef

define Package/bpir4-fan-control/conffiles
/etc/config/bpir4-fan-control
endef

define Package/bpir4-fan-control/description
  Thermal PWM fan controller for Banana Pi BPI-R4 with smooth linear
  temperature-to-PWM interpolation, cool-down hysteresis, and optional
  multi-sensor tracking across MT7988A SoC, MT7996 Wi-Fi 7 radios, and NVMe.
endef

define Build/Prepare
endef

define Build/Configure
endef

define Build/Compile
endef

define Package/bpir4-fan-control/install
	$(INSTALL_DIR) $(1)/usr/bin
	$(INSTALL_BIN) ./files/bpir4-fan-controller $(1)/usr/bin/bpir4-fan-controller
	$(INSTALL_DIR) $(1)/etc/config
	$(INSTALL_CONF) ./files/bpir4-fan-control.config $(1)/etc/config/bpir4-fan-control
	$(INSTALL_DIR) $(1)/etc/init.d
	$(INSTALL_BIN) ./files/bpir4-fan-control.init $(1)/etc/init.d/bpir4-fan-control
	$(INSTALL_DIR) $(1)/etc/uci-defaults
	$(INSTALL_BIN) ./files/bpir4-fan-control.uci-defaults $(1)/etc/uci-defaults/99_bpir4-fan-control
endef

$(eval $(call BuildPackage,bpir4-fan-control))
