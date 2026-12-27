'use strict';
'require dom';
'require form';
'require poll';
'require uci';
'require ui';
'require view';
'require r9000.common as r9000';

var STBC_BF_OPTS = [ 'tx_stbc', 'tx_stbc_2by1', 'su_beamformer', 'mu_beamformer' ];

var ALL_MASK_OPTIONS = [
	{ v: 'all', label: function() { return _('4\u00d74 \u2014 All antennas (Default, 0xf)'); } },
	{ v: '0xe', label: function() { return _('3\u00d73 \u2014 Antennas 2, 3, 4 (0xe, disables ANT 1)'); } },
	{ v: '0xd', label: function() { return _('3\u00d73 \u2014 Antennas 1, 3, 4 (0xd, disables ANT 2)'); } },
	{ v: '0xb', label: function() { return _('3\u00d73 \u2014 Antennas 1, 2, 4 (0xb, disables ANT 3)'); } },
	{ v: '0x7', label: function() { return _('3\u00d73 \u2014 Antennas 1, 2, 3 (0x7, disables ANT 4)'); } },
	{ v: '0xc', label: function() { return _('2\u00d72 \u2014 Antennas 3, 4 (0xc, disables ANT 1\u20132)'); } },
	{ v: '0xa', label: function() { return _('2\u00d72 \u2014 Antennas 2, 4 (0xa, disables ANT 1, 3)'); } },
	{ v: '0x9', label: function() { return _('2\u00d72 \u2014 Antennas 1, 4 (0x9, disables ANT 2\u20133)'); } },
	{ v: '0x6', label: function() { return _('2\u00d72 \u2014 Antennas 2, 3 (0x6, disables ANT 1, 4)'); } },
	{ v: '0x5', label: function() { return _('2\u00d72 \u2014 Antennas 1, 3 (0x5, disables ANT 2, 4)'); } },
	{ v: '0x3', label: function() { return _('2\u00d72 \u2014 Antennas 1, 2 (0x3, disables ANT 3\u20134)'); } },
	{ v: '0x8', label: function() { return _('1\u00d71 \u2014 Antenna 4 only (0x8, disables ANT 1\u20133)'); } },
	{ v: '0x4', label: function() { return _('1\u00d71 \u2014 Antenna 3 only (0x4, disables ANT 1\u20132, 4)'); } },
	{ v: '0x2', label: function() { return _('1\u00d71 \u2014 Antenna 2 only (0x2, disables ANT 1, 3\u20134)'); } },
	{ v: '0x1', label: function() { return _('1\u00d71 \u2014 Antenna 1 only (0x1, disables ANT 2\u20134)'); } }
];

function mapChainSignalsToAnts(liveMask, chainSignals) {
	var out = {};
	if (!chainSignals || !chainSignals.length)
		return out;
	var ants = r9000.maskToAntList(liveMask);
	if (ants.length !== chainSignals.length) {
		if (chainSignals.length === 4)
			ants = [ 1, 2, 3, 4 ];
		else
			return out;
	}
	for (var i = 0; i < ants.length; i++)
		out[ants[i]] = chainSignals[i];
	return out;
}

function findWeakChainInfo(liveMask, chainSignals) {
	var byAnt = mapChainSignalsToAnts(liveMask, chainSignals);
	var keys = Object.keys(byAnt);
	if (keys.length < 2)
		return null;
	var maxVal = -999, minVal = 999, minAnt = null;
	for (var i = 0; i < keys.length; i++) {
		var ant = parseInt(keys[i], 10);
		var val = byAnt[ant];
		if (val > maxVal) maxVal = val;
		if (val < minVal) { minVal = val; minAnt = ant; }
	}
	var spread = maxVal - minVal;
	if (spread < 18 || minAnt == null)
		return null;
	return { ant: minAnt, chain: minAnt - 1, minVal: minVal, maxVal: maxVal, spread: spread, byAnt: byAnt };
}

function renderAntennaPickerSVG(activeMask, isDisabled, liveMask, chainSignals, onToggleAnt) {
	var S = r9000.S;
	var uid = 'r9kw-' + Math.random().toString(36).slice(2, 7);
	var mask = r9000.normalizeMask(activeMask);
	var activeChains = r9000.maskToChains(mask);
	var sigByAnt = mapChainSignalsToAnts(liveMask, chainSignals);
	var weakInfo = findWeakChainInfo(liveMask, chainSignals);
	var nodes = [
		S('defs', {}, [
			S('pattern', { id: uid + '-mesh', width: 4.5, height: 4.5, patternUnits: 'userSpaceOnUse' }, [
				S('rect', { width: 4.5, height: 4.5, fill: '#0b0f18' }),
				S('circle', { cx: 1.2, cy: 1.2, r: 0.75, fill: '#020408' }),
				S('circle', { cx: 3.4, cy: 3.4, r: 0.75, fill: '#020408' })
			]),
			S('linearGradient', { id: uid + '-top', x1: '50%', y1: '0%', x2: '50%', y2: '100%' }, [
				S('stop', { offset: '0%', 'stop-color': '#374151' }),
				S('stop', { offset: '100%', 'stop-color': '#141b27' })
			]),
			S('linearGradient', { id: uid + '-front', x1: '50%', y1: '0%', x2: '50%', y2: '100%' }, [
				S('stop', { offset: '0%', 'stop-color': '#334155' }),
				S('stop', { offset: '100%', 'stop-color': '#0d131f' })
			]),
			S('radialGradient', { id: uid + '-glow', cx: '50%', cy: '50%', r: '50%' }, [
				S('stop', { offset: '0%', 'stop-color': '#38bdf8', 'stop-opacity': '0.65' }),
				S('stop', { offset: '100%', 'stop-color': '#0ea5e9', 'stop-opacity': '0' })
			]),
			S('radialGradient', { id: uid + '-warn-glow', cx: '50%', cy: '50%', r: '50%' }, [
				S('stop', { offset: '0%', 'stop-color': '#f59e0b', 'stop-opacity': '0.7' }),
				S('stop', { offset: '100%', 'stop-color': '#ef4444', 'stop-opacity': '0' })
			])
		])
	];

	var ants = [
		{
			idx: 1,
			body: '66,138 79,134 61,32 48,35',
			led: [ 52, 39, 60, 88 ],
			cap: [ 49, 34, 60, 32 ],
			gx: 56, gy: 58,
			lx: 54, ly: 17
		},
		{
			idx: 2,
			body: '146,106 160,104 146,20 132,22',
			led: [ 135, 26, 143, 74 ],
			cap: [ 133, 21, 145, 19 ],
			gx: 139, gy: 46,
			lx: 138, ly: 7
		},
		{
			idx: 3,
			body: '294,106 280,104 294,20 308,22',
			led: [ 305, 26, 297, 74 ],
			cap: [ 307, 21, 295, 19 ],
			gx: 301, gy: 46,
			lx: 302, ly: 7
		},
		{
			idx: 4,
			body: '374,138 361,134 379,32 392,35',
			led: [ 388, 39, 380, 88 ],
			cap: [ 391, 34, 380, 32 ],
			gx: 384, gy: 58,
			lx: 386, ly: 17
		}
	];

	for (var i = 0; i < ants.length; i++) {
		(function(a) {
			var bit = 1 << (a.idx - 1);
			var on = (!isDisabled && !!(mask & bit));
			var rssi = sigByAnt[a.idx];
			var isWeak = (on && weakInfo && weakInfo.ant === a.idx);
			var ledCol = isWeak ? '#f59e0b' : (on ? '#38bdf8' : '#1e293b');
			var capCol = isWeak ? '#fcd34d' : (on ? '#7dd3fc' : '#334155');
			var pillFill = isWeak ? 'rgba(245,158,11,0.22)' : (on ? 'rgba(14,165,233,0.18)' : 'rgba(15,23,42,0.82)');
			var pillStroke = isWeak ? 'rgba(245,158,11,0.75)' : (on ? 'rgba(56,189,248,0.58)' : '#334155');
			var pillText = isWeak ? '#fcd34d' : (on ? '#7dd3fc' : '#64748b');
			var tip = _('Antenna %d (Chain %d): %s').format(a.idx, a.idx - 1, on ? _('ON') : _('OFF')) +
				(rssi != null ? (' · ' + rssi + ' dBm') : '') +
				' \u2014 ' + _('Click to toggle this antenna');
			var gKids = [
				S('title', {}, tip),
				S('polygon', {
					points: a.body,
					fill: on ? '#263244' : '#111722',
					stroke: isWeak ? '#f59e0b' : (on ? '#64748b' : '#263042'),
					'stroke-width': 1
				})
			];
			if (on) {
				gKids.push(S('ellipse', { cx: a.gx, cy: a.gy, rx: 11, ry: 28, fill: 'url(#' + uid + (isWeak ? '-warn-glow)' : '-glow)') }));
			}
			// Segmented blue/amber LED dots on antenna edge
			for (var s = 0; s < 6; s++) {
				var t0 = s / 6, t1 = (s + 0.58) / 6;
				gKids.push(S('line', {
					x1: (a.led[0] + (a.led[2] - a.led[0]) * t0).toFixed(1),
					y1: (a.led[1] + (a.led[3] - a.led[1]) * t0).toFixed(1),
					x2: (a.led[0] + (a.led[2] - a.led[0]) * t1).toFixed(1),
					y2: (a.led[1] + (a.led[3] - a.led[1]) * t1).toFixed(1),
					stroke: ledCol,
					'stroke-width': 2.2,
					'stroke-linecap': 'round'
				}));
			}
			gKids.push(S('line', {
				x1: a.cap[0], y1: a.cap[1], x2: a.cap[2], y2: a.cap[3],
				stroke: capCol, 'stroke-width': 1.8, 'stroke-linecap': 'round'
			}));
			gKids.push(S('rect', {
				x: a.lx - 21, y: a.ly - 7, width: 42, height: 14, rx: 7,
				fill: pillFill,
				stroke: pillStroke,
				'stroke-width': 0.9
			}));
			gKids.push(S('text', {
				x: a.lx, y: a.ly + 2.8,
				'text-anchor': 'middle',
				fill: pillText,
				'font-size': 7.5,
				'font-weight': '700'
			}, rssi != null ? ('A' + a.idx + ' ' + rssi) : ('ANT ' + a.idx)));

			var g = S('g', { 'class': 'r9000-ant-click' }, gKids);
			g.addEventListener('click', function() {
				onToggleAnt(a.idx);
			});
			nodes.push(g);
		})(ants[i]);
	}

	// Real Nighthawk X10 wide "X" silhouette
	nodes.push(S('ellipse', { cx: 220, cy: 192, rx: 165, ry: 7, fill: 'rgba(2,6,23,0.65)' }));
	nodes.push(S('path', {
		d: 'M 92 104 Q 220 93 348 104 L 382 182 Q 384 188 376 188 Q 220 181 64 188 Q 56 188 58 182 Z',
		fill: '#0b1019', stroke: '#475569', 'stroke-width': 1.3
	}));
	nodes.push(S('polygon', { points: '92,104 216,134 60,183', fill: 'url(#' + uid + '-mesh)' }));
	nodes.push(S('polygon', { points: '348,104 224,134 380,183', fill: 'url(#' + uid + '-mesh)' }));
	nodes.push(S('path', {
		d: 'M 92 104 Q 220 93 348 104 L 220 134 Z',
		fill: 'url(#' + uid + '-top)', stroke: 'rgba(148,163,184,0.3)', 'stroke-width': 0.9
	}));
	nodes.push(S('path', {
		d: 'M 220 134 L 380 184 Q 220 179 60 184 Z',
		fill: 'url(#' + uid + '-front)', stroke: 'rgba(148,163,184,0.34)', 'stroke-width': 0.9
	}));

	// Slim white front LED bar matching active antenna bits (A1..A4)
	for (var k = 0; k < 4; k++) {
		var lit = (!isDisabled && !!(mask & (1 << k)));
		nodes.push(S('rect', {
			x: 173 + k * 26, y: 171, width: 16, height: 3, rx: 1.5,
			fill: lit ? '#ffffff' : '#1e293b'
		}));
	}

	// Center MIMO mode + hex bitmask badge over X junction
	nodes.push(S('circle', {
		cx: 220, cy: 136, r: 23,
		fill: '#070b13',
		stroke: isDisabled ? '#991b1b' : (mask === 15 ? '#38bdf8' : '#f59e0b'),
		'stroke-width': 2
	}));
	nodes.push(S('text', {
		x: 220, y: isDisabled ? 141 : 136,
		'text-anchor': 'middle',
		fill: isDisabled ? '#f87171' : '#7dd3fc',
		'font-size': 12.5,
		'font-weight': '800'
	}, isDisabled ? 'OFF' : (activeChains + '\u00d7' + activeChains)));
	if (!isDisabled) {
		nodes.push(S('text', {
			x: 220, y: 148,
			'text-anchor': 'middle',
			fill: mask === 15 ? '#94a3b8' : '#fcd34d',
			'font-size': 8.2,
			'font-weight': '700'
		}, '0x' + mask.toString(16)));
	}

	return S('svg', {
		viewBox: '0 -4 440 206',
		'class': 'r9000-ant-svg',
		role: 'img',
		'aria-label': 'Netgear Nighthawk X10 R9000 Antenna Chain Selector'
	}, nodes);
}
function classifyRadioHealth(r) {
	if (r.disabled) {
		return {
			cls: 'r9000-badge-muted',
			label: _('Disabled'),
			alertCls: null,
			alertMsg: null
		};
	}

	if (r.band === '60g' && !r.up && !r.has_enabled_iface) {
		return {
			cls: 'r9000-badge-muted',
			label: _('Disabled'),
			alertCls: null,
			alertMsg: null
		};
	}

	if (r.dfs_cac_active || r.hostapd_status === 'DFS') {
		var left = r.dfs_cac_left || 0;
		return {
			cls: 'r9000-badge-info',
			label: left > 0 ? _('DFS CAC (%ds)').format(left) : _('DFS CAC'),
			alertCls: 'r9000-alert-info',
			alertMsg: _('Channel %s is performing a mandatory 60-second DFS radar availability check (CAC). Clients will be able to connect automatically once the countdown finishes.').format(r.channel || r.channel_cfg || '-')
		};
	}

	if (!r.up) {
		return {
			cls: 'r9000-badge-warn',
			label: _('Down / Inactive'),
			alertCls: null,
			alertMsg: null
		};
	}

	var mpduTotal = (r.rx_mpdu_ok != null && r.rx_mpdu_err != null) ? (r.rx_mpdu_ok + r.rx_mpdu_err) : 0;
	var highRxMpdu = (mpduTotal >= 500 && r.rx_mpdu_err_pct != null && r.rx_mpdu_err_pct >= 25);
	var lowNoise = (r.noise != null && r.noise < -106);

	if (lowNoise || highRxMpdu) {
		var reason = lowNoise && highRxMpdu
			? _('Abnormally low noise floor (%d dBm) and high RX MPDU error rate (%s%%) detected.').format(r.noise, r.rx_mpdu_err_pct)
			: (highRxMpdu
				? _('High RX MPDU error rate (%s%%) detected in ath10k firmware counters.').format(r.rx_mpdu_err_pct)
				: _('Abnormally low noise floor (%d dBm) detected.').format(r.noise));

		return {
			cls: 'r9000-badge-err',
			label: _('RF / LNA Fault Suspected'),
			alertCls: 'r9000-alert-err',
			alertMsg: reason + ' ' + _('On Netgear R9000 this typically indicates a failed active-antenna LNA or RF power rail (e.g. R122/R123). Click individual antennas above to isolate a bad chain, or disable this radio if all 4 chains are attenuated.')
		};
	}

	var weakChain = findWeakChainInfo(r.tx_ant || r.txantenna_cfg || 0xf, r.chain_signal);
	if (weakChain) {
		var skipMask = r9000.normalizeMask(r.tx_ant || r.txantenna_cfg || 0xf) & ~(1 << weakChain.chain);
		return {
			cls: 'r9000-badge-warn',
			label: _('Weak Antenna (A%d)').format(weakChain.ant),
			alertCls: 'r9000-alert-warn',
			alertMsg: _('Antenna %d (Chain %d) is %d dB weaker than the strongest active chain (%d dBm vs %d dBm). Click ANT %d above to mask it out (0x%s) and reduce TX retries.').format(
				weakChain.ant, weakChain.chain, weakChain.spread, weakChain.minVal, weakChain.maxVal, weakChain.ant, skipMask.toString(16))
		};
	}

	var failRate = (r.tx_packets > 100) ? (r.tx_failed / r.tx_packets) : 0;
	var retryRate = (r.tx_packets > 100) ? (r.tx_retries / r.tx_packets) : 0;
	if (failRate > 0.1 || retryRate > 0.35) {
		return {
			cls: 'r9000-badge-warn',
			label: _('High TX Errors'),
			alertCls: 'r9000-alert-warn',
			alertMsg: _('Elevated TX retries/failures detected. Stepping down to 3\u00d73 or 2\u00d72 antennas, lowering TX power, or narrowing channel width (HT20 / VHT40) may stabilize a degraded RF chain.')
		};
	}

	return {
		cls: 'r9000-badge-ok',
		label: _('Healthy'),
		alertCls: null,
		alertMsg: null
	};
}

function diagRow(k, v, cls) {
	return E('div', { 'class': 'r9000-diag-row' }, [
		E('span', { 'class': 'r9000-diag-k' }, k),
		E('span', { 'class': 'r9000-diag-v' + (cls ? (' ' + cls) : '') }, v)
	]);
}

function triggerWidgetChange(uiEl) {
	if (!uiEl)
		return;
	var node = uiEl.node;
	if (!node)
		return;
	var target = node.querySelector('select, input') || node;
	try {
		target.dispatchEvent(new Event('change', { bubbles: true }));
	} catch (e) {}
}

return view.extend({
	load: function() {
		r9000.loadCSS();
		return Promise.all([
			r9000.fetchAll(),
			uci.load('wireless')
		]).then(function(res) {
			return res[0];
		});
	},

	render: function(initial) {
		var m, s, o, radioSection;
		var latestStatus = initial.status || {};
		var wigigBusy = false;
		var wdBusy = false;
		var hwLedBusy = false;
		var artBusy = false;
		var cardsHost = E('div', { 'class': 'r9000-radio-grid', 'id': 'r9000-wifi-cards' });
		var hwHost = E('div', { 'id': 'r9000-hw-controls' });

		function getFormMask(uciName, fallbackMask) {
			if (radioSection) {
				var el = radioSection.getUIElement(uciName, 'txantenna');
				if (el) {
					var val = el.getValue();
					if (val === 'all' || val === '' || val == null)
						return 15;
					return r9000.normalizeMask(val);
				}
			}
			var v = uci.get('wireless', uciName, 'txantenna');
			if (v == null || v === '' || v === 'all')
				return r9000.normalizeMask(fallbackMask);
			return r9000.normalizeMask(v);
		}

		function isFormDisabled(uciName, fallbackDisabled) {
			if (radioSection) {
				var el = radioSection.getUIElement(uciName, 'disabled');
				if (el)
					return el.getValue() === '1' || el.getValue() === true;
			}
			var v = uci.get('wireless', uciName, 'disabled');
			return (v != null) ? (v === '1') : !!fallbackDisabled;
		}

		function setRadioMask(uciName, mask) {
			if (!radioSection)
				return;
			var mval = r9000.normalizeMask(mask);
			var uciVal = (mval === 15) ? 'all' : ('0x' + mval.toString(16));
			var txEl = radioSection.getUIElement(uciName, 'txantenna');
			var rxEl = radioSection.getUIElement(uciName, 'rxantenna');
			if (txEl) {
				txEl.setValue(uciVal);
				triggerWidgetChange(txEl);
			}
			if (rxEl) {
				rxEl.setValue(uciVal);
				triggerWidgetChange(rxEl);
			}
			renderCards();
		}

		function toggleRadioAnt(uciName, antIdx, fallbackMask) {
			var cur = getFormMask(uciName, fallbackMask);
			var bit = 1 << (antIdx - 1);
			var next = cur ^ bit;
			if (next === 0)
				return; // Keep at least one active antenna (use Disable radio to turn off completely)
			setRadioMask(uciName, next);
		}

		function renderCards() {
			var radios = latestStatus.radios || [];
			var cards = [];

			for (var i = 0; i < radios.length; i++) {
				(function(r) {
					var isQca = (r.band === '2g' || r.band === '5g');
					var is60g = (r.band === '60g');
					var health = classifyRadioHealth(r);
					var curMask = getFormMask(r.uci_name, r.tx_ant || r.txantenna_cfg);
					var liveMask = r9000.normalizeMask(r.tx_ant || r.txantenna_cfg || 0xf);
					var curDisabled = isFormDisabled(r.uci_name, r.disabled);

					var chainRssi = '-';
					if (r.chain_signal && r.chain_signal.length) {
						chainRssi = r.chain_signal.map(function(v) { return v + ' dBm'; }).join(' / ');
					}

					var mpduText = '-';
					var mpduCls = '';
					if (r.rx_mpdu_ok != null && r.rx_mpdu_err != null) {
						var tot = r.rx_mpdu_ok + r.rx_mpdu_err;
						mpduText = (r.rx_mpdu_err_pct != null ? r.rx_mpdu_err_pct.toFixed(1) + '%' : '0.0%') +
							' (' + r.rx_mpdu_err + ' / ' + tot + ')';
						if (tot >= 500 && r.rx_mpdu_err_pct >= 25)
							mpduCls = 'r9000-diag-err';
						else if (tot >= 100 && r.rx_mpdu_err_pct >= 10)
							mpduCls = 'r9000-diag-warn';
						else if (tot > 0)
							mpduCls = 'r9000-diag-ok';
					}

					var cardChildren = [
						E('div', { 'class': 'r9000-radio-head' }, [
							E('div', { 'class': 'r9000-radio-title' },
								r9000.bandTitle(r.band) + ' (' + r.uci_name + (r.phy ? ' / ' + r.phy : '') + ')'),
							E('span', { 'class': 'r9000-badge ' + health.cls }, health.label)
						])
					];

					if (is60g) {
						var enabled60 = (!r.disabled && (r.up || r.has_enabled_iface));
						var wd = latestStatus.wigig_watchdog || { enabled: true, running: false };
						var wdEnabled = (wd.enabled !== false);
						cardChildren.push(E('div', { 'class': 'r9000-wigig-bar' }, [
							E('span', { 'class': 'r9000-metric-sub' },
								_('802.11ad 60 GHz WiGig (32-element phased array, short-range line-of-sight).')),
							E('div', { 'class': 'r9000-hw-controls' }, [
								E('button', {
									'type': 'button',
									'class': 'btn cbi-button ' + (enabled60 ? 'cbi-button-reset' : 'cbi-button-apply'),
									'disabled': wigigBusy ? 'disabled' : null,
									'click': function() {
										if (wigigBusy)
											return;
										wigigBusy = true;
										renderCards();
										r9000.triggerButton('', 'wifi_60g').then(function() {
											return r9000.fetchAll();
										}).then(function(data) {
											wigigBusy = false;
											latestStatus = data.status || {};
											renderCards();
										}).catch(function() {
											wigigBusy = false;
											renderCards();
										});
									}
								}, wigigBusy
									? _('Switching…')
									: (enabled60 ? _('Disable 60 GHz WiGig') : _('Enable 60 GHz WiGig'))),
								E('button', {
									'type': 'button',
									'class': 'btn cbi-button',
									'disabled': wdBusy ? 'disabled' : null,
									'title': _('Monitors wil6210 WMI/firmware errors and auto-recovers 60 GHz only while 60 GHz is enabled.'),
									'click': function() {
										if (wdBusy)
											return;
										wdBusy = true;
										renderCards();
										r9000.setWigigWatchdog(!wdEnabled).then(function() {
											return r9000.fetchAll();
										}).then(function(data) {
											wdBusy = false;
											latestStatus = data.status || {};
											renderCards();
										}).catch(function() {
											wdBusy = false;
											renderCards();
										});
									}
								}, wdBusy
									? _('Saving…')
									: (_('Watchdog') + ': ' + (wdEnabled ? _('ON') : _('OFF'))))
							])
						]));
					}

					if (isQca) {
						var antToggleButtons = [];
						for (var ai = 1; ai <= 4; ai++) {
							(function(antIdx) {
								var bit = 1 << (antIdx - 1);
								var on = (!curDisabled && !!(curMask & bit));
								var onlyOne = (r9000.maskToChains(curMask) === 1 && on);
								antToggleButtons.push(E('button', {
									'type': 'button',
									'class': 'r9000-ant-btn' + (on ? ' r9000-ant-btn-active' : ' r9000-ant-btn-off'),
									'disabled': (curDisabled || onlyOne) ? 'disabled' : null,
									'title': onlyOne
										? _('At least one antenna must remain enabled (use Disable radio to turn off completely)')
										: _('Click to toggle Antenna %d (Chain %d)').format(antIdx, antIdx - 1),
									'click': function() { toggleRadioAnt(r.uci_name, antIdx, liveMask); }
								}, 'A' + antIdx + (on ? ' \u2713' : ' \u2715')));
							})(ai);
						}

						var presetButtons = [];
						if (curMask !== 15 && !curDisabled) {
							presetButtons.push(E('button', {
								'type': 'button',
								'class': 'r9000-ant-btn r9000-ant-btn-restore',
								'title': _('Re-enable all 4 antennas (e.g. after hardware/antenna repair)'),
								'click': function() { setRadioMask(r.uci_name, 15); }
							}, '\u21ba ' + _('Restore 4\u00d74 (0xf)')));
						} else {
							presetButtons.push(E('button', {
								'type': 'button',
								'class': 'r9000-ant-btn' + (!curDisabled && curMask === 15 ? ' r9000-ant-btn-active' : ''),
								'click': function() { setRadioMask(r.uci_name, 15); }
							}, '4\u00d74 (0xf)'));
						}
						var quickPresets = [
							{ m: 0xd, label: '3\u00d73 -A2 (0xd)' },
							{ m: 0xe, label: '3\u00d73 -A1 (0xe)' },
							{ m: 0x7, label: '3\u00d73 -A4 (0x7)' }
						];
						for (var j = 0; j < quickPresets.length; j++) {
							(function(qp) {
								var active = (!curDisabled && curMask === qp.m);
								presetButtons.push(E('button', {
									'type': 'button',
									'class': 'r9000-ant-btn' + (active ? ' r9000-ant-btn-active' : ''),
									'click': function() { setRadioMask(r.uci_name, qp.m); }
								}, qp.label));
							})(quickPresets[j]);
						}

						cardChildren.push(E('div', { 'class': 'r9000-antenna-picker' }, [
							renderAntennaPickerSVG(curMask, curDisabled, liveMask, r.chain_signal, function(antIdx) {
								toggleRadioAnt(r.uci_name, antIdx, liveMask);
							}),
							E('div', { 'class': 'r9000-ant-buttons' }, antToggleButtons),
							E('div', { 'class': 'r9000-ant-buttons r9000-ant-presets' }, presetButtons)
						]));
					}

					var wdInfo = latestStatus.wigig_watchdog || { enabled: true, running: false };
					var wdStateText = wdInfo.running
						? _('Active (monitoring)')
						: (wdInfo.enabled !== false ? _('Standby (60 GHz OFF)') : _('Disabled'));
					var wdStateCls = wdInfo.running ? 'r9000-diag-ok' : '';
					if (wdInfo.last_recovery_reason) {
						wdStateText += ' · ' + _('Last') + ': ' + wdInfo.last_recovery_reason;
					}

					var diagRows = is60g ? [
						diagRow(_('Standard'), 'IEEE 802.11ad (DMG)'),
						diagRow(_('Channel / width'), r.channel ? ('ch ' + r.channel + (r.freq ? (' · ' + r.freq + ' MHz') : '') + (r.width ? (' (' + r.width + ')') : '')) : '-'),
						diagRow(_('MAC temperature'), r9000.formatTemp(r.temp_mc)),
						diagRow(_('RF temperature'), r9000.formatTemp(r.radio_temp_mc)),
						diagRow(_('Clients / Avg RSSI'), r.clients + (r.avg_signal != null ? (' (' + r.avg_signal + ' dBm)') : '')),
						diagRow(_('Link-loss Watchdog'), wdStateText, wdStateCls),
						diagRow(_('Hardware'), 'QCA9500 Sparrow (wil6210)')
					] : [
						diagRow(_('Driver TX / RX mask'), (r.tx_ant != null ? r9000.maskLabel(r.tx_ant) : '-') + ' / ' + (r.rx_ant != null ? r9000.maskLabel(r.rx_ant) : '-')),
						diagRow(_('Radio temperature'), r9000.formatTemp(r.temp_mc)),
						diagRow(_('Channel / width'), r.channel ? ('ch ' + r.channel + (r.width ? ' (' + r.width + ')' : '')) : (r.dfs_cac_active ? ('ch ' + r.channel_cfg + ' (DFS)') : '-')),
						diagRow(_('TX power'), r.txpower_dbm != null ? (r.txpower_dbm + ' dBm') : '-'),
						diagRow(_('Noise floor'), r.noise != null ? (r.noise + ' dBm') : '-', (r.noise != null && r.noise < -106) ? 'r9000-diag-err' : ''),
						diagRow(_('Channel busy'), r.busy_pct != null ? (r.busy_pct + '%') : '-'),
						diagRow(_('RX MPDU errors'), mpduText, mpduCls),
						diagRow(_('Clients / Avg RSSI'), r.clients + (r.avg_signal != null ? (' (' + r.avg_signal + ' dBm)') : '')),
						diagRow(_('Per-chain RSSI'), chainRssi)
					];

					cardChildren.push(E('div', { 'class': 'r9000-diag-list' }, diagRows));

					if (health.alertMsg) {
						cardChildren.push(E('div', { 'class': 'r9000-alert ' + health.alertCls }, health.alertMsg));
					}

					cards.push(E('div', { 'class': 'r9000-radio-card' }, cardChildren));
				})(radios[i]);
			}

			dom.content(cardsHost, cards.length ? cards : E('em', {}, _('No wireless radios found.')));
		}

		function confirmReboot() {
			ui.showModal(_('Reboot Router'), [
				E('p', {}, _('Are you sure you want to reboot Netgear Nighthawk X10 R9000 now? Active network and NAS connections will briefly disconnect.')),
				E('div', { 'class': 'right' }, [
					E('button', { 'type': 'button', 'class': 'btn', 'click': ui.hideModal }, _('Cancel')),
					' ',
					E('button', {
						'type': 'button',
						'class': 'btn cbi-button-negative important',
						'click': function() {
							ui.hideModal();
							ui.showModal(_('Rebooting…'), [
								E('p', { 'class': 'spinning' }, _('Waiting for device to restart…'))
							]);
							r9000.rebootDevice().then(function() { ui.awaitReconnect(); });
						}
					}, _('Reboot now'))
				])
			]);
		}

		function renderHwControls() {
			var hw = latestStatus.hw_leds || { antenna_led: true, antenna_led_live: true, lan_led_mode: 'auto', has_qca8k_leds: false };
			var art = latestStatus.art_bdf || { enabled: true, installed: false, reboot_required: false, art_present: false };
			var night = !!latestStatus.leds_night_mode;
			var antOn = (hw.antenna_led !== false);
			var antLive = (hw.antenna_led_live !== false) && !night;
			var lanMode = hw.lan_led_mode || 'auto';

			var lanModes = [
				{ v: 'auto',   label: _('Auto — White 1000M / Amber 100M & 10M (blink)') },
				{ v: 'steady', label: _('Steady — White 1000M / Amber 100M & 10M (no blink)') },
				{ v: 'amber',  label: _('Amber only — all active links Amber (blink)') },
				{ v: 'white',  label: _('White only — all active links White (blink)') },
				{ v: 'off',    label: _('Off — disable switch port LEDs') }
			];
			var lanOpts = [];
			for (var li = 0; li < lanModes.length; li++) {
				lanOpts.push(E('option', {
					'value': lanModes[li].v,
					'selected': lanModes[li].v === lanMode ? 'selected' : null
				}, lanModes[li].label));
			}
			var lanSelect = E('select', {
				'class': 'cbi-input-select',
				'disabled': hwLedBusy ? 'disabled' : null,
				'change': function(ev) {
					if (hwLedBusy)
						return;
					var nextMode = ev.currentTarget.value;
					hwLedBusy = true;
					renderHwControls();
					r9000.setHwLeds(antOn, nextMode).then(function() {
						return r9000.fetchAll();
					}).then(function(data) {
						hwLedBusy = false;
						latestStatus = data.status || {};
						renderHwControls();
					}).catch(function() {
						hwLedBusy = false;
						renderHwControls();
					});
				}
			}, lanOpts);

			var artBadgeCls = art.reboot_required
				? 'r9000-badge-warn'
				: (art.installed ? 'r9000-badge-ok' : 'r9000-badge-muted');
			var artBadgeLabel = art.reboot_required
				? _('Reboot required')
				: (art.installed ? _('Active (Factory ART)') : _('Upstream default'));

			var artButtons = [
				E('button', {
					'type': 'button',
					'class': 'btn cbi-button ' + (art.enabled ? 'cbi-button-reset' : 'cbi-button-apply'),
					'disabled': (artBusy || !art.art_present) ? 'disabled' : null,
					'click': function() {
						if (artBusy)
							return;
						artBusy = true;
						renderHwControls();
						r9000.setArtBdf(!art.enabled).then(function(res) {
							if (res && res.ok) {
								ui.addNotification(null, E('p', {}, !art.enabled
									? _('Factory ART board-2.bin generated from NAND ART. Reboot router to load it into ath10k.')
									: _('Upstream ath10k board-2.bin restored. Reboot router to apply.')), 'info');
							}
							return r9000.fetchAll();
						}).then(function(data) {
							artBusy = false;
							latestStatus = data.status || {};
							renderHwControls();
						}).catch(function() {
							artBusy = false;
							renderHwControls();
						});
					}
				}, artBusy
					? _('Applying…')
					: (art.enabled ? _('Restore Upstream BDF') : _('Enable Factory ART BDF')))
			];
			if (art.reboot_required) {
				artButtons.push(E('button', {
					'type': 'button',
					'class': 'btn cbi-button cbi-button-negative',
					'click': confirmReboot
				}, _('Reboot now')));
			}

			dom.content(hwHost, E('div', { 'class': 'r9000-hw-grid' }, [
				E('div', { 'class': 'r9000-hw-card' }, [
					E('div', { 'class': 'r9000-hw-head' }, [
						E('strong', {}, _('Blue Antenna Paddle LEDs (×4)')),
						E('span', {
							'class': 'r9000-badge ' + (antLive ? 'r9000-badge-info' : 'r9000-badge-muted')
						}, night ? _('Night mode') : (antLive ? _('ON') : _('OFF')))
					]),
					E('div', { 'class': 'r9000-hw-controls' }, [
						E('button', {
							'type': 'button',
							'class': 'btn cbi-button ' + (antOn ? 'cbi-button-reset' : 'cbi-button-apply'),
							'disabled': hwLedBusy ? 'disabled' : null,
							'click': function() {
								if (hwLedBusy)
									return;
								hwLedBusy = true;
								renderHwControls();
								r9000.setHwLeds(!antOn, lanMode).then(function() {
									return r9000.fetchAll();
								}).then(function(data) {
									hwLedBusy = false;
									latestStatus = data.status || {};
									renderHwControls();
								}).catch(function() {
									hwLedBusy = false;
									renderHwControls();
								});
							}
						}, hwLedBusy
							? _('Saving…')
							: (antOn ? _('Turn OFF Blue LEDs') : _('Turn ON Blue LEDs')))
					]),
					E('div', { 'class': 'r9000-hw-note' },
						_('All 4 paddle blue LEDs are wired in parallel to one PCA9554 GPIO pin on R9000 hardware (cannot be toggled per antenna). Individual RF chains A1–A4 remain independently selectable above.'))
				]),
				E('div', { 'class': 'r9000-hw-card' }, [
					E('div', { 'class': 'r9000-hw-head' }, [
						E('strong', {}, _('Switch White & Amber Port LEDs')),
						E('span', {
							'class': 'r9000-badge ' + (hw.has_qca8k_leds ? 'r9000-badge-ok' : 'r9000-badge-info')
						}, hw.has_qca8k_leds ? _('QCA8337 HW offload') : _('Saved (needs new DTB)'))
					]),
					E('div', { 'class': 'r9000-hw-controls' }, [ lanSelect ]),
					E('div', { 'class': 'r9000-hw-note' },
						_('Controls QCA8337 white (1000M) and amber (100M/10M) Ethernet port LEDs via native Linux qca8k hardware offload (saved in /etc/config/r9000).'))
				]),
				E('div', { 'class': 'r9000-hw-card' }, [
					E('div', { 'class': 'r9000-hw-head' }, [
						E('strong', {}, _('Factory ART Calibration (board-2.bin)')),
						E('span', { 'class': 'r9000-badge ' + artBadgeCls }, artBadgeLabel)
					]),
					E('div', { 'class': 'r9000-hw-controls' }, artButtons),
					E('div', { 'class': 'r9000-hw-note' },
						_('Generates ath10k QCA9984 board-2.bin on-device from this router\'s own NAND ART partition (CUS239 5 GHz + CUS260 2.4 GHz, XOR-verified) with factory PA/LNA calibration tables and zero proprietary blobs in firmware.'))
				])
			]));
		}

		m = new form.Map(
			'wireless',
			_('R9000 Configuration') + ' \u2014 ' + _('Wi-Fi Repair & Antenna Control'),
			_('Diagnose common Netgear R9000 active-antenna / RF failures and step down TX/RX antenna chains. Click any antenna on the diagram or adjust settings below, then click Save & Apply.')
		);

		s = m.section(form.NamedSection, '_diag', 'diag');
		s.anonymous = true;
		s.render = function() {
			renderCards();
			renderHwControls();

			poll.add(function() {
				return r9000.fetchAll().then(function(data) {
					if (!document.getElementById('r9000-wifi-cards'))
						return;
					latestStatus = data.status || {};
					renderCards();
				});
			}, 3);

			return E('div', { 'class': 'r9000-wrap', 'style': 'margin-bottom:1rem' }, [
				E('div', { 'class': 'r9000-alert r9000-alert-info' },
					_('Per-antenna chainmask control (patched ath10k QCA9984): click any individual antenna (A1\u2013A4) to mask out a faulty chain without disabling healthy higher-numbered antennas (e.g. 0xd disables only ANT 2; 0xe disables only ANT 1). All changes are saved purely in UCI wireless configuration \u2014 click Restore 4\u00d74 (0xf) and Save & Apply anytime after hardware repair.')),
				cardsHost,
				hwHost
			]);
		};

		radioSection = m.section(form.TypedSection, 'wifi-device', _('Per-Radio Antenna & Stability Settings'));
		radioSection.anonymous = false;
		radioSection.addremove = false;
		radioSection.sectiontitle = function(section_id) {
			var band = uci.get('wireless', section_id, 'band');
			return r9000.bandTitle(band) + ' \u2014 ' + section_id;
		};
		radioSection.filter = function(section_id) {
			var band = uci.get('wireless', section_id, 'band');
			return band === '2g' || band === '5g';
		};
		radioSection.cfgsections = function() {
			var rank = { '2g': 1, '5g': 2, '60g': 3 };
			return form.TypedSection.prototype.cfgsections.call(this).sort(function(a, b) {
				var ba = uci.get('wireless', a, 'band') || '';
				var bb = uci.get('wireless', b, 'band') || '';
				return (rank[ba] || 9) - (rank[bb] || 9);
			});
		};

		o = radioSection.option(form.Flag, 'disabled', _('Disable radio'),
			_('Cleanly disable this wireless radio (recommended if its entire RF power rail has failed).'));
		o.default = '0';
		o.rmempty = false;
		o.onchange = renderCards;

		o = radioSection.option(form.ListValue, 'txantenna', _('TX antenna chainmask'),
			_('Active transmit antenna chains (any 4-bit QCA9984 mask 0x1\u20130xf).'));
		for (var mi = 0; mi < ALL_MASK_OPTIONS.length; mi++)
			o.value(ALL_MASK_OPTIONS[mi].v, ALL_MASK_OPTIONS[mi].label());
		o.default = 'all';
		o.rmempty = false;
		o.cfgvalue = function(section_id) {
			var v = uci.get('wireless', section_id, 'txantenna');
			if (v == null || v === '' || v === 'all')
				return 'all';
			var n = r9000.normalizeMask(v);
			return (n === 15) ? 'all' : ('0x' + n.toString(16));
		};
		o.write = function(section_id, formvalue) {
			var n = r9000.normalizeMask(formvalue);
			if (!formvalue || formvalue === 'all' || n === 15) {
				uci.unset('wireless', section_id, 'txantenna');
			} else {
				uci.set('wireless', section_id, 'txantenna', '0x' + n.toString(16));
			}

			// Single-chain TX (1x1) cannot use TX-STBC or multi-antenna beamformers;
			// disable them automatically so hostapd always starts cleanly.
			var singleChain = (r9000.maskToChains(n) <= 1);
			for (var k = 0; k < STBC_BF_OPTS.length; k++) {
				if (singleChain)
					uci.set('wireless', section_id, STBC_BF_OPTS[k], '0');
				else
					uci.unset('wireless', section_id, STBC_BF_OPTS[k]);
			}
		};
		o.onchange = renderCards;

		o = radioSection.option(form.ListValue, 'rxantenna', _('RX antenna chainmask'),
			_('Active receive antenna chains (usually matched to TX chainmask).'));
		for (var ri = 0; ri < ALL_MASK_OPTIONS.length; ri++)
			o.value(ALL_MASK_OPTIONS[ri].v, ALL_MASK_OPTIONS[ri].label());
		o.default = 'all';
		o.rmempty = false;
		o.cfgvalue = function(section_id) {
			var v = uci.get('wireless', section_id, 'rxantenna');
			if (v == null || v === '' || v === 'all')
				return 'all';
			var n = r9000.normalizeMask(v);
			return (n === 15) ? 'all' : ('0x' + n.toString(16));
		};
		o.write = function(section_id, formvalue) {
			var n = r9000.normalizeMask(formvalue);
			if (!formvalue || formvalue === 'all' || n === 15)
				uci.unset('wireless', section_id, 'rxantenna');
			else
				uci.set('wireless', section_id, 'rxantenna', '0x' + n.toString(16));
		};
		o.onchange = renderCards;

		o = radioSection.option(form.ListValue, 'htmode', _('Channel width'),
			_('Narrowing channel width (e.g. HT20 or VHT40) improves link margin on degraded RF hardware.'));
		o.value('HT20', 'HT20 (20 MHz)');
		o.value('HT40', 'HT40 (40 MHz)');
		o.value('VHT20', 'VHT20 (20 MHz, 5 GHz)');
		o.value('VHT40', 'VHT40 (40 MHz, 5 GHz)');
		o.value('VHT80', 'VHT80 (80 MHz, 5 GHz)');
		o.value('VHT160', 'VHT160 (160 MHz, 5 GHz)');
		o.rmempty = true;
		o.validate = function(section_id, value) {
			var band = uci.get('wireless', section_id, 'band');
			if (band === '2g' && value && value.indexOf('VHT') === 0)
				return _('VHT modes are only supported on the 5 GHz band. Use HT20 or HT40 for 2.4 GHz.');
			return true;
		};

		o = radioSection.option(form.Value, 'txpower', _('Manual TX power limit (dBm)'),
			_('Leave empty for regulatory automatic maximum, or set a lower value (e.g. 15\u201320 dBm) to test PA thermal stability.'));
		o.datatype = 'range(1,30)';
		o.placeholder = _('Auto');
		o.rmempty = true;

		return m.render();
	}
});
