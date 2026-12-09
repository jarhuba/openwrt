'use strict';
'require dom';
'require form';
'require poll';
'require uci';
'require view';
'require r9000.common as r9000';

var STBC_BF_OPTS = [ 'tx_stbc', 'tx_stbc_2by1', 'su_beamformer', 'mu_beamformer' ];

function renderAntennaPickerSVG(activeChains, isDisabled, onSelectChains) {
	var S = r9000.S;
	var nodes = [];

	// Compact Nighthawk X10 silhouette
	nodes.push(S('polygon', {
		points: '115,62 325,62 355,98 345,174 308,192 132,192 95,174 85,98',
		fill: '#111827',
		stroke: '#475569',
		'stroke-width': 1.8
	}));
	nodes.push(S('circle', {
		cx: 220, cy: 126, r: 24,
		fill: '#0b1120', stroke: '#334155', 'stroke-width': 2
	}));
	nodes.push(S('text', {
		x: 220, y: 130, 'text-anchor': 'middle',
		fill: isDisabled ? '#f87171' : '#38bdf8',
		'font-size': 11, 'font-weight': '700'
	}, isDisabled ? _('OFF') : (activeChains + '\u00d7' + activeChains)));

	var ants = [
		{ idx: 1, x1: 124, y1: 68,  x2: 88,  y2: 22,  lx: 68,  ly: 18 },
		{ idx: 2, x1: 92,  y1: 126, x2: 40,  y2: 102, lx: 22,  ly: 96 },
		{ idx: 3, x1: 348, y1: 126, x2: 400, y2: 102, lx: 418, ly: 96 },
		{ idx: 4, x1: 316, y1: 68,  x2: 352, y2: 22,  lx: 372, ly: 18 }
	];

	for (var i = 0; i < ants.length; i++) {
		(function(a) {
			var on = (!isDisabled && a.idx <= activeChains);
			var g = S('g', { 'class': 'r9000-ant-click' }, [
				S('title', {}, _('Click to enable %d\u00d7%d (Antennas 1\u2013%d)').format(a.idx, a.idx, a.idx)),
				S('line', {
					x1: a.x1, y1: a.y1, x2: a.x2, y2: a.y2,
					stroke: on ? '#38bdf8' : '#334155',
					'stroke-width': 14,
					'stroke-linecap': 'round',
					opacity: on ? '0.26' : '0.35'
				}),
				S('line', {
					x1: a.x1, y1: a.y1, x2: a.x2, y2: a.y2,
					stroke: on ? '#e2e8f0' : '#475569',
					'stroke-width': 5,
					'stroke-linecap': 'round',
					'stroke-dasharray': on ? null : '4,4'
				}),
				S('circle', {
					cx: a.x2, cy: a.y2, r: 5,
					fill: on ? '#38bdf8' : '#475569'
				}),
				S('text', {
					x: a.lx, y: a.ly,
					'text-anchor': 'middle',
					fill: on ? '#7dd3fc' : '#64748b',
					'font-size': 10,
					'font-weight': '700'
				}, 'ANT ' + a.idx)
			]);
			g.addEventListener('click', function() {
				onSelectChains(a.idx);
			});
			nodes.push(g);
		})(ants[i]);
	}

	return S('svg', { viewBox: '0 0 440 205', role: 'img', 'aria-label': 'Interactive 4-antenna selector' }, nodes);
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
			label: _('Unused (60 GHz)'),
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
			alertMsg: reason + ' ' + _('On Netgear R9000 this typically indicates a failed active-antenna LNA or RF power rail (e.g. R122/R123). Try stepping down antenna chains below (3\u00d73 \u2192 2\u00d72 \u2192 1\u00d71) to isolate a single bad antenna, or disable this radio if all 4 chains are attenuated.')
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
		var showUnused60g = false;
		var cardsHost = E('div', { 'class': 'r9000-radio-grid', 'id': 'r9000-wifi-cards' });
		var toggle60gHost = E('div', { 'class': 'r9000-toggle-60g' });

		function getFormChains(uciName, fallbackMask) {
			if (radioSection) {
				var el = radioSection.getUIElement(uciName, 'txantenna');
				if (el) {
					var val = el.getValue();
					if (val === 'all' || val === '' || val == null)
						return 4;
					return r9000.maskToChains(val);
				}
			}
			var v = uci.get('wireless', uciName, 'txantenna');
			if (v == null || v === '' || v === 'all')
				return r9000.maskToChains(fallbackMask);
			return r9000.maskToChains(v);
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

		function setRadioChains(uciName, chains) {
			if (!radioSection)
				return;
			var mask = r9000.chainsToMask(chains);
			var uciVal = (mask === 15) ? 'all' : String(mask);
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

		function renderCards() {
			var radios = latestStatus.radios || [];
			var cards = [];
			var hasUnused60g = false;

			for (var i = 0; i < radios.length; i++) {
				(function(r) {
					var isUnused60g = (r.band === '60g' && !r.up && !r.has_enabled_iface);
					if (isUnused60g) {
						hasUnused60g = true;
						if (!showUnused60g)
							return;
					}

					var isQca = (r.band === '2g' || r.band === '5g');
					var health = classifyRadioHealth(r);
					var curChains = getFormChains(r.uci_name, r.tx_ant || r.txantenna_cfg);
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

					if (isQca) {
						var pickerButtons = [];
						var modes = [
							{ c: 4, label: '4\u00d74 (0xf)' },
							{ c: 3, label: '3\u00d73 (0x7)' },
							{ c: 2, label: '2\u00d72 (0x3)' },
							{ c: 1, label: '1\u00d71 (0x1)' }
						];
						for (var j = 0; j < modes.length; j++) {
							(function(md) {
								var active = (!curDisabled && curChains === md.c);
								pickerButtons.push(E('button', {
									'type': 'button',
									'class': 'r9000-ant-btn' + (active ? ' r9000-ant-btn-active' : ''),
									'click': function() { setRadioChains(r.uci_name, md.c); }
								}, md.label));
							})(modes[j]);
						}

						cardChildren.push(E('div', { 'class': 'r9000-antenna-picker' }, [
							renderAntennaPickerSVG(curChains, curDisabled, function(c) {
								setRadioChains(r.uci_name, c);
							}),
							E('div', { 'class': 'r9000-ant-buttons' }, pickerButtons)
						]));
					}

					var diagRows = [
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
			if (hasUnused60g) {
				dom.content(toggle60gHost, E('button', {
					'type': 'button',
					'class': 'btn cbi-button',
					'click': function() {
						showUnused60g = !showUnused60g;
						renderCards();
					}
				}, showUnused60g ? _('Hide unused 60 GHz radio (Wil6210)') : _('Show unused 60 GHz radio (Wil6210)')));
			} else {
				dom.content(toggle60gHost, '');
			}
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
					_('Note on ath10k (QCA9984): mainline ath10k only accepts contiguous antenna masks from Antenna 1 (4\u00d74 = 0xf, 3\u00d73 = 0x7, 2\u00d72 = 0x3, 1\u00d71 = 0x1). For long-term stability on QCA9984, 4\u00d74 or disabling a faulty band is recommended; stepped-down masks are best used for diagnostics. In 1\u00d71 mode TX-STBC and beamformer options are adjusted automatically so hostapd starts cleanly.')),
				cardsHost,
				toggle60gHost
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

		o = radioSection.option(form.Flag, 'disabled', _('Disable radio'),
			_('Cleanly disable this wireless radio (recommended if its entire RF power rail has failed).'));
		o.default = '0';
		o.rmempty = false;
		o.onchange = renderCards;

		o = radioSection.option(form.ListValue, 'txantenna', _('TX antenna chainmask'),
			_('Active transmit antenna chains (contiguous QCA9984 mask).'));
		o.value('all', _('4\u00d74 \u2014 All antennas (Default, 0xf)'));
		o.value('7', _('3\u00d73 \u2014 Antennas 1\u20133 (0x7, disables ANT 4)'));
		o.value('3', _('2\u00d72 \u2014 Antennas 1\u20132 (0x3, disables ANT 3\u20134)'));
		o.value('1', _('1\u00d71 \u2014 Antenna 1 only (0x1, disables ANT 2\u20134)'));
		o.default = 'all';
		o.rmempty = false;
		o.cfgvalue = function(section_id) {
			var v = uci.get('wireless', section_id, 'txantenna');
			if (v == null || v === '' || v === 'all')
				return 'all';
			var n = r9000.normalizeMask(v);
			return (n === 15) ? 'all' : String(n);
		};
		o.write = function(section_id, formvalue) {
			if (!formvalue || formvalue === 'all' || formvalue === '15') {
				uci.unset('wireless', section_id, 'txantenna');
			} else {
				uci.set('wireless', section_id, 'txantenna', formvalue);
			}

			// Single-chain TX (1x1) cannot use TX-STBC or multi-antenna beamformers;
			// disable them automatically so hostapd does not abort with
			// "Driver does not support configured HT capability [TX-STBC]".
			for (var k = 0; k < STBC_BF_OPTS.length; k++) {
				if (formvalue === '1')
					uci.set('wireless', section_id, STBC_BF_OPTS[k], '0');
				else
					uci.unset('wireless', section_id, STBC_BF_OPTS[k]);
			}
		};
		o.onchange = renderCards;

		o = radioSection.option(form.ListValue, 'rxantenna', _('RX antenna chainmask'),
			_('Active receive antenna chains (usually matched to TX chainmask).'));
		o.value('all', _('4\u00d74 \u2014 All antennas (Default, 0xf)'));
		o.value('7', _('3\u00d73 \u2014 Antennas 1\u20133 (0x7, disables ANT 4)'));
		o.value('3', _('2\u00d72 \u2014 Antennas 1\u20132 (0x3, disables ANT 3\u20134)'));
		o.value('1', _('1\u00d71 \u2014 Antenna 1 only (0x1, disables ANT 2\u20134)'));
		o.default = 'all';
		o.rmempty = false;
		o.cfgvalue = function(section_id) {
			var v = uci.get('wireless', section_id, 'rxantenna');
			if (v == null || v === '' || v === 'all')
				return 'all';
			var n = r9000.normalizeMask(v);
			return (n === 15) ? 'all' : String(n);
		};
		o.write = function(section_id, formvalue) {
			if (!formvalue || formvalue === 'all' || formvalue === '15')
				uci.unset('wireless', section_id, 'rxantenna');
			else
				uci.set('wireless', section_id, 'rxantenna', formvalue);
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
