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

var callSetHwLeds = rpc.declare({
	object: 'luci.r9000',
	method: 'set_hw_leds',
	params: [ 'antenna_led', 'lan_led_mode' ],
	expect: {}
});

var callSetWigigWatchdog = rpc.declare({
	object: 'luci.r9000',
	method: 'set_wigig_watchdog',
	params: [ 'enabled' ],
	expect: {}
});

var callSetArtBdf = rpc.declare({
	object: 'luci.r9000',
	method: 'set_art_bdf',
	params: [ 'enabled' ],
	expect: {}
});

var callTestFan = rpc.declare({
	object: 'luci.r9000',
	method: 'test_fan',
	params: [ 'rpm', 'duration' ],
	expect: {}
});

var callTriggerButton = rpc.declare({
	object: 'luci.r9000',
	method: 'trigger_button',
	params: [ 'button', 'action' ],
	expect: {}
});

var callSetButtonsConfig = rpc.declare({
	object: 'luci.r9000',
	method: 'set_buttons_config',
	params: [ 'wps_action', 'wifi_action', 'fan_boost_rpm', 'fan_boost_duration' ],
	expect: {}
});

var callSystemReboot = rpc.declare({
	object: 'system',
	method: 'reboot',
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
		var ver = (L.env && L.env.resource_version)
			? ('?v=' + encodeURIComponent(L.env.resource_version))
			: '?v=4';
		document.head.appendChild(E('link', {
			'id': 'r9000-css',
			'rel': 'stylesheet',
			'href': L.resource('r9000/r9000.css') + ver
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
	n = n & 15;
	return n > 0 ? n : 15;
}

function maskToChains(mask) {
	var m = normalizeMask(mask);
	var c = 0;
	for (var b = 0; b < 4; b++) {
		if (m & (1 << b))
			c++;
	}
	return c || 1;
}

function maskToAntList(mask) {
	var m = normalizeMask(mask);
	var list = [];
	for (var b = 0; b < 4; b++) {
		if (m & (1 << b))
			list.push(b + 1);
	}
	return list;
}

function chainsToMask(chains) {
	if (chains <= 1) return 1;
	if (chains === 2) return 3;
	if (chains === 3) return 7;
	return 15;
}

function maskLabel(mask) {
	var m = normalizeMask(mask);
	var c = maskToChains(m);
	var hex = '0x' + m.toString(16);
	if (m === 15)
		return '4\u00d74 (0xf)';
	var ants = maskToAntList(m).map(function(idx) { return 'A' + idx; }).join(',');
	return c + '\u00d7' + c + ' (' + hex + ' \u00b7 ' + ants + ')';
}

function bandTitle(band) {
	if (band === '5g') return '5 GHz (QCA9984)';
	if (band === '2g') return '2.4 GHz (QCA9984)';
	if (band === '60g') return '60 GHz WiGig (Wil6210)';
	return band ? band.toUpperCase() : _('Unknown band');
}

function formatDuration(sec) {
	if (sec == null || isNaN(sec) || sec <= 0)
		return '0m';
	var total = Math.floor(sec);
	var h = Math.floor(total / 3600);
	var m = Math.floor((total % 3600) / 60);
	if (h > 0)
		return h + 'h ' + (m < 10 ? '0' : '') + m + 'm';
	if (m > 0)
		return m + 'm';
	return '<1m';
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
		return { fill: '#0b101b', inner: '#060910', stroke: '#334155', dot: '#334155', text: '#64748b', glow: null };
	if (isSfp && portInfo.speed >= 10000)
		return { fill: '#082f49', inner: '#0c4a6e', stroke: '#22d3ee', dot: '#22d3ee', text: '#67e8f9', glow: 'rgba(34,211,238,0.35)' };
	if (portInfo.speed >= 1000)
		return { fill: '#063327', inner: '#064e3b', stroke: '#10b981', dot: '#34d399', text: '#6ee7b7', glow: 'rgba(16,185,129,0.32)' };
	return { fill: '#3b1d06', inner: '#451a03', stroke: '#f59e0b', dot: '#fbbf24', text: '#fde68a', glow: 'rgba(245,158,11,0.32)' };
}

function tempAccent(mc) {
	if (mc == null || isNaN(mc))
		return '#94a3b8';
	if (mc < 55000)
		return '#34d399';
	if (mc < 68000)
		return '#38bdf8';
	if (mc < 80000)
		return '#fbbf24';
	return '#f87171';
}

function renderRouterSVG(status, fanRunning, callbacks) {
	var ports = status.ports || {};
	var leds = status.leds || {};
	var usb = status.usb || {};
	var fan = status.fan || {};
	var radios = status.radios || [];
	var r5 = null, r2 = null, r60 = null, i;

	for (i = 0; i < radios.length; i++) {
		if (radios[i].band === '5g')
			r5 = radios[i];
		else if (radios[i].band === '2g')
			r2 = radios[i];
		else if (radios[i].band === '60g')
			r60 = radios[i];
	}

	var mask5 = (r5 && r5.up && !r5.disabled) ? normalizeMask(r5.tx_ant || r5.txantenna_cfg || 0xf) : 0;
	var mask2 = (r2 && r2.up && !r2.disabled) ? normalizeMask(r2.tx_ant || r2.txantenna_cfg || 0xf) : 0;
	var activeMask = mask5 | mask2;

	var rpm = fan.rpm || 0;
	var spinDuration = rpm > 100 ? Math.max(0.28, Math.min(2.6, 1500 / rpm)).toFixed(2) + 's' : null;
	var cpuColor = tempAccent(status.cpu_temp_mc);
	var rpmRatio = Math.max(0, Math.min(1, rpm / 3600));
	var fanCirc = 2 * Math.PI * 29;
	var fanDash = (fanCirc * rpmRatio).toFixed(1) + ' ' + fanCirc.toFixed(1);

	var elements = [
		S('defs', {}, [
			// Studio technical blueprint dot grid
			S('pattern', { id: 'r9k-grid', width: 22, height: 22, patternUnits: 'userSpaceOnUse' }, [
				S('circle', { cx: 11, cy: 11, r: 0.75, fill: 'rgba(148,163,184,0.12)' })
			]),
			// Authentic Nighthawk X10 perforated ventilation mesh pattern for the left & right X-triangles
			S('pattern', { id: 'r9k-mesh', width: 5.5, height: 5.5, patternUnits: 'userSpaceOnUse' }, [
				S('rect', { width: 5.5, height: 5.5, fill: '#0b0f18' }),
				S('circle', { cx: 1.4, cy: 1.4, r: 0.95, fill: '#020408' }),
				S('circle', { cx: 4.15, cy: 4.15, r: 0.95, fill: '#020408' }),
				S('circle', { cx: 1.4, cy: 1.2, r: 0.3, fill: 'rgba(148,163,184,0.11)' }),
				S('circle', { cx: 4.15, cy: 3.95, r: 0.3, fill: 'rgba(148,163,184,0.11)' })
			]),
			// Ambient radial glow behind the router
			S('radialGradient', { id: 'r9k-ambient', cx: '50%', cy: '44%', r: '50%' }, [
				S('stop', { offset: '0%', 'stop-color': '#0ea5e9', 'stop-opacity': '0.14' }),
				S('stop', { offset: '55%', 'stop-color': '#1e293b', 'stop-opacity': '0.07' }),
				S('stop', { offset: '100%', 'stop-color': '#020617', 'stop-opacity': '0' })
			]),
			// Smooth matte brushed gunmetal gradient for the upper rear X-triangle
			S('linearGradient', { id: 'r9k-plate-top', x1: '50%', y1: '0%', x2: '50%', y2: '100%' }, [
				S('stop', { offset: '0%', 'stop-color': '#374151' }),
				S('stop', { offset: '36%', 'stop-color': '#273140' }),
				S('stop', { offset: '100%', 'stop-color': '#141b27' })
			]),
			// Smooth matte dark-gunmetal gradient for the front sloping X-triangle
			S('linearGradient', { id: 'r9k-plate-front', x1: '50%', y1: '0%', x2: '50%', y2: '100%' }, [
				S('stop', { offset: '0%', 'stop-color': '#334155' }),
				S('stop', { offset: '30%', 'stop-color': '#222b3a' }),
				S('stop', { offset: '82%', 'stop-color': '#131924' }),
				S('stop', { offset: '100%', 'stop-color': '#0b1019' })
			]),
			// Side mesh shading overlay
			S('linearGradient', { id: 'r9k-mesh-shade-l', x1: '0%', y1: '0%', x2: '100%', y2: '30%' }, [
				S('stop', { offset: '0%', 'stop-color': '#020617', 'stop-opacity': '0.42' }),
				S('stop', { offset: '100%', 'stop-color': '#020617', 'stop-opacity': '0.08' })
			]),
			S('linearGradient', { id: 'r9k-mesh-shade-r', x1: '100%', y1: '0%', x2: '0%', y2: '30%' }, [
				S('stop', { offset: '0%', 'stop-color': '#020617', 'stop-opacity': '0.42' }),
				S('stop', { offset: '100%', 'stop-color': '#020617', 'stop-opacity': '0.08' })
			]),
			// Paddle antenna dark matte face + chamfered side
			S('linearGradient', { id: 'r9k-ant-face-on', x1: '0%', y1: '0%', x2: '100%', y2: '100%' }, [
				S('stop', { offset: '0%', 'stop-color': '#3f4b5e' }),
				S('stop', { offset: '35%', 'stop-color': '#212938' }),
				S('stop', { offset: '100%', 'stop-color': '#0f141e' })
			]),
			S('linearGradient', { id: 'r9k-ant-face-off', x1: '0%', y1: '0%', x2: '100%', y2: '100%' }, [
				S('stop', { offset: '0%', 'stop-color': '#1e2532' }),
				S('stop', { offset: '100%', 'stop-color': '#0b1018' })
			]),
			// Specular ridge sheen along the front crown & X diagonals
			S('linearGradient', { id: 'r9k-edge-spec', x1: '0%', y1: '0%', x2: '100%', y2: '0%' }, [
				S('stop', { offset: '0%', 'stop-color': '#94a3b8', 'stop-opacity': '0.08' }),
				S('stop', { offset: '50%', 'stop-color': '#e2e8f0', 'stop-opacity': '0.42' }),
				S('stop', { offset: '100%', 'stop-color': '#94a3b8', 'stop-opacity': '0.08' })
			]),
			// Fan turbine pit & rotor blades
			S('radialGradient', { id: 'r9k-fan-pit', cx: '50%', cy: '50%', r: '50%' }, [
				S('stop', { offset: '0%', 'stop-color': '#020408' }),
				S('stop', { offset: '78%', 'stop-color': '#070b13' }),
				S('stop', { offset: '100%', 'stop-color': '#1e293b' })
			]),
			S('linearGradient', { id: 'r9k-blade-on', x1: '0%', y1: '0%', x2: '100%', y2: '100%' }, [
				S('stop', { offset: '0%', 'stop-color': '#7dd3fc' }),
				S('stop', { offset: '100%', 'stop-color': '#0284c7' })
			]),
			S('linearGradient', { id: 'r9k-blade-idle', x1: '0%', y1: '0%', x2: '100%', y2: '100%' }, [
				S('stop', { offset: '0%', 'stop-color': '#475569' }),
				S('stop', { offset: '100%', 'stop-color': '#1e293b' })
			]),
			// Metallic SFP+ transceiver cage
			S('linearGradient', { id: 'r9k-sfp-cage', x1: '0%', y1: '0%', x2: '0%', y2: '100%' }, [
				S('stop', { offset: '0%', 'stop-color': '#475569' }),
				S('stop', { offset: '50%', 'stop-color': '#1e293b' }),
				S('stop', { offset: '100%', 'stop-color': '#0f172a' })
			]),
			// Soft radial glows for white front LEDs & blue antenna LED strips
			S('radialGradient', { id: 'r9k-led-glow', cx: '50%', cy: '50%', r: '50%' }, [
				S('stop', { offset: '0%', 'stop-color': '#ffffff', 'stop-opacity': '0.92' }),
				S('stop', { offset: '45%', 'stop-color': '#bae6fd', 'stop-opacity': '0.4' }),
				S('stop', { offset: '100%', 'stop-color': '#38bdf8', 'stop-opacity': '0' })
			]),
			S('radialGradient', { id: 'r9k-ant-blue-glow', cx: '50%', cy: '50%', r: '50%' }, [
				S('stop', { offset: '0%', 'stop-color': '#38bdf8', 'stop-opacity': '0.55' }),
				S('stop', { offset: '100%', 'stop-color': '#0ea5e9', 'stop-opacity': '0' })
			]),
			// Rear I/O bay chassis gradient
			S('linearGradient', { id: 'r9k-rear-bay', x1: '50%', y1: '0%', x2: '50%', y2: '100%' }, [
				S('stop', { offset: '0%', 'stop-color': '#111827' }),
				S('stop', { offset: '100%', 'stop-color': '#070b14' })
			])
		])
	];

	// Background dot-grid + ambient studio glow
	elements.push(S('rect', { x: 0, y: -14, width: 960, height: 544, fill: 'url(#r9k-grid)' }));
	elements.push(S('ellipse', { cx: 480, cy: 242, rx: 410, ry: 205, fill: 'url(#r9k-ambient)' }));

	// 4 REAL Nighthawk X10 Tall Upright Slightly-Splayed Active Paddle Antennas
	// Exact geometry from real R9000 front/top view: 2 outer side-hinged paddles + 2 taller rear-mounted paddles,
	// each with the iconic segmented/dotted glowing blue LED accents along the upper outer edge & top cap!
	var antDefs = [
		{
			idx: 1,
			// Outer-left hinged paddle (angled ~11° left)
			elbow: '158,258 134,268 118,254 148,238',
			body: '122,254 146,246 112,56 88,60',
			side: '88,60 96,58 128,252 122,254',
			topCap: '88,60 112,56 108,49 85,53',
			ledStart: [ 93, 66 ], ledEnd: [ 111, 166 ],
			capLine: [ 90, 56, 108, 53 ],
			glowX: 100, glowY: 96,
			lx: 98, ly: 30
		},
		{
			idx: 2,
			// Inner-left rear-mounted paddle (taller in perspective, angled ~7° left)
			elbow: '306,196 332,196 330,210 304,210',
			body: '304,200 330,196 300,24 274,28',
			side: '274,28 282,27 311,199 304,200',
			topCap: '274,28 300,24 297,17 272,21',
			ledStart: [ 279, 34 ], ledEnd: [ 295, 134 ],
			capLine: [ 276, 24, 296, 21 ],
			glowX: 286, glowY: 66,
			lx: 284, ly: 1
		},
		{
			idx: 3,
			// Inner-right rear-mounted paddle (mirror of ANT 2)
			elbow: '654,196 628,196 630,210 656,210',
			body: '656,200 630,196 660,24 686,28',
			side: '686,28 678,27 649,199 656,200',
			topCap: '686,28 660,24 663,17 688,21',
			ledStart: [ 681, 34 ], ledEnd: [ 665, 134 ],
			capLine: [ 684, 24, 664, 21 ],
			glowX: 674, glowY: 66,
			lx: 676, ly: 1
		},
		{
			idx: 4,
			// Outer-right hinged paddle (mirror of ANT 1)
			elbow: '802,258 826,268 842,254 812,238',
			body: '838,254 814,246 848,56 872,60',
			side: '872,60 864,58 832,252 838,254',
			topCap: '872,60 848,56 852,49 875,53',
			ledStart: [ 867, 66 ], ledEnd: [ 849, 166 ],
			capLine: [ 870, 56, 852, 53 ],
			glowX: 860, glowY: 96,
			lx: 862, ly: 30
		}
	];

	var antBlueEnabled = !status.leds_night_mode && (!status.hw_leds || status.hw_leds.antenna_led_live !== false);

	for (i = 0; i < antDefs.length; i++) {
		var a = antDefs[i];
		var antBit = 1 << (a.idx - 1);
		var antOn5 = !!(mask5 & antBit);
		var antOn2 = !!(mask2 & antBit);
		var antOn = !!(activeMask & antBit);
		var antLedLit = antOn && antBlueEnabled;
		var antStateStr = (antOn5 && antOn2)
			? _('Active')
			: (!antOn
				? _('Disabled')
				: ('5 GHz: ' + (antOn5 ? _('ON') : _('OFF')) + ' \u00b7 2.4 GHz: ' + (antOn2 ? _('ON') : _('OFF'))));
		var antChildren = [
			S('title', {}, _('Antenna %d (Chain %d): %s').format(a.idx, a.idx - 1, antStateStr)),
			// Elbow / rear hinge mount
			S('polygon', {
				points: a.elbow,
				fill: '#0b0f18',
				stroke: '#334155',
				'stroke-width': 1.1,
				'stroke-linejoin': 'round'
			}),
			// Tall flat paddle body
			S('polygon', {
				points: a.body,
				fill: antOn ? 'url(#r9k-ant-face-on)' : 'url(#r9k-ant-face-off)',
				stroke: antOn ? '#475569' : '#263042',
				'stroke-width': 1.1,
				'stroke-linejoin': 'round'
			}),
			// Outer chamfered LED-channel bevel
			S('polygon', {
				points: a.side,
				fill: antOn ? '#162033' : '#0c121c',
				stroke: antOn ? '#334155' : '#1e293b',
				'stroke-width': 0.7
			}),
			// Top bevel cap
			S('polygon', {
				points: a.topCap,
				fill: antOn ? '#334155' : '#18202c',
				stroke: antOn ? '#64748b' : '#263042',
				'stroke-width': 0.8
			})
		];

		if (antLedLit) {
			antChildren.push(S('ellipse', {
				cx: a.glowX, cy: a.glowY, rx: 18, ry: 54,
				fill: 'url(#r9k-ant-blue-glow)'
			}));
		}

		// Iconic Nighthawk X10 dotted/segmented blue LED accent strip along upper outer edge & top cap
		var segs = 10;
		for (var s = 0; s < segs; s++) {
			var t0 = s / segs;
			var t1 = (s + 0.62) / segs;
			var sx0 = a.ledStart[0] + (a.ledEnd[0] - a.ledStart[0]) * t0;
			var sy0 = a.ledStart[1] + (a.ledEnd[1] - a.ledStart[1]) * t0;
			var sx1 = a.ledStart[0] + (a.ledEnd[0] - a.ledStart[0]) * t1;
			var sy1 = a.ledStart[1] + (a.ledEnd[1] - a.ledStart[1]) * t1;
			antChildren.push(S('line', {
				x1: sx0.toFixed(1), y1: sy0.toFixed(1),
				x2: sx1.toFixed(1), y2: sy1.toFixed(1),
				stroke: antLedLit ? '#38bdf8' : '#1e293b',
				'stroke-width': 2.6,
				'stroke-linecap': 'round',
				opacity: antLedLit ? (1 - t0 * 0.25).toFixed(2) : '0.6'
			}));
		}
		// Top-cap blue LED accent line
		antChildren.push(S('line', {
			x1: a.capLine[0], y1: a.capLine[1],
			x2: a.capLine[2], y2: a.capLine[3],
			stroke: antLedLit ? '#7dd3fc' : '#334155',
			'stroke-width': 2.2,
			'stroke-linecap': 'round'
		}));

		// Clean ANT badge pill above antenna tip
		antChildren.push(S('rect', {
			x: a.lx - 24, y: a.ly - 10, width: 48, height: 18, rx: 9,
			fill: antOn ? 'rgba(14,165,233,0.16)' : 'rgba(15,23,42,0.82)',
			stroke: antOn ? 'rgba(56,189,248,0.6)' : '#334155',
			'stroke-width': 1
		}));
		antChildren.push(S('text', {
			x: a.lx, y: a.ly + 2.5,
			'text-anchor': 'middle',
			fill: antOn ? '#7dd3fc' : '#64748b',
			'font-size': 8.8,
			'font-weight': '700',
			'letter-spacing': '0.05em'
		}, 'ANT ' + a.idx));

		var antGroup = S('g', { 'class': 'r9000-clickable r9000-svg-hover' }, antChildren);
		antGroup.addEventListener('click', function() {
			window.location.href = L.url('admin/system/r9000/wifi');
		});
		elements.push(antGroup);
	}

	// Ground contact shadow & dark under-chassis base lip (desktop elevation)
	elements.push(S('ellipse', { cx: 480, cy: 382, rx: 375, ry: 14, fill: 'rgba(2,6,23,0.78)' }));
	elements.push(S('path', {
		d: 'M 122 365 Q 480 355 838 365 L 826 378 Q 480 369 134 378 Z',
		fill: '#050810',
		stroke: '#1e293b',
		'stroke-width': 1
	}));
	// Rubber desktop feet left & right
	elements.push(S('rect', { x: 158, y: 375, width: 46, height: 5, rx: 2.5, fill: '#0f172a', stroke: '#334155', 'stroke-width': 0.8 }));
	elements.push(S('rect', { x: 756, y: 375, width: 46, height: 5, rx: 2.5, fill: '#0f172a', stroke: '#334155', 'stroke-width': 0.8 }));

	// === REAL NETGEAR NIGHTHAWK X10 R9000 WIDE "X" CHASSIS ===
	// Outer silhouette: gentle arched rear edge, slanted stealth side wings, gently arched front nose
	var outerHullPath = 'M 186 196 Q 480 174 774 196 L 848 358 Q 853 369 838 370 Q 480 356 122 370 Q 107 369 112 358 Z';
	elements.push(S('path', {
		d: outerHullPath,
		fill: '#0b1019',
		stroke: '#475569',
		'stroke-width': 1.6,
		'stroke-linejoin': 'round'
	}));

	// 1. Left & Right Perforated Black Ventilation Mesh Triangles (defining the sides of the "X")
	elements.push(S('polygon', {
		points: '186,196 472,256 114,361',
		fill: 'url(#r9k-mesh)'
	}));
	elements.push(S('polygon', {
		points: '186,196 472,256 114,361',
		fill: 'url(#r9k-mesh-shade-l)'
	}));
	elements.push(S('polygon', {
		points: '774,196 488,256 846,361',
		fill: 'url(#r9k-mesh)'
	}));
	elements.push(S('polygon', {
		points: '774,196 488,256 846,361',
		fill: 'url(#r9k-mesh-shade-r)'
	}));

	// 2. Upper Matte Brushed Gunmetal Triangle (rear top X-plate, pointing down to center vertex)
	elements.push(S('path', {
		d: 'M 186 196 Q 480 174 774 196 L 486 254 Q 480 256 474 254 Z',
		fill: 'url(#r9k-plate-top)',
		stroke: 'rgba(148,163,184,0.34)',
		'stroke-width': 1.1,
		'stroke-linejoin': 'round'
	}));

	// 3. Front Matte Brushed Gunmetal Triangle (front sloping X-plate, pointing up to center vertex)
	elements.push(S('path', {
		d: 'M 474 260 Q 480 257 486 260 L 844 365 Q 848 369 838 370 Q 480 356 122 370 Q 112 369 116 365 Z',
		fill: 'url(#r9k-plate-front)',
		stroke: 'rgba(148,163,184,0.36)',
		'stroke-width': 1.2,
		'stroke-linejoin': 'round'
	}));

	// Crisp specular light glints along the upper crown and X-diagonals
	elements.push(S('path', {
		d: 'M 192 197 Q 480 176 768 197',
		fill: 'none',
		stroke: 'url(#r9k-edge-spec)',
		'stroke-width': 1.5
	}));

	// Subtle 60 GHz WiGig phased-array beam arcs above front-top crown when 60 GHz is active
	if (r60 && !r60.disabled && (r60.up || r60.has_enabled_iface)) {
		elements.push(S('g', { 'class': 'r9000-rf-wave' }, [
			S('path', {
				d: 'M 442 175 Q 480 158 518 175',
				fill: 'none',
				stroke: '#c084fc',
				'stroke-width': 1.8,
				'stroke-linecap': 'round',
				opacity: '0.85'
			}),
			S('path', {
				d: 'M 426 167 Q 480 144 534 167',
				fill: 'none',
				stroke: '#a855f7',
				'stroke-width': 1.3,
				'stroke-linecap': 'round',
				opacity: '0.55',
				'class': 'r9000-rf-wave r9000-rf-wave-outer'
			}),
			S('text', {
				x: 480, y: 152,
				'text-anchor': 'middle',
				fill: '#d8b4fe',
				'font-size': 7.5,
				'font-weight': '800',
				'letter-spacing': '0.1em'
			}, '60 GHz WiGig')
		]));
	}
	elements.push(S('line', {
		x1: 120, y1: 363, x2: 474, y2: 260,
		stroke: 'rgba(226,232,240,0.22)', 'stroke-width': 1.1
	}));
	elements.push(S('line', {
		x1: 840, y1: 363, x2: 486, y2: 260,
		stroke: 'rgba(226,232,240,0.22)', 'stroke-width': 1.1
	}));

	// === UPPER X-PLATE TELEMETRY: CPU TEMP | SPINNING FAN TURBINE | FAN SPEED ===
	// Compact CPU Temp HUD nestled cleanly inside upper-left of top gunmetal plate
	elements.push(S('g', {}, [
		S('rect', {
			x: 318, y: 196, width: 112, height: 42, rx: 7,
			fill: 'rgba(6,10,19,0.72)', stroke: 'rgba(100,116,139,0.45)', 'stroke-width': 1
		}),
		S('text', { x: 330, y: 210, fill: '#94a3b8', 'font-size': 7.5, 'font-weight': '700', 'letter-spacing': '0.07em' }, _('CPU TEMP')),
		S('text', { x: 420, y: 210, 'text-anchor': 'end', fill: fanRunning ? '#34d399' : '#f87171', 'font-size': 7.2, 'font-weight': '700' }, fanRunning ? _('ON') : _('OFF')),
		S('text', { x: 374, y: 229, 'text-anchor': 'middle', fill: cpuColor, 'font-size': 14, 'font-weight': '800' }, formatTemp(status.cpu_temp_mc))
	]));

	// Compact Fan Speed HUD nestled cleanly inside upper-right of top gunmetal plate
	elements.push(S('g', {}, [
		S('rect', {
			x: 530, y: 196, width: 112, height: 42, rx: 7,
			fill: 'rgba(6,10,19,0.72)', stroke: fan.test_active ? 'rgba(251,191,36,0.65)' : 'rgba(100,116,139,0.45)', 'stroke-width': 1
		}),
		S('text', { x: 542, y: 210, fill: '#94a3b8', 'font-size': 7.5, 'font-weight': '700', 'letter-spacing': '0.07em' }, _('FAN SPEED')),
		S('text', { x: 632, y: 210, 'text-anchor': 'end', fill: fan.test_active ? '#fbbf24' : '#64748b', 'font-size': 7.2, 'font-weight': '700' },
			fan.test_active ? 'TURBO' : (fan.target_rpm ? (fan.target_rpm + '') : 'AUTO')),
		S('text', { x: 586, y: 229, 'text-anchor': 'middle', fill: fan.test_active ? '#fbbf24' : '#38bdf8', 'font-size': 13.5, 'font-weight': '800' }, formatRpm(fan.rpm))
	]));

	// Center 50mm Cooling Fan Turbine (clickable -> Fan Tuning) centered at (480, 220)
	var fanBlades = [];
	for (var b = 0; b < 9; b++) {
		fanBlades.push(S('path', {
			d: 'M 480 220 C 476 211 477 201 480 194 C 485 201 486 211 480 220 Z',
			fill: rpm > 0 ? 'url(#r9k-blade-on)' : 'url(#r9k-blade-idle)',
			transform: 'rotate(' + (b * 40) + ' 480 220)'
		}));
	}
	var fanRotorAttrs = { 'class': 'r9000-fan-rotor' };
	if (spinDuration)
		fanRotorAttrs.style = 'animation: r9000-spin ' + spinDuration + ' linear infinite;';

	var fanGroup = S('g', { 'class': 'r9000-clickable r9000-svg-hover' }, [
		S('title', {}, _('Fan: %s (target: %s) \u2014 Click to open Fan Tuning').format(formatRpm(fan.rpm), formatRpm(fan.target_rpm))),
		S('circle', { cx: 480, cy: 220, r: 34, fill: '#060a12', stroke: '#334155', 'stroke-width': 1.8 }),
		S('circle', { cx: 480, cy: 220, r: 29, fill: 'url(#r9k-fan-pit)', stroke: '#1e293b', 'stroke-width': 1 }),
		S('circle', {
			cx: 480, cy: 220, r: 29,
			fill: 'none',
			stroke: fan.test_active ? '#fbbf24' : (rpm > 0 ? '#38bdf8' : 'rgba(56,189,248,0.18)'),
			'stroke-width': 2.6,
			'stroke-dasharray': fanDash,
			'stroke-linecap': 'round',
			transform: 'rotate(-90 480 220)'
		}),
		S('g', fanRotorAttrs, fanBlades),
		S('circle', { cx: 480, cy: 220, r: 12.5, fill: '#0f172a', stroke: rpm > 0 ? '#38bdf8' : '#475569', 'stroke-width': 1.2 }),
		S('text', { x: 480, y: 222.5, 'text-anchor': 'middle', fill: '#f8fafc', 'font-size': 7.4, 'font-weight': '800' }, String(rpm))
	]);
	fanGroup.addEventListener('click', function() {
		window.location.href = L.url('admin/system/r9000/fan');
	});
	elements.push(fanGroup);

	// === LEFT SIDE HUD — REAL SIDE-EDGE USB 3.0 PORTS (outside wing, keeping perforated mesh triangle unobstructed!) ===
	elements.push(S('text', {
		x: 68, y: 242,
		'text-anchor': 'middle',
		fill: '#94a3b8',
		'font-size': 8.2,
		'font-weight': '700',
		'letter-spacing': '0.1em'
	}, 'USB 3.0'));

	var usbSlots = [
		{ key: 'usb2', label: 'USB 2', y: 252, edgeX: 158 },
		{ key: 'usb1', label: 'USB 1', y: 306, edgeX: 136 }
	];
	for (i = 0; i < usbSlots.length; i++) {
		var us = usbSlots[i];
		var uinfo = usb[us.key] || { connected: false, devices: [] };
		var udev = (uinfo.devices && uinfo.devices.length) ? uinfo.devices[0] : null;
		var isUsb3 = udev && udev.speed >= 5000;
		var uStroke = uinfo.connected ? (isUsb3 ? '#3b82f6' : '#10b981') : 'rgba(71,85,105,0.65)';
		var uDot = uinfo.connected ? (isUsb3 ? '#60a5fa' : '#34d399') : '#475569';
		var uText = udev ? udev.label : _('Empty');
		if (uText.length > 14)
			uText = uText.slice(0, 13) + '\u2026';

		elements.push(S('g', { 'class': 'r9000-svg-hover' }, [
			S('title', {}, us.label + ': ' + (udev ? (udev.label + ' (' + udev.speed + ' Mbps)') : _('No device'))),
			S('line', { x1: 126, y1: us.y + 21, x2: us.edgeX, y2: us.y + 21, stroke: uinfo.connected ? uStroke : '#334155', 'stroke-width': 1.4 }),
			S('circle', { cx: us.edgeX, cy: us.y + 21, r: 3, fill: uDot }),
			S('rect', {
				x: 10, y: us.y, width: 116, height: 42, rx: 7,
				fill: uinfo.connected ? 'rgba(15,23,42,0.92)' : 'rgba(7,11,20,0.85)',
				stroke: uStroke, 'stroke-width': 1.2
			}),
			// Realistic USB 3.0 Type-A blue-tongue socket icon
			S('rect', { x: 108, y: us.y + 8, width: 11, height: 26, rx: 2, fill: '#020617', stroke: uinfo.connected ? uStroke : '#475569', 'stroke-width': 1 }),
			S('rect', { x: 112.5, y: us.y + 11, width: 4, height: 20, rx: 1, fill: uinfo.connected ? (isUsb3 ? '#2563eb' : '#059669') : '#1d4ed8', opacity: uinfo.connected ? '1' : '0.45' }),
			S('circle', { cx: 21, cy: us.y + 15, r: 3.1, fill: uDot }),
			S('text', { x: 29, y: us.y + 18, fill: '#f1f5f9', 'font-size': 9.4, 'font-weight': '700' }, us.label + (isUsb3 ? ' 3.0' : '')),
			S('text', { x: 18, y: us.y + 33, fill: uinfo.connected ? '#cbd5e1' : '#64748b', 'font-size': 8.1 }, uText)
		]));
	}

	// === RIGHT SIDE HUD — WI-FI 5 GHz, 2.4 GHz & 60 GHz WiGig RF CARDS (outside wing!) ===
	elements.push(S('text', {
		x: 892, y: 196,
		'text-anchor': 'middle',
		fill: '#94a3b8',
		'font-size': 8.2,
		'font-weight': '700',
		'letter-spacing': '0.1em'
	}, 'WI-FI RF'));

	var radioCards = [
		{ radio: r2, title: '2.4 GHz', y: 204, edgeX: 786 },
		{ radio: r5, title: '5 GHz',   y: 248, edgeX: 806 }
	];
	for (i = 0; i < radioCards.length; i++) {
		var rc = radioCards[i];
		var r = rc.radio;
		var rUp = r && r.up && !r.disabled;
		var rFault = r && r.rx_mpdu_err != null && r.rx_mpdu_err >= 500 && r.rx_mpdu_err_pct != null && r.rx_mpdu_err_pct >= 25;
		var rStroke = rFault ? '#ef4444' : (rUp ? '#38bdf8' : 'rgba(71,85,105,0.65)');
		var rFill = rFault ? 'rgba(69,10,10,0.88)' : (rUp ? 'rgba(12,35,58,0.88)' : 'rgba(7,11,20,0.85)');
		var rDot = rFault ? '#ef4444' : (rUp ? '#38bdf8' : '#475569');
		var rSub = r
			? (r.disabled ? _('Disabled') : ((r.channel ? ('ch ' + r.channel) : _('Down')) + ' \u00b7 ' + maskLabel(r.tx_ant || r.txantenna_cfg || 0xf)))
			: _('Not detected');
		var rTemp = (r && r.temp_mc != null) ? (' ' + formatTemp(r.temp_mc)) : '';

		var rGroup = S('g', { 'class': 'r9000-clickable r9000-svg-hover' }, [
			S('title', {}, rc.title + ' \u2014 ' + _('Click to open Wi-Fi Repair')),
			S('line', { x1: rc.edgeX, y1: rc.y + 19, x2: 834, y2: rc.y + 19, stroke: rFault ? '#ef4444' : (rUp ? '#38bdf8' : '#334155'), 'stroke-width': 1.4 }),
			S('circle', { cx: rc.edgeX, cy: rc.y + 19, r: 3, fill: rDot }),
			S('rect', { x: 834, y: rc.y, width: 116, height: 38, rx: 7, fill: rFill, stroke: rStroke, 'stroke-width': 1.2 }),
			S('circle', { cx: 845, cy: rc.y + 13, r: 3.1, fill: rDot }),
			S('text', { x: 853, y: rc.y + 16, fill: '#f8fafc', 'font-size': 9.0, 'font-weight': '700' }, rc.title + rTemp),
			S('text', { x: 842, y: rc.y + 30, fill: rFault ? '#fca5a5' : (rUp ? '#bae6fd' : '#64748b'), 'font-size': 7.9 }, rSub)
		]);
		rGroup.addEventListener('click', function() {
			window.location.href = L.url('admin/system/r9000/wifi');
		});
		elements.push(rGroup);
	}

	// Dedicated interactive 60 GHz WiGig card (click directly to toggle ON/OFF)
	(function() {
		var y60 = 292;
		var edge60 = 826;
		var has60 = !!r60;
		var enabled60 = !!(r60 && !r60.disabled && (r60.up || r60.has_enabled_iface));
		var up60 = !!(r60 && r60.up && !r60.disabled);
		var stroke60 = up60 ? '#a855f7' : (enabled60 ? '#fbbf24' : 'rgba(71,85,105,0.65)');
		var fill60 = up60 ? 'rgba(59,17,96,0.88)' : (enabled60 ? 'rgba(66,32,6,0.85)' : 'rgba(7,11,20,0.85)');
		var dot60 = up60 ? '#c084fc' : (enabled60 ? '#fbbf24' : '#475569');
		var temp60 = (r60 && r60.temp_mc != null) ? (formatTemp(r60.temp_mc) + ' \u00b7 ') : '';
		var sub60 = !has60
			? _('Not detected')
			: (up60
				? (temp60 + 'ch ' + (r60.channel || 2) + (r60.clients ? (' \u00b7 ' + r60.clients + ' STA') : ''))
				: (enabled60 ? _('Starting…') : 'WiGig 802.11ad'));
		var tip60 = '60 GHz WiGig (Wil6210): ' + (enabled60 ? _('ON') : _('OFF')) +
			(r60 && r60.temp_mc != null ? (' \u00b7 MAC ' + formatTemp(r60.temp_mc)) : '') +
			(r60 && r60.radio_temp_mc != null ? (' / RF ' + formatTemp(r60.radio_temp_mc)) : '') +
			(has60 ? (' \u2014 ' + _('Click to toggle 60 GHz WiGig ON/OFF')) : '');

		var g60 = S('g', { 'class': has60 ? 'r9000-clickable r9000-svg-btn' : '' }, [
			S('title', {}, tip60),
			S('line', { x1: edge60, y1: y60 + 19, x2: 834, y2: y60 + 19, stroke: up60 ? '#a855f7' : '#334155', 'stroke-width': 1.4 }),
			S('circle', { cx: edge60, cy: y60 + 19, r: 3, fill: dot60 }),
			S('rect', { x: 834, y: y60, width: 116, height: 38, rx: 7, fill: fill60, stroke: stroke60, 'stroke-width': 1.25 }),
			S('circle', { cx: 845, cy: y60 + 13, r: 3.1, fill: dot60 }),
			S('text', { x: 853, y: y60 + 16, fill: '#f8fafc', 'font-size': 9.0, 'font-weight': '700' }, '60 GHz'),
			// Inline ON/OFF toggle pill
			S('rect', {
				x: 913, y: y60 + 6, width: 31, height: 13.5, rx: 6.75,
				fill: enabled60 ? '#9333ea' : '#1e293b',
				stroke: enabled60 ? '#d8b4fe' : '#475569',
				'stroke-width': 0.9
			}),
			S('text', {
				x: 928.5, y: y60 + 15.2,
				'text-anchor': 'middle',
				fill: enabled60 ? '#ffffff' : '#94a3b8',
				'font-size': 6.9,
				'font-weight': '800'
			}, enabled60 ? _('ON') : _('OFF')),
			S('text', { x: 842, y: y60 + 30, fill: up60 ? '#e9d5ff' : '#64748b', 'font-size': 7.9 }, sub60)
		]);
		if (has60) {
			g60.addEventListener('click', function() {
				if (callbacks && typeof callbacks.onButtonClick === 'function')
					callbacks.onButtonClick('', 'wifi_60g');
			});
		}
		elements.push(g60);
	})();

	// === FRONT MATTE GUNMETAL X-TRIANGLE: NETGEAR WORDMARK + REAL SLIM BAR LED STRIP + 2 PHYSICAL FRONT BUTTONS ===
	elements.push(S('text', {
		x: 480, y: 295,
		'text-anchor': 'middle',
		fill: '#e2e8f0',
		'font-size': 13,
		'font-weight': '800',
		'letter-spacing': '0.32em'
	}, 'NETGEAR'));

	elements.push(S('text', {
		x: 480, y: 311,
		'text-anchor': 'middle',
		fill: '#94a3b8',
		'font-size': 8.2,
		'font-weight': '700',
		'letter-spacing': '0.24em'
	}, [
		'NIGHTHAWK ',
		S('tspan', { fill: '#38bdf8' }, 'X10'),
		' R9000'
	]));

	// Authentic Nighthawk X10 slim horizontal white pill-bar LED strip (separate 2.4G, 5G, 60G & Guest LEDs!)
	var ledDefs = [
		{ keys: ['white:power', 'white:system'], label: 'PWR' },
		{ keys: ['white:wan'],                   label: 'WAN' },
		{ label: '2.4G', radioBand: '2g', radio: r2, fallbackKeys: ['ath10k-phy2'] },
		{ label: '5G',   radioBand: '5g', radio: r5, fallbackKeys: ['ath10k-phy1'] },
		{ label: '60G',  virtual60g: true },
		{ keys: ['white:wlan-2', 'white:guest'], label: 'GUEST' },
		{ keys: ['white:usb-1', 'white:usb1'],   label: 'USB1' },
		{ keys: ['white:usb-2', 'white:usb2'],   label: 'USB2' },
		{ keys: ['white:sfp'],                   label: '10G' },
		{ keys: ['white:wps'],                   label: 'WPS' }
	];

	// Recessed horizontal LED channel bezel across front triangle
	elements.push(S('rect', {
		x: 196, y: 322, width: 332, height: 31, rx: 6,
		fill: 'rgba(5,8,15,0.62)',
		stroke: 'rgba(100,116,139,0.28)',
		'stroke-width': 0.9
	}));

	for (i = 0; i < ledDefs.length; i++) {
		var ld = ledDefs[i];
		var ledKey = (ld.keys && ld.keys[0]) ? ld.keys[0] : ld.label;
		var linfo = null;
		var isOn = false;
		if (ld.virtual60g) {
			var wkey = (r60 && r60.phy && leds['wil6210-' + r60.phy]) ? ('wil6210-' + r60.phy) : null;
			if (!wkey) {
				var lks = Object.keys(leds);
				for (var wi = 0; wi < lks.length; wi++) {
					if (lks[wi].indexOf('wil6210-') === 0) {
						wkey = lks[wi];
						break;
					}
				}
			}
			if (wkey && leds[wkey]) {
				ledKey = wkey;
				linfo = leds[wkey];
				isOn = (linfo.brightness > 0);
			} else {
				isOn = !!(r60 && r60.up && !r60.disabled && !status.leds_night_mode);
				linfo = { brightness: isOn ? 1 : 0, trigger: 'wil6210' };
			}
		} else if (ld.radioBand) {
			var rr = ld.radio;
			var akey = (rr && rr.phy && leds['ath10k-' + rr.phy]) ? ('ath10k-' + rr.phy) : null;
			if (!akey && ld.fallbackKeys) {
				for (var fk = 0; fk < ld.fallbackKeys.length; fk++) {
					if (leds[ld.fallbackKeys[fk]]) {
						akey = ld.fallbackKeys[fk];
						break;
					}
				}
			}
			if (akey && leds[akey]) {
				ledKey = ld.label + ' (' + akey + ')';
				linfo = leds[akey];
				// Under legacy phyXtpt trigger, brightness may momentarily be 0 when idle;
				// reflect radio UP state unless night mode is enabled.
				if (linfo.trigger && linfo.trigger.slice(-3) === 'tpt' && rr && rr.up && !rr.disabled && !status.leds_night_mode)
					isOn = true;
				else
					isOn = (linfo.brightness > 0);
			} else {
				ledKey = ld.label;
				isOn = !!(rr && rr.up && !rr.disabled && !status.leds_night_mode);
				linfo = { brightness: isOn ? 255 : 0, trigger: 'radio' };
			}
		} else {
			for (var k = 0; k < ld.keys.length; k++) {
				if (leds[ld.keys[k]]) {
					ledKey = ld.keys[k];
					linfo = leds[ledKey];
					break;
				}
			}
			linfo = linfo || { brightness: 0, trigger: 'none' };
			isOn = (linfo.brightness > 0);
		}
		var lx = 216 + i * 32.4;
		var ly = 343.5;
		var ledNodes = [
			S('title', {}, ledKey + ': ' + (isOn ? _('ON') : _('OFF')) + ' (trigger: ' + (linfo.trigger || 'none') + ')')
		];
		if (isOn) {
			ledNodes.push(S('ellipse', { cx: lx, cy: ly, rx: 12.5, ry: 7.5, fill: 'url(#r9k-led-glow)' }));
		}
		ledNodes.push(S('text', {
			x: lx, y: 334,
			'text-anchor': 'middle',
			fill: isOn ? '#e2e8f0' : '#475569',
			'font-size': 6.4,
			'font-weight': '700',
			'letter-spacing': '0.02em'
		}, ld.label));
		ledNodes.push(S('rect', {
			x: lx - 7.5, y: ly - 2.1, width: 15, height: 4.2, rx: 2.1,
			fill: isOn ? '#ffffff' : '#1a2333',
			stroke: isOn ? '#e0f2fe' : '#334155',
			'stroke-width': 0.7
		}));
		elements.push(S('g', {}, ledNodes));
	}

	// 2 REAL Physical Rectangular Push-Buttons cleanly inside the right side of the front gunmetal triangle (Photo 4/5: Wi-Fi left, WPS right)
	var btnCfg = status.buttons || {};
	var hwButtons = [
		{
			key: 'wifi',
			hwLabel: 'WI-FI',
			action: btnCfg.wifi_action || 'fan_boost',
			x: 534, y: 322, w: 94, h: 31
		},
		{
			key: 'wps',
			hwLabel: 'WPS',
			action: btnCfg.wps_action || 'guest_24h',
			x: 634, y: 322, w: 94, h: 31
		}
	];

	function evalButtonState(actionId) {
		var svcs = status.services || {};
		var mnts = status.mounts || [];
		var gst = status.guest || {};
		switch (actionId) {
		case 'guest_24h':
			return {
				shortName: _('Guest 24h'),
				stateText: gst.active ? (gst.remaining_sec > 0 ? formatDuration(gst.remaining_sec) : _('ON')) : _('OFF'),
				active: !!gst.active,
				color: '#34d399',
				bg: 'rgba(16,185,129,0.22)'
			};
		case 'led_night':
			return {
				shortName: _('LED Night'),
				stateText: status.leds_night_mode ? _('ON') : _('OFF'),
				active: !!status.leds_night_mode,
				color: '#818cf8',
				bg: 'rgba(99,102,241,0.22)'
			};
		case 'fan_boost':
			return {
				shortName: _('Fan Turbo'),
				stateText: fan.test_active ? ((btnCfg.fan_boost_rpm || 3000) + '') : _('Ready'),
				active: !!fan.test_active,
				color: '#fbbf24',
				bg: 'rgba(245,158,11,0.22)'
			};
		case 'wifi_5g':
			return {
				shortName: 'Wi-Fi 5G',
				stateText: (r5 && r5.up && !r5.disabled) ? _('ON') : _('OFF'),
				active: !!(r5 && r5.up && !r5.disabled),
				color: '#38bdf8',
				bg: 'rgba(14,165,233,0.22)'
			};
		case 'wifi_60g':
			var up60Btn = !!(r60 && !r60.disabled && (r60.up || r60.has_enabled_iface));
			return {
				shortName: 'WiGig 60G',
				stateText: up60Btn ? _('ON') : _('OFF'),
				active: up60Btn,
				color: '#c084fc',
				bg: 'rgba(168,85,247,0.22)'
			};
		case 'wifi_all':
			var anyWifi = !!((r5 && r5.up && !r5.disabled) || (r2 && r2.up && !r2.disabled));
			return {
				shortName: _('All Wi-Fi'),
				stateText: anyWifi ? _('ON') : _('OFF'),
				active: anyWifi,
				color: '#38bdf8',
				bg: 'rgba(14,165,233,0.22)'
			};
		case 'dump1090':
			var dRun = !!(svcs.dump1090 && svcs.dump1090.running);
			return {
				shortName: _('ADS-B Radar'),
				stateText: dRun ? _('Active') : _('Stopped'),
				active: dRun,
				color: '#34d399',
				bg: 'rgba(16,185,129,0.22)'
			};
		case 'usb_standby':
			return {
				shortName: _('USB Sleep'),
				stateText: ((usb.usb1 && usb.usb1.connected) || (usb.usb2 && usb.usb2.connected)) ? _('Ready') : _('Empty'),
				active: false,
				color: '#60a5fa',
				bg: 'rgba(59,130,246,0.18)'
			};
		case 'usb_umount':
			return {
				shortName: _('USB Eject'),
				stateText: mnts.length ? (mnts.length + ' ' + _('mounted')) : _('Empty'),
				active: mnts.length > 0,
				color: '#60a5fa',
				bg: 'rgba(59,130,246,0.18)'
			};
		case 'wps':
			return {
				shortName: 'WPS PBC',
				stateText: _('Ready'),
				active: false,
				color: '#38bdf8',
				bg: 'rgba(14,165,233,0.18)'
			};
		default:
			return {
				shortName: _('Disabled'),
				stateText: '\u2014',
				active: false,
				color: '#64748b',
				bg: 'rgba(15,23,42,0.75)'
			};
		}
	}

	for (i = 0; i < hwButtons.length; i++) {
		(function(hb) {
			var bs = evalButtonState(hb.action);
			var disabledBtn = (hb.action === 'none');
			var strokeCol = disabledBtn ? '#334155' : (bs.active ? bs.color : 'rgba(203,213,225,0.42)');
			var fillCol = bs.active ? bs.bg : 'rgba(9,14,25,0.88)';
			var dotCol = disabledBtn ? '#334155' : (bs.active ? bs.color : '#64748b');
			var tip = hb.hwLabel + ': ' + bs.shortName + ' (' + bs.stateText + ')' +
				(disabledBtn ? '' : (' \u2014 ' + _('Click to run now')));

			var bNodes = [
				S('title', {}, tip),
				S('rect', {
					x: hb.x, y: hb.y, width: hb.w, height: hb.h, rx: 5,
					fill: fillCol,
					stroke: strokeCol,
					'stroke-width': bs.active ? 1.4 : 1.05
				}),
				S('circle', {
					cx: hb.x + 11, cy: hb.y + 16, r: 3.4,
					fill: dotCol
				}),
				S('text', {
					x: hb.x + 19, y: hb.y + 12.5,
					fill: '#94a3b8',
					'font-size': 6.9,
					'font-weight': '700',
					'letter-spacing': '0.06em'
				}, hb.hwLabel),
				S('text', {
					x: hb.x + hb.w - 6, y: hb.y + 12.5,
					'text-anchor': 'end',
					fill: bs.active ? bs.color : '#64748b',
					'font-size': 6.9,
					'font-weight': '700'
				}, bs.stateText),
				S('text', {
					x: hb.x + 19, y: hb.y + 25.5,
					fill: disabledBtn ? '#64748b' : '#f8fafc',
					'font-size': 8.8,
					'font-weight': '700'
				}, bs.shortName)
			];

			var g = S('g', {
				'class': disabledBtn ? '' : 'r9000-clickable r9000-svg-btn'
			}, bNodes);
			if (!disabledBtn) {
				g.addEventListener('click', function() {
					if (callbacks && typeof callbacks.onButtonClick === 'function')
						callbacks.onButtonClick(hb.key, hb.action);
				});
			}
			elements.push(g);
		})(hwButtons[i]);
	}

	// === REAL REAR PANEL BAR UNDERNEATH (Exact Photo 3/5 port order & AX6000 studio presentation!) ===
	// Order on real Nighthawk X10 rear panel:
	// [LED SW / RST]  [LAN 6][LAN 5][LAN 4][LAN 3][LAN 2][LAN 1] (Aggregate on 2+1)  [WAN yellow]  [10G SFP+]  [REBOOT]  [DC 19V]
	elements.push(S('text', {
		x: 480, y: 410,
		'text-anchor': 'middle',
		fill: '#94a3b8',
		'font-size': 9.2,
		'font-weight': '700',
		'letter-spacing': '0.14em'
	}, _('REAR PANEL \u2014 ETHERNET & 10G SFP+')));

	elements.push(S('rect', {
		x: 112, y: 420, width: 736, height: 86, rx: 12,
		fill: 'url(#r9k-rear-bay)',
		stroke: '#334155',
		'stroke-width': 1.4
	}));

	// Far-left authentic hardware LED switch & Reset pinhole detail (matching Photo 3/5)
	elements.push(S('g', {}, [
		S('text', { x: 142, y: 438, 'text-anchor': 'middle', fill: '#64748b', 'font-size': 7, 'font-weight': '700' }, 'LED SW'),
		S('rect', { x: 129, y: 454, width: 26, height: 12, rx: 3, fill: '#050810', stroke: '#334155', 'stroke-width': 1 }),
		S('rect', { x: status.leds_night_mode ? 131 : 143, y: 456, width: 10, height: 8, rx: 2, fill: status.leds_night_mode ? '#475569' : '#94a3b8' }),
		S('text', { x: 142, y: 492, 'text-anchor': 'middle', fill: '#64748b', 'font-size': 7.4 }, status.leds_night_mode ? _('OFF') : _('ON'))
	]));

	// Aggregate bracket spanning LAN 2 & LAN 1 (authentic Netgear R9000 detail from Photo 3/5!)
	elements.push(S('path', {
		d: 'M 412 436 L 412 431 L 516 431 L 516 436',
		fill: 'none',
		stroke: '#64748b',
		'stroke-width': 0.9
	}));
	elements.push(S('rect', { x: 438, y: 426, width: 52, height: 10, fill: '#0e1524' }));
	elements.push(S('text', {
		x: 464, y: 433.5,
		'text-anchor': 'middle',
		fill: '#94a3b8',
		'font-size': 6.8,
		'font-weight': '700',
		'letter-spacing': '0.06em'
	}, 'AGGREGATE'));

	var rearPorts = [
		{ key: 'lan6', label: 'LAN 6', x: 174, w: 50, isWan: false, isSfp: false },
		{ key: 'lan5', label: 'LAN 5', x: 230, w: 50, isWan: false, isSfp: false },
		{ key: 'lan4', label: 'LAN 4', x: 286, w: 50, isWan: false, isSfp: false },
		{ key: 'lan3', label: 'LAN 3', x: 342, w: 50, isWan: false, isSfp: false },
		{ key: 'lan2', label: 'LAN 2', x: 398, w: 50, isWan: false, isSfp: false },
		{ key: 'lan1', label: 'LAN 1', x: 454, w: 50, isWan: false, isSfp: false },
		{ key: 'wan',  label: 'WAN',   x: 516, w: 50, isWan: true,  isSfp: false },
		{ key: 'sfp',  label: 'SFP+',  x: 578, w: 80, isWan: false, isSfp: true }
	];

	for (i = 0; i < rearPorts.length; i++) {
		var rp = rearPorts[i];
		var pinfo = ports[rp.key] || { link: false, speed: 0, duplex: false };
		var pc = portColor(pinfo, rp.isSfp);
		var speedTxt = pinfo.link ? formatSpeed(pinfo.speed) : '\u2014';
		var tip = rp.label + ': ' + (pinfo.link
			? _('Up') + ' (' + formatSpeed(pinfo.speed) + (pinfo.duplex ? ', full-duplex' : '') + ')'
			: _('Unplugged'));
		if (pinfo.rx_bytes != null && pinfo.tx_bytes != null) {
			tip += ' | RX: ' + formatBytes(pinfo.rx_bytes) + ' / TX: ' + formatBytes(pinfo.tx_bytes);
		}

		var portNodes = [ S('title', {}, tip) ];
		portNodes.push(S('text', {
			x: rp.x + rp.w / 2, y: 444,
			'text-anchor': 'middle',
			fill: rp.isWan ? '#fbbf24' : (rp.isSfp ? '#67e8f9' : '#cbd5e1'),
			'font-size': 8.2,
			'font-weight': '700',
			'letter-spacing': '0.04em'
		}, rp.isSfp ? '10G SFP+' : rp.label));

		if (rp.isSfp) {
			portNodes.push(S('rect', {
				x: rp.x, y: 449, width: rp.w, height: 29, rx: 3.5,
				fill: pinfo.link ? pc.fill : 'url(#r9k-sfp-cage)',
				stroke: pinfo.link ? pc.stroke : '#64748b',
				'stroke-width': 1.6
			}));
			portNodes.push(S('rect', {
				x: rp.x + 5, y: 453.5, width: rp.w - 10, height: 20, rx: 2,
				fill: pinfo.link ? pc.inner : '#04070d',
				stroke: pinfo.link ? pc.dot : '#334155',
				'stroke-width': 1
			}));
			portNodes.push(S('rect', { x: rp.x + 1, y: 459, width: 3, height: 9, fill: '#94a3b8', opacity: '0.6' }));
			portNodes.push(S('rect', { x: rp.x + rp.w - 4, y: 459, width: 3, height: 9, fill: '#94a3b8', opacity: '0.6' }));
			portNodes.push(S('circle', {
				cx: rp.x + rp.w - 13, cy: 463.5, r: 3.2,
				fill: pc.dot,
				'class': pinfo.link ? 'r9000-port-led-act' : ''
			}));
			portNodes.push(S('text', {
				x: rp.x + rp.w / 2 - 5, y: 466.5,
				'text-anchor': 'middle',
				fill: pinfo.link ? pc.text : '#64748b',
				'font-size': 8.5,
				'font-weight': '700'
			}, pinfo.link ? formatSpeed(pinfo.speed) : 'SFP+'));
		} else {
			portNodes.push(S('rect', {
				x: rp.x, y: 449, width: rp.w, height: 29, rx: 3.5,
				fill: pc.fill,
				stroke: rp.isWan && !pinfo.link ? '#eab308' : pc.stroke,
				'stroke-width': rp.isWan ? 1.8 : 1.5
			}));
			var rx0 = rp.x + 7;
			var rw0 = rp.w - 14;
			portNodes.push(S('path', {
				d: 'M ' + (rx0 + 9) + ' 452 L ' + (rx0 + rw0 - 9) + ' 452 L ' + (rx0 + rw0 - 9) + ' 455.5 L ' + (rx0 + rw0) + ' 455.5 L ' + (rx0 + rw0) + ' 474 L ' + rx0 + ' 474 L ' + rx0 + ' 455.5 L ' + (rx0 + 9) + ' 455.5 Z',
				fill: pc.inner,
				stroke: pinfo.link ? pc.stroke : '#1e293b',
				'stroke-width': 0.9
			}));
			for (var pin = 0; pin < 8; pin++) {
				portNodes.push(S('line', {
					x1: rx0 + 4.5 + pin * 3.85, y1: 468.5,
					x2: rx0 + 4.5 + pin * 3.85, y2: 473,
					stroke: pinfo.link ? pc.text : '#ca8a04',
					'stroke-width': 1.25,
					opacity: pinfo.link ? '0.92' : '0.58'
				}));
			}
			portNodes.push(S('rect', {
				x: rp.x + 3.5, y: 451.5, width: 5, height: 3, rx: 1,
				fill: pinfo.link ? pc.dot : '#1e293b'
			}));
			portNodes.push(S('rect', {
				x: rp.x + rp.w - 8.5, y: 451.5, width: 5, height: 3, rx: 1,
				fill: pinfo.link ? pc.text : '#1e293b',
				'class': pinfo.link ? 'r9000-port-led-act' : ''
			}));
		}

		portNodes.push(S('text', {
			x: rp.x + rp.w / 2, y: 493,
			'text-anchor': 'middle',
			fill: pinfo.link ? pc.text : '#475569',
			'font-size': 8.4,
			'font-weight': pinfo.link ? '700' : '600'
		}, speedTxt));

		elements.push(S('g', { 'class': 'r9000-svg-hover' }, portNodes));
	}

	// DC 19V Barrel Jack (matching Photo 3/5: 19V 3.16A right beside Power button)
	elements.push(S('g', {}, [
		S('text', { x: 694, y: 444, 'text-anchor': 'middle', fill: '#94a3b8', 'font-size': 7.8, 'font-weight': '700' }, 'DC 19V'),
		S('circle', { cx: 694, cy: 463.5, r: 12, fill: '#050810', stroke: '#475569', 'stroke-width': 1.4 }),
		S('circle', { cx: 694, cy: 463.5, r: 6.5, fill: '#0f172a', stroke: '#334155', 'stroke-width': 1 }),
		S('circle', { cx: 694, cy: 463.5, r: 2.6, fill: '#fbbf24' }),
		S('text', { x: 694, y: 493, 'text-anchor': 'middle', fill: '#64748b', 'font-size': 7.6, 'font-weight': '600' }, 'PWR')
	]));

	// Recessed Rear Reboot Button (right end of rear panel, opens safe confirmation modal)
	var rebootNodes = [
		S('title', {}, _('Reboot router (opens confirmation dialog)')),
		S('text', {
			x: 780, y: 444,
			'text-anchor': 'middle',
			fill: '#f87171',
			'font-size': 8,
			'font-weight': '700',
			'letter-spacing': '0.06em'
		}, _('REBOOT')),
		S('rect', {
			x: 728, y: 449, width: 104, height: 29, rx: 6,
			fill: '#180c12',
			stroke: 'rgba(248,113,113,0.6)',
			'stroke-width': 1.4
		}),
		S('circle', {
			cx: 780, cy: 463.5, r: 10,
			fill: 'rgba(239,68,68,0.14)',
			stroke: 'rgba(248,113,113,0.45)',
			'stroke-width': 0.9
		}),
		S('path', {
			d: 'M 775.8 459.8 A 5.6 5.6 0 1 0 784.2 459.8',
			fill: 'none',
			stroke: '#fca5a5',
			'stroke-width': 1.7,
			'stroke-linecap': 'round'
		}),
		S('line', {
			x1: 780, y1: 457.2, x2: 780, y2: 463,
			stroke: '#fca5a5',
			'stroke-width': 1.7,
			'stroke-linecap': 'round'
		}),
		S('text', {
			x: 780, y: 493,
			'text-anchor': 'middle',
			fill: '#94a3b8',
			'font-size': 7.6,
			'font-weight': '600'
		}, 'RST / PWR')
	];
	var rebootGroup = S('g', { 'class': 'r9000-clickable r9000-svg-btn' }, rebootNodes);
	rebootGroup.addEventListener('click', function() {
		if (callbacks && typeof callbacks.onRebootClick === 'function')
			callbacks.onRebootClick();
	});
	elements.push(rebootGroup);

	return S('svg', {
		viewBox: '0 -14 960 544',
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

function setHwLeds(antennaLed, lanLedMode) {
	return L.resolveDefault(callSetHwLeds(antennaLed, lanLedMode), { ok: false });
}

function setWigigWatchdog(enabled) {
	return L.resolveDefault(callSetWigigWatchdog(!!enabled), { ok: false });
}

function setArtBdf(enabled) {
	return L.resolveDefault(callSetArtBdf(!!enabled), { ok: false });
}

function testFan(rpm, duration) {
	return L.resolveDefault(callTestFan(rpm || 3000, duration || 5), { ok: false });
}

function triggerButton(button, action) {
	return L.resolveDefault(callTriggerButton(button || '', action || ''), { ok: false });
}

function setButtonsConfig(wpsAction, wifiAction, fanBoostRpm, fanBoostDuration) {
	return L.resolveDefault(callSetButtonsConfig(
		wpsAction || 'led_night',
		wifiAction || 'fan_boost',
		fanBoostRpm || 3000,
		fanBoostDuration || 60
	), { ok: false });
}

function rebootDevice() {
	return L.resolveDefault(callSystemReboot(), {});
}

function getButtonActions() {
	return [
		{ id: 'guest_24h',   label: _('Guest 2.4 GHz Wi-Fi (24h open, 10m range, synced)') },
		{ id: 'led_night',   label: _('LED Night Mode (toggle all front LEDs)') },
		{ id: 'fan_boost',   label: _('Fan Turbo Boost (start / cancel high RPM)') },
		{ id: 'wifi_5g',     label: _('Wi-Fi 5 GHz On/Off (keeps 2.4 GHz untouched)') },
		{ id: 'wifi_60g',    label: _('Wi-Fi 60 GHz WiGig On/Off (802.11ad)') },
		{ id: 'wifi_all',    label: _('All Wi-Fi Radios On/Off (5 GHz + 2.4 GHz)') },
		{ id: 'dump1090',    label: _('ADS-B Aircraft Radar (dump1090 Start/Stop)') },
		{ id: 'usb_standby', label: _('Sleep USB Drives (immediate HDD standby)') },
		{ id: 'usb_umount',  label: _('Safely Unmount USB Drives (/mnt/*)') },
		{ id: 'wps',         label: _('Standard WPS Push-Button Pairing') },
		{ id: 'none',        label: _('Disabled (no action)') }
	];
}

return baseclass.extend({
	S: S,
	loadCSS: loadCSS,
	fetchAll: fetchAll,
	fetchStorage: fetchStorage,
	setLedsMode: setLedsMode,
	setHwLeds: setHwLeds,
	setWigigWatchdog: setWigigWatchdog,
	setArtBdf: setArtBdf,
	testFan: testFan,
	triggerButton: triggerButton,
	setButtonsConfig: setButtonsConfig,
	rebootDevice: rebootDevice,
	getButtonActions: getButtonActions,
	getFanDaemonRunning: getFanDaemonRunning,
	formatTemp: formatTemp,
	formatRpm: formatRpm,
	formatSpeed: formatSpeed,
	formatBytes: formatBytes,
	formatDuration: formatDuration,
	normalizeMask: normalizeMask,
	maskToChains: maskToChains,
	maskToAntList: maskToAntList,
	chainsToMask: chainsToMask,
	maskLabel: maskLabel,
	bandTitle: bandTitle,
	renderRouterSVG: renderRouterSVG
});
