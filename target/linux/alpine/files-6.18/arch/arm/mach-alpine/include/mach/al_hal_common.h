/* SPDX-License-Identifier: GPL-2.0-only OR BSD-2-Clause */
/* Copyright (C) 2013 Annapurna Labs Ltd. */

/**
 * @defgroup group_common HAL Common Layer
 * Includes all common header files used by HAL
 *  @{
 * @file   al_hal_common.h
 *
 */

#ifndef __AL_HAL_COMMON_H__
#define __AL_HAL_COMMON_H__

#include <mach/al_hal_plat_types.h>
#include <mach/al_hal_plat_services.h>
#include <mach/al_hal_types.h>
#include <mach/al_hal_reg_utils.h>

#define al_max_t(type, x, y) ({		\
	type __max1 = (x);			\
	type __max2 = (y);			\
	__max1 > __max2 ? __max1 : __max2; })

#define al_min_t(type, x, y) ({		\
	type __min1 = (x);			\
	type __min2 = (y);			\
	__min1 < __min2 ? __min1 : __min2; })

#define AL_ARR_SIZE(arr) (sizeof(arr) / sizeof((arr)[0]))

/** @} end of Common group */
#endif				/* __AL_HAL_COMMON_H__ */
