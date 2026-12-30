'use strict';
'require dom';
'require poll';
'require ui';
'require view';
'require bpir4.common as bpir4';

function tempStatusBadge(mc, isWifi) {
	if (mc == null || isNaN(mc)) {
		return E('span', { 'class': 'bpir4-badge bpir4-badge-muted' },
			isWifi ? _('Radio off') : _('Unavailable'));
	}
	var c = mc / 1000;
	if (c >= 80)
		return E('span', { 'class': 'bpir4-badge bpir4-badge-err' }, _('Hot'));
	if (c >= 68)
		return E('span', { 'class': 'bpir4-badge bpir4-badge-warn' }, _('Warm'));
	if (c >= 52)
		return E('span', { 'class': 'bpir4-badge bpir4-badge-info' }, _('Optimal'));
	return E('span', { 'class': 'bpir4-badge bpir4-badge-ok' }, _('Cool'));
}

function renderMetrics(status) {
	var thermals = status.thermals || {};
	var fan = status.fan || {};
	var ports = status.ports || {};
	var radios = status.radios || [];
	var sys = status.system || {};

	var portKeys = [ 'sfp-wan', 'sfp-lan', 'wan', 'lan1', 'lan2', 'lan3' ];
	var upPorts = 0;
	var i;
	for (i = 0; i < portKeys.length; i++) {
		if (ports[portKeys[i]] && ports[portKeys[i]].link)
			upPorts++;
	}

	var activeRadios = 0;
	var totalClients = 0;
	for (i = 0; i < radios.length; i++) {
		if (radios[i].up) activeRadios++;
		totalClients += (radios[i].clients || 0);
	}

	var memPct = (sys.mem_used_pct != null) ? (sys.mem_used_pct + '%') : '-';
	var memDetail = (sys.mem_used_kb != null && sys.mem_total_kb != null)
		? (Math.round(sys.mem_used_kb / 1024) + ' / ' + Math.round(sys.mem_total_kb / 1024) + ' MiB')
		: '-';
	var loadStr = (sys.load && sys.load.length >= 3) ? sys.load.join(' ') : '-';
	var ovStr = (sys.overlay)
		? (bpir4.formatBytes(sys.overlay.avail_kb * 1024) + ' ' + _('free'))
		: '-';

	return E('div', { 'class': 'bpir4-grid' }, [
		E('div', { 'class': 'bpir4-metric-card' }, [
			E('div', { 'class': 'bpir4-metric-label' }, _('SoC & PWM Fan')),
			E('div', { 'class': 'bpir4-metric-value' },
				_('CPU') + ': ' + bpir4.formatTemp(thermals.cpu_temp_mc) +
				' \u00b7 ' + (fan.pwm_pct != null ? (fan.pwm_pct + '%') : '-')),
			E('div', { 'class': 'bpir4-metric-sub' },
				'TOPS: ' + bpir4.formatTemp(thermals.tops_temp_mc) +
				' \u00b7 ' + (sys.cpu_freq_mhz ? (sys.cpu_freq_mhz + ' MHz ') : '') +
				(sys.cpu_governor ? ('(' + sys.cpu_governor + ')') : ''))
		]),
		E('div', { 'class': 'bpir4-metric-card' }, [
			E('div', { 'class': 'bpir4-metric-label' }, _('Wi-Fi 7 BE14 (MT7996)')),
			E('div', { 'class': 'bpir4-metric-value' }, activeRadios + ' / ' + (radios.length || 3) + ' ' + _('active')),
			E('div', { 'class': 'bpir4-metric-sub' },
				_('Clients') + ': ' + totalClients +
				' \u00b7 EEPROM: ' + ((status.wifi && status.wifi.eeprom_mode) || '-') +
				((status.wifi && status.wifi.eeprom_zero_fix_active) ? ' (TX fix)' : ''))
		]),
		E('div', { 'class': 'bpir4-metric-card' }, [
			E('div', { 'class': 'bpir4-metric-label' }, _('10G SFP+ & GbE Ports')),
			E('div', { 'class': 'bpir4-metric-value' }, upPorts + ' / 6 ' + _('active')),
			E('div', { 'class': 'bpir4-metric-sub' },
				'SFP WAN: ' + ((ports['sfp-wan'] && ports['sfp-wan'].link) ? bpir4.formatSpeed(ports['sfp-wan'].speed) : _('Down')) +
				' \u00b7 SFP LAN: ' + ((ports['sfp-lan'] && ports['sfp-lan'].link) ? bpir4.formatSpeed(ports['sfp-lan'].speed) : _('Down')))
		]),
		E('div', { 'class': 'bpir4-metric-card' }, [
			E('div', { 'class': 'bpir4-metric-label' }, _('Memory, Boot & Storage')),
			E('div', { 'class': 'bpir4-metric-value' }, _('RAM') + ': ' + memPct + ' \u00b7 ' + (sys.boot_medium || 'FIT')),
			E('div', { 'class': 'bpir4-metric-sub' },
				memDetail + ' \u00b7 /overlay: ' + ovStr + ' \u00b7 ' + _('Load') + ': ' + loadStr + ' \u00b7 ' + bpir4.formatUptime(sys.uptime_s))
		])
	]);
}

function renderPortsTable(status) {
	var ports = status.ports || {};
	var defs = [
		{ key: 'sfp-wan', name: '10G SFP+ WAN', hw: 'GMAC2 / USXGMII (sfp1 cage)' },
		{ key: 'sfp-lan', name: '10G SFP+ LAN', hw: 'GMAC1 / USXGMII (sfp2 cage)' },
		{ key: 'wan',     name: '1G WAN',       hw: 'MT7530 DSA PHY0' },
		{ key: 'lan1',    name: '1G LAN 1',     hw: 'MT7530 DSA PHY1' },
		{ key: 'lan2',    name: '1G LAN 2',     hw: 'MT7530 DSA PHY2' },
		{ key: 'lan3',    name: '1G LAN 3',     hw: 'MT7530 DSA PHY3' }
	];

	var rows = [
		E('tr', { 'class': 'tr table-titles' }, [
			E('th', { 'class': 'th' }, _('Port')),
			E('th', { 'class': 'th' }, _('Hardware mapping')),
			E('th', { 'class': 'th' }, _('Link status')),
			E('th', { 'class': 'th' }, _('Speed')),
			E('th', { 'class': 'th' }, _('SFP+ DDM / Module')),
			E('th', { 'class': 'th' }, _('Traffic & errors'))
		])
	];

	for (var i = 0; i < defs.length; i++) {
		var d = defs[i];
		var p = ports[d.key] || { link: false, speed: 0, duplex: false };
		var errs = (p.rx_errors || 0) + (p.tx_errors || 0);

		var speedBadge = p.link
			? E('span', {
				'class': 'bpir4-badge ' + (p.speed >= 10000 ? 'bpir4-badge-gold' : (p.speed >= 2500 ? 'bpir4-badge-info' : (p.speed >= 1000 ? 'bpir4-badge-ok' : 'bpir4-badge-warn')))
			}, bpir4.formatSpeed(p.speed))
			: document.createTextNode('-');

		var sfpCell = document.createTextNode('-');
		if (p.is_sfp) {
			if (p.sfp && p.sfp.present) {
				var parts = [];
				if (p.sfp.vendor || p.sfp.part_number)
					parts.push((p.sfp.vendor || '') + ' ' + (p.sfp.part_number || ''));
				if (p.sfp.temp_c != null)
					parts.push(p.sfp.temp_c.toFixed(1) + '\u00b0C');
				if (p.sfp.tx_power_dbm != null && p.sfp.rx_power_dbm != null)
					parts.push('TX ' + p.sfp.tx_power_dbm.toFixed(1) + ' / RX ' + p.sfp.rx_power_dbm.toFixed(1) + ' dBm');
				sfpCell = E('span', {}, parts.join(' \u00b7 ') || _('Module detected'));
			} else {
				sfpCell = E('span', { 'class': 'bpir4-badge bpir4-badge-muted' }, _('Empty'));
			}
		}

		var trafficNodes = [];
		if (p.link) {
			trafficNodes.push(document.createTextNode((p.duplex ? _('Full') : _('Half')) + ' \u00b7 RX ' + bpir4.formatBytes(p.rx_bytes) + ' / TX ' + bpir4.formatBytes(p.tx_bytes) + ' '));
			trafficNodes.push(E('span', {
				'class': 'bpir4-badge ' + (errs > 0 ? 'bpir4-badge-warn' : 'bpir4-badge-ok')
			}, errs > 0 ? _('%d err').format(errs) : _('0 err')));
		} else if (p.rx_bytes || p.tx_bytes) {
			trafficNodes.push(document.createTextNode('RX ' + bpir4.formatBytes(p.rx_bytes) + ' / TX ' + bpir4.formatBytes(p.tx_bytes)));
		} else {
			trafficNodes.push(document.createTextNode('-'));
		}

		rows.push(E('tr', { 'class': 'tr' }, [
			E('td', { 'class': 'td' }, E('strong', {}, d.name)),
			E('td', { 'class': 'td' }, d.hw),
			E('td', { 'class': 'td' }, E('span', {
				'class': 'bpir4-badge ' + (p.link ? 'bpir4-badge-ok' : 'bpir4-badge-muted')
			}, p.link ? _('Connected') : _('Unplugged'))),
			E('td', { 'class': 'td' }, speedBadge),
			E('td', { 'class': 'td' }, sfpCell),
			E('td', { 'class': 'td' }, trafficNodes)
		]));
	}

	return E('table', { 'class': 'table' }, rows);
}

function renderRadiosGrid(status) {
	var radios = status.radios || [];
	var wifiInfo = status.wifi || {};
	if (!radios.length)
		return E('em', {}, _('No Wi-Fi radios detected.'));

	var cards = [];
	for (var i = 0; i < radios.length; i++) {
		var r = radios[i];
		var badgeCls = r.up
			? (r.band === '6g' ? 'bpir4-badge-6g' : (r.band === '5g' ? 'bpir4-badge-info' : 'bpir4-badge-ok'))
			: 'bpir4-badge-muted';

		var chanText = (r.up && r.channel)
			? (_('Ch %d').format(r.channel) + (r.width ? (' \u00b7 ' + r.width) : ''))
			: ((r.channel_cfg || 'auto') + (r.htmode ? (' (' + r.htmode + ')') : ''));

		cards.push(E('div', { 'class': 'bpir4-radio-card' }, [
			E('div', { 'class': 'bpir4-radio-head' }, [
				E('div', { 'class': 'bpir4-radio-title' }, bpir4.radioBandTitle(r.band)),
				E('span', { 'class': 'bpir4-badge ' + badgeCls }, r.up ? _('Active') : (r.disabled ? _('Disabled') : _('Down')))
			]),
			E('div', { 'class': 'bpir4-diag-list' }, [
				E('div', { 'class': 'bpir4-diag-row' }, [
					E('span', { 'class': 'bpir4-diag-k' }, _('Device / Driver')),
					E('span', { 'class': 'bpir4-diag-v' }, r.uci_name + ' \u00b7 ' + r.driver)
				]),
				E('div', { 'class': 'bpir4-diag-row' }, [
					E('span', { 'class': 'bpir4-diag-k' }, _('SSID')),
					E('span', { 'class': 'bpir4-diag-v' }, (r.ssids && r.ssids.length) ? r.ssids.join(', ') : '-')
				]),
				E('div', { 'class': 'bpir4-diag-row' }, [
					E('span', { 'class': 'bpir4-diag-k' }, _('Channel / Width')),
					E('span', { 'class': 'bpir4-diag-v' }, chanText)
				]),
				E('div', { 'class': 'bpir4-diag-row' }, [
					E('span', { 'class': 'bpir4-diag-k' }, _('TX power')),
					E('span', { 'class': 'bpir4-diag-v' }, r.txpower_dbm != null ? (r.txpower_dbm.toFixed(0) + ' dBm') : '-')
				]),
				E('div', { 'class': 'bpir4-diag-row' }, [
					E('span', { 'class': 'bpir4-diag-k' }, _('Temperature')),
					E('span', { 'class': 'bpir4-diag-v' }, r.temp_mc != null ? bpir4.formatTemp(r.temp_mc) : '-')
				]),
				E('div', { 'class': 'bpir4-diag-row' }, [
					E('span', { 'class': 'bpir4-diag-k' }, _('Noise floor')),
					E('span', { 'class': 'bpir4-diag-v' }, r.noise != null ? (r.noise + ' dBm') : '-')
				]),
				E('div', { 'class': 'bpir4-diag-row' }, [
					E('span', { 'class': 'bpir4-diag-k' }, _('Clients / Avg RSSI')),
					E('span', { 'class': 'bpir4-diag-v' }, String(r.clients || 0) + (r.avg_signal != null ? (' (' + r.avg_signal + ' dBm)') : ''))
				])
			]),
			E('a', { 'class': 'bpir4-svc-link', 'href': L.url('admin/network/wireless') },
				_('Open Wireless settings') + ' \u2192')
		]));
	}

	var box = [ E('div', { 'class': 'bpir4-radio-grid' }, cards) ];
	if (wifiInfo.mlo_ifaces && wifiInfo.mlo_ifaces.length) {
		var mloTexts = wifiInfo.mlo_ifaces.map(function(m) {
			return (m.ssid || m.ifname) + ' (' + m.links.map(function(l) { return 'Ch ' + l.channel + '/' + l.width; }).join(' + ') + ')';
		});
		box.push(E('div', { 'style': 'margin-top:0.65rem;font-size:0.84rem' }, [
			E('span', { 'class': 'bpir4-badge bpir4-badge-6g' }, 'Wi-Fi 7 MLO'),
			document.createTextNode(' ' + mloTexts.join(' \u00b7 '))
		]));
	}
	return E('div', {}, box);
}

function renderThermalsTable(status) {
	var thermals = status.thermals || {};
	var zones = thermals.zones || [];
	var wifiSensors = thermals.wifi_sensors || [];
	var nvmeSensors = thermals.nvme_sensors || [];

	var rows = [
		E('tr', { 'class': 'tr table-titles' }, [
			E('th', { 'class': 'th' }, _('Sensor')),
			E('th', { 'class': 'th' }, _('Source')),
			E('th', { 'class': 'th' }, _('Temperature')),
			E('th', { 'class': 'th' }, _('Status'))
		])
	];

	var i;
	for (i = 0; i < zones.length; i++) {
		rows.push(E('tr', { 'class': 'tr' }, [
			E('td', { 'class': 'td' }, E('strong', {}, zones[i].type)),
			E('td', { 'class': 'td' }, zones[i].zone + (zones[i].policy ? (' (' + zones[i].policy + ')') : '')),
			E('td', { 'class': 'td' }, bpir4.formatTemp(zones[i].temp_mc)),
			E('td', { 'class': 'td' }, tempStatusBadge(zones[i].temp_mc, false))
		]));
	}
	for (i = 0; i < wifiSensors.length; i++) {
		rows.push(E('tr', { 'class': 'tr' }, [
			E('td', { 'class': 'td' }, E('strong', {}, 'Wi-Fi 7 BE14 (' + wifiSensors[i].band.toUpperCase() + ')')),
			E('td', { 'class': 'td' }, wifiSensors[i].hwmon + ' (' + wifiSensors[i].name + ')'),
			E('td', { 'class': 'td' }, bpir4.formatTemp(wifiSensors[i].temp_mc)),
			E('td', { 'class': 'td' }, tempStatusBadge(wifiSensors[i].temp_mc, true))
		]));
	}
	for (i = 0; i < nvmeSensors.length; i++) {
		rows.push(E('tr', { 'class': 'tr' }, [
			E('td', { 'class': 'td' }, E('strong', {}, 'M.2 NVMe SSD')),
			E('td', { 'class': 'td' }, nvmeSensors[i].hwmon + ' (' + nvmeSensors[i].name + ')'),
			E('td', { 'class': 'td' }, bpir4.formatTemp(nvmeSensors[i].temp_mc)),
			E('td', { 'class': 'td' }, tempStatusBadge(nvmeSensors[i].temp_mc, false))
		]));
	}

	return E('table', { 'class': 'table' }, rows);
}

function renderStoragePanel(storage) {
	if (!storage)
		return E('em', {}, _('Loading storage & serial telemetry...'));

	var children = [];

	// Block devices & NVMe
	var rows = [
		E('tr', { 'class': 'tr table-titles' }, [
			E('th', { 'class': 'th' }, _('Device')),
			E('th', { 'class': 'th' }, _('Type / FS')),
			E('th', { 'class': 'th' }, _('Size')),
			E('th', { 'class': 'th' }, _('Mountpoint / Model'))
		])
	];
	var blocks = storage.blocks || [];
	for (var i = 0; i < blocks.length; i++) {
		var b = blocks[i];
		rows.push(E('tr', { 'class': 'tr' }, [
			E('td', { 'class': 'td' }, E('code', {}, '/dev/' + b.name)),
			E('td', { 'class': 'td' }, b.type + (b.fstype ? (' / ' + b.fstype) : '')),
			E('td', { 'class': 'td' }, bpir4.formatBytes(b.size)),
			E('td', { 'class': 'td' }, (b.mountpoint || '-') + (b.model ? (' (' + b.model + ')') : ''))
		]));
	}
	children.push(E('table', { 'class': 'table' }, rows));

	// SMART summary for NVMe
	if (storage.smart && storage.smart.length) {
		var sItems = storage.smart.map(function(s) {
			return s.device + ' (' + s.model + '): ' + s.health +
				(s.temp_c != null ? (' \u00b7 ' + s.temp_c.toFixed(0) + '\u00b0C') : '') +
				(s.wear_pct != null ? (' \u00b7 Wear ' + s.wear_pct + '%') : '');
		});
		children.push(E('p', { 'style': 'margin-top:0.55rem' }, [
			E('span', { 'class': 'bpir4-badge bpir4-badge-ok' }, 'NVMe SMART'),
			document.createTextNode(' ' + sItems.join(' | '))
		]));
	}

	// USB & RS485 / Serial interfaces (PV / Deye / JK-BMS ready!)
	var serials = storage.serial_devices || [];
	var serText = serials.length
		? serials.map(function(d) { return d.path + ' (' + d.kind + ')'; }).join(', ')
		: _('No USB-Serial / RS485 adapters connected');
	children.push(E('p', { 'style': 'margin-top:0.45rem;font-size:0.85rem' }, [
		E('strong', {}, _('Serial / RS485 / UART ports') + ': '),
		document.createTextNode(serText)
	]));

	return E('div', {}, children);
}

function renderServicesGrid(status) {
	var svcs = status.services || [];
	if (!svcs.length)
		return E('em', {}, _('No optional services detected.'));

	var host = window.location.hostname;
	var cards = [];
	for (var i = 0; i < svcs.length; i++) {
		var s = svcs[i];
		var linkNode = null;
		if (s.url) {
			linkNode = E('a', { 'class': 'bpir4-svc-link', 'href': L.url(s.url) }, _('Open') + ' \u2192');
		} else if (s.ext_port) {
			linkNode = E('a', {
				'class': 'bpir4-svc-link',
				'href': 'http://' + host + ':' + s.ext_port + '/',
				'target': '_blank',
				'rel': 'noopener'
			}, ':' + s.ext_port + ' \u2197');
		}
		cards.push(E('div', { 'class': 'bpir4-svc-card' }, [
			E('div', { 'style': 'display:flex;justify-content:space-between;align-items:center;gap:0.4rem' }, [
				E('strong', { 'style': 'font-size:0.86rem' }, s.label),
				E('span', { 'class': 'bpir4-badge ' + (s.running ? 'bpir4-badge-ok' : 'bpir4-badge-muted') },
					s.running ? _('Running') : _('Stopped'))
			]),
			linkNode
		]));
	}
	return E('div', { 'class': 'bpir4-svc-grid' }, cards);
}

return view.extend({
	load: function() {
		bpir4.loadCSS();
		return Promise.all([
			bpir4.fetchStatus(),
			bpir4.fetchStorage()
		]);
	},

	render: function(initial) {
		var latestStatus = initial[0] || {};
		var latestStorage = initial[1] || {};

		var heroSvgHost = E('div', { 'class': 'bpir4-svg-box' });
		var nightBtnHost = E('span');
		var metricsHost = E('div');
		var portsHost = E('div');
		var radiosHost = E('div');
		var thermalsHost = E('div');
		var storageHost = E('div');
		var servicesHost = E('div');

		var actionChoices = [
			'guest_24h', 'led_night_toggle', 'fan_test', 'wifi_all_toggle',
			'wifi_6g_toggle', 'wifi_5g_toggle', 'wifi_2g_toggle',
			'wifi_reload', 'reboot', 'none'
		];

		function buildActionSelect(currentVal) {
			var opts = actionChoices.map(function(a) {
				var o = E('option', { 'value': a }, bpir4.buttonActionLabel(a));
				if (a === currentVal) o.selected = true;
				return o;
			});
			return E('select', { 'class': 'cbi-input-select' }, opts);
		}

		var wpsSelect = buildActionSelect((latestStatus.buttons || {}).wps_action || 'guest_24h');
		var quickSelect = buildActionSelect((latestStatus.buttons || {}).quick_action || 'fan_test');

		function refreshAll(st, sto) {
			if (st) latestStatus = st;
			if (sto) latestStorage = sto;

			var nightOn = !!latestStatus.leds_night_mode;
			dom.content(nightBtnHost, E('button', {
				'class': 'bpir4-action-btn ' + (nightOn ? 'bpir4-action-btn-night' : ''),
				'click': function() {
					bpir4.setLedsMode('toggle').then(function() {
						return bpir4.fetchStatus();
					}).then(function(nst) {
						refreshAll(nst, null);
					});
				}
			}, nightOn ? _('LED Night Mode: ON') : _('LED Night Mode: OFF')));

			dom.content(heroSvgHost, bpir4.renderRouterSVG(latestStatus, {
				onFanClick: function() {
					bpir4.testFan().then(function() {
						ui.addNotification(null, E('p', _('Started 5-second 100% PWM fan boost test.')), 'info');
						return bpir4.fetchStatus();
					}).then(function(nst) {
						refreshAll(nst, null);
					});
				},
				onWpsClick: function() {
					bpir4.triggerButton('wps', '').then(function(res) {
						ui.addNotification(null, E('p', _('Executed button action: %s').format(bpir4.buttonActionLabel(res.action))), 'info');
						return bpir4.fetchStatus();
					}).then(function(nst) {
						refreshAll(nst, null);
					});
				}
			}));

			dom.content(metricsHost, renderMetrics(latestStatus));
			dom.content(portsHost, renderPortsTable(latestStatus));
			dom.content(radiosHost, renderRadiosGrid(latestStatus));
			dom.content(thermalsHost, renderThermalsTable(latestStatus));
			dom.content(storageHost, renderStoragePanel(latestStorage));
			dom.content(servicesHost, renderServicesGrid(latestStatus));
		}

		refreshAll(latestStatus, latestStorage);

		poll.add(function() {
			return bpir4.fetchStatus().then(function(st) {
				refreshAll(st, null);
			});
		}, 4);

		var saveButtonsBtn = E('button', {
			'class': 'btn cbi-button cbi-button-apply',
			'click': function() {
				bpir4.setButtonsConfig(wpsSelect.value, quickSelect.value).then(function() {
					ui.addNotification(null, E('p', _('Button actions saved.')), 'info');
					return bpir4.fetchStatus();
				}).then(function(st) {
					refreshAll(st, null);
				});
			}
		}, _('Save button actions'));

		var sys = latestStatus.system || {};
		return E('div', { 'class': 'bpir4-wrap' }, [
			E('div', { 'class': 'bpir4-hero-card' }, [
				E('div', { 'class': 'bpir4-hero-header' }, [
					E('div', {}, [
						E('div', { 'class': 'bpir4-hero-title' }, (sys.model || 'Banana Pi BPI-R4') + ' \u00b7 ' + (sys.hostname || 'BPI-R4')),
						E('div', { 'class': 'bpir4-hero-subtitle' },
							(sys.release || 'OpenWrt SNAPSHOT') + ' \u00b7 Linux ' + (sys.kernel || '6.18'))
					]),
					E('div', { 'class': 'bpir4-hero-actions' }, [
						nightBtnHost,
						E('a', { 'class': 'bpir4-action-btn', 'href': L.url('admin/system/bpir4/fan'), 'style': 'text-decoration:none' }, _('Fan Tuning')),
						E('span', { 'class': 'bpir4-live-pill' }, [
							E('span', { 'class': 'bpir4-live-dot' }),
							_('Live 4s')
						])
					])
				]),
				heroSvgHost,
				E('div', { 'class': 'bpir4-legend' }, [
					E('span', { 'class': 'bpir4-legend-item' }, [ E('span', { 'class': 'bpir4-dot', 'style': 'background:#10b981' }), '2.4 GHz / GbE' ]),
					E('span', { 'class': 'bpir4-legend-item' }, [ E('span', { 'class': 'bpir4-dot', 'style': 'background:#38bdf8' }), '5 GHz / WAN' ]),
					E('span', { 'class': 'bpir4-legend-item' }, [ E('span', { 'class': 'bpir4-dot', 'style': 'background:#a78bfa' }), '6 GHz / MLO' ]),
					E('span', { 'class': 'bpir4-legend-item' }, [ E('span', { 'class': 'bpir4-dot', 'style': 'background:#f59e0b' }), '10G SFP+' ])
				])
			]),
			metricsHost,
			E('div', { 'class': 'cbi-section' }, [
				E('h3', {}, _('Wired & 10G SFP+ Ports')),
				portsHost
			]),
			E('div', { 'class': 'cbi-section' }, [
				E('h3', {}, _('Wi-Fi 7 BE14 Radios & MLO')),
				radiosHost
			]),
			E('div', { 'class': 'cbi-section' }, [
				E('h3', {}, _('Thermal Sensors')),
				thermalsHost
			]),
			E('div', { 'class': 'cbi-section' }, [
				E('h3', {}, _('Storage, NVMe SMART & RS485 / Serial Ports')),
				storageHost
			]),
			E('div', { 'class': 'cbi-section' }, [
				E('h3', {}, _('Hardware & SVG Button Actions')),
				E('div', { 'class': 'bpir4-btn-cfg-grid' }, [
					E('div', {}, [
						E('label', { 'style': 'display:block;font-weight:600;margin-bottom:0.3rem' }, _('WPS / Reset button (short press <3s)')),
						wpsSelect
					]),
					E('div', {}, [
						E('label', { 'style': 'display:block;font-weight:600;margin-bottom:0.3rem' }, _('Quick Action')),
						quickSelect
					]),
					E('div', {}, saveButtonsBtn)
				])
			]),
			E('div', { 'class': 'cbi-section' }, [
				E('h3', {}, _('Services Quick-Links')),
				servicesHost
			])
		]);
	},

	handleSaveApply: null,
	handleSave: null,
	handleReset: null
});
