'use strict';
'require dom';
'require poll';
'require ui';
'require view';
'require ax6000.common as ax6000';

function tempStatusBadge(mc, isWifi) {
	if (mc == null || isNaN(mc)) {
		return E('span', { 'class': 'ax6000-badge ax6000-badge-muted' },
			isWifi ? _('Radio off') : _('Unavailable'));
	}
	var c = mc / 1000;
	if (c >= 82)
		return E('span', { 'class': 'ax6000-badge ax6000-badge-err' }, _('Hot'));
	if (c >= 70)
		return E('span', { 'class': 'ax6000-badge ax6000-badge-warn' }, _('Warm'));
	if (c >= 55)
		return E('span', { 'class': 'ax6000-badge ax6000-badge-info' }, _('Optimal'));
	return E('span', { 'class': 'ax6000-badge ax6000-badge-ok' }, _('Cool'));
}

function renderMetrics(status) {
	var thermals = status.thermals || {};
	var ports = status.ports || {};
	var radios = status.radios || [];
	var sys = status.system || {};

	var portKeys = [ 'wan', 'lan1', 'lan2', 'lan3' ];
	var upPorts = 0;
	var i;
	for (i = 0; i < portKeys.length; i++) {
		if (ports[portKeys[i]] && ports[portKeys[i]].link)
			upPorts++;
	}

	var activeRadios = 0;
	var totalClients = 0;
	for (i = 0; i < radios.length; i++) {
		if (radios[i].up)
			activeRadios++;
		totalClients += (radios[i].clients || 0);
	}

	var lanActiveList = [];
	for (i = 1; i <= 3; i++) {
		var lp = ports['lan' + i];
		if (lp && lp.link)
			lanActiveList.push('LAN' + i + ' ' + ax6000.formatSpeed(lp.speed));
	}

	var memPct = (sys.mem_used_pct != null) ? (sys.mem_used_pct + '%') : '-';
	var memDetail = (sys.mem_used_kb != null && sys.mem_total_kb != null)
		? (Math.round(sys.mem_used_kb / 1024) + ' / ' + Math.round(sys.mem_total_kb / 1024) + ' MiB')
		: '-';
	var loadStr = (sys.load && sys.load.length >= 3) ? sys.load.join(' ') : '-';

	return E('div', { 'class': 'ax6000-grid' }, [
		E('div', { 'class': 'ax6000-metric-card' }, [
			E('div', { 'class': 'ax6000-metric-label' }, _('SoC Temperatures')),
			E('div', { 'class': 'ax6000-metric-value' }, _('CPU') + ': ' + ax6000.formatTemp(thermals.cpu_temp_mc)),
			E('div', { 'class': 'ax6000-metric-sub' },
				'GE PHY: ' + ax6000.formatTemp(thermals.gephy_temp_mc) +
				' \u00b7 UBI32: ' + ax6000.formatTemp(thermals.ubi32_temp_mc))
		]),
		E('div', { 'class': 'ax6000-metric-card' }, [
			E('div', { 'class': 'ax6000-metric-label' }, _('Wi-Fi Radios & Antennas')),
			E('div', { 'class': 'ax6000-metric-value' }, activeRadios + ' / ' + (radios.length || 3) + ' ' + _('active')),
			E('div', { 'class': 'ax6000-metric-sub' },
				_('Clients') + ': ' + totalClients + ' \u00b7 7 ' + _('external antennas'))
		]),
		E('div', { 'class': 'ax6000-metric-card' }, [
			E('div', { 'class': 'ax6000-metric-label' }, _('Wired Ports')),
			E('div', { 'class': 'ax6000-metric-value' }, upPorts + ' / 4 ' + _('active')),
			E('div', { 'class': 'ax6000-metric-sub' },
				'WAN 2.5G: ' + ((ports.wan && ports.wan.link) ? ax6000.formatSpeed(ports.wan.speed) : _('Down')) +
				' \u00b7 ' + (lanActiveList.length ? lanActiveList.join(', ') : _('LAN down')))
		]),
		E('div', { 'class': 'ax6000-metric-card' }, [
			E('div', { 'class': 'ax6000-metric-label' }, _('Memory & System')),
			E('div', { 'class': 'ax6000-metric-value' }, _('RAM') + ': ' + memPct),
			E('div', { 'class': 'ax6000-metric-sub' },
				memDetail + ' \u00b7 ' + _('Load') + ': ' + loadStr + ' \u00b7 ' + ax6000.formatUptime(sys.uptime_s))
		])
	]);
}

function renderPortsTable(status) {
	var ports = status.ports || {};
	var defs = [
		{ key: 'wan',  name: '2.5G WAN', hw: 'GMAC1 / QCA8081 PHY (mdio-1:08)' },
		{ key: 'lan1', name: 'LAN 1',    hw: 'DSA QCA8337 PHY0 (mdio-1:00)' },
		{ key: 'lan2', name: 'LAN 2',    hw: 'DSA QCA8337 PHY1 (mdio-1:01)' },
		{ key: 'lan3', name: 'LAN 3',    hw: 'DSA QCA8337 PHY2 (mdio-1:02)' }
	];

	var rows = [
		E('tr', { 'class': 'tr table-titles' }, [
			E('th', { 'class': 'th' }, _('Port')),
			E('th', { 'class': 'th' }, _('Hardware mapping')),
			E('th', { 'class': 'th' }, _('Link status')),
			E('th', { 'class': 'th' }, _('Speed')),
			E('th', { 'class': 'th' }, _('PHY LED')),
			E('th', { 'class': 'th' }, _('Traffic & errors'))
		])
	];

	for (var i = 0; i < defs.length; i++) {
		var d = defs[i];
		var p = ports[d.key] || { link: false, speed: 0, duplex: false };
		var errs = (p.rx_errors || 0) + (p.tx_errors || 0);
		var detailNodes = [];

		if (p.link) {
			detailNodes.push(document.createTextNode(p.duplex ? _('Full duplex') : _('Half duplex')));
			detailNodes.push(document.createTextNode(' \u00b7 RX ' + ax6000.formatBytes(p.rx_bytes) + ' / TX ' + ax6000.formatBytes(p.tx_bytes) + ' '));
			detailNodes.push(E('span', {
				'class': 'ax6000-badge ' + (errs > 0 ? 'ax6000-badge-warn' : 'ax6000-badge-ok')
			}, errs > 0 ? _('%d err').format(errs) : _('0 err')));
		} else if (p.rx_bytes || p.tx_bytes) {
			detailNodes.push(document.createTextNode('RX ' + ax6000.formatBytes(p.rx_bytes) + ' / TX ' + ax6000.formatBytes(p.tx_bytes)));
		} else {
			detailNodes.push(document.createTextNode('-'));
		}

		var speedBadge = p.link
			? E('span', {
				'class': 'ax6000-badge ' + (p.speed >= 2500 ? 'ax6000-badge-info' : (p.speed >= 1000 ? 'ax6000-badge-ok' : 'ax6000-badge-warn'))
			}, ax6000.formatSpeed(p.speed))
			: document.createTextNode('-');

		rows.push(E('tr', { 'class': 'tr' }, [
			E('td', { 'class': 'td' }, E('strong', {}, d.name)),
			E('td', { 'class': 'td' }, d.hw),
			E('td', { 'class': 'td' }, E('span', {
				'class': 'ax6000-badge ' + (p.link ? 'ax6000-badge-ok' : 'ax6000-badge-muted')
			}, p.link ? _('Connected') : _('Unplugged'))),
			E('td', { 'class': 'td' }, speedBadge),
			E('td', { 'class': 'td' }, E('span', { 'class': 'ax6000-led-cell' }, [
				E('span', {
					'class': 'ax6000-dot',
					'style': 'background:' + (p.phy_led_on ? '#10b981' : '#475569')
				}),
				p.phy_led_on ? _('ON') : _('OFF')
			])),
			E('td', { 'class': 'td' }, detailNodes)
		]));
	}

	return E('table', { 'class': 'table' }, rows);
}

function renderRadiosGrid(status) {
	var radios = status.radios || [];
	if (!radios.length)
		return E('em', {}, _('No Wi-Fi radios detected.'));

	var cards = [];
	for (var i = 0; i < radios.length; i++) {
		var r = radios[i];
		var st = ax6000.radioStateInfo(r);
		var badgeCls = (st.state === 'up')
			? (r.role === '5g_main' ? 'ax6000-badge-info' : (r.role === '2g_main' ? 'ax6000-badge-ok' : 'ax6000-badge-aiot'))
			: (st.state === 'dfs' ? 'ax6000-badge-warn' : 'ax6000-badge-muted');

		var antPills = [];
		var antNames;
		if (r.role === '5g_main')
			antNames = [ '5G #1', '5G #2', '5G #3', '5G #4' ];
		else if (r.role === '2g_main')
			antNames = [ '2.4G #1', '2.4G #2' ];
		else
			antNames = [ 'AIoT (' + _('Center') + ')' ];

		var mask = r.tx_ant || r.avail_tx || 0;
		for (var a = 0; a < antNames.length; a++) {
			var chOn = (st.state === 'up' || st.state === 'dfs') && (!mask || ((mask >> a) & 1));
			var pillCls = 'ax6000-ant-pill';
			if (chOn) {
				if (r.role === '5g_main') pillCls += ' ax6000-ant-pill-5g';
				else if (r.role === '2g_main') pillCls += ' ax6000-ant-pill-2g';
				else pillCls += ' ax6000-ant-pill-aiot';
			}
			antPills.push(E('span', { 'class': pillCls }, antNames[a]));
		}

		var chanText = (r.up && r.channel)
			? (_('Ch %d').format(r.channel) + (r.width ? (' \u00b7 ' + r.width) : ''))
			: ((r.channel_cfg || 'auto') + (r.htmode ? (' (' + r.htmode + ')') : ''));

		var noiseBusy = '-';
		if (r.noise != null && r.busy_pct != null)
			noiseBusy = r.noise + ' dBm / ' + r.busy_pct + '%';
		else if (r.noise != null)
			noiseBusy = r.noise + ' dBm';
		else if (r.busy_pct != null)
			noiseBusy = r.busy_pct + '%';

		var clientText = String(r.clients || 0) + (r.avg_signal != null ? (' (' + r.avg_signal + ' dBm)') : '');

		cards.push(E('div', { 'class': 'ax6000-radio-card' }, [
			E('div', { 'class': 'ax6000-radio-head' }, [
				E('div', { 'class': 'ax6000-radio-title' }, ax6000.radioRoleTitle(r.role)),
				E('span', { 'class': 'ax6000-badge ' + badgeCls }, st.label)
			]),
			E('div', { 'class': 'ax6000-ant-pills' }, antPills),
			E('div', { 'class': 'ax6000-diag-list' }, [
				E('div', { 'class': 'ax6000-diag-row' }, [
					E('span', { 'class': 'ax6000-diag-k' }, _('Device / Driver')),
					E('span', { 'class': 'ax6000-diag-v' }, (r.phy || r.uci_name) + ' \u00b7 ' + (r.driver || '-'))
				]),
				E('div', { 'class': 'ax6000-diag-row' }, [
					E('span', { 'class': 'ax6000-diag-k' }, _('SSID')),
					E('span', { 'class': 'ax6000-diag-v' }, (r.ssids && r.ssids.length) ? r.ssids.join(', ') : '-')
				]),
				E('div', { 'class': 'ax6000-diag-row' }, [
					E('span', { 'class': 'ax6000-diag-k' }, _('Channel / Width')),
					E('span', { 'class': 'ax6000-diag-v' }, chanText)
				]),
				E('div', { 'class': 'ax6000-diag-row' }, [
					E('span', { 'class': 'ax6000-diag-k' }, _('Antenna chains')),
					E('span', { 'class': 'ax6000-diag-v' }, ax6000.formatChains(r))
				]),
				E('div', { 'class': 'ax6000-diag-row' }, [
					E('span', { 'class': 'ax6000-diag-k' }, _('TX power')),
					E('span', { 'class': 'ax6000-diag-v' }, r.txpower_dbm != null ? (r.txpower_dbm.toFixed(0) + ' dBm') : '-')
				]),
				E('div', { 'class': 'ax6000-diag-row' }, [
					E('span', { 'class': 'ax6000-diag-k' }, _('Temperature')),
					E('span', { 'class': 'ax6000-diag-v' }, r.temp_mc != null ? ax6000.formatTemp(r.temp_mc) : _('Radio off'))
				]),
				E('div', { 'class': 'ax6000-diag-row' }, [
					E('span', { 'class': 'ax6000-diag-k' }, _('Noise / Busy')),
					E('span', { 'class': 'ax6000-diag-v' }, noiseBusy)
				]),
				E('div', { 'class': 'ax6000-diag-row' }, [
					E('span', { 'class': 'ax6000-diag-k' }, _('Clients / Avg RSSI')),
					E('span', { 'class': 'ax6000-diag-v' }, clientText)
				])
			]),
			E('a', { 'class': 'ax6000-svc-link', 'href': L.url('admin/network/wireless') },
				_('Open Wireless settings') + ' \u2192')
		]));
	}

	return E('div', { 'class': 'ax6000-radio-grid' }, cards);
}

function renderThermalsTable(status) {
	var thermals = status.thermals || {};
	var zones = thermals.zones || [];
	var wifiSensors = thermals.wifi_sensors || [];
	var radios = status.radios || [];

	var radioByPhy = {};
	var i;
	for (i = 0; i < radios.length; i++) {
		if (radios[i].phy)
			radioByPhy[radios[i].phy] = radios[i];
	}

	var zoneLabels = {
		'cpu-thermal':      _('SoC CPU (IPQ5018 Cortex-A53)'),
		'gephy-thermal':    _('Integrated GE PHY (IPQ5018)'),
		'ubi32-thermal':    _('Network NPU / UBI32'),
		'top-glue-thermal': _('SoC Top Glue / Substrate')
	};

	var rows = [
		E('tr', { 'class': 'tr table-titles' }, [
			E('th', { 'class': 'th' }, _('Sensor')),
			E('th', { 'class': 'th' }, _('Source')),
			E('th', { 'class': 'th' }, _('Temperature')),
			E('th', { 'class': 'th' }, _('Status'))
		])
	];

	function addTempRow(label, src, tempMc, isWifi) {
		var pct = (tempMc != null && !isNaN(tempMc)) ? Math.max(5, Math.min(100, Math.round((tempMc / 1000) / 95 * 100))) : 0;
		var c = (tempMc != null) ? (tempMc / 1000) : 0;
		var barCls = 'ax6000-bar-fill' + (c >= 82 ? ' ax6000-bar-err' : (c >= 70 ? ' ax6000-bar-warn' : (c >= 55 ? ' ax6000-bar-info' : '')));

		rows.push(E('tr', { 'class': 'tr' }, [
			E('td', { 'class': 'td' }, E('strong', {}, label)),
			E('td', { 'class': 'td' }, E('code', {}, src)),
			E('td', { 'class': 'td' }, tempMc != null ? [
				E('span', { 'class': 'ax6000-bar' }, [
					E('span', { 'class': barCls, 'style': 'width:' + pct + '%' })
				]),
				ax6000.formatTemp(tempMc)
			] : '-'),
			E('td', { 'class': 'td' }, tempStatusBadge(tempMc, isWifi))
		]));
	}

	for (i = 0; i < zones.length; i++) {
		var z = zones[i];
		addTempRow(zoneLabels[z.type] || z.type, z.type, z.temp_mc, false);
	}

	for (i = 0; i < wifiSensors.length; i++) {
		var ws = wifiSensors[i];
		var r = ws.phy ? radioByPhy[ws.phy] : null;
		var label = r ? ax6000.radioRoleTitle(r.role) : ('Wi-Fi (' + (ws.phy || ws.hwmon) + ')');
		addTempRow(label, ws.name + (ws.phy ? (' / ' + ws.phy) : ''), ws.temp_mc, true);
	}

	return E('table', { 'class': 'table' }, rows);
}

function renderLedsTable(status) {
	var leds = status.leds || {};
	var defs = [
		{ key: 'blue:power',                 label: _('System (Blue)'),     color: '#3b82f6' },
		{ key: 'yellow:power',               label: _('System (Yellow)'),   color: '#eab308' },
		{ key: 'blue:wan-online',            label: _('Internet (Blue)'),   color: '#3b82f6' },
		{ key: 'yellow:wan',                 label: _('Internet (Yellow)'), color: '#eab308' },
		{ key: 'green:wlan',                 label: _('AIoT Antenna LED'),  color: '#10b981' },
		{ key: 'green:lan',                  label: _('LAN Master LED'),    color: '#10b981' },
		{ key: 'ath10k-phy0',                label: _('AIoT RF Activity'),  color: '#22d3ee' },
		{ key: '90000.mdio-1:08:green:wan',  label: _('2.5G WAN Port PHY'), color: '#10b981' },
		{ key: '90000.mdio-1:00:green:lan',  label: _('LAN 1 Port PHY'),    color: '#10b981' },
		{ key: '90000.mdio-1:01:green:lan',  label: _('LAN 2 Port PHY'),    color: '#10b981' },
		{ key: '90000.mdio-1:02:green:lan',  label: _('LAN 3 Port PHY'),    color: '#10b981' }
	];

	var rows = [
		E('tr', { 'class': 'tr table-titles' }, [
			E('th', { 'class': 'th' }, _('LED')),
			E('th', { 'class': 'th' }, _('Sysfs')),
			E('th', { 'class': 'th' }, _('State')),
			E('th', { 'class': 'th' }, _('Trigger'))
		])
	];

	for (var i = 0; i < defs.length; i++) {
		var d = defs[i];
		var li = leds[d.key];
		if (!li)
			continue;
		var on = !!(li.active || li.brightness > 0);
		var trigLabel = (li.trigger || 'none') + (li.offloaded ? ' (HW)' : '');
		rows.push(E('tr', { 'class': 'tr' }, [
			E('td', { 'class': 'td' }, E('span', { 'class': 'ax6000-led-cell' }, [
				E('span', {
					'class': 'ax6000-dot',
					'style': 'background:' + (on ? d.color : '#475569')
				}),
				E('strong', {}, d.label)
			])),
			E('td', { 'class': 'td' }, E('code', {}, d.key)),
			E('td', { 'class': 'td' }, E('span', {
				'class': 'ax6000-badge ' + (on ? 'ax6000-badge-ok' : 'ax6000-badge-muted')
			}, on ? _('ON') : _('OFF'))),
			E('td', { 'class': 'td' }, trigLabel)
		]));
	}

	return E('table', { 'class': 'table' }, rows);
}

function renderServicesGrid(status) {
	var svcs = status.services || {};
	var host = window.location.hostname || '192.168.1.12';
	var defs = [
		{ key: 'librespeed-go', title: 'LibreSpeed (LAN Speedtest)', sub: 'http://' + host + ':8989', href: 'http://' + host + ':8989', external: true },
		{ key: 'ttyd',          title: _('Web Terminal (ttyd)'),     sub: 'http://' + host + ':7681', href: 'http://' + host + ':7681', external: true },
		{ key: 'collectd',      title: _('Statistics (collectd)'),   sub: _('RRD graphs & sensors'),  href: L.url('admin/statistics/graphs'), external: false },
		{ key: 'usteer',        title: _('Wi-Fi Roaming (usteer)'),  sub: '802.11k/v',                href: null },
		{ key: 'irqbalance',    title: 'IRQ Balance',                sub: _('CPU IRQ distribution'),  href: null },
		{ key: 'ustpd',         title: _('Loop Protection (ustp)'),  sub: 'STP / RSTP',               href: null },
		{ key: 'sqm',           title: 'SQM QoS',                    sub: 'CAKE / fq_codel',          href: null },
		{ key: 'batman_adv',    title: 'B.A.T.M.A.N. adv',           sub: _('Mesh L2 kernel module'), href: null }
	];

	var cards = [];
	for (var i = 0; i < defs.length; i++) {
		var d = defs[i];
		var s = svcs[d.key];
		if (!s || !s.installed)
			continue;

		var badgeText, badgeCls;
		if (d.key === 'batman_adv') {
			badgeText = s.running ? _('Active (bat0)') : (s.loaded ? _('Ready (idle)') : _('Stopped'));
			badgeCls = s.running ? 'ax6000-badge-ok' : (s.loaded ? 'ax6000-badge-info' : 'ax6000-badge-muted');
		} else {
			badgeText = s.running ? _('Running') : _('Stopped');
			badgeCls = s.running ? 'ax6000-badge-ok' : 'ax6000-badge-muted';
		}

		var subEl;
		if (d.href && s.running) {
			var linkAttrs = { 'class': 'ax6000-svc-link', 'href': d.href };
			if (d.external) {
				linkAttrs.target = '_blank';
				linkAttrs.rel = 'noopener';
			}
			subEl = E('a', linkAttrs, d.sub + (d.external ? ' \u2197' : ' \u2192'));
		} else {
			subEl = E('span', { 'class': 'ax6000-metric-sub' }, d.sub);
		}

		cards.push(E('div', { 'class': 'ax6000-svc-card' }, [
			E('div', { 'class': 'ax6000-svc-head' }, [
				E('strong', {}, d.title),
				E('span', { 'class': 'ax6000-badge ' + badgeCls }, badgeText)
			]),
			subEl
		]));
	}

	if (!cards.length)
		return E('em', {}, _('No optional services detected.'));

	return E('div', { 'class': 'ax6000-services-grid' }, cards);
}

return view.extend({
	load: function() {
		ax6000.loadCSS();
		return ax6000.fetchStatus();
	},

	render: function(initial) {
		var svgHost = E('div', { 'class': 'ax6000-svg-box', 'id': 'ax6000-svg-host' });
		var metricsHost = E('div', { 'id': 'ax6000-metrics-host' });
		var portsHost = E('div', { 'id': 'ax6000-ports-host' });
		var radiosHost = E('div', { 'id': 'ax6000-radios-host' });
		var thermalsHost = E('div', { 'id': 'ax6000-thermals-host' });
		var ledsHost = E('div', { 'id': 'ax6000-leds-host' });
		var servicesHost = E('div', { 'id': 'ax6000-services-host' });
		var ledBtnHost = E('span', { 'id': 'ax6000-led-btn-host' });
		var ledBusy = false;
		var btnBusy = false;

		function actionNoticeText(actionId, res) {
			var msg = (res && res.message) ? res.message : '';
			switch (actionId) {
			case 'led_night':
				return msg.indexOf('enabled') >= 0 ? _('LED night mode enabled.') : _('Front panel LEDs restored.');
			case 'wifi_5g':
				return msg.indexOf('disabled') >= 0 ? _('Wi-Fi 5 GHz disabled.') : _('Wi-Fi 5 GHz enabled.');
			case 'wifi_all':
				return msg.indexOf('disabled') >= 0 ? _('All main Wi-Fi radios disabled.') : _('All main Wi-Fi radios enabled.');
			case 'wifi_aiot':
				return msg.indexOf('disabled') >= 0 ? _('AIoT Wi-Fi radio disabled.') : _('AIoT Wi-Fi radio enabled.');
			case 'librespeed':
				return msg.indexOf('stopped') >= 0 ? _('LibreSpeed server stopped.') : _('LibreSpeed server started.');
			case 'guest_24h':
				return msg.indexOf('disabled') >= 0 ? _('Guest Wi-Fi 24h disabled.') : _('Guest Wi-Fi 24h enabled.');
			case 'wps':
				return _('WPS pairing started.');
			case 'reboot':
				return _('Rebooting router…');
			default:
				return msg || _('Action executed.');
			}
		}

		function showRebootModal() {
			ui.showModal(_('Reboot Xiaomi AX6000'), [
				E('p', {}, _('Are you sure you want to reboot the router? Active network connections will be interrupted for about 45 seconds.')),
				E('div', { 'class': 'right' }, [
					E('button', {
						'type': 'button',
						'class': 'btn',
						'click': ui.hideModal
					}, _('Cancel')),
					' ',
					E('button', {
						'type': 'button',
						'class': 'btn cbi-button cbi-button-negative important',
						'click': function(ev) {
							ev.currentTarget.setAttribute('disabled', 'disabled');
							ui.hideModal();
							ui.addNotification(null, E('p', {}, _('Rebooting router…')), 'warning');
							ax6000.rebootDevice();
						}
					}, _('Reboot now'))
				])
			]);
		}

		function handleButtonAction(btnKey, explicitAction) {
			if (explicitAction === 'reboot') {
				showRebootModal();
				return;
			}
			if (btnBusy)
				return;
			btnBusy = true;
			ax6000.triggerButton(btnKey, explicitAction || '').then(function(res) {
				var act = (res && res.action) || explicitAction || '';
				if (res && res.ok) {
					ui.addNotification(null, E('p', {}, actionNoticeText(act, res)), 'info');
				} else {
					ui.addNotification(null, E('p', {}, _('Button action failed: ') + ((res && res.error) || 'unknown')), 'danger');
				}
				return ax6000.fetchStatus();
			}).then(function(st) {
				btnBusy = false;
				updateView(st);
			}).catch(function(err) {
				btnBusy = false;
				ui.addNotification(null, E('p', {}, _('Button action failed: ') + (err ? err.message : 'RPC error')), 'danger');
			});
		}

		var svgCallbacks = {
			onButtonClick: function(btnKey, actionId) {
				handleButtonAction(btnKey, actionId);
			},
			onRebootClick: showRebootModal
		};

		var initBtns = (initial && initial.buttons) || {
			mesh_action: 'guest_24h',
			quick_action: 'wifi_5g'
		};
		var actionOpts = ax6000.getButtonActions();

		function buildActionSelect(selected) {
			return E('select', { 'class': 'cbi-input-select' }, actionOpts.map(function(o) {
				return E('option', {
					'value': o.id,
					'selected': (o.id === selected) ? 'selected' : null
				}, o.label);
			}));
		}

		var meshSelect = buildActionSelect(initBtns.mesh_action || 'guest_24h');
		var quickSelect = buildActionSelect(initBtns.quick_action || 'wifi_5g');
		var btnSaveNote = E('span', { 'class': 'ax6000-btn-save-note' }, '');

		var saveButtonsBtn = E('button', {
			'type': 'button',
			'class': 'btn cbi-button cbi-button-apply',
			'click': function() {
				saveButtonsBtn.setAttribute('disabled', 'disabled');
				btnSaveNote.textContent = _('Saving…');
				ax6000.setButtonsConfig(meshSelect.value, quickSelect.value).then(function(res) {
					saveButtonsBtn.removeAttribute('disabled');
					if (res && res.ok) {
						btnSaveNote.textContent = _('Saved (active for both physical Mesh button & SVG diagram).');
						return ax6000.fetchStatus().then(updateView);
					} else {
						btnSaveNote.textContent = _('Save failed.');
					}
				}).catch(function() {
					saveButtonsBtn.removeAttribute('disabled');
					btnSaveNote.textContent = _('Save failed.');
				});
			}
		}, _('Save button actions'));

		var buttonsConfigCard = E('div', { 'class': 'ax6000-btn-config' }, [
			E('div', { 'class': 'ax6000-btn-grid' }, [
				E('div', { 'class': 'ax6000-btn-card' }, [
					E('div', { 'class': 'ax6000-btn-card-head' }, [
						E('strong', {}, _('Mesh / Reset Button (Rear / GPIO38)')),
						E('button', {
							'type': 'button',
							'class': 'btn cbi-button',
							'click': function() { handleButtonAction('mesh', meshSelect.value); }
						}, _('Run now'))
					]),
					E('div', { 'class': 'ax6000-btn-row' }, [ meshSelect ]),
					E('div', { 'class': 'ax6000-btn-hint' }, _('Short press (<3s) runs this action; long press (≥5s) always keeps Factory Reset.'))
				]),
				E('div', { 'class': 'ax6000-btn-card' }, [
					E('div', { 'class': 'ax6000-btn-card-head' }, [
						E('strong', {}, _('Quick Action Button (Diagram SVG)')),
						E('button', {
							'type': 'button',
							'class': 'btn cbi-button',
							'click': function() { handleButtonAction('quick', quickSelect.value); }
						}, _('Run now'))
					]),
					E('div', { 'class': 'ax6000-btn-row' }, [ quickSelect ]),
					E('div', { 'class': 'ax6000-btn-hint' }, _('Clickable tactile button on the right side of the SVG router diagram.'))
				])
			]),
			E('div', { 'class': 'ax6000-btn-actions-bar' }, [
				saveButtonsBtn,
				btnSaveNote
			])
		]);

		function renderLedButton(nightMode) {
			var btn = E('button', {
				'type': 'button',
				'class': 'ax6000-led-btn' + (nightMode ? ' ax6000-led-btn-night' : ''),
				'disabled': ledBusy ? 'disabled' : null,
				'title': _('Turn off or restore all front/AIoT LEDs.'),
				'click': function() {
					if (ledBusy)
						return;
					ledBusy = true;
					renderLedButton(nightMode);
					ax6000.setLedsMode(nightMode ? 'on' : 'off').then(function() {
						return ax6000.fetchStatus();
					}).then(function(st) {
						ledBusy = false;
						updateView(st);
					}).catch(function() {
						ledBusy = false;
						renderLedButton(nightMode);
					});
				}
			}, nightMode ? _('Restore LEDs') : _('Night mode (LEDs off)'));

			dom.content(ledBtnHost, btn);
		}

		function updateView(status) {
			status = status || {};
			dom.content(svgHost, ax6000.renderRouterSVG(status, svgCallbacks));
			dom.content(metricsHost, renderMetrics(status));
			dom.content(portsHost, renderPortsTable(status));
			dom.content(radiosHost, renderRadiosGrid(status));
			dom.content(thermalsHost, renderThermalsTable(status));
			dom.content(ledsHost, renderLedsTable(status));
			dom.content(servicesHost, renderServicesGrid(status));
			renderLedButton(!!status.leds_night_mode);
		}

		updateView(initial);

		poll.add(function() {
			return ax6000.fetchStatus().then(function(status) {
				if (!document.getElementById('ax6000-svg-host'))
					return;
				updateView(status);
			});
		}, 1);

		return E('div', { 'class': 'ax6000-wrap' }, [
			E('h2', {}, _('AX6000 Info') + ' \u2014 ' + _('Hardware Overview')),
			E('div', { 'class': 'ax6000-hero-card' }, [
				E('div', { 'class': 'ax6000-hero-header' }, [
					E('div', {}, [
						E('div', { 'class': 'ax6000-hero-title' }, (initial && initial.board) || 'Xiaomi AX6000'),
						E('div', { 'class': 'ax6000-hero-subtitle' },
							_('Click antennas or radio cards for Wireless, ports for Interfaces, or deck / rear buttons to trigger actions directly.'))
					]),
					E('div', { 'class': 'ax6000-hero-actions' }, [
						ledBtnHost,
						E('div', { 'class': 'ax6000-live-pill' }, [
							E('span', { 'class': 'ax6000-live-dot' }),
							_('Live 1s refresh')
						])
					])
				]),
				svgHost,
				E('div', { 'class': 'ax6000-legend' }, [
					E('span', { 'class': 'ax6000-legend-item' }, [ E('span', { 'class': 'ax6000-dot', 'style': 'background:#22d3ee' }), '2.5G WAN' ]),
					E('span', { 'class': 'ax6000-legend-item' }, [ E('span', { 'class': 'ax6000-dot', 'style': 'background:#10b981' }), '1000M / 2.4 GHz' ]),
					E('span', { 'class': 'ax6000-legend-item' }, [ E('span', { 'class': 'ax6000-dot', 'style': 'background:#38bdf8' }), '5 GHz (QCN9024)' ]),
					E('span', { 'class': 'ax6000-legend-item' }, [ E('span', { 'class': 'ax6000-dot', 'style': 'background:#a78bfa' }), 'AIoT (QCA9887)' ]),
					E('span', { 'class': 'ax6000-legend-item' }, [ E('span', { 'class': 'ax6000-dot', 'style': 'background:#f59e0b' }), '100M / DFS' ]),
					E('span', { 'class': 'ax6000-legend-item' }, [ E('span', { 'class': 'ax6000-dot', 'style': 'background:#60a5fa' }), _('LED Blue / Yellow / Green') ])
				])
			]),
			metricsHost,
			E('div', { 'class': 'cbi-section' }, [
				E('h3', {}, _('Hardware Buttons (Physical & Diagram)')),
				buttonsConfigCard
			]),
			E('div', { 'class': 'cbi-section' }, [
				E('h3', {}, _('Ethernet Ports (2.5G WAN & 3\u00d7 1G LAN)')),
				portsHost
			]),
			E('div', { 'class': 'cbi-section' }, [
				E('h3', {}, _('Wi-Fi Radios & 7 External Antennas')),
				radiosHost
			]),
			E('div', { 'class': 'ax6000-two-col' }, [
				E('div', { 'class': 'cbi-section' }, [
					E('h3', {}, _('Thermal Sensors (Passive Cooling)')),
					thermalsHost
				]),
				E('div', { 'class': 'cbi-section' }, [
					E('h3', {}, _('LEDs (Front Panel & Port PHYs)')),
					ledsHost
				])
			]),
			E('div', { 'class': 'cbi-section' }, [
				E('h3', {}, _('AX6000 Services & Quick Links')),
				servicesHost
			])
		]);
	},

	handleSaveApply: null,
	handleSave: null,
	handleReset: null
});
