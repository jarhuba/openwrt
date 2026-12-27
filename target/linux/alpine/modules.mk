# SPDX-License-Identifier: GPL-2.0-only

define KernelPackage/crypto-hw-alpine
  TITLE:=Annapurna Labs Alpine Crypto Engine driver
  DEPENDS:=@TARGET_alpine \
	+kmod-crypto-authenc +kmod-crypto-cbc +kmod-crypto-ctr +kmod-crypto-des \
	+kmod-crypto-ecb +kmod-crypto-hash +kmod-crypto-hmac +kmod-crypto-md5 \
	+kmod-crypto-sha1 +kmod-crypto-sha256 +kmod-crypto-sha512 +kmod-crypto-crc32c
  KCONFIG:= \
	CONFIG_CRYPTO_HW=y \
	CONFIG_CRYPTO_DEV_AL_CRYPTO \
	CONFIG_CRYPTO_DEV_AL_CRYPTO_STATS=y \
	CONFIG_SG_SPLIT=y
  FILES:=$(LINUX_DIR)/drivers/crypto/al/al_crypto.ko
  AUTOLOAD:=$(call AutoLoad,90,al_crypto)
  $(call AddDepends/crypto)
endef

define KernelPackage/crypto-hw-alpine/description
  Hardware cryptographic acceleration engine (al_crypto) for Annapurna Labs
  Alpine SoCs (AL314 / AL514, e.g. Netgear Nighthawk X10 R9000).
  Supports AES (ECB/CBC/CTR), 3DES, MD5/SHA1/SHA256/SHA512 HMAC, AEAD
  authenc, and hardware CRC32C offload via PCIe SSM UDMA.
endef

$(eval $(call KernelPackage,crypto-hw-alpine))
