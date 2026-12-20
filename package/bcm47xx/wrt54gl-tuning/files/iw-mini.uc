#!/usr/bin/ucode
'use strict';
import * as nl80211 from 'nl80211';

const C = nl80211.const;

function parse_phy(s) {
	let m = match(s || '', /^phy([0-9]+)$/);
	return m ? +m[1] : null;
}

if (ARGV[0] == 'reg' && ARGV[1] == 'set' && ARGV[2]) {
	try {
		nl80211.request(C.NL80211_CMD_REQ_SET_REG, 0, { alpha2: ARGV[2] });
	} catch (e) {}
} else if (ARGV[0] == 'phy' && ARGV[2] == 'set') {
	let wiphy = parse_phy(ARGV[1]);
	if (wiphy != null) {
		let req = { wiphy };
		let sub = ARGV[3];
		if (sub == 'txpower') {
			let mode = ARGV[4];
			if (mode == 'auto') {
				req.wiphy_tx_power_setting = 0; // NL80211_TX_POWER_AUTOMATIC
			} else if (mode == 'limit' && ARGV[5] != null) {
				req.wiphy_tx_power_setting = 1; // NL80211_TX_POWER_LIMITED
				req.wiphy_tx_power_level = +ARGV[5];
			} else if (mode == 'fixed' && ARGV[5] != null) {
				req.wiphy_tx_power_setting = 2; // NL80211_TX_POWER_FIXED
				req.wiphy_tx_power_level = +ARGV[5];
			}
		} else if (sub == 'rts' && ARGV[4] != null) {
			req.wiphy_rts_threshold = (ARGV[4] == 'off') ? -1 : +ARGV[4];
		} else if (sub == 'frag' && ARGV[4] != null) {
			req.wiphy_frag_threshold = (ARGV[4] == 'off') ? -1 : +ARGV[4];
		} else if (sub == 'distance' && ARGV[4] != null) {
			let d = (ARGV[4] == 'auto') ? 0 : +ARGV[4];
			let cc = d > 0 ? int((d + 449) / 450) : 0;
			req.wiphy_coverage_class = cc > 31 ? 31 : cc;
		} else if (sub == 'antenna' && ARGV[4] != null) {
			let pa = (v) => (v == 'all') ? 0xffffffff : (match(v, /^0x/i) ? hex(v) : +v);
			let tx = pa(ARGV[4]);
			let rx = ARGV[5] != null ? pa(ARGV[5]) : tx;
			req.wiphy_antenna_tx = tx;
			req.wiphy_antenna_rx = rx;
		}
		if (length(keys(req)) > 1) {
			try {
				nl80211.request(C.NL80211_CMD_SET_WIPHY, 0, req);
			} catch (e) {}
		}
	}
} else if (ARGV[0] == 'dev' && !ARGV[1]) {
	const iftypes = [ '', 'IBSS', 'managed', 'AP', 'AP/VLAN', 'WDS', 'monitor', 'mesh point' ];
	try {
		let ifs = nl80211.request(C.NL80211_CMD_GET_INTERFACE, C.NLM_F_DUMP) || [];
		for (let w in ifs) {
			if (!w || !w.ifname) continue;
			let f = w.wiphy_freq || 0;
			let ch = (f >= 2412 && f <= 2472) ? ((f - 2407) / 5) : (f == 2484 ? 14 : 0);
			print(`phy#${w.wiphy ?? 0}\n\tInterface ${w.ifname}\n`);
			if (w.ifindex != null) print(`\t\tifindex ${w.ifindex}\n`);
			if (w.mac) print(`\t\taddr ${w.mac}\n`);
			if (w.ssid) print(`\t\tssid ${w.ssid}\n`);
			print(`\t\ttype ${iftypes[w.iftype] ?? w.iftype}\n`);
			if (ch > 0) print(`\t\tchannel ${ch} (${f} MHz)\n`);
			if (w.wiphy_tx_power_level != null)
				printf('\t\ttxpower %.2f dBm\n', w.wiphy_tx_power_level / 100.0);
		}
	} catch (e) {}
}
exit(0);
