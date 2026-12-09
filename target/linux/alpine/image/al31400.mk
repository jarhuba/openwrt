define Device/checkpoint_l-72
	DEVICE_VENDOR := Check Point
	DEVICE_MODEL := L-72
	DEVICE_DTS := alpine-checkpoint-l72
	KERNEL := kernel-bin | append-dtb | uImage none
	KERNEL_INITRAMFS := kernel-bin | append-dtb | uImage none
	KERNEL_LOADADDR := 0x8000
	KERNEL_NAME := zImage
	KERNEL_SIZE := 16384k
	BLOCKSIZE := 256k
	PAGESIZE := 4096
	DEVICE_PACKAGES := \
		kmod-gpio-pca953x \
		kmod-gpio-pcf857x \
		kmod-hwmon-nct7802 \
		kmod-i2c-designware-platform \
		kmod-phy-marvell \
		kmod-rtc-ds1307 \
		kmod-sfp \
		kmod-usb3 \
		kmod-usb-ledtrig-usbport \
		kmod-usb-storage \
		kmod-usb-xhci-pci-renesas
endef
TARGET_DEVICES += checkpoint_l-72

define Device/DniImage
	KERNEL_SUFFIX := -uImage
	KERNEL := kernel-bin | append-dtb | uImage none
	KERNEL_LOADADDR := 0x8000
	KERNEL_NAME := zImage
	KERNEL_SIZE := 32768k
	DEVICE_VENDOR := NETGEAR
	NETGEAR_BOARD_ID :=
	NETGEAR_HW_ID := 29765235+0+512+1024+4x4+4x4
	SOC := alpine
	UBINIZE_OPTS := -E 5
	BLOCKSIZE := 128k
	PAGESIZE := 2048
	NAND_SIZE := 512m
	IMAGES += factory.img dtb
	IMAGE/factory.img := append-string -e '\xff\xff\xff\xff' | append-kernel | \
		pad-offset $$$$(BLOCKSIZE) 64 | append-uImage-fakehdr filesystem | \
		pad-to $$$$(KERNEL_SIZE) | append-ubi | netgear-dni
	IMAGE/sysupgrade.bin := append-string -e '\xff\xff\xff\xff' | append-kernel | \
		pad-offset $$$$(BLOCKSIZE) 64 | append-uImage-fakehdr filesystem | \
		sysupgrade-tar kernel=$$$$@ | append-metadata
	IMAGE/dtb := install-dtb
	DEVICE_PACKAGES := \
		alpine-fan-control \
		ath10k-firmware-qca9984 \
		kmod-ath10k \
		kmod-crypto-hw-alpine \
		kmod-gpio-pca953x \
		kmod-i2c-designware-platform \
		kmod-mdio-al-gpio \
		kmod-usb3 \
		kmod-usb-ledtrig-usbport \
		kmod-usb-storage \
		kmod-wil6210 \
		swconfig \
		wpad-openssl
endef

define Device/netgear_r9000
	$(call Device/DniImage)
	DEVICE_MODEL := Nighthawk X10 R9000
	DEVICE_DTS := alpine-netgear-r9000
	NETGEAR_BOARD_ID := R9000
	SUPPORTED_DEVICES += r9000 netgear,r9000
endef
TARGET_DEVICES += netgear_r9000

define Device/netgear_xr700
	$(call Device/DniImage)
	DEVICE_MODEL := Nighthawk Pro Gaming XR700
	DEVICE_DTS := alpine-netgear-xr700
	NETGEAR_BOARD_ID := XR700
	SUPPORTED_DEVICES += xr700 r9000 netgear,xr700
endef
TARGET_DEVICES += netgear_xr700
