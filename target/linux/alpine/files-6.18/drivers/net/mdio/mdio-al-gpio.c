// SPDX-License-Identifier: GPL-2.0-or-later
/*
 * Annapurna Labs bit-banged MDIO over GPIO driver (gpiod version)
 */

#include <linux/delay.h>
#include <linux/gpio/consumer.h>
#include <linux/init.h>
#include <linux/kernel.h>
#include <linux/mdio.h>
#include <linux/mii.h>
#include <linux/module.h>
#include <linux/of_mdio.h>
#include <linux/phy.h>
#include <linux/platform_device.h>

MODULE_DESCRIPTION("MDIO by GPIO");
MODULE_AUTHOR("Winder Sung <winder@annapurnalabs.com>");
MODULE_LICENSE("GPL");

#define ISIS_CHIP_ID		0x18
#define ISIS_CHIP_REG		0

#define MARVELL_CHIP_ID		0x1302

struct al_mdio_gpio_priv {
	struct gpio_desc *mdc;
	struct gpio_desc *mdio;
};

static void al_mdio_gpio_mdc_pulse(struct al_mdio_gpio_priv *priv)
{
	/* ~1 MHz clock pulse */
	udelay(1);
	gpiod_set_value(priv->mdc, 0);
	udelay(1);
	gpiod_set_value(priv->mdc, 1);
	udelay(1);
}

static void al_mdio_gpio_idle(struct al_mdio_gpio_priv *priv)
{
	gpiod_direction_output(priv->mdio, 1);
	al_mdio_gpio_mdc_pulse(priv);
}

static void al_mdio_gpio_preamble(struct al_mdio_gpio_priv *priv)
{
	int i;

	gpiod_direction_output(priv->mdio, 1);
	/* Transmit 32-bit preamble */
	for (i = 0; i < 32; i++)
		al_mdio_gpio_mdc_pulse(priv);

	/* Transmit Start of Frame '01' */
	gpiod_set_value(priv->mdio, 0);
	al_mdio_gpio_mdc_pulse(priv);
	gpiod_set_value(priv->mdio, 1);
	al_mdio_gpio_mdc_pulse(priv);
}

static unsigned int al_mdio_gpio_phy_reg_read(struct al_mdio_gpio_priv *priv,
					      u8 phy_addr, u8 phy_reg)
{
	int i;
	u16 phy_val = 0;

	al_mdio_gpio_preamble(priv);

	/* OP Code 10 (read) */
	gpiod_direction_output(priv->mdio, 1);
	al_mdio_gpio_mdc_pulse(priv);
	gpiod_set_value(priv->mdio, 0);
	al_mdio_gpio_mdc_pulse(priv);

	/* 5-bit PHY addr */
	for (i = 0; i < 5; i++) {
		gpiod_set_value(priv->mdio, (phy_addr & 0x10) ? 1 : 0);
		al_mdio_gpio_mdc_pulse(priv);
		phy_addr <<= 1;
	}

	/* 5-bit PHY reg */
	for (i = 0; i < 5; i++) {
		gpiod_set_value(priv->mdio, (phy_reg & 0x10) ? 1 : 0);
		al_mdio_gpio_mdc_pulse(priv);
		phy_reg <<= 1;
	}

	/* Turnaround Z */
	gpiod_set_value(priv->mdio, 1);
	al_mdio_gpio_mdc_pulse(priv);
	gpiod_direction_input(priv->mdio);

	/* Read 16-bit data */
	for (i = 0; i < 16; i++) {
		al_mdio_gpio_mdc_pulse(priv);
		if (gpiod_get_value(priv->mdio))
			phy_val |= 0x0001;
		if (i < 15)
			phy_val <<= 1;
	}

	al_mdio_gpio_idle(priv);
	gpiod_direction_output(priv->mdio, 1);

	return phy_val;
}

static int al_mdio_gpio_phy_reg_write(struct al_mdio_gpio_priv *priv,
				      u8 phy_addr, u8 phy_reg, u16 phy_val)
{
	int i;
	u16 mask = 0x8000;

	al_mdio_gpio_preamble(priv);

	/* OP Code 01 (write) */
	gpiod_direction_output(priv->mdio, 0);
	al_mdio_gpio_mdc_pulse(priv);
	gpiod_set_value(priv->mdio, 1);
	al_mdio_gpio_mdc_pulse(priv);

	/* 5-bit PHY addr */
	for (i = 0; i < 5; i++) {
		gpiod_set_value(priv->mdio, (phy_addr & 0x10) ? 1 : 0);
		al_mdio_gpio_mdc_pulse(priv);
		phy_addr <<= 1;
	}

	/* 5-bit PHY reg */
	for (i = 0; i < 5; i++) {
		gpiod_set_value(priv->mdio, (phy_reg & 0x10) ? 1 : 0);
		al_mdio_gpio_mdc_pulse(priv);
		phy_reg <<= 1;
	}

	/* Turnaround 10 */
	gpiod_set_value(priv->mdio, 1);
	al_mdio_gpio_mdc_pulse(priv);
	gpiod_set_value(priv->mdio, 0);
	al_mdio_gpio_mdc_pulse(priv);

	/* Write 16-bit data */
	for (i = 0; i < 16; i++) {
		gpiod_set_value(priv->mdio, (phy_val & mask) ? 1 : 0);
		al_mdio_gpio_mdc_pulse(priv);
		mask >>= 1;
	}

	al_mdio_gpio_idle(priv);

	return 0;
}

static int al_mdio_gpio_read(struct mii_bus *bus, int mii_id, int reg)
{
	return al_mdio_gpio_phy_reg_read(bus->priv, mii_id, reg);
}

static int al_mdio_gpio_write(struct mii_bus *bus, int mii_id, int reg, u16 val)
{
	return al_mdio_gpio_phy_reg_write(bus->priv, mii_id, reg, val);
}

static int al_mdio_gpio_probe(struct platform_device *pdev)
{
	struct device *dev = &pdev->dev;
	struct al_mdio_gpio_priv *priv;
	struct mii_bus *bus;
	u16 phy_val;
	int ret;

	priv = devm_kzalloc(dev, sizeof(*priv), GFP_KERNEL);
	if (!priv)
		return -ENOMEM;

	priv->mdc = devm_gpiod_get(dev, "mdc", GPIOD_OUT_HIGH);
	if (IS_ERR(priv->mdc))
		return dev_err_probe(dev, PTR_ERR(priv->mdc),
				     "failed to acquire mdc gpio\n");

	priv->mdio = devm_gpiod_get(dev, "mdio", GPIOD_OUT_LOW);
	if (IS_ERR(priv->mdio))
		return dev_err_probe(dev, PTR_ERR(priv->mdio),
				     "failed to acquire mdio gpio\n");

	al_mdio_gpio_phy_reg_write(priv, ISIS_CHIP_ID, ISIS_CHIP_REG, 0x0);
	phy_val = al_mdio_gpio_phy_reg_read(priv, 0x10, 0x0);
	if (phy_val != MARVELL_CHIP_ID) {
		dev_err(dev, "unexpected switch ID 0x%04x (expected 0x%04x)\n",
			phy_val, MARVELL_CHIP_ID);
		return -ENODEV;
	}

	bus = mdiobus_alloc();
	if (!bus)
		return -ENOMEM;

	bus->parent = dev;
	bus->priv = priv;
	bus->name = "mdio-al-gpio";
	snprintf(bus->id, MII_BUS_ID_SIZE, "%s-0", bus->name);
	bus->read = &al_mdio_gpio_read;
	bus->write = &al_mdio_gpio_write;

	ret = of_mdiobus_register(bus, dev->of_node);
	if (ret) {
		mdiobus_free(bus);
		return ret;
	}

	platform_set_drvdata(pdev, bus);

	return 0;
}

static void al_mdio_gpio_remove(struct platform_device *pdev)
{
	struct mii_bus *bus = platform_get_drvdata(pdev);

	mdiobus_unregister(bus);
	mdiobus_free(bus);
}

static const struct of_device_id al_mdio_gpio_of_match[] = {
	{ .compatible = "annapurna-labs,mdio-al-gpio", },
	{ /* sentinel */ }
};
MODULE_DEVICE_TABLE(of, al_mdio_gpio_of_match);

static struct platform_driver al_mdio_gpio_driver = {
	.probe = al_mdio_gpio_probe,
	.remove = al_mdio_gpio_remove,
	.driver = {
		.name = "mdio-al-gpio",
		.of_match_table = al_mdio_gpio_of_match,
	},
};

module_platform_driver(al_mdio_gpio_driver);
