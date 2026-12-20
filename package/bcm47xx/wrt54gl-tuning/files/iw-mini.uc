#!/usr/bin/ucode
'use strict';
import * as nl80211 from 'nl80211';

if (ARGV[0] == 'reg' && ARGV[1] == 'set' && ARGV[2]) {
	try {
		nl80211.request(nl80211.const.NL80211_CMD_REQ_SET_REG, 0, {
			alpha2: ARGV[2]
		});
	} catch (e) {}
}
exit(0);
