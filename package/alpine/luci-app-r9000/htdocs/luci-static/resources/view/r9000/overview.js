'use strict';
'require dom';
'require poll';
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
			var b = radios[i].band === '5g' ? '5 GHz' : (radios[i].band === '2g' ? '2.4 GHz' : radios[i].band);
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
	var defs = [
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

	var ledKeys = [
		'white:system', 'white:wan', 'white:sfp', 'white:radio',
		'white:guest', 'white:wps', 'white:usb1', 'white:usb2'
	];

	for (i = 0; i < ledKeys.length; i++) {
		var lk = ledKeys[i];
		var li = leds[lk] || { brightness: 0, trigger: 'none' };
		var on = li.brightness > 0;
		ledRows.push(E('tr', { 'class': 'tr' }, [
			E('td', { 'class': 'td' }, E('code', {}, lk)),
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
		var ledBtnHost = E('span', { 'id': 'r9000-led-btn-host' });
		var ledBusy = false;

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

			dom.content(svgHost, r9000.renderRouterSVG(status, fanRunning));
			dom.content(metricsHost, renderMetrics(status, fanRunning));
			dom.content(portsHost, renderPortsTable(status));
			dom.content(servicesHost, renderServicesGrid(status));
			dom.content(extrasHost, renderUsbAndLeds(status));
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
						E('div', { 'class': 'r9000-hero-subtitle' }, _('Click the fan to open Fan Tuning, or click an antenna / Wi-Fi card to open Wi-Fi Repair.'))
					]),
					E('div', { 'class': 'r9000-hero-actions' }, [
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
					E('span', { 'class': 'r9000-legend-item' }, [ E('span', { 'class': 'r9000-dot', 'style': 'background:#10b981' }), '1000M / USB 2.0' ]),
					E('span', { 'class': 'r9000-legend-item' }, [ E('span', { 'class': 'r9000-dot', 'style': 'background:#3b82f6' }), 'USB 3.0 (5G)' ]),
					E('span', { 'class': 'r9000-legend-item' }, [ E('span', { 'class': 'r9000-dot', 'style': 'background:#f59e0b' }), '100M / 10M' ]),
					E('span', { 'class': 'r9000-legend-item' }, [ E('span', { 'class': 'r9000-dot', 'style': 'background:#ffffff;border:1px solid #94a3b8' }), _('LED ON') ])
				])
			]),
			metricsHost,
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
