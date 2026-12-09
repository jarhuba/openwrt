'use strict';
'require baseclass';
'require rpc';

var SVG_NS = 'http://www.w3.org/2000/svg';

var callR9000Status = rpc.declare({
	object: 'luci.r9000',
	method: 'get_status',
	expect: {}
});

var callR9000Storage = rpc.declare({
	object: 'luci.r9000',
	method: 'get_storage',
	expect: {}
});

var callSetLedsMode = rpc.declare({
	object: 'luci.r9000',
	method: 'set_leds_mode',
	params: [ 'mode' ],
	expect: {}
});

var callTestFan = rpc.declare({
	object: 'luci.r9000',
	method: 'test_fan',
	params: [ 'rpm', 'duration' ],
	expect: {}
});

var callServiceList = rpc.declare({
	object: 'service',
	method: 'list',
	params: [ 'name' ],
	expect: { '': {} }
});

function S(tag, attrs, children) {
	var el = document.createElementNS(SVG_NS, tag);
	var k, i;

	if (attrs) {
		for (k in attrs) {
			if (Object.prototype.hasOwnProperty.call(attrs, k) && attrs[k] != null)
				el.setAttribute(k, String(attrs[k]));
		}
	}

	if (children != null) {
		if (Array.isArray(children)) {
			for (i = 0; i < children.length; i++) {
				if (children[i] == null)
					continue;
				if (typeof children[i] === 'string' || typeof children[i] === 'number')
					el.appendChild(document.createTextNode(String(children[i])));
				else
					el.appendChild(children[i]);
			}
		} else if (typeof children === 'string' || typeof children === 'number') {
			el.appendChild(document.createTextNode(String(children)));
		} else {
			el.appendChild(children);
		}
	}

	return el;
}

function loadCSS() {
	if (!document.getElementById('r9000-css')) {
		document.head.appendChild(E('link', {
			'id': 'r9000-css',
			'rel': 'stylesheet',
			'href': L.resource('r9000/r9000.css')
		}));
	}
}

function formatTemp(mc) {
	if (mc == null || isNaN(mc))
		return '-';
	return (mc / 1000).toFixed(1) + ' \u00b0C';
}

function formatRpm(rpm) {
	if (rpm == null || isNaN(rpm))
		return '-';
	return String(rpm) + ' RPM';
}

function formatSpeed(speed) {
	if (!speed || speed <= 0)
		return '-';
	if (speed >= 1000)
		return (speed / 1000) + 'G';
	return speed + 'M';
}

function formatBytes(bytes) {
	if (bytes == null || isNaN(bytes))
		return '-';
	var units = [ 'B', 'KiB', 'MiB', 'GiB', 'TiB' ];
	var val = bytes;
	var idx = 0;
	while (val >= 1024 && idx < units.length - 1) {
		val /= 1024;
		idx++;
	}
	return val.toFixed(idx === 0 ? 0 : 1) + ' ' + units[idx];
}

function normalizeMask(val) {
	if (val == null || val === '' || val === 'all')
		return 15;
	var n = parseInt(String(val), 0);
	if (isNaN(n) || n <= 0)
		return 15;
	if (n >= 15)
		return 15;
	if (n >= 7)
		return 7;
	if (n >= 3)
		return 3;
	return 1;
}

function maskToChains(mask) {
	var m = normalizeMask(mask);
	if (m === 15) return 4;
	if (m === 7) return 3;
	if (m === 3) return 2;
	return 1;
}

function chainsToMask(chains) {
	if (chains <= 1) return 1;
	if (chains === 2) return 3;
	if (chains === 3) return 7;
	return 15;
}

function maskLabel(mask) {
	var c = maskToChains(mask);
	var hex = '0x' + normalizeMask(mask).toString(16);
	return c + '\u00d7' + c + ' (' + hex + ')';
}

function bandTitle(band) {
	if (band === '5g') return '5 GHz (QCA9984)';
	if (band === '2g') return '2.4 GHz (QCA9984)';
	if (band === '60g') return '60 GHz (Wil6210)';
	return band ? band.toUpperCase() : _('Unknown band');
}

function getFanDaemonRunning() {
	return L.resolveDefault(callServiceList('alpine-fan-control'), {}).then(function(res) {
		var svc = res && res['alpine-fan-control'];
		var instances = svc && svc.instances;
		if (!instances || typeof instances !== 'object')
			return false;
		return Object.keys(instances).some(function(k) {
			return !!(instances[k] && instances[k].running);
		});
	});
}

function fetchAll() {
	return Promise.all([
		L.resolveDefault(callR9000Status(), {}),
		getFanDaemonRunning()
	]).then(function(res) {
		return {
			status: res[0] || {},
			fanRunning: !!res[1]
		};
	});
}

function portColor(portInfo, isSfp) {
	if (!portInfo || !portInfo.link)
		return { fill: '#1e293b', stroke: '#475569', dot: '#475569', text: '#64748b' };
	if (isSfp && portInfo.speed >= 10000)
		return { fill: '#083344', stroke: '#22d3ee', dot: '#22d3ee', text: '#67e8f9' };
	if (portInfo.speed >= 1000)
		return { fill: '#064e3b', stroke: '#10b981', dot: '#34d399', text: '#6ee7b7' };
	return { fill: '#451a03', stroke: '#f59e0b', dot: '#fbbf24', text: '#fde68a' };
}

function renderRouterSVG(status, fanRunning) {
	var ports = status.ports || {};
	var leds = status.leds || {};
	var usb = status.usb || {};
	var fan = status.fan || {};
	var radios = status.radios || [];

	var radio5g = null;
	var radio2g = null;
	var i;
	for (i = 0; i < radios.length; i++) {
		if (radios[i].band === '5g') radio5g = radios[i];
		if (radios[i].band === '2g') radio2g = radios[i];
	}

	var activeRadio = (radio5g && !radio5g.disabled) ? radio5g : (radio2g || radio5g);
	var activeMask = activeRadio ? normalizeMask(activeRadio.tx_ant || activeRadio.txantenna_cfg) : 15;
	var activeChains = (activeRadio && activeRadio.disabled) ? 0 : maskToChains(activeMask);

	var defs = S('defs', {}, [
		S('linearGradient', { id: 'r9k-body', x1: '0%', y1: '0%', x2: '100%', y2: '100%' }, [
			S('stop', { offset: '0%', 'stop-color': '#1e293b' }),
			S('stop', { offset: '50%', 'stop-color': '#111827' }),
			S('stop', { offset: '100%', 'stop-color': '#0b1120' })
		]),
		S('linearGradient', { id: 'r9k-bevel', x1: '0%', y1: '0%', x2: '0%', y2: '100%' }, [
			S('stop', { offset: '0%', 'stop-color': '#334155' }),
			S('stop', { offset: '100%', 'stop-color': '#1e293b' })
		]),
		S('radialGradient', { id: 'r9k-led-glow', cx: '50%', cy: '50%', r: '50%' }, [
			S('stop', { offset: '0%', 'stop-color': '#ffffff', 'stop-opacity': '1' }),
			S('stop', { offset: '55%', 'stop-color': '#e0f2fe', 'stop-opacity': '0.7' }),
			S('stop', { offset: '100%', 'stop-color': '#38bdf8', 'stop-opacity': '0' })
		])
	]);

	var elements = [ defs ];

	// 4 External Active Antennas around the Nighthawk X10 chassis
	var antDefs = [
		{ idx: 1, x1: 235, y1: 112, x2: 175, y2: 34, lx: 152, ly: 28, arcX: 162, arcY: 46 },
		{ idx: 2, x1: 178, y1: 215, x2: 96,  y2: 172, lx: 66,  ly: 166, arcX: 84,  arcY: 168 },
		{ idx: 3, x1: 702, y1: 215, x2: 784, y2: 172, lx: 814, ly: 166, arcX: 796, arcY: 168 },
		{ idx: 4, x1: 645, y1: 112, x2: 705, y2: 34, lx: 728, ly: 28, arcX: 718, arcY: 46 }
	];

	for (i = 0; i < antDefs.length; i++) {
		var a = antDefs[i];
		var antOn = (a.idx <= activeChains);
		var antGroup = S('g', { 'class': 'r9000-clickable' }, [
			S('title', {}, _('Antenna %d (Chain %d): %s').format(a.idx, a.idx - 1, antOn ? _('Active') : _('Disabled'))),
			S('line', {
				x1: a.x1, y1: a.y1, x2: a.x2, y2: a.y2,
				stroke: antOn ? '#38bdf8' : '#334155',
				'stroke-width': 11,
				'stroke-linecap': 'round',
				opacity: antOn ? '0.28' : '0.45'
			}),
			S('line', {
				x1: a.x1, y1: a.y1, x2: a.x2, y2: a.y2,
				stroke: antOn ? '#cbd5e1' : '#475569',
				'stroke-width': 5,
				'stroke-linecap': 'round',
				'stroke-dasharray': antOn ? null : '5,5'
			}),
			S('circle', {
				cx: a.x2, cy: a.y2, r: 4,
				fill: antOn ? '#38bdf8' : '#475569'
			}),
			S('text', {
				x: a.lx, y: a.ly,
				'text-anchor': 'middle',
				fill: antOn ? '#7dd3fc' : '#64748b',
				'font-size': 10,
				'font-weight': '700'
			}, 'ANT ' + a.idx)
		]);
		antGroup.addEventListener('click', function() {
			window.location.href = L.url('admin/system/r9000/wifi');
		});
		elements.push(antGroup);
	}

	// Main Nighthawk X10 stealth chassis silhouette
	elements.push(S('polygon', {
		points: '215,98 665,98 730,175 712,388 640,425 240,425 168,388 150,175',
		fill: 'url(#r9k-body)',
		stroke: '#475569',
		'stroke-width': 2
	}));

	// Stealth diagonal accent lines (signature Nighthawk X10 top geometry)
	elements.push(S('polygon', {
		points: '225,110 655,110 715,178 698,376 632,410 248,410 182,376 165,178',
		fill: 'none',
		stroke: 'rgba(148,163,184,0.18)',
		'stroke-width': 1.2
	}));
	elements.push(S('line', { x1: 225, y1: 110, x2: 335, y2: 248, stroke: 'rgba(148,163,184,0.14)', 'stroke-width': 1 }));
	elements.push(S('line', { x1: 655, y1: 110, x2: 545, y2: 248, stroke: 'rgba(148,163,184,0.14)', 'stroke-width': 1 }));
	elements.push(S('line', { x1: 182, y1: 376, x2: 335, y2: 248, stroke: 'rgba(148,163,184,0.14)', 'stroke-width': 1 }));
	elements.push(S('line', { x1: 698, y1: 376, x2: 545, y2: 248, stroke: 'rgba(148,163,184,0.14)', 'stroke-width': 1 }));

	// Rear panel label & ports strip (WAN + LAN1..LAN6 + 10G SFP+)
	elements.push(S('text', {
		x: 440, y: 66,
		'text-anchor': 'middle',
		fill: '#94a3b8',
		'font-size': 10,
		'font-weight': '700',
		'letter-spacing': '0.12em'
	}, _('REAR PANEL \u2014 ETHERNET & 10G SFP+')));

	var rearPorts = [
		{ key: 'wan',  label: 'WAN',  x: 226, w: 48, isWan: true, isSfp: false },
		{ key: 'lan1', label: 'LAN1', x: 282, w: 46, isWan: false, isSfp: false },
		{ key: 'lan2', label: 'LAN2', x: 334, w: 46, isWan: false, isSfp: false },
		{ key: 'lan3', label: 'LAN3', x: 386, w: 46, isWan: false, isSfp: false },
		{ key: 'lan4', label: 'LAN4', x: 438, w: 46, isWan: false, isSfp: false },
		{ key: 'lan5', label: 'LAN5', x: 490, w: 46, isWan: false, isSfp: false },
		{ key: 'lan6', label: 'LAN6', x: 542, w: 46, isWan: false, isSfp: false },
		{ key: 'sfp',  label: 'SFP+', x: 598, w: 60, isWan: false, isSfp: true }
	];

	for (i = 0; i < rearPorts.length; i++) {
		var rp = rearPorts[i];
		var pinfo = ports[rp.key] || { link: false, speed: 0, duplex: false };
		var pc = portColor(pinfo, rp.isSfp);
		var speedTxt = pinfo.link ? formatSpeed(pinfo.speed) : 'DOWN';
		var tip = rp.label + ': ' + (pinfo.link
			? _('Up') + ' (' + formatSpeed(pinfo.speed) + (pinfo.duplex ? ', full-duplex' : '') + ')'
			: _('Unplugged'));
		if (rp.isSfp && pinfo.rx_bytes != null) {
			tip += ' | RX: ' + formatBytes(pinfo.rx_bytes) + ' / TX: ' + formatBytes(pinfo.tx_bytes);
		}

		elements.push(S('g', {}, [
			S('title', {}, tip),
			S('rect', {
				x: rp.x, y: 76, width: rp.w, height: 34, rx: 5,
				fill: pc.fill,
				stroke: rp.isWan && !pinfo.link ? '#ca8a04' : pc.stroke,
				'stroke-width': rp.isSfp ? 2 : 1.6
			}),
			S('circle', {
				cx: rp.x + rp.w - 8, cy: 84, r: 3.2,
				fill: pc.dot
			}),
			S('text', {
				x: rp.x + rp.w / 2 - 2, y: 90,
				'text-anchor': 'middle',
				fill: '#f1f5f9',
				'font-size': 9.5,
				'font-weight': '700'
			}, rp.label),
			S('text', {
				x: rp.x + rp.w / 2, y: 104,
				'text-anchor': 'middle',
				fill: pc.text,
				'font-size': 8.5,
				'font-weight': '600'
			}, speedTxt)
		]));
	}

	// Left side panel — 2x USB 3.0 ports
	elements.push(S('text', {
		x: 78, y: 242,
		'text-anchor': 'middle',
		fill: '#94a3b8',
		'font-size': 9.5,
		'font-weight': '700',
		'letter-spacing': '0.08em'
	}, 'USB 3.0'));

	var usbSlots = [
		{ key: 'usb1', label: 'USB 1', y: 256 },
		{ key: 'usb2', label: 'USB 2', y: 316 }
	];

	for (i = 0; i < usbSlots.length; i++) {
		var us = usbSlots[i];
		var uinfo = usb[us.key] || { connected: false, devices: [] };
		var dev = (uinfo.devices && uinfo.devices.length) ? uinfo.devices[0] : null;
		var isUsb3 = dev && dev.speed >= 5000;
		var uFill = !uinfo.connected ? '#1e293b' : (isUsb3 ? '#172554' : '#064e3b');
		var uStroke = !uinfo.connected ? '#475569' : (isUsb3 ? '#3b82f6' : '#10b981');
		var uDot = !uinfo.connected ? '#475569' : (isUsb3 ? '#60a5fa' : '#34d399');
		var devTitle = dev ? dev.label : _('Empty');
		if (devTitle.length > 20)
			devTitle = devTitle.substring(0, 19) + '\u2026';
		var devSpeed = dev ? (dev.speed >= 5000 ? 'USB 3.0 (5G)' : (dev.speed + 'M')) : _('No device');
		var uTip = us.label + ': ' + (dev ? (dev.label + ' [' + devSpeed + ']') : _('No device connected'));

		elements.push(S('g', {}, [
			S('title', {}, uTip),
			S('line', {
				x1: 146, y1: us.y + 20, x2: 168, y2: us.y + 20,
				stroke: uStroke, 'stroke-width': 2
			}),
			S('rect', {
				x: 12, y: us.y, width: 134, height: 42, rx: 6,
				fill: uFill, stroke: uStroke, 'stroke-width': 1.6
			}),
			S('rect', {
				x: 132, y: us.y + 11, width: 8, height: 20, rx: 1.5,
				fill: isUsb3 ? '#2563eb' : (uinfo.connected ? '#10b981' : '#334155')
			}),
			S('circle', { cx: 24, cy: us.y + 13, r: 3.5, fill: uDot }),
			S('text', {
				x: 34, y: us.y + 16,
				fill: '#f1f5f9', 'font-size': 10, 'font-weight': '700'
			}, us.label + (dev ? ' \u00b7 ' + (isUsb3 ? '3.0' : '2.0') : '')),
			S('text', {
				x: 20, y: us.y + 32,
				fill: uinfo.connected ? '#cbd5e1' : '#64748b',
				'font-size': 8.5
			}, devTitle)
		]));
	}

	// Right side panel — Quick Wireless Band Status Pills
	var radioCards = [
		{ r: radio5g, title: '5 GHz', y: 246 },
		{ r: radio2g, title: '2.4 GHz', y: 312 }
	];

	for (i = 0; i < radioCards.length; i++) {
		var rc = radioCards[i];
		var rObj = rc.r;
		var rCac = rObj && !rObj.disabled && rObj.dfs_cac_active;
		var rUp = rObj && !rObj.disabled && rObj.up;
		var rMpduTotal = (rObj && rObj.rx_mpdu_ok != null && rObj.rx_mpdu_err != null) ? (rObj.rx_mpdu_ok + rObj.rx_mpdu_err) : 0;
		var rFault = rUp && ((rObj.noise != null && rObj.noise < -106) || (rMpduTotal >= 100 && rObj.rx_mpdu_err_pct >= 15));
		var rStroke = !rObj || rObj.disabled ? '#475569' : (rCac ? '#38bdf8' : (rFault ? '#ef4444' : (rUp ? '#38bdf8' : '#f59e0b')));
		var rFill = !rObj || rObj.disabled ? '#1e293b' : (rFault ? '#450a0a' : '#0c233c');
		var rMask = rObj ? maskLabel(rObj.tx_ant || rObj.txantenna_cfg) : '-';
		var rSub = !rObj ? _('Not detected')
			: rObj.disabled ? _('Disabled')
			: rCac ? ('DFS CAC ' + (rObj.dfs_cac_left || 0) + 's')
			: (rObj.channel ? 'ch ' + rObj.channel + ' \u00b7 ' + rMask : rMask);
		var rTemp = (rObj && rObj.temp_mc != null) ? formatTemp(rObj.temp_mc) : '';

		var rGroup = S('g', { 'class': 'r9000-clickable' }, [
			S('title', {}, rc.title + ' — ' + _('Click to open Wi-Fi Repair')),
			S('line', { x1: 712, y1: rc.y + 24, x2: 734, y2: rc.y + 24, stroke: rStroke, 'stroke-width': 2 }),
			S('rect', {
				x: 734, y: rc.y, width: 134, height: 48, rx: 6,
				fill: rFill, stroke: rStroke, 'stroke-width': 1.6
			}),
			S('circle', {
				cx: 746, cy: rc.y + 15, r: 3.8,
				fill: rCac ? '#38bdf8' : (rFault ? '#ef4444' : (rUp ? '#38bdf8' : '#64748b'))
			}),
			S('text', {
				x: 756, y: rc.y + 18,
				fill: '#f1f5f9', 'font-size': 10.5, 'font-weight': '700'
			}, rc.title + (rTemp ? '  ' + rTemp : '')),
			S('text', {
				x: 744, y: rc.y + 36,
				fill: rCac ? '#7dd3fc' : (rFault ? '#fca5a5' : '#94a3b8'),
				'font-size': 8.8
			}, rSub)
		]);
		rGroup.addEventListener('click', function() {
			window.location.href = L.url('admin/system/r9000/wifi');
		});
		elements.push(rGroup);
	}

	// Center Fan Turbine & Thermal Hub (clickable -> Fan Tuning)
	var rpm = (fan.rpm != null && fan.rpm > 0) ? fan.rpm : 0;
	var spinDuration = rpm > 0 ? Math.max(0.35, Math.min(4.0, 2600 / rpm)).toFixed(2) + 's' : '0s';
	var blades = [];
	for (i = 0; i < 7; i++) {
		blades.push(S('path', {
			d: 'M 440 248 Q 452 212 468 202 Q 456 226 446 248 Z',
			fill: rpm > 0 ? '#38bdf8' : '#475569',
			opacity: rpm > 0 ? '0.82' : '0.45',
			transform: 'rotate(' + (i * (360 / 7)).toFixed(1) + ' 440 248)'
		}));
	}

	var rotorGroup = S('g', {
		'class': rpm > 0 ? 'r9000-fan-rotor' : '',
		style: rpm > 0 ? ('animation-duration:' + spinDuration) : ''
	}, blades);

	var fanGroup = S('g', { 'class': 'r9000-clickable' }, [
		S('title', {}, _('Fan: %s (target: %s) \u2014 Click to open Fan Tuning').format(formatRpm(fan.rpm), formatRpm(fan.target_rpm))),
		S('circle', { cx: 440, cy: 248, r: 68, fill: '#0b1120', stroke: '#334155', 'stroke-width': 3 }),
		S('circle', { cx: 440, cy: 248, r: 60, fill: 'none', stroke: 'rgba(148,163,184,0.2)', 'stroke-width': 1, 'stroke-dasharray': '4,4' }),
		rotorGroup,
		S('circle', { cx: 440, cy: 248, r: 17, fill: '#1e293b', stroke: rpm > 0 ? '#38bdf8' : '#64748b', 'stroke-width': 2 }),
		S('text', {
			x: 440, y: 252, 'text-anchor': 'middle',
			fill: '#f8fafc', 'font-size': 9, 'font-weight': '700'
		}, rpm > 0 ? String(rpm) : '0')
	]);
	fanGroup.addEventListener('click', function() {
		window.location.href = L.url('admin/system/r9000/fan');
	});
	elements.push(fanGroup);

	// Telemetry readouts flanking the central fan
	elements.push(S('g', {}, [
		S('text', { x: 295, y: 230, 'text-anchor': 'middle', fill: '#94a3b8', 'font-size': 9.5, 'font-weight': '700' }, _('CPU TEMP')),
		S('text', { x: 295, y: 252, 'text-anchor': 'middle', fill: '#f8fafc', 'font-size': 16, 'font-weight': '700' }, formatTemp(status.cpu_temp_mc)),
		S('text', { x: 295, y: 268, 'text-anchor': 'middle', fill: fanRunning ? '#34d399' : '#f87171', 'font-size': 9, 'font-weight': '600' },
			fanRunning ? _('Fan daemon ON') : _('Fan daemon OFF')),

		S('text', { x: 585, y: 230, 'text-anchor': 'middle', fill: '#94a3b8', 'font-size': 9.5, 'font-weight': '700' }, _('FAN SPEED')),
		S('text', { x: 585, y: 252, 'text-anchor': 'middle', fill: '#38bdf8', 'font-size': 16, 'font-weight': '700' }, formatRpm(fan.rpm)),
		S('text', { x: 585, y: 268, 'text-anchor': 'middle', fill: fan.test_active ? '#fbbf24' : '#94a3b8', 'font-size': 9, 'font-weight': fan.test_active ? '700' : '400' },
			fan.test_active ? _('Fan test active') : (_('Target') + ': ' + formatRpm(fan.target_rpm)))
	]));

	// Front Top LED Bar — 8 real GPIO LEDs updated live every 1s
	elements.push(S('rect', {
		x: 244, y: 344, width: 392, height: 52, rx: 8,
		fill: '#0b1120', stroke: '#334155', 'stroke-width': 1.2
	}));

	var ledDefs = [
		{ key: 'white:system', label: 'PWR' },
		{ key: 'white:wan',    label: 'WAN' },
		{ key: 'white:sfp',    label: 'SFP+' },
		{ key: 'white:radio',  label: 'WIFI' },
		{ key: 'white:guest',  label: 'GUEST' },
		{ key: 'white:wps',    label: 'WPS' },
		{ key: 'white:usb1',   label: 'USB1' },
		{ key: 'white:usb2',   label: 'USB2' }
	];

	for (i = 0; i < ledDefs.length; i++) {
		var ld = ledDefs[i];
		var linfo = leds[ld.key] || { brightness: 0, trigger: 'none' };
		var isOn = (linfo.brightness > 0);
		var lx = 274 + i * 47.5;
		var ly = 365;
		var ledNodes = [
			S('title', {}, ld.key + ': ' + (isOn ? _('ON') : _('OFF')) + ' (trigger: ' + (linfo.trigger || 'none') + ')')
		];
		if (isOn) {
			ledNodes.push(S('circle', { cx: lx, cy: ly, r: 12, fill: 'url(#r9k-led-glow)' }));
		}
		ledNodes.push(S('circle', {
			cx: lx, cy: ly, r: 5,
			fill: isOn ? '#ffffff' : '#1e293b',
			stroke: isOn ? '#bae6fd' : '#475569',
			'stroke-width': 1.2
		}));
		ledNodes.push(S('text', {
			x: lx, y: 386,
			'text-anchor': 'middle',
			fill: isOn ? '#e2e8f0' : '#64748b',
			'font-size': 8.5,
			'font-weight': '700'
		}, ld.label));

		elements.push(S('g', {}, ledNodes));
	}

	elements.push(S('text', {
		x: 440, y: 452,
		'text-anchor': 'middle',
		fill: '#64748b',
		'font-size': 10,
		'letter-spacing': '0.12em'
	}, 'NETGEAR NIGHTHAWK X10 R9000 \u2014 ' + _('FRONT LED PANEL')));

	return S('svg', {
		viewBox: '0 0 880 470',
		role: 'img',
		'aria-label': 'Netgear Nighthawk X10 R9000 Live Hardware Diagram'
	}, elements);
}

function fetchStorage() {
	return L.resolveDefault(callR9000Storage(), { smartctl_available: false, disks: [] });
}

function setLedsMode(mode) {
	return L.resolveDefault(callSetLedsMode(mode || 'toggle'), {});
}

function testFan(rpm, duration) {
	return L.resolveDefault(callTestFan(rpm || 3000, duration || 5), { ok: false });
}

return baseclass.extend({
	S: S,
	loadCSS: loadCSS,
	fetchAll: fetchAll,
	fetchStorage: fetchStorage,
	setLedsMode: setLedsMode,
	testFan: testFan,
	getFanDaemonRunning: getFanDaemonRunning,
	formatTemp: formatTemp,
	formatRpm: formatRpm,
	formatSpeed: formatSpeed,
	formatBytes: formatBytes,
	normalizeMask: normalizeMask,
	maskToChains: maskToChains,
	chainsToMask: chainsToMask,
	maskLabel: maskLabel,
	bandTitle: bandTitle,
	renderRouterSVG: renderRouterSVG
});
