'use strict';
'require dom';
'require form';
'require poll';
'require uci';
'require view';
'require r9000.common as r9000';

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

	if (!r.up) {
		return {
			cls: 'r9000-badge-warn',
			label: _('Down / Inactive'),
			alertCls: null,
			alertMsg: null
		};
	}

	if (r.noise != null && r.noise < -106) {
		return {
			cls: 'r9000-badge-err',
			label: _('RF / LNA Fault Suspected'),
			alertCls: 'r9000-alert-err',
			alertMsg: _('Abnormally low noise floor (%d dBm) detected. On Netgear R9000 this typically indicates a failed active-antenna LNA or RF power rail (e.g. R122/R123). Try stepping down antenna chains below (3\u00d73 \u2192 2\u00d72 \u2192 1\u00d71) to isolate a single bad antenna, or disable this radio if all 4 chains are attenuated.').format(r.noise)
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

function diagRow(k, v) {
	return E('div', { 'class': 'r9000-diag-row' }, [
		E('span', { 'class': 'r9000-diag-k' }, k),
		E('span', { 'class': 'r9000-diag-v' }, v)
	]);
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
		var cardsHost = E('div', { 'class': 'r9000-radio-grid', 'id': 'r9000-wifi-cards' });

		function getFormChains(uciName, fallbackMask) {
			var v = null;
			if (radioSection) {
				var el = radioSection.getUIElement(uciName, 'txantenna');
				if (el)
					v = el.getValue();
			}
			if (v == null || v === '')
				v = uci.get('wireless', uciName, 'txantenna');
			if (v == null || v === '')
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
			var uciVal = (mask === 15) ? '' : String(mask);
			var txEl = radioSection.getUIElement(uciName, 'txantenna');
			var rxEl = radioSection.getUIElement(uciName, 'rxantenna');
			if (txEl) txEl.setValue(uciVal);
			if (rxEl) rxEl.setValue(uciVal);
			renderCards();
		}

		function renderCards() {
			var radios = latestStatus.radios || [];
			var cards = [];

			for (var i = 0; i < radios.length; i++) {
				(function(r) {
					var isQca = (r.band === '2g' || r.band === '5g');
					var health = classifyRadioHealth(r);
					var curChains = getFormChains(r.uci_name, r.tx_ant || r.txantenna_cfg);
					var curDisabled = isFormDisabled(r.uci_name, r.disabled);

					var chainRssi = '-';
					if (r.chain_signal && r.chain_signal.length) {
						chainRssi = r.chain_signal.map(function(v) { return v + ' dBm'; }).join(' / ');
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

					cardChildren.push(E('div', { 'class': 'r9000-diag-list' }, [
						diagRow(_('Driver TX / RX mask'), (r.tx_ant != null ? r9000.maskLabel(r.tx_ant) : '-') + ' / ' + (r.rx_ant != null ? r9000.maskLabel(r.rx_ant) : '-')),
						diagRow(_('Radio temperature'), r9000.formatTemp(r.temp_mc)),
						diagRow(_('Channel / width'), r.channel ? ('ch ' + r.channel + (r.width ? ' (' + r.width + ')' : '')) : '-'),
						diagRow(_('TX power'), r.txpower_dbm != null ? (r.txpower_dbm + ' dBm') : '-'),
						diagRow(_('Noise floor'), r.noise != null ? (r.noise + ' dBm') : '-'),
						diagRow(_('Channel busy'), r.busy_pct != null ? (r.busy_pct + '%') : '-'),
						diagRow(_('Clients / Avg RSSI'), r.clients + (r.avg_signal != null ? (' (' + r.avg_signal + ' dBm)') : '')),
						diagRow(_('Per-chain RSSI'), chainRssi)
					]));

					if (health.alertMsg) {
						cardChildren.push(E('div', { 'class': 'r9000-alert ' + health.alertCls }, health.alertMsg));
					}

					cards.push(E('div', { 'class': 'r9000-radio-card' }, cardChildren));
				})(radios[i]);
			}

			dom.content(cardsHost, cards.length ? cards : E('em', {}, _('No wireless radios found.')));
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
			}, 5);

			return E('div', { 'class': 'r9000-wrap', 'style': 'margin-bottom:1rem' }, [
				E('div', { 'class': 'r9000-alert r9000-alert-info' },
					_('Note on ath10k (QCA9984) driver constraints: mainline ath10k only accepts contiguous antenna masks starting from Antenna 1 (4\u00d74 = 0xf, 3\u00d73 = 0x7, 2\u00d72 = 0x3, 1\u00d71 = 0x1). Non-contiguous masks are rejected by the driver to prevent QCA9984 firmware crashes.')),
				cardsHost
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
		o.value('', _('4\u00d74 \u2014 All antennas (Default, 0xf)'));
		o.value('7', _('3\u00d73 \u2014 Antennas 1\u20133 (0x7, disables ANT 4)'));
		o.value('3', _('2\u00d72 \u2014 Antennas 1\u20132 (0x3, disables ANT 3\u20134)'));
		o.value('1', _('1\u00d71 \u2014 Antenna 1 only (0x1, disables ANT 2\u20134)'));
		o.default = '';
		o.rmempty = true;
		o.cfgvalue = function(section_id) {
			var v = uci.get('wireless', section_id, 'txantenna');
			if (v == null || v === '' || v === 'all')
				return '';
			var n = r9000.normalizeMask(v);
			return (n === 15) ? '' : String(n);
		};
		o.onchange = renderCards;

		o = radioSection.option(form.ListValue, 'rxantenna', _('RX antenna chainmask'),
			_('Active receive antenna chains (usually matched to TX chainmask).'));
		o.value('', _('4\u00d74 \u2014 All antennas (Default, 0xf)'));
		o.value('7', _('3\u00d73 \u2014 Antennas 1\u20133 (0x7, disables ANT 4)'));
		o.value('3', _('2\u00d72 \u2014 Antennas 1\u20132 (0x3, disables ANT 3\u20134)'));
		o.value('1', _('1\u00d71 \u2014 Antenna 1 only (0x1, disables ANT 2\u20134)'));
		o.default = '';
		o.rmempty = true;
		o.cfgvalue = function(section_id) {
			var v = uci.get('wireless', section_id, 'rxantenna');
			if (v == null || v === '' || v === 'all')
				return '';
			var n = r9000.normalizeMask(v);
			return (n === 15) ? '' : String(n);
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
