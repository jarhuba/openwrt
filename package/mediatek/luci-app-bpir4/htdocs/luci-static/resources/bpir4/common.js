'use strict';
'require baseclass';
'require rpc';

var SVG_NS = 'http://www.w3.org/2000/svg';

var callGetStatus = rpc.declare({
	object: 'luci.bpir4',
	method: 'get_status',
	expect: {}
});

var callGetStorage = rpc.declare({
	object: 'luci.bpir4',
	method: 'get_storage',
	expect: {}
});

var callSetLedsMode = rpc.declare({
	object: 'luci.bpir4',
	method: 'set_leds_mode',
	params: [ 'mode' ],
	expect: {}
});

var callTestFan = rpc.declare({
	object: 'luci.bpir4',
	method: 'test_fan',
	expect: {}
});

var callTriggerButton = rpc.declare({
	object: 'luci.bpir4',
	method: 'trigger_button',
	params: [ 'button', 'action' ],
	expect: {}
});

var callSetButtonsConfig = rpc.declare({
	object: 'luci.bpir4',
	method: 'set_buttons_config',
	params: [ 'wps_action', 'quick_action' ],
	expect: {}
});

function S(tag, attrs, children) {
	var el = document.createElementNS(SVG_NS, tag);
	if (attrs) {
		for (var k in attrs) {
			if (attrs[k] !== null && attrs[k] !== undefined)
				el.setAttribute(k, String(attrs[k]));
		}
	}
	if (children !== undefined && children !== null) {
		if (Array.isArray(children)) {
			for (var i = 0; i < children.length; i++) {
				if (children[i] != null)
					el.appendChild(typeof children[i] === 'string'
						? document.createTextNode(children[i])
						: children[i]);
			}
		} else if (typeof children === 'string') {
			el.appendChild(document.createTextNode(children));
		} else {
			el.appendChild(children);
		}
	}
	return el;
}

function loadCSS() {
	if (document.getElementById('bpir4-css'))
		return;
	var link = document.createElement('link');
	link.id = 'bpir4-css';
	link.rel = 'stylesheet';
	var ver = (window.L && L.env && L.env.resource_version) ? ('?v=' + encodeURIComponent(L.env.resource_version)) : '';
	link.href = L.resource('bpir4/bpir4.css') + ver;
	document.head.appendChild(link);
}

function formatTemp(mc) {
	if (mc == null || isNaN(mc))
		return '-';
	return (mc / 1000).toFixed(1) + ' \u00b0C';
}

function formatSpeed(mbps) {
	if (!mbps || mbps <= 0)
		return _('Down');
	if (mbps >= 10000)
		return (mbps / 1000) + ' Gbps';
	if (mbps >= 1000)
		return (mbps / 1000).toFixed(mbps % 1000 ? 1 : 0) + ' Gbps';
	return mbps + ' Mbps';
}

function formatBytes(b) {
	if (b == null || isNaN(b))
		return '0 B';
	var units = [ 'B', 'KiB', 'MiB', 'GiB', 'TiB' ];
	var u = 0;
	var v = Number(b);
	while (v >= 1024 && u < units.length - 1) {
		v /= 1024;
		u++;
	}
	return (u === 0 ? v.toFixed(0) : v.toFixed(1)) + ' ' + units[u];
}

function formatUptime(sec) {
	if (sec == null || isNaN(sec))
		return '-';
	var d = Math.floor(sec / 86400);
	var h = Math.floor((sec % 86400) / 3600);
	var m = Math.floor((sec % 3600) / 60);
	if (d > 0)
		return d + 'd ' + h + 'h ' + m + 'm';
	if (h > 0)
		return h + 'h ' + m + 'm';
	return m + 'm';
}

function radioBandTitle(band) {
	if (band === '6g') return '6 GHz Wi-Fi 7 (320 MHz)';
	if (band === '5g') return '5 GHz Wi-Fi 7 (160 MHz)';
	if (band === '2g') return '2.4 GHz Wi-Fi 7 (40 MHz)';
	return String(band || 'Wi-Fi');
}

function buttonActionLabel(act) {
	var labels = {
		'none': _('Disabled (no action)'),
		'guest_24h': _('Toggle Guest Wi-Fi 2.4 GHz (24h synced)'),
		'led_night_toggle': _('Toggle LED night mode'),
		'wifi_all_toggle': _('Toggle all Wi-Fi radios'),
		'wifi_6g_toggle': _('Toggle 6 GHz Wi-Fi'),
		'wifi_5g_toggle': _('Toggle 5 GHz Wi-Fi'),
		'wifi_2g_toggle': _('Toggle 2.4 GHz Wi-Fi'),
		'fan_test': _('Run 5s 100% fan boost test'),
		'wifi_reload': _('Reload Wi-Fi radios'),
		'reboot': _('Reboot router')
	};
	return labels[act] || act;
}

function renderRouterSVG(status, callbacks) {
	var cb = callbacks || {};
	var ports = status.ports || {};
	var radios = status.radios || [];
	var fan = status.fan || {};
	var leds = status.leds || {};
	var nightMode = !!status.leds_night_mode;
	var usbDevs = status.usb_devices || [];
	var nvmeDrives = status.nvme_drives || [];
	var wifiInfo = status.wifi || {};

	var r2 = null, r5 = null, r6 = null;
	for (var i = 0; i < radios.length; i++) {
		if (radios[i].band === '2g') r2 = radios[i];
		else if (radios[i].band === '5g') r5 = radios[i];
		else if (radios[i].band === '6g') r6 = radios[i];
	}

	var up2 = !!(r2 && r2.up);
	var up5 = !!(r5 && r5.up);
	var up6 = !!(r6 && r6.up);
	var mloOn = !!(wifiInfo.mlo_ifaces && wifiInfo.mlo_ifaces.length > 0);
	var fanPct = (fan.pwm_pct != null) ? fan.pwm_pct : 0;

	var nodes = [];

	// Defs
	nodes.push(S('defs', {}, [
		S('linearGradient', { id: 'bpi-metal', x1: '0%', y1: '0%', x2: '0%', y2: '100%' }, [
			S('stop', { offset: '0%', 'stop-color': '#2c3648' }),
			S('stop', { offset: '45%', 'stop-color': '#1a2232' }),
			S('stop', { offset: '100%', 'stop-color': '#0f1623' })
		]),
		S('linearGradient', { id: 'bpi-top', x1: '0%', y1: '0%', x2: '100%', y2: '100%' }, [
			S('stop', { offset: '0%', 'stop-color': '#253044' }),
			S('stop', { offset: '100%', 'stop-color': '#131b2b' })
		]),
		S('linearGradient', { id: 'bpi-ant', x1: '0%', y1: '0%', x2: '100%', y2: '0%' }, [
			S('stop', { offset: '0%', 'stop-color': '#475569' }),
			S('stop', { offset: '50%', 'stop-color': '#1e293b' }),
			S('stop', { offset: '100%', 'stop-color': '#334155' })
		]),
		S('linearGradient', { id: 'bpi-gold', x1: '0%', y1: '0%', x2: '100%', y2: '0%' }, [
			S('stop', { offset: '0%', 'stop-color': '#facc15' }),
			S('stop', { offset: '100%', 'stop-color': '#f59e0b' })
		]),
		S('linearGradient', { id: 'bpi-dual-25', x1: '0%', y1: '0%', x2: '100%', y2: '0%' }, [
			S('stop', { offset: '0%', 'stop-color': '#10b981' }),
			S('stop', { offset: '50%', 'stop-color': '#10b981' }),
			S('stop', { offset: '50%', 'stop-color': '#38bdf8' }),
			S('stop', { offset: '100%', 'stop-color': '#38bdf8' })
		])
	]));

	// 6 External Wi-Fi 7 BE14 Antennas (MT7996 2-3-3):
	// Left bank: 2x dual-band 2.4/5 GHz + 1x dedicated 5 GHz (ANT0/ANT1/ANT2)
	// Right bank: 3x dedicated 6 GHz (ANT3/ANT4/ANT5)
	var antDefs = [
		{ x: 118, kind: '25g', num: 1, label: '2/5G #1' },
		{ x: 172, kind: '5g',  num: 1, label: '5G' },
		{ x: 226, kind: '25g', num: 2, label: '2/5G #2' },
		{ x: 674, kind: '6g',  num: 1, label: '6G #1' },
		{ x: 728, kind: '6g',  num: 2, label: '6G #2' },
		{ x: 782, kind: '6g',  num: 3, label: '6G #3' }
	];

	for (i = 0; i < antDefs.length; i++) {
		var a = antDefs[i];
		var isDual = (a.kind === '25g');
		var active = isDual ? (up2 || up5) : (a.kind === '5g' ? up5 : up6);
		var primaryCol = (a.kind === '6g') ? '#a78bfa' : '#38bdf8';
		var strokeCol = '#475569';
		if (isDual) {
			if (up2 && up5) strokeCol = 'url(#bpi-dual-25)';
			else if (up2) strokeCol = '#10b981';
			else if (up5) strokeCol = '#38bdf8';
		} else if (active) {
			strokeCol = primaryCol;
		}

		var titleText;
		if (isDual) {
			titleText = '2.4 / 5 GHz #' + a.num + ' (2.4G: ' + (up2 ? _('Active') : _('Off')) +
				', 5G: ' + (up5 ? _('Active') : _('Off')) + ')';
		} else if (a.kind === '5g') {
			titleText = '5 GHz (' + (up5 ? _('Active') : _('Off')) + ')';
		} else {
			titleText = '6 GHz #' + a.num + ' (' + (up6 ? _('Active') : _('Off')) + ')';
		}

		var labelNode;
		if (isDual) {
			labelNode = S('text', { x: a.x, y: 24, 'text-anchor': 'middle', 'font-size': 9.2, 'font-weight': '700' }, [
				S('tspan', { fill: up2 ? '#10b981' : '#64748b' }, '2'),
				S('tspan', { fill: active ? '#94a3b8' : '#64748b' }, '/'),
				S('tspan', { fill: up5 ? '#38bdf8' : '#64748b' }, '5G'),
				S('tspan', { fill: active ? '#cbd5e1' : '#64748b' }, ' #' + a.num)
			]);
		} else {
			labelNode = S('text', { x: a.x, y: 24, 'text-anchor': 'middle', fill: active ? primaryCol : '#64748b', 'font-size': 9.5, 'font-weight': '700' }, a.label);
		}

		var antChildren = [
			S('title', {}, titleText),
			// SMA brass connector nut
			S('rect', { x: a.x - 6, y: 120, width: 12, height: 10, rx: 1.5, fill: '#d97706', stroke: '#f59e0b', 'stroke-width': 0.8 }),
			// Black paddle antenna body
			S('rect', { x: a.x - 8, y: 32, width: 16, height: 89, rx: 6, fill: 'url(#bpi-ant)', stroke: strokeCol, 'stroke-width': active ? 1.8 : 1 })
		];

		if (isDual) {
			// Split 2.4 GHz (green) + 5 GHz (blue) band tip indicator
			antChildren.push(S('rect', { x: a.x - 5, y: 38, width: 4.5, height: 4, rx: 1.5, fill: up2 ? '#10b981' : '#334155' }));
			antChildren.push(S('rect', { x: a.x + 0.5, y: 38, width: 4.5, height: 4, rx: 1.5, fill: up5 ? '#38bdf8' : '#334155' }));
		} else {
			antChildren.push(S('rect', { x: a.x - 4, y: 38, width: 8, height: 4, rx: 2, fill: active ? primaryCol : '#334155' }));
		}
		antChildren.push(labelNode);

		var ag = S('g', { 'class': 'bpir4-svg-hover' }, antChildren);
		if (active) {
			var leftWaveCol = isDual ? (up2 ? '#10b981' : '#38bdf8') : primaryCol;
			var rightWaveCol = isDual ? (up5 ? '#38bdf8' : '#10b981') : primaryCol;
			ag.appendChild(S('path', {
				d: 'M' + (a.x - 13) + ' 54 Q' + (a.x - 19) + ' 66 ' + (a.x - 13) + ' 78',
				fill: 'none', stroke: leftWaveCol, 'stroke-width': 1.6, 'stroke-linecap': 'round', 'class': 'bpir4-rf-wave'
			}));
			ag.appendChild(S('path', {
				d: 'M' + (a.x + 13) + ' 54 Q' + (a.x + 19) + ' 66 ' + (a.x + 13) + ' 78',
				fill: 'none', stroke: rightWaveCol, 'stroke-width': 1.6, 'stroke-linecap': 'round', 'class': 'bpir4-rf-wave bpir4-rf-wave-outer'
			}));
		}
		nodes.push(ag);
	}

	// Center MLO / Wi-Fi 7 badge above chassis
	nodes.push(S('g', {}, [
		S('rect', {
			x: 342, y: 48, width: 216, height: 52, rx: 10,
			fill: 'rgba(15, 23, 42, 0.72)',
			stroke: mloOn ? '#a78bfa' : (up5 || up6 || up2 ? '#38bdf8' : '#334155'),
			'stroke-width': 1.4
		}),
		S('text', { x: 450, y: 69, 'text-anchor': 'middle', fill: '#f8fafc', 'font-size': 12.5, 'font-weight': '700', 'letter-spacing': '0.06em' },
			'Wi-Fi 7 BE14 \u00b7 MT7996'),
		S('text', { x: 450, y: 88, 'text-anchor': 'middle', fill: mloOn ? '#c4b5fd' : '#94a3b8', 'font-size': 10.5, 'font-weight': '600' },
			(mloOn ? 'MLO ACTIVE \u00b7 ' : '') +
			'2.4G ' + (up2 ? '\u25cf' : '\u25cb') + '  5G ' + (up5 ? '\u25cf' : '\u25cb') + '  6G ' + (up6 ? '\u25cf' : '\u25cb'))
	]));

	// Main CNC Metal Enclosure (Top perspective plate + front panel)
	nodes.push(S('polygon', {
		points: '96,130 804,130 834,166 66,166',
		fill: 'url(#bpi-top)', stroke: '#475569', 'stroke-width': 1.5
	}));

	// Top case ventilation slots & gold Banana Pi accent line
	for (var vx = 140; vx <= 340; vx += 18)
		nodes.push(S('line', { x1: vx, y1: 140, x2: vx - 6, y2: 156, stroke: '#0b101b', 'stroke-width': 4, 'stroke-linecap': 'round' }));
	for (vx = 566; vx <= 766; vx += 18)
		nodes.push(S('line', { x1: vx, y1: 140, x2: vx + 6, y2: 156, stroke: '#0b101b', 'stroke-width': 4, 'stroke-linecap': 'round' }));

	nodes.push(S('text', { x: 450, y: 153, 'text-anchor': 'middle', fill: '#facc15', 'font-size': 12, 'font-weight': '800', 'letter-spacing': '0.14em' },
		'BANANA Pi BPI-R4 \u00b7 MT7988A'));

	// Front / Port Faceplate
	nodes.push(S('rect', {
		x: 66, y: 166, width: 768, height: 122, rx: 8,
		fill: 'url(#bpi-metal)', stroke: '#64748b', 'stroke-width': 1.8
	}));
	nodes.push(S('rect', { x: 74, y: 171, width: 752, height: 3.5, rx: 1.5, fill: 'url(#bpi-gold)', opacity: '0.85' }));

	// Internal PWM Fan Indicator (left panel)
	var fanRunning = fanPct > 0 || fan.test_active;
	var fanCls = fan.test_active ? 'bpir4-fan-spin-fast' : (fanRunning ? 'bpir4-fan-spin' : '');
	var fanGroup = S('g', { 'class': 'bpir4-svg-btn' }, [
		S('title', {}, _('PWM Fan') + ': ' + fanPct + '% (PWM ' + (fan.pwm != null ? fan.pwm : '-') + '/255) — ' + _('Click for 5s 100% test')),
		S('circle', { cx: 126, cy: 226, r: 32, fill: '#0b1220', stroke: fan.test_active ? '#fbbf24' : (fanRunning ? '#38bdf8' : '#475569'), 'stroke-width': 2 }),
		S('g', { 'class': fanCls }, [
			S('path', { d: 'M126 226 C126 208 142 204 146 218 Z', fill: fanRunning ? '#38bdf8' : '#475569' }),
			S('path', { d: 'M126 226 C144 226 148 242 134 246 Z', fill: fanRunning ? '#0ea5e9' : '#475569' }),
			S('path', { d: 'M126 226 C126 244 110 248 106 234 Z', fill: fanRunning ? '#38bdf8' : '#475569' }),
			S('path', { d: 'M126 226 C108 226 104 210 118 206 Z', fill: fanRunning ? '#0ea5e9' : '#475569' }),
			S('circle', { cx: 126, cy: 226, r: 6, fill: '#e2e8f0' })
		]),
		S('text', { x: 126, y: 274, 'text-anchor': 'middle', fill: '#cbd5e1', 'font-size': 10, 'font-weight': '700' },
			'FAN ' + fanPct + '%')
	]);
	if (cb.onFanClick)
		fanGroup.addEventListener('click', cb.onFanClick);
	nodes.push(fanGroup);

	// Dual 10G SFP+ Cages (sfp-wan, sfp-lan)
	var sfpList = [
		{ key: 'sfp-wan', x: 186, label: '10G SFP+ WAN' },
		{ key: 'sfp-lan', x: 274, label: '10G SFP+ LAN' }
	];
	for (i = 0; i < sfpList.length; i++) {
		var sp = sfpList[i];
		var pd = ports[sp.key] || {};
		var present = !!(pd.sfp && pd.sfp.present);
		var link = !!pd.link;
		var borderCol = link ? '#10b981' : (present ? '#f59e0b' : '#64748b');
		var sfpTitle = sp.label + ': ' + (link ? formatSpeed(pd.speed) : (present ? _('Module present (no link)') : _('Empty cage')));
		if (present && pd.sfp.vendor)
			sfpTitle += ' \u00b7 ' + pd.sfp.vendor + ' ' + (pd.sfp.part_number || '');
		if (present && pd.sfp.temp_c != null)
			sfpTitle += ' \u00b7 ' + pd.sfp.temp_c.toFixed(1) + '\u00b0C';

		nodes.push(S('g', { 'class': 'bpir4-svg-hover' }, [
			S('title', {}, sfpTitle),
			S('rect', { x: sp.x, y: 194, width: 74, height: 48, rx: 4, fill: '#080d17', stroke: borderCol, 'stroke-width': 2.2 }),
			S('rect', { x: sp.x + 8, y: 204, width: 58, height: 24, rx: 2, fill: present ? '#1e293b' : '#0f172a', stroke: '#334155', 'stroke-width': 1 }),
			S('circle', {
				cx: sp.x + 12, cy: 235, r: 3.5,
				fill: link ? '#22c55e' : (present ? '#f59e0b' : '#334155'),
				'class': link ? 'bpir4-port-led-act' : ''
			}),
			S('text', { x: sp.x + 37, y: 220, 'text-anchor': 'middle', fill: link ? '#34d399' : (present ? '#fbbf24' : '#64748b'), 'font-size': 10, 'font-weight': '700' },
				link ? formatSpeed(pd.speed) : (present ? 'SFP+' : 'EMPTY')),
			S('text', { x: sp.x + 37, y: 258, 'text-anchor': 'middle', fill: '#e2e8f0', 'font-size': 9.5, 'font-weight': '700' }, sp.label),
			S('text', { x: sp.x + 37, y: 272, 'text-anchor': 'middle', fill: '#94a3b8', 'font-size': 8.5 },
				present && pd.sfp.temp_c != null ? (pd.sfp.temp_c.toFixed(0) + '\u00b0C') : (link ? 'LINK UP' : ''))
		]));
	}

	// 4x 1G RJ45 Ports (wan, lan1, lan2, lan3)
	var rjList = [
		{ key: 'wan',  x: 374, label: 'WAN',  accent: '#38bdf8' },
		{ key: 'lan1', x: 432, label: 'LAN1', accent: '#34d399' },
		{ key: 'lan2', x: 490, label: 'LAN2', accent: '#34d399' },
		{ key: 'lan3', x: 548, label: 'LAN3', accent: '#34d399' }
	];
	for (i = 0; i < rjList.length; i++) {
		var rp = rjList[i];
		var rpd = ports[rp.key] || {};
		var rlink = !!rpd.link;
		nodes.push(S('g', { 'class': 'bpir4-svg-hover' }, [
			S('title', {}, rp.label + ': ' + (rlink ? formatSpeed(rpd.speed) : _('Unplugged'))),
			S('rect', { x: rp.x, y: 198, width: 48, height: 42, rx: 4, fill: '#080d17', stroke: rlink ? rp.accent : '#475569', 'stroke-width': rlink ? 2 : 1.3 }),
			// RJ45 trapezoid inner cutout
			S('polygon', { points: (rp.x + 8) + ',206 ' + (rp.x + 40) + ',206 ' + (rp.x + 40) + ',228 ' + (rp.x + 32) + ',228 ' + (rp.x + 32) + ',233 ' + (rp.x + 16) + ',233 ' + (rp.x + 16) + ',228 ' + (rp.x + 8) + ',228', fill: '#111827', stroke: '#334155', 'stroke-width': 1 }),
			// Link/Activity LED
			S('rect', {
				x: rp.x + 6, y: 201, width: 8, height: 3.5, rx: 1,
				fill: (!nightMode && rpd.phy_led_on) ? '#22c55e' : '#334155',
				'class': (!nightMode && rlink) ? 'bpir4-port-led-act' : ''
			}),
			S('text', { x: rp.x + 24, y: 256, 'text-anchor': 'middle', fill: '#e2e8f0', 'font-size': 10, 'font-weight': '700' }, rp.label),
			S('text', { x: rp.x + 24, y: 270, 'text-anchor': 'middle', fill: rlink ? rp.accent : '#64748b', 'font-size': 8.5, 'font-weight': '600' },
				rlink ? formatSpeed(rpd.speed) : '-')
		]));
	}

	// USB 3.0 + M.2 NVMe slot badges (right section)
	var usbOn = usbDevs.length > 0;
	var nvmeOn = nvmeDrives.length > 0;
	nodes.push(S('g', { 'class': 'bpir4-svg-hover' }, [
		S('title', {}, 'USB 3.0: ' + (usbOn ? usbDevs.map(function(u) { return u.name; }).join(', ') : _('No USB device'))),
		S('rect', { x: 616, y: 198, width: 46, height: 22, rx: 3, fill: '#080d17', stroke: usbOn ? '#38bdf8' : '#475569', 'stroke-width': 1.6 }),
		S('rect', { x: 622, y: 205, width: 34, height: 7, rx: 1, fill: usbOn ? '#0284c7' : '#1e3a5f' }),
		S('text', { x: 639, y: 234, 'text-anchor': 'middle', fill: '#cbd5e1', 'font-size': 9, 'font-weight': '700' }, 'USB 3.0'),
		S('text', { x: 639, y: 246, 'text-anchor': 'middle', fill: usbOn ? '#38bdf8' : '#64748b', 'font-size': 8.5 }, usbOn ? (usbDevs.length + ' dev') : 'idle')
	]));

	nodes.push(S('g', { 'class': 'bpir4-svg-hover' }, [
		S('title', {}, 'M.2 NVMe PCIe: ' + (nvmeOn ? (nvmeDrives[0].model + (nvmeDrives[0].temp_mc != null ? (' \u00b7 ' + formatTemp(nvmeDrives[0].temp_mc)) : '')) : _('Slot ready (drivers pre-installed)'))),
		S('rect', { x: 672, y: 198, width: 66, height: 22, rx: 3, fill: '#080d17', stroke: nvmeOn ? '#10b981' : '#475569', 'stroke-width': 1.6 }),
		S('text', { x: 705, y: 213, 'text-anchor': 'middle', fill: nvmeOn ? '#34d399' : '#94a3b8', 'font-size': 9.5, 'font-weight': '700' }, 'M.2 NVMe'),
		S('text', { x: 705, y: 234, 'text-anchor': 'middle', fill: nvmeOn ? '#34d399' : '#64748b', 'font-size': 8.5, 'font-weight': '600' },
			nvmeOn ? (nvmeDrives[0].temp_mc != null ? formatTemp(nvmeDrives[0].temp_mc) : 'ACTIVE') : _('Ready'))
	]));

	// Status LEDs + Interactive WPS/Reset button (far right)
	var pwrOn = !nightMode && (!leds['green:status'] || leds['green:status'].brightness > 0 || leds['green:status'].trigger !== 'none');
	var wpsOn = !nightMode && !!(leds['blue:wps'] && leds['blue:wps'].brightness > 0);
	nodes.push(S('g', {}, [
		S('circle', { cx: 760, cy: 204, r: 4.5, fill: pwrOn ? '#22c55e' : '#334155' }),
		S('text', { x: 770, y: 207, fill: '#cbd5e1', 'font-size': 8.5, 'font-weight': '600' }, 'SYS'),
		S('circle', { cx: 760, cy: 220, r: 4.5, fill: wpsOn ? '#38bdf8' : '#334155' }),
		S('text', { x: 770, y: 223, fill: '#cbd5e1', 'font-size': 8.5, 'font-weight': '600' }, 'WPS')
	]));

	var wpsBtn = S('g', { 'class': 'bpir4-svg-btn' }, [
		S('title', {}, _('WPS / User button') + ' (' + buttonActionLabel((status.buttons || {}).wps_action) + ')'),
		S('rect', { x: 752, y: 238, width: 64, height: 24, rx: 12, fill: '#1e293b', stroke: '#facc15', 'stroke-width': 1.4 }),
		S('text', { x: 784, y: 254, 'text-anchor': 'middle', fill: '#fde047', 'font-size': 9.5, 'font-weight': '700' }, 'WPS BTN')
	]);
	if (cb.onWpsClick)
		wpsBtn.addEventListener('click', cb.onWpsClick);
	nodes.push(wpsBtn);

	return S('svg', { viewBox: '0 0 900 302', role: 'img', 'aria-label': 'Banana Pi BPI-R4 Hardware Overview' }, nodes);
}

return baseclass.extend({
	S: S,
	loadCSS: loadCSS,
	formatTemp: formatTemp,
	formatSpeed: formatSpeed,
	formatBytes: formatBytes,
	formatUptime: formatUptime,
	radioBandTitle: radioBandTitle,
	buttonActionLabel: buttonActionLabel,
	renderRouterSVG: renderRouterSVG,
	fetchStatus: function() { return callGetStatus(); },
	fetchStorage: function() { return callGetStorage(); },
	setLedsMode: function(mode) { return callSetLedsMode(mode); },
	testFan: function() { return callTestFan(); },
	triggerButton: function(btn, act) { return callTriggerButton(btn, act || ''); },
	setButtonsConfig: function(wpsAct, quickAct) { return callSetButtonsConfig(wpsAct, quickAct); }
});
