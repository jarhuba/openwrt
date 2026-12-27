'use strict';
'require dom';
'require poll';
'require ui';
'require view';
'require r9000.common as r9000';

function renderMetrics(status, fanRunning) {
	var fan = status.fan || {};
	var ports = status.ports || {};
	var usb = status.usb || {};
	var radios = status.radios || [];

	var portKeys = [ 'wan', 'lan1', 'lan2', 'lan3', 'lan4', 'lan5', 'lan6', 'sfp' ];
	var upPorts = 0;
	var i;
	for (i = 0; i < portKeys.length; i++) {
		if (ports[portKeys[i]] && ports[portKeys[i]].link)
			upPorts++;
	}

	var usbDevices = [];
	if (usb.usb1 && usb.usb1.devices)
		usbDevices = usbDevices.concat(usb.usb1.devices);
	if (usb.usb2 && usb.usb2.devices)
		usbDevices = usbDevices.concat(usb.usb2.devices);

	var wifiTemps = [];
	for (i = 0; i < radios.length; i++) {
		if (radios[i].temp_mc != null) {
			var b = radios[i].band === '5g' ? '5 GHz' : (radios[i].band === '2g' ? '2.4 GHz' : (radios[i].band === '60g' ? '60 GHz' : radios[i].band));
			wifiTemps.push(b + ': ' + r9000.formatTemp(radios[i].temp_mc));
		}
	}

	return E('div', { 'class': 'r9000-grid' }, [
		E('div', { 'class': 'r9000-metric-card' }, [
			E('div', { 'class': 'r9000-metric-label' }, _('Fan speed')),
			E('div', { 'class': 'r9000-metric-value' }, r9000.formatRpm(fan.rpm)),
			E('div', { 'class': 'r9000-metric-sub' }, [
				_('Target') + ': ' + r9000.formatRpm(fan.target_rpm) + ' \u00b7 ',
				E('span', {
					'class': 'r9000-badge ' + (fanRunning ? 'r9000-badge-ok' : 'r9000-badge-err')
				}, fanRunning ? _('Active') : _('Inactive'))
			])
		]),
		E('div', { 'class': 'r9000-metric-card' }, [
			E('div', { 'class': 'r9000-metric-label' }, _('Temperatures')),
			E('div', { 'class': 'r9000-metric-value' }, _('CPU') + ': ' + r9000.formatTemp(status.cpu_temp_mc)),
			E('div', { 'class': 'r9000-metric-sub' }, wifiTemps.length ? wifiTemps.join(' \u00b7 ') : _('Wi-Fi sensors unavailable'))
		]),
		E('div', { 'class': 'r9000-metric-card' }, [
			E('div', { 'class': 'r9000-metric-label' }, _('Wired ports')),
			E('div', { 'class': 'r9000-metric-value' }, upPorts + ' / 8 ' + _('active')),
			E('div', { 'class': 'r9000-metric-sub' },
				'SFP+: ' + ((ports.sfp && ports.sfp.link) ? r9000.formatSpeed(ports.sfp.speed) : _('Down')) +
				' \u00b7 WAN: ' + ((ports.wan && ports.wan.link) ? r9000.formatSpeed(ports.wan.speed) : _('Down')))
		]),
		E('div', { 'class': 'r9000-metric-card' }, [
			E('div', { 'class': 'r9000-metric-label' }, _('USB 3.0 ports')),
			E('div', { 'class': 'r9000-metric-value' }, usbDevices.length + ' ' + _('connected')),
			E('div', { 'class': 'r9000-metric-sub' }, usbDevices.length
				? usbDevices.map(function(d) { return d.label; }).join(', ')
				: _('No USB devices connected'))
		])
	]);
}

function renderPortsTable(status) {
	var ports = status.ports || {};
	var isDsa = (ports.switch_mode === 'dsa') || !!(ports.lan1 && ports.lan1.ifname);
	var defs = isDsa ? [
		{ key: 'wan',  name: 'WAN',      hw: 'DSA switch0 P3 (wan)' },
		{ key: 'lan1', name: 'LAN 1',    hw: 'DSA switch0 P2 (lan1)' },
		{ key: 'lan2', name: 'LAN 2',    hw: 'DSA switch0 P1 (lan2)' },
		{ key: 'lan3', name: 'LAN 3',    hw: 'DSA switch1 P4 (lan3)' },
		{ key: 'lan4', name: 'LAN 4',    hw: 'DSA switch1 P3 (lan4)' },
		{ key: 'lan5', name: 'LAN 5',    hw: 'DSA switch1 P2 (lan5)' },
		{ key: 'lan6', name: 'LAN 6',    hw: 'DSA switch1 P1 (lan6)' },
		{ key: 'sfp',  name: '10G SFP+', hw: 'eth0' }
	] : [
		{ key: 'wan',  name: 'WAN',      hw: 'switch0 P3 (eth2.2)' },
		{ key: 'lan1', name: 'LAN 1',    hw: 'switch0 P2 (eth1.1)' },
		{ key: 'lan2', name: 'LAN 2',    hw: 'switch0 P1 (eth1.1)' },
		{ key: 'lan3', name: 'LAN 3',    hw: 'switch1 P4 (eth1.1)' },
		{ key: 'lan4', name: 'LAN 4',    hw: 'switch1 P3 (eth1.1)' },
		{ key: 'lan5', name: 'LAN 5',    hw: 'switch1 P2 (eth1.1)' },
		{ key: 'lan6', name: 'LAN 6',    hw: 'switch1 P1 (eth1.1)' },
		{ key: 'sfp',  name: '10G SFP+', hw: 'eth0' }
	];

	var rows = [
		E('tr', { 'class': 'tr table-titles' }, [
			E('th', { 'class': 'th' }, _('Port')),
			E('th', { 'class': 'th' }, _('Hardware mapping')),
			E('th', { 'class': 'th' }, _('Link status')),
			E('th', { 'class': 'th' }, _('Speed')),
			E('th', { 'class': 'th' }, _('Traffic & CRC errors'))
		])
	];

	for (var i = 0; i < defs.length; i++) {
		var d = defs[i];
		var p = ports[d.key] || { link: false, speed: 0, duplex: false };
		var errs = (p.rx_errors || 0) + (p.tx_errors || 0);
		var detailNodes = [];

		if (p.link) {
			detailNodes.push(document.createTextNode(p.duplex ? _('Full duplex') : _('Half duplex')));
			if (p.rx_bytes != null && p.tx_bytes != null) {
				detailNodes.push(document.createTextNode(' \u00b7 RX ' + r9000.formatBytes(p.rx_bytes) + ' / TX ' + r9000.formatBytes(p.tx_bytes) + ' '));
			} else {
				detailNodes.push(document.createTextNode(' '));
			}
			detailNodes.push(E('span', {
				'class': 'r9000-badge ' + (errs > 0 ? 'r9000-badge-warn' : 'r9000-badge-ok')
			}, errs > 0 ? _('%d CRC err').format(errs) : _('0 err')));
		} else if (d.key === 'sfp' && p.rx_bytes != null) {
			detailNodes.push(document.createTextNode('RX ' + r9000.formatBytes(p.rx_bytes) + ' / TX ' + r9000.formatBytes(p.tx_bytes)));
		} else {
			detailNodes.push(document.createTextNode('-'));
		}

		rows.push(E('tr', { 'class': 'tr' }, [
			E('td', { 'class': 'td' }, E('strong', {}, d.name)),
			E('td', { 'class': 'td' }, d.hw),
			E('td', { 'class': 'td' }, E('span', {
				'class': 'r9000-badge ' + (p.link ? 'r9000-badge-ok' : 'r9000-badge-muted')
			}, p.link ? _('Connected') : _('Unplugged'))),
			E('td', { 'class': 'td' }, p.link ? r9000.formatSpeed(p.speed) : '-'),
			E('td', { 'class': 'td' }, detailNodes)
		]));
	}

	var out = [ E('table', { 'class': 'table' }, rows) ];

	var domInfo = ports.sfp && ports.sfp.dom;
	if (domInfo) {
		var label = [ domInfo.vendor, domInfo.part_number ].filter(Boolean).join(' ') || _('SFP+ Transceiver');
		out.push(E('div', { 'class': 'r9000-alert r9000-alert-info', 'style': 'margin-top:0.65rem' }, [
			E('strong', {}, _('10G SFP+ Optical Diagnostics (DDM/DOM)') + ': '),
			document.createTextNode(label +
				(domInfo.temp_c != null ? (' \u00b7 ' + domInfo.temp_c.toFixed(1) + ' \u00b0C') : '') +
				(domInfo.tx_power_dbm != null ? (' \u00b7 TX: ' + domInfo.tx_power_dbm.toFixed(2) + ' dBm') : '') +
				(domInfo.rx_power_dbm != null ? (' \u00b7 RX: ' + domInfo.rx_power_dbm.toFixed(2) + ' dBm') : '') +
				(domInfo.voltage_v != null ? (' \u00b7 ' + domInfo.voltage_v.toFixed(2) + ' V') : ''))
		]));
	}

	return E('div', {}, out);
}

function renderServicesGrid(status) {
	var svcs = status.services || {};
	var host = window.location.hostname || '192.168.1.11';
	var defs = [
		{ key: 'ksmbd',    title: 'SMB NAS (ksmbd)',     sub: '\\\\' + host + '\\Media', href: null },
		{ key: 'minidlna', title: 'DLNA (miniDLNA)',     sub: 'http://' + host + ':8200', href: 'http://' + host + ':8200' },
		{ key: 'ttyd',     title: _('Web Terminal (ttyd)'), sub: 'http://' + host + ':7681', href: 'http://' + host + ':7681' },
		{ key: 'dump1090', title: 'ADS-B Radar (dump1090)', sub: 'http://' + host + ':8080', href: 'http://' + host + ':8080' },
		{ key: 'hd-idle',  title: _('Disk Spindown (hd-idle)'), sub: _('Auto standby'), href: null },
		{ key: 'usteer',   title: _('Wi-Fi Roaming (usteer)'),  sub: '802.11k/v', href: null }
	];

	var cards = [];
	for (var i = 0; i < defs.length; i++) {
		var d = defs[i];
		var s = svcs[d.key];
		if (!s || !s.installed)
			continue;

		var subText = d.sub;
		if (d.key === 'dump1090' && s.running && s.aircraft != null) {
			subText = _('%d aircraft tracked').format(s.aircraft) + ' \u00b7 :8080';
		}

		var subEl = (d.href && s.running)
			? E('a', { 'class': 'r9000-svc-link', 'href': d.href, 'target': '_blank', 'rel': 'noopener' }, subText + ' \u2197')
			: E('span', { 'class': 'r9000-metric-sub' }, subText);

		cards.push(E('div', { 'class': 'r9000-svc-card' }, [
			E('div', { 'class': 'r9000-svc-head' }, [
				E('strong', {}, d.title),
				E('span', {
					'class': 'r9000-badge ' + (s.running ? 'r9000-badge-ok' : 'r9000-badge-muted')
				}, s.running ? _('Running') : _('Stopped'))
			]),
			subEl
		]));
	}

	if (!cards.length)
		return E('em', {}, _('No optional services detected.'));

	return E('div', { 'class': 'r9000-services-grid' }, cards);
}

function usbPortLabel(slot) {
	if (slot === 'usb1') return 'USB 1';
	if (slot === 'usb2') return 'USB 2';
	return '-';
}

function renderMountsTable(mounts) {
	if (!mounts || !mounts.length)
		return E('em', {}, _('No mounted USB storage partitions.'));

	var rows = [
		E('tr', { 'class': 'tr table-titles' }, [
			E('th', { 'class': 'th' }, _('Device')),
			E('th', { 'class': 'th' }, _('USB Port')),
			E('th', { 'class': 'th' }, _('Mount point')),
			E('th', { 'class': 'th' }, _('Filesystem')),
			E('th', { 'class': 'th' }, _('Usage')),
			E('th', { 'class': 'th' }, _('Free / Total'))
		])
	];

	for (var i = 0; i < mounts.length; i++) {
		var m = mounts[i];
		var pct = m.used_pct || 0;
		var barCls = 'r9000-bar-fill' + (pct >= 90 ? ' r9000-bar-err' : (pct >= 75 ? ' r9000-bar-warn' : ''));
		rows.push(E('tr', { 'class': 'tr' }, [
			E('td', { 'class': 'td' }, E('code', {}, m.device)),
			E('td', { 'class': 'td' }, usbPortLabel(m.usb_port)),
			E('td', { 'class': 'td' }, E('strong', {}, m.mount)),
			E('td', { 'class': 'td' }, m.fstype),
			E('td', { 'class': 'td' }, [
				E('span', { 'class': 'r9000-bar' }, [
					E('span', { 'class': barCls, 'style': 'width:' + Math.min(100, pct) + '%' })
				]),
				pct + '%'
			]),
			E('td', { 'class': 'td' }, r9000.formatBytes(m.avail) + ' / ' + r9000.formatBytes(m.size))
		]));
	}

	return E('table', { 'class': 'table' }, rows);
}

function renderSmartTable(storage) {
	var disks = (storage && storage.disks) ? storage.disks : [];
	if (!disks.length)
		return E('em', {}, _('No USB block disks detected.'));

	var rows = [
		E('tr', { 'class': 'tr table-titles' }, [
			E('th', { 'class': 'th' }, _('Disk')),
			E('th', { 'class': 'th' }, _('USB Port')),
			E('th', { 'class': 'th' }, _('Model')),
			E('th', { 'class': 'th' }, _('Capacity')),
			E('th', { 'class': 'th' }, _('Power state')),
			E('th', { 'class': 'th' }, _('SMART health')),
			E('th', { 'class': 'th' }, _('Temperature'))
		])
	];

	for (var i = 0; i < disks.length; i++) {
		var d = disks[i];
		var pwrBadge = d.power_state === 'standby'
			? E('span', { 'class': 'r9000-badge r9000-badge-muted' }, _('Standby (sleeping)'))
			: (d.power_state === 'active'
				? E('span', { 'class': 'r9000-badge r9000-badge-ok' }, _('Active'))
				: E('span', { 'class': 'r9000-badge r9000-badge-muted' }, '-'));

		var healthBadge = d.smart_health === 'passed'
			? E('span', { 'class': 'r9000-badge r9000-badge-ok' }, _('OK'))
			: (d.smart_health === 'failed'
				? E('span', { 'class': 'r9000-badge r9000-badge-err' }, _('FAILED'))
				: E('span', { 'class': 'r9000-badge r9000-badge-muted' }, d.power_state === 'standby' ? _('Standby') : '-'));

		rows.push(E('tr', { 'class': 'tr' }, [
			E('td', { 'class': 'td' }, E('code', {}, d.device)),
			E('td', { 'class': 'td' }, usbPortLabel(d.usb_port)),
			E('td', { 'class': 'td' }, E('strong', {}, d.model)),
			E('td', { 'class': 'td' }, r9000.formatBytes(d.size)),
			E('td', { 'class': 'td' }, pwrBadge),
			E('td', { 'class': 'td' }, healthBadge),
			E('td', { 'class': 'td' }, d.temp_c != null ? (d.temp_c + ' \u00b0C') : '-')
		]));
	}

	return E('table', { 'class': 'table' }, rows);
}

function renderUsbAndLeds(status) {
	var usb = status.usb || {};
	var leds = status.leds || {};

	var usbRows = [
		E('tr', { 'class': 'tr table-titles' }, [
			E('th', { 'class': 'th' }, _('USB Port')),
			E('th', { 'class': 'th' }, _('Status')),
			E('th', { 'class': 'th' }, _('Connected device')),
			E('th', { 'class': 'th' }, _('Speed'))
		])
	];

	var uDefs = [
		{ key: 'usb1', label: 'USB 1 (Front-left)' },
		{ key: 'usb2', label: 'USB 2 (Rear-left)' }
	];

	var i;
	for (i = 0; i < uDefs.length; i++) {
		var ud = uDefs[i];
		var ui = usb[ud.key] || { connected: false, devices: [] };
		var dev = (ui.devices && ui.devices.length) ? ui.devices[0] : null;
		var spd = dev ? (dev.speed >= 5000 ? '5000 Mbps (USB 3.0)' : (dev.speed + ' Mbps (USB 2.0)')) : '-';

		usbRows.push(E('tr', { 'class': 'tr' }, [
			E('td', { 'class': 'td' }, E('strong', {}, ud.label)),
			E('td', { 'class': 'td' }, E('span', {
				'class': 'r9000-badge ' + (ui.connected ? 'r9000-badge-ok' : 'r9000-badge-muted')
			}, ui.connected ? _('Connected') : _('Empty'))),
			E('td', { 'class': 'td' }, dev ? (dev.label + (dev.vid ? ' [' + dev.vid + ':' + dev.pid + ']' : '')) : '-'),
			E('td', { 'class': 'td' }, spd)
		]));
	}

	var ledRows = [
		E('tr', { 'class': 'tr table-titles' }, [
			E('th', { 'class': 'th' }, _('LED')),
			E('th', { 'class': 'th' }, _('State')),
			E('th', { 'class': 'th' }, _('Trigger'))
		])
	];

	var radios = status.radios || [];
	var phy2g = null, phy5g = null, phy60g = null;
	for (i = 0; i < radios.length; i++) {
		if (radios[i].band === '2g' && radios[i].phy)
			phy2g = 'ath10k-' + radios[i].phy;
		else if (radios[i].band === '5g' && radios[i].phy)
			phy5g = 'ath10k-' + radios[i].phy;
		else if (radios[i].band === '60g' && radios[i].phy)
			phy60g = 'wil6210-' + radios[i].phy;
	}

	function ledFriendlyLabel(lk) {
		if (lk === 'white:power' || lk === 'white:system') return _('Power');
		if (lk === 'white:wan') return 'WAN';
		if (lk === 'white:sfp') return '10G SFP+';
		if (phy2g && lk === phy2g) return 'Wi-Fi 2.4 GHz';
		if (phy5g && lk === phy5g) return 'Wi-Fi 5 GHz';
		if ((phy60g && lk === phy60g) || lk.indexOf('wil6210-') === 0) return 'WiGig 60 GHz';
		if (lk === 'blue:antenna') return _('Antenna Blue LEDs (×4)');
		if (lk === 'white:wlan-2' || lk === 'white:guest') return _('Guest Wi-Fi');
		if (lk === 'white:wlan-1' || lk === 'white:radio') return _('Wi-Fi Button');
		if (lk === 'white:wps') return 'WPS';
		if (lk === 'white:usb-1' || lk === 'white:usb1') return 'USB 1';
		if (lk === 'white:usb-2' || lk === 'white:usb2') return 'USB 2';
		var qm = lk.match(/^qca8k-[^:]+:[^:]+:(white|amber):(lan-[1-6]|wan)$/);
		if (qm) {
			var colorName = (qm[1] === 'amber') ? _('Amber') : _('White');
			var portName = (qm[2] === 'wan') ? 'WAN PHY' : qm[2].replace('lan-', 'LAN ');
			return portName + ' (' + colorName + ')';
		}
		return '';
	}

	var preferredLedOrder = [
		'white:power', 'white:system', 'white:wan', 'white:sfp'
	];
	if (phy2g) preferredLedOrder.push(phy2g);
	if (phy5g) preferredLedOrder.push(phy5g);
	if (phy60g) preferredLedOrder.push(phy60g);
	preferredLedOrder = preferredLedOrder.concat([
		'ath10k-phy2', 'ath10k-phy1', 'ath10k-phy0', 'wil6210-phy0',
		'blue:antenna',
		'white:wlan-2', 'white:guest', 'white:wlan-1', 'white:radio',
		'white:wps', 'white:usb-1', 'white:usb1', 'white:usb-2', 'white:usb2'
	]);
	var seenLeds = {};
	var ledKeys = [];
	for (i = 0; i < preferredLedOrder.length; i++) {
		if (leds[preferredLedOrder[i]] && !seenLeds[preferredLedOrder[i]]) {
			ledKeys.push(preferredLedOrder[i]);
			seenLeds[preferredLedOrder[i]] = true;
		}
	}
	Object.keys(leds).sort().forEach(function(k) {
		if (!seenLeds[k])
			ledKeys.push(k);
	});
	if (!ledKeys.length) {
		ledKeys = [
			'white:power', 'white:wan', 'white:sfp', 'white:wlan-1',
			'white:wlan-2', 'white:wps', 'white:usb-1', 'white:usb-2'
		];
	}

	for (i = 0; i < ledKeys.length; i++) {
		var lk = ledKeys[i];
		var li = leds[lk] || { brightness: 0, trigger: 'none' };
		var on = li.brightness > 0;
		var friendly = ledFriendlyLabel(lk);
		ledRows.push(E('tr', { 'class': 'tr' }, [
			E('td', { 'class': 'td' }, friendly
				? [ E('strong', {}, friendly), ' ', E('code', { 'style': 'opacity:0.75;font-size:0.85em' }, lk) ]
				: E('code', {}, lk)),
			E('td', { 'class': 'td' }, E('span', {
				'class': 'r9000-badge ' + (on ? 'r9000-badge-ok' : 'r9000-badge-muted')
			}, on ? _('ON') : _('OFF'))),
			E('td', { 'class': 'td' }, li.trigger || 'none')
		]));
	}

	return E('div', { 'class': 'r9000-wrap' }, [
		E('div', { 'class': 'cbi-section' }, [
			E('h3', {}, _('USB 3.0 Ports')),
			E('table', { 'class': 'table' }, usbRows)
		]),
		E('div', { 'class': 'cbi-section' }, [
			E('h3', {}, _('Mounted USB Storage')),
			renderMountsTable(status.mounts || [])
		]),
		E('div', { 'class': 'cbi-section' }, [
			E('h3', {}, _('Front Panel LEDs')),
			E('table', { 'class': 'table' }, ledRows)
		])
	]);
}

return view.extend({
	load: function() {
		r9000.loadCSS();
		return Promise.all([
			r9000.fetchAll(),
			r9000.fetchStorage()
		]).then(function(res) {
			return {
				live: res[0],
				storage: res[1]
			};
		});
	},

	render: function(initial) {
		var svgHost = E('div', { 'class': 'r9000-svg-box', 'id': 'r9000-svg-host' });
		var metricsHost = E('div', { 'id': 'r9000-metrics-host' });
		var portsHost = E('div', { 'id': 'r9000-ports-host' });
		var servicesHost = E('div', { 'id': 'r9000-services-host' });
		var extrasHost = E('div', { 'id': 'r9000-extras-host' });
		var smartHost = E('div', { 'id': 'r9000-smart-host' });
		var guestBtnHost = E('span', { 'id': 'r9000-guest-btn-host' });
		var antLedBtnHost = E('span', { 'id': 'r9000-ant-led-btn-host' });
		var ledBtnHost = E('span', { 'id': 'r9000-led-btn-host' });
		var ledBusy = false;
		var antLedBusy = false;
		var btnBusy = false;

		function actionNoticeText(actionId, res) {
			var msg = (res && res.message) ? res.message : '';
			switch (actionId) {
			case 'guest_24h':
				return msg.indexOf('disabled') >= 0
					? _('Guest 24h Wi-Fi disabled (synced to peers).')
					: _('Guest 24h Wi-Fi enabled for 24h (~10m range, synced to peers).');
			case 'led_night':
				return msg.indexOf('enabled') >= 0 ? _('LED night mode enabled.') : _('Front panel LEDs restored.');
			case 'fan_boost':
				return msg.indexOf('stopped') >= 0 ? _('Fan turbo boost cancelled.') : (_('Fan turbo boost started') + (msg ? (' (' + msg + ')') : '.'));
			case 'wifi_5g':
				return msg.indexOf('disabled') >= 0 ? _('Wi-Fi 5 GHz disabled.') : _('Wi-Fi 5 GHz enabled.');
			case 'wifi_60g':
				return msg.indexOf('disabled') >= 0 ? _('Wi-Fi 60 GHz WiGig disabled.') : _('Wi-Fi 60 GHz WiGig enabled.');
			case 'wifi_all':
				return msg.indexOf('disabled') >= 0 ? _('All Wi-Fi radios disabled.') : _('All Wi-Fi radios enabled.');
			case 'dump1090':
				return msg.indexOf('stopped') >= 0 ? _('ADS-B radar (dump1090) stopped.') : _('ADS-B radar (dump1090) started.');
			case 'usb_standby':
				return _('USB drives sent to standby.') + (msg ? (' (' + msg + ')') : '');
			case 'usb_umount':
				return _('USB safe unmount completed.') + (msg ? (' (' + msg + ')') : '');
			case 'wps':
				return _('WPS pairing started.');
			default:
				return msg || _('Action executed.');
			}
		}

		function handleButtonAction(btnKey, explicitAction) {
			if (btnBusy)
				return;
			btnBusy = true;
			r9000.triggerButton(btnKey, explicitAction || '').then(function(res) {
				var act = (res && res.action) || explicitAction || '';
				if (res && res.ok) {
					ui.addNotification(null, E('p', {}, actionNoticeText(act, res)), 'info');
				} else {
					ui.addNotification(null, E('p', {}, _('Button action failed: ') + ((res && res.error) || 'unknown')), 'danger');
				}
				return r9000.fetchAll();
			}).then(function(data) {
				btnBusy = false;
				updateView(data);
			}).catch(function(err) {
				btnBusy = false;
				ui.addNotification(null, E('p', {}, _('Button action failed: ') + (err ? err.message : '')), 'danger');
			});
		}

		function handleRebootClick() {
			ui.showModal(_('Reboot Router'), [
				E('p', {}, _('Are you sure you want to reboot Netgear Nighthawk X10 R9000 now? Active network and NAS connections will briefly disconnect.')),
				E('div', { 'class': 'right' }, [
					E('button', {
						'type': 'button',
						'class': 'btn',
						'click': ui.hideModal
					}, _('Cancel')),
					' ',
					E('button', {
						'type': 'button',
						'class': 'btn cbi-button-negative important',
						'click': function() {
							ui.hideModal();
							ui.showModal(_('Rebooting…'), [
								E('p', { 'class': 'spinning' }, _('Waiting for device to restart…'))
							]);
							r9000.rebootDevice().then(function() {
								ui.awaitReconnect();
							});
						}
					}, _('Reboot now'))
				])
			]);
		}

		var svgCallbacks = {
			onButtonClick: function(btnKey, explicitAction) {
				handleButtonAction(btnKey, explicitAction || '');
			},
			onRebootClick: handleRebootClick
		};

		// Interactive Hardware Buttons Configuration Card (isolated from 1s poll DOM refreshes)
		var initBtns = (initial.live.status && initial.live.status.buttons) || {
			wps_action: 'guest_24h',
			wifi_action: 'fan_boost',
			fan_boost_rpm: 3000,
			fan_boost_duration: 60
		};
		var actionList = r9000.getButtonActions();

		function makeActionSelect(selectedId) {
			var opts = [];
			for (var i = 0; i < actionList.length; i++) {
				opts.push(E('option', {
					'value': actionList[i].id,
					'selected': actionList[i].id === selectedId ? 'selected' : null
				}, actionList[i].label));
			}
			return E('select', { 'class': 'cbi-input-select' }, opts);
		}

		var wpsSelect = makeActionSelect(initBtns.wps_action || 'guest_24h');
		var wifiSelect = makeActionSelect(initBtns.wifi_action || 'fan_boost');
		var rpmInput = E('input', {
			'type': 'number',
			'class': 'cbi-input-text',
			'min': '1500',
			'max': '4500',
			'step': '100',
			'value': String(initBtns.fan_boost_rpm || 3000),
			'style': 'width:6.2rem'
		});
		var durInput = E('input', {
			'type': 'number',
			'class': 'cbi-input-text',
			'min': '5',
			'max': '300',
			'step': '5',
			'value': String(initBtns.fan_boost_duration || 60),
			'style': 'width:5.5rem'
		});
		var boostRow = E('div', { 'class': 'r9000-btn-boost-row' }, [
			E('span', { 'class': 'r9000-btn-boost-label' }, _('Fan Turbo Boost parameters') + ':'),
			E('label', {}, [ _('Target RPM'), ' ', rpmInput ]),
			E('label', {}, [ _('Duration (s)'), ' ', durInput ])
		]);
		var btnSaveNote = E('span', { 'class': 'r9000-btn-save-note' }, '');

		function syncBoostVisibility() {
			var show = (wpsSelect.value === 'fan_boost' || wifiSelect.value === 'fan_boost');
			boostRow.style.display = show ? '' : 'none';
		}
		wpsSelect.addEventListener('change', syncBoostVisibility);
		wifiSelect.addEventListener('change', syncBoostVisibility);
		syncBoostVisibility();

		var saveButtonsBtn = E('button', {
			'type': 'button',
			'class': 'btn cbi-button cbi-button-apply',
			'click': function() {
				var rpmVal = parseInt(rpmInput.value, 10) || 3000;
				var durVal = parseInt(durInput.value, 10) || 60;
				saveButtonsBtn.setAttribute('disabled', 'disabled');
				btnSaveNote.textContent = _('Saving…');
				r9000.setButtonsConfig(wpsSelect.value, wifiSelect.value, rpmVal, durVal).then(function(res) {
					saveButtonsBtn.removeAttribute('disabled');
					if (res && res.ok) {
						if (res.buttons) {
							rpmInput.value = String(res.buttons.fan_boost_rpm || rpmVal);
							durInput.value = String(res.buttons.fan_boost_duration || durVal);
						}
						btnSaveNote.textContent = _('Saved (active for both SVG & physical buttons).');
						return r9000.fetchAll().then(updateView);
					} else {
						btnSaveNote.textContent = _('Save failed.');
					}
				}).catch(function() {
					saveButtonsBtn.removeAttribute('disabled');
					btnSaveNote.textContent = _('Save failed.');
				});
			}
		}, _('Save button actions'));

		var buttonsConfigCard = E('div', { 'class': 'r9000-btn-config' }, [
			E('div', { 'class': 'r9000-btn-grid' }, [
				E('div', { 'class': 'r9000-btn-card' }, [
					E('div', { 'class': 'r9000-btn-card-head' }, [
						E('strong', {}, _('WPS Button (Front-Left / GPIO4_0)')),
						E('button', {
							'type': 'button',
							'class': 'btn cbi-button',
							'click': function() { handleButtonAction('wps', wpsSelect.value); }
						}, _('Run now'))
					]),
					E('div', { 'class': 'r9000-btn-row' }, [ wpsSelect ])
				]),
				E('div', { 'class': 'r9000-btn-card' }, [
					E('div', { 'class': 'r9000-btn-card-head' }, [
						E('strong', {}, _('Wi-Fi Button (Front-Right / GPIO0_5)')),
						E('button', {
							'type': 'button',
							'class': 'btn cbi-button',
							'click': function() { handleButtonAction('wifi', wifiSelect.value); }
						}, _('Run now'))
					]),
					E('div', { 'class': 'r9000-btn-row' }, [ wifiSelect ])
				])
			]),
			boostRow,
			E('div', { 'class': 'r9000-btn-actions-bar' }, [
				saveButtonsBtn,
				btnSaveNote
			])
		]);

		function renderGuestButton(guest) {
			if (!guest || !guest.configured) {
				dom.content(guestBtnHost, '');
				return;
			}
			var label = guest.active
				? (_('Guest 24h') + ': ' + (guest.remaining_sec > 0 ? r9000.formatDuration(guest.remaining_sec) : _('ON')) +
					(guest.clients > 0 ? (' \u00b7 ' + guest.clients + ' STA') : ''))
				: (_('Guest 24h') + ': ' + _('OFF'));
			var tip = guest.ssid + ' (' + _('10m range limit') + ': ' + guest.rssi_assoc + ' / ' + guest.rssi_kick + ' dBm)' +
				(guest.peers && guest.peers.length ? (' \u00b7 ' + _('Synced peers') + ': ' + guest.peers.join(', ')) : '');

			var btn = E('button', {
				'type': 'button',
				'class': 'r9000-led-btn' + (guest.active ? ' r9000-guest-btn-active' : ''),
				'disabled': btnBusy ? 'disabled' : null,
				'title': tip,
				'click': function() {
					handleButtonAction('', 'guest_24h');
				}
			}, label);

			dom.content(guestBtnHost, btn);
		}

		function renderAntLedButton(hwLeds, nightMode) {
			var on = (!hwLeds || hwLeds.antenna_led_live !== false) && !nightMode;
			var btn = E('button', {
				'type': 'button',
				'class': 'r9000-led-btn' + (on ? '' : ' r9000-led-btn-night'),
				'disabled': (antLedBusy || nightMode) ? 'disabled' : null,
				'title': _('Toggle all 4 blue antenna paddle LEDs (shared PCA9554 pin 0).'),
				'click': function() {
					if (antLedBusy || nightMode)
						return;
					antLedBusy = true;
					renderAntLedButton(hwLeds, nightMode);
					var curLan = (hwLeds && hwLeds.lan_led_mode) || 'auto';
					r9000.setHwLeds(!on, curLan).then(function() {
						return r9000.fetchAll();
					}).then(function(data) {
						antLedBusy = false;
						updateView(data);
					}).catch(function() {
						antLedBusy = false;
						renderAntLedButton(hwLeds, nightMode);
					});
				}
			}, _('Ant LEDs') + ': ' + (on ? _('ON') : _('OFF')));

			dom.content(antLedBtnHost, btn);
		}

		function renderLedButton(nightMode) {
			var btn = E('button', {
				'type': 'button',
				'class': 'r9000-led-btn' + (nightMode ? ' r9000-led-btn-night' : ''),
				'disabled': ledBusy ? 'disabled' : null,
				'title': _('Also toggled by a short press of the physical WPS button.'),
				'click': function() {
					if (ledBusy)
						return;
					ledBusy = true;
					renderLedButton(nightMode);
					r9000.setLedsMode(nightMode ? 'on' : 'off').then(function() {
						return r9000.fetchAll();
					}).then(function(data) {
						ledBusy = false;
						updateView(data);
					}).catch(function() {
						ledBusy = false;
						renderLedButton(nightMode);
					});
				}
			}, nightMode ? _('Restore LEDs') : _('Night mode (LEDs off)'));

			dom.content(ledBtnHost, btn);
		}

		function updateView(data) {
			var status = data.status || {};
			var fanRunning = !!data.fanRunning;

			dom.content(svgHost, r9000.renderRouterSVG(status, fanRunning, svgCallbacks));
			dom.content(metricsHost, renderMetrics(status, fanRunning));
			dom.content(portsHost, renderPortsTable(status));
			dom.content(servicesHost, renderServicesGrid(status));
			dom.content(extrasHost, renderUsbAndLeds(status));
			renderGuestButton(status.guest);
			renderAntLedButton(status.hw_leds, !!status.leds_night_mode);
			renderLedButton(!!status.leds_night_mode);
		}

		function refreshSmart(btnEl) {
			if (btnEl)
				btnEl.setAttribute('disabled', 'disabled');
			r9000.fetchStorage().then(function(st) {
				dom.content(smartHost, renderSmartTable(st));
				if (btnEl)
					btnEl.removeAttribute('disabled');
			}).catch(function() {
				if (btnEl)
					btnEl.removeAttribute('disabled');
			});
		}

		updateView(initial.live);
		dom.content(smartHost, renderSmartTable(initial.storage));

		poll.add(function() {
			return r9000.fetchAll().then(function(data) {
				if (!document.getElementById('r9000-svg-host'))
					return;
				updateView(data);
			});
		}, 1);

		var smartRefreshBtn = E('button', {
			'type': 'button',
			'class': 'btn cbi-button',
			'click': function(ev) { refreshSmart(ev.currentTarget); }
		}, _('Refresh SMART (no spin-up)'));

		return E('div', { 'class': 'r9000-wrap' }, [
			E('h2', {}, _('R9000 Configuration') + ' \u2014 ' + _('Hardware Overview')),
			E('div', { 'class': 'r9000-hero-card' }, [
				E('div', { 'class': 'r9000-hero-header' }, [
					E('div', {}, [
						E('div', { 'class': 'r9000-hero-title' }, (initial.live.status && initial.live.status.board) || 'Netgear Nighthawk X10 R9000'),
						E('div', { 'class': 'r9000-hero-subtitle' }, _('Click the fan for Fan Tuning, 5/2.4 GHz for Wi-Fi Repair, 60 GHz WiGig to toggle ON/OFF, or front/rear buttons to trigger actions.'))
					]),
					E('div', { 'class': 'r9000-hero-actions' }, [
						guestBtnHost,
						antLedBtnHost,
						ledBtnHost,
						E('div', { 'class': 'r9000-live-pill' }, [
							E('span', { 'class': 'r9000-live-dot' }),
							_('Live 1s refresh')
						])
					])
				]),
				svgHost,
				E('div', { 'class': 'r9000-legend' }, [
					E('span', { 'class': 'r9000-legend-item' }, [ E('span', { 'class': 'r9000-dot', 'style': 'background:#22d3ee' }), '10G SFP+' ]),
					E('span', { 'class': 'r9000-legend-item' }, [ E('span', { 'class': 'r9000-dot', 'style': 'background:#a855f7' }), '60 GHz WiGig' ]),
					E('span', { 'class': 'r9000-legend-item' }, [ E('span', { 'class': 'r9000-dot', 'style': 'background:#10b981' }), '1000M / USB 2.0' ]),
					E('span', { 'class': 'r9000-legend-item' }, [ E('span', { 'class': 'r9000-dot', 'style': 'background:#3b82f6' }), 'USB 3.0 (5G)' ]),
					E('span', { 'class': 'r9000-legend-item' }, [ E('span', { 'class': 'r9000-dot', 'style': 'background:#f59e0b' }), '100M / 10M' ]),
					E('span', { 'class': 'r9000-legend-item' }, [ E('span', { 'class': 'r9000-dot', 'style': 'background:#ffffff;border:1px solid #94a3b8' }), _('LED ON') ])
				])
			]),
			metricsHost,
			E('div', { 'class': 'cbi-section' }, [
				E('h3', {}, _('Hardware Buttons (Physical & Diagram)')),
				buttonsConfigCard
			]),
			E('div', { 'class': 'cbi-section' }, [
				E('h3', {}, _('Ethernet & 10G SFP+ Ports')),
				portsHost
			]),
			E('div', { 'class': 'cbi-section' }, [
				E('h3', {}, _('R9000 Services & Quick Links')),
				servicesHost
			]),
			extrasHost,
			E('div', { 'class': 'cbi-section' }, [
				E('div', { 'class': 'r9000-section-head' }, [
					E('h3', {}, _('USB Disks & SMART Health')),
					smartRefreshBtn
				]),
				smartHost
			])
		]);
	},

	handleSaveApply: null,
	handleSave: null,
	handleReset: null
});
