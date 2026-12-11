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
	var rpm = (fan.rpm != null && fan.rpm > 0) ? fan.rpm : 0;
	var cpuColor = tempAccent(status.cpu_temp_mc);

	var defs = S('defs', {}, [
		// Subtle technical blueprint dot grid
		S('pattern', { id: 'r9k-grid', width: 22, height: 22, patternUnits: 'userSpaceOnUse' }, [
			S('circle', { cx: 11, cy: 11, r: 0.75, fill: 'rgba(148,163,184,0.16)' })
		]),
		// Ambient glow behind chassis
		S('radialGradient', { id: 'r9k-ambient', cx: '50%', cy: '52%', r: '50%' }, [
			S('stop', { offset: '0%', 'stop-color': fan.test_active ? '#f59e0b' : '#0ea5e9', 'stop-opacity': rpm > 0 ? '0.18' : '0.10' }),
			S('stop', { offset: '65%', 'stop-color': '#0284c7', 'stop-opacity': '0.03' }),
			S('stop', { offset: '100%', 'stop-color': '#020617', 'stop-opacity': '0' })
		]),
		// Stealth chassis 3D facet gradients (Nighthawk X10 matte obsidian + graphite)
		S('linearGradient', { id: 'r9k-hull', x1: '50%', y1: '0%', x2: '50%', y2: '100%' }, [
			S('stop', { offset: '0%', 'stop-color': '#20293a' }),
			S('stop', { offset: '45%', 'stop-color': '#111723' }),
			S('stop', { offset: '100%', 'stop-color': '#080c14' })
		]),
		S('linearGradient', { id: 'r9k-facet-lt', x1: '0%', y1: '0%', x2: '100%', y2: '100%' }, [
			S('stop', { offset: '0%', 'stop-color': '#273246' }),
			S('stop', { offset: '100%', 'stop-color': '#131a28' })
		]),
		S('linearGradient', { id: 'r9k-facet-lb', x1: '0%', y1: '0%', x2: '100%', y2: '100%' }, [
			S('stop', { offset: '0%', 'stop-color': '#182131' }),
			S('stop', { offset: '100%', 'stop-color': '#0b101b' })
		]),
		S('linearGradient', { id: 'r9k-facet-rt', x1: '100%', y1: '0%', x2: '0%', y2: '100%' }, [
			S('stop', { offset: '0%', 'stop-color': '#1e2839' }),
			S('stop', { offset: '100%', 'stop-color': '#0f1623' })
		]),
		S('linearGradient', { id: 'r9k-facet-rb', x1: '100%', y1: '0%', x2: '0%', y2: '100%' }, [
			S('stop', { offset: '0%', 'stop-color': '#141c2b' }),
			S('stop', { offset: '100%', 'stop-color': '#080c15' })
		]),
		S('linearGradient', { id: 'r9k-deck', x1: '50%', y1: '0%', x2: '50%', y2: '100%' }, [
			S('stop', { offset: '0%', 'stop-color': '#1c2434' }),
			S('stop', { offset: '55%', 'stop-color': '#111827' }),
			S('stop', { offset: '100%', 'stop-color': '#0b101a' })
		]),
		S('linearGradient', { id: 'r9k-front-bezel', x1: '50%', y1: '0%', x2: '50%', y2: '100%' }, [
			S('stop', { offset: '0%', 'stop-color': '#182132' }),
			S('stop', { offset: '35%', 'stop-color': '#0c111c' }),
			S('stop', { offset: '100%', 'stop-color': '#060910' })
		]),
		S('linearGradient', { id: 'r9k-piano', x1: '0%', y1: '0%', x2: '0%', y2: '100%' }, [
			S('stop', { offset: '0%', 'stop-color': '#171f2e' }),
			S('stop', { offset: '18%', 'stop-color': '#060911' }),
			S('stop', { offset: '100%', 'stop-color': '#020408' })
		]),
		S('linearGradient', { id: 'r9k-ant-on', x1: '0%', y1: '0%', x2: '100%', y2: '100%' }, [
			S('stop', { offset: '0%', 'stop-color': '#334155' }),
			S('stop', { offset: '50%', 'stop-color': '#1e293b' }),
			S('stop', { offset: '100%', 'stop-color': '#0f172a' })
		]),
		S('linearGradient', { id: 'r9k-ant-off', x1: '0%', y1: '0%', x2: '100%', y2: '100%' }, [
			S('stop', { offset: '0%', 'stop-color': '#1e2532' }),
			S('stop', { offset: '100%', 'stop-color': '#0c1018' })
		]),
		S('linearGradient', { id: 'r9k-blade-on', x1: '0%', y1: '0%', x2: '100%', y2: '100%' }, [
			S('stop', { offset: '0%', 'stop-color': '#7dd3fc' }),
			S('stop', { offset: '55%', 'stop-color': '#0ea5e9' }),
			S('stop', { offset: '100%', 'stop-color': '#0369a1' })
		]),
		S('linearGradient', { id: 'r9k-blade-off', x1: '0%', y1: '0%', x2: '100%', y2: '100%' }, [
			S('stop', { offset: '0%', 'stop-color': '#475569' }),
			S('stop', { offset: '100%', 'stop-color': '#1e293b' })
		]),
		S('radialGradient', { id: 'r9k-fan-well', cx: '50%', cy: '45%', r: '55%' }, [
			S('stop', { offset: '0%', 'stop-color': '#020409' }),
			S('stop', { offset: '75%', 'stop-color': '#070b14' }),
			S('stop', { offset: '100%', 'stop-color': '#111827' })
		]),
		S('radialGradient', { id: 'r9k-led-glow', cx: '50%', cy: '50%', r: '50%' }, [
			S('stop', { offset: '0%', 'stop-color': '#ffffff', 'stop-opacity': '1' }),
			S('stop', { offset: '40%', 'stop-color': '#e0f2fe', 'stop-opacity': '0.78' }),
			S('stop', { offset: '75%', 'stop-color': '#38bdf8', 'stop-opacity': '0.24' }),
			S('stop', { offset: '100%', 'stop-color': '#38bdf8', 'stop-opacity': '0' })
		]),
		S('radialGradient', { id: 'r9k-ant-led-glow', cx: '50%', cy: '50%', r: '50%' }, [
			S('stop', { offset: '0%', 'stop-color': '#7dd3fc', 'stop-opacity': '0.95' }),
			S('stop', { offset: '45%', 'stop-color': '#0ea5e9', 'stop-opacity': '0.45' }),
			S('stop', { offset: '100%', 'stop-color': '#0ea5e9', 'stop-opacity': '0' })
		]),
		S('linearGradient', { id: 'r9k-sfp-cage', x1: '0%', y1: '0%', x2: '0%', y2: '100%' }, [
			S('stop', { offset: '0%', 'stop-color': '#64748b' }),
			S('stop', { offset: '50%', 'stop-color': '#334155' }),
			S('stop', { offset: '100%', 'stop-color': '#1e293b' })
		]),
		S('linearGradient', { id: 'r9k-edge-spec', x1: '0%', y1: '0%', x2: '100%', y2: '0%' }, [
			S('stop', { offset: '0%', 'stop-color': '#475569', 'stop-opacity': '0.4' }),
			S('stop', { offset: '50%', 'stop-color': '#cbd5e1', 'stop-opacity': '0.65' }),
			S('stop', { offset: '100%', 'stop-color': '#475569', 'stop-opacity': '0.4' })
		])
	]);

	var elements = [ defs ];

	// Background grid & subtle ambient radial glow
	elements.push(S('rect', { x: 0, y: -8, width: 920, height: 500, fill: 'url(#r9k-grid)' }));
	elements.push(S('ellipse', { cx: 460, cy: 262, rx: 355, ry: 195, fill: 'url(#r9k-ambient)' }));

	// 4 Iconic Nighthawk X10 Active Blade Antennas (with blue LED tips & RF arcs)
	var antDefs = [
		{
			idx: 1,
			hinge: '234,122 254,108 264,118 244,132',
			bladeDark: '240,122 255,112 190,26 177,32',
			bladeLit: '240,122 228,116 168,38 177,32',
			ledTip: '175,36 189,29 194,35 180,42',
			glowX: 184, glowY: 35,
			waves: [
				'M 164 46 A 22 22 0 0 1 190 20',
				'M 155 52 A 34 34 0 0 1 196 11'
			],
			lx: 132, ly: 32
		},
		{
			idx: 2,
			hinge: '164,174 176,174 174,200 162,200',
			bladeDark: '168,186 168,199 80,150 84,138',
			bladeLit: '168,186 169,174 88,127 84,138',
			ledTip: '86,133 93,137 89,149 82,145',
			glowX: 87, glowY: 141,
			waves: [
				'M 76 156 A 22 22 0 0 1 88 122',
				'M 66 162 A 34 34 0 0 1 85 112'
			],
			lx: 48, ly: 112
		},
		{
			idx: 3,
			hinge: '756,174 744,174 746,200 758,200',
			bladeDark: '752,186 752,199 840,150 836,138',
			bladeLit: '752,186 751,174 832,127 836,138',
			ledTip: '834,133 827,137 831,149 838,145',
			glowX: 833, glowY: 141,
			waves: [
				'M 832 122 A 22 22 0 0 1 844 156',
				'M 835 112 A 34 34 0 0 1 854 162'
			],
			lx: 872, ly: 112
		},
		{
			idx: 4,
			hinge: '686,122 666,108 656,118 676,132',
			bladeDark: '680,122 665,112 730,26 743,32',
			bladeLit: '680,122 692,116 752,38 743,32',
			ledTip: '745,36 731,29 726,35 740,42',
			glowX: 736, glowY: 35,
			waves: [
				'M 730 20 A 22 22 0 0 1 756 46',
				'M 724 11 A 34 34 0 0 1 765 52'
			],
			lx: 788, ly: 32
		}
	];

	for (i = 0; i < antDefs.length; i++) {
		var a = antDefs[i];
		var antOn = (a.idx <= activeChains);
		var antChildren = [
			S('title', {}, _('Antenna %d (Chain %d): %s').format(a.idx, a.idx - 1, antOn ? _('Active') : _('Disabled'))),
			// Mounting hinge
			S('polygon', {
				points: a.hinge,
				fill: '#0f172a',
				stroke: '#334155',
				'stroke-width': 1.2
			}),
			// Faceted blade body (dark side + lit chamfer)
			S('polygon', {
				points: a.bladeDark,
				fill: antOn ? 'url(#r9k-ant-on)' : 'url(#r9k-ant-off)',
				stroke: antOn ? '#475569' : '#263042',
				'stroke-width': 1
			}),
			S('polygon', {
				points: a.bladeLit,
				fill: antOn ? '#334155' : '#161e2c',
				stroke: antOn ? '#64748b' : '#263042',
				'stroke-width': 0.9
			})
		];

		if (antOn) {
			antChildren.push(S('circle', {
				cx: a.glowX, cy: a.glowY, r: 16,
				fill: 'url(#r9k-ant-led-glow)'
			}));
			for (var w = 0; w < a.waves.length; w++) {
				antChildren.push(S('path', {
					d: a.waves[w],
					fill: 'none',
					stroke: '#38bdf8',
					'stroke-width': w === 0 ? 1.5 : 1.1,
					'stroke-linecap': 'round',
					'class': w === 0 ? 'r9000-rf-wave' : 'r9000-rf-wave r9000-rf-wave-outer'
				}));
			}
		}

		// Signature blue LED strip on the antenna blade tip
		antChildren.push(S('polygon', {
			points: a.ledTip,
			fill: antOn ? '#7dd3fc' : '#334155',
			stroke: antOn ? '#e0f2fe' : '#1e293b',
			'stroke-width': 0.7
		}));

		// Compact ANT pill badge
		antChildren.push(S('rect', {
			x: a.lx - 24, y: a.ly - 11, width: 48, height: 18, rx: 9,
			fill: antOn ? 'rgba(14,165,233,0.16)' : 'rgba(30,41,59,0.75)',
			stroke: antOn ? 'rgba(56,189,248,0.55)' : '#334155',
			'stroke-width': 1
		}));
		antChildren.push(S('text', {
			x: a.lx, y: a.ly + 1.5,
			'text-anchor': 'middle',
			fill: antOn ? '#7dd3fc' : '#64748b',
			'font-size': 9,
			'font-weight': '700',
			'letter-spacing': '0.05em'
		}, 'ANT ' + a.idx));

		var antGroup = S('g', { 'class': 'r9000-clickable r9000-svg-hover' }, antChildren);
		antGroup.addEventListener('click', function() {
			window.location.href = L.url('admin/system/r9000/wifi');
		});
		elements.push(antGroup);
	}

	// Ground drop shadow underneath the stealth hull
	elements.push(S('polygon', {
		points: '226,118 694,118 758,172 742,400 662,452 258,452 178,400 162,172',
		fill: 'rgba(2,6,23,0.68)'
	}));

	// Main Nighthawk X10 stealth chassis silhouette
	elements.push(S('polygon', {
		points: '226,108 694,108 754,162 738,390 660,440 260,440 182,390 166,162',
		fill: 'url(#r9k-hull)',
		stroke: '#334155',
		'stroke-width': 2
	}));

	// 3D sculpted angular facets (Nighthawk X10 fighter-jet geometry)
	elements.push(S('polygon', {
		points: '226,108 336,124 316,248 166,162',
		fill: 'url(#r9k-facet-lt)'
	}));
	elements.push(S('polygon', {
		points: '166,162 316,248 338,342 260,440 182,390',
		fill: 'url(#r9k-facet-lb)'
	}));
	elements.push(S('polygon', {
		points: '694,108 754,162 604,248 584,124',
		fill: 'url(#r9k-facet-rt)'
	}));
	elements.push(S('polygon', {
		points: '754,162 738,390 660,440 582,342 604,248',
		fill: 'url(#r9k-facet-rb)'
	}));

	// Elevated central stealth deck
	elements.push(S('polygon', {
		points: '336,124 584,124 608,248 582,342 338,342 312,248',
		fill: 'url(#r9k-deck)',
		stroke: 'rgba(148,163,184,0.18)',
		'stroke-width': 1
	}));

	// Front sloping nose bezel
	elements.push(S('polygon', {
		points: '338,342 582,342 660,440 260,440',
		fill: 'url(#r9k-front-bezel)',
		stroke: 'rgba(148,163,184,0.14)',
		'stroke-width': 1
	}));

	// Specular ridge crease lines catching overhead light
	var ridges = [
		[ 226, 108, 336, 124 ],
		[ 694, 108, 584, 124 ],
		[ 166, 162, 312, 248 ],
		[ 754, 162, 608, 248 ],
		[ 182, 390, 338, 342 ],
		[ 738, 390, 582, 342 ],
		[ 260, 440, 338, 342 ],
		[ 660, 440, 582, 342 ]
	];
	for (i = 0; i < ridges.length; i++) {
		elements.push(S('line', {
			x1: ridges[i][0], y1: ridges[i][1],
			x2: ridges[i][2], y2: ridges[i][3],
			stroke: 'rgba(203,213,225,0.17)',
			'stroke-width': 1.1
		}));
	}

	// Top outer bevel rim highlight
	elements.push(S('polyline', {
		points: '166,162 226,108 694,108 754,162',
		fill: 'none',
		stroke: 'url(#r9k-edge-spec)',
		'stroke-width': 1.6
	}));

	// Signature diagonal intake louvers (air vents) on left & right wings
	var ventNodes = [];
	for (i = 0; i < 4; i++) {
		var vy = 144 + i * 11;
		// Left upper louver
		ventNodes.push(S('line', { x1: 204 + i * 3, y1: vy, x2: 260 + i * 2, y2: vy + 15, stroke: '#04060b', 'stroke-width': 3.5, 'stroke-linecap': 'round' }));
		ventNodes.push(S('line', { x1: 204 + i * 3, y1: vy + 1.8, x2: 260 + i * 2, y2: vy + 16.8, stroke: 'rgba(148,163,184,0.14)', 'stroke-width': 0.8, 'stroke-linecap': 'round' }));
		// Right upper louver (mirror)
		ventNodes.push(S('line', { x1: 716 - i * 3, y1: vy, x2: 660 - i * 2, y2: vy + 15, stroke: '#04060b', 'stroke-width': 3.5, 'stroke-linecap': 'round' }));
		ventNodes.push(S('line', { x1: 716 - i * 3, y1: vy + 1.8, x2: 660 - i * 2, y2: vy + 16.8, stroke: 'rgba(148,163,184,0.14)', 'stroke-width': 0.8, 'stroke-linecap': 'round' }));
	}
	for (i = 0; i < 4; i++) {
		var lvy = 296 + i * 11;
		// Left lower louver
		ventNodes.push(S('line', { x1: 196 + i * 3, y1: lvy + 12, x2: 234 + i * 2, y2: lvy, stroke: '#04060b', 'stroke-width': 3.4, 'stroke-linecap': 'round' }));
		ventNodes.push(S('line', { x1: 196 + i * 3, y1: lvy + 13.6, x2: 234 + i * 2, y2: lvy + 1.6, stroke: 'rgba(148,163,184,0.13)', 'stroke-width': 0.8, 'stroke-linecap': 'round' }));
		// Right lower louver (mirror)
		ventNodes.push(S('line', { x1: 724 - i * 3, y1: lvy + 12, x2: 686 - i * 2, y2: lvy, stroke: '#04060b', 'stroke-width': 3.4, 'stroke-linecap': 'round' }));
		ventNodes.push(S('line', { x1: 724 - i * 3, y1: lvy + 13.6, x2: 686 - i * 2, y2: lvy + 1.6, stroke: 'rgba(148,163,184,0.13)', 'stroke-width': 0.8, 'stroke-linecap': 'round' }));
	}
	elements.push(S('g', {}, ventNodes));

	// Subtle embossed NETGEAR wordmark on upper center deck
	elements.push(S('text', {
		x: 460, y: 147,
		'text-anchor': 'middle',
		fill: 'rgba(148,163,184,0.48)',
		'font-size': 10,
		'font-weight': '800',
		'letter-spacing': '0.32em'
	}, 'NETGEAR'));

	// Rear panel section label & recessed metallic I/O bay
	elements.push(S('text', {
		x: 460, y: 50,
		'text-anchor': 'middle',
		fill: '#94a3b8',
		'font-size': 9.5,
		'font-weight': '700',
		'letter-spacing': '0.14em'
	}, _('REAR PANEL \u2014 ETHERNET & 10G SFP+')));

	elements.push(S('rect', {
		x: 222, y: 60, width: 476, height: 56, rx: 7,
		fill: '#070b13',
		stroke: '#334155',
		'stroke-width': 1.4
	}));

	var rearPorts = [
		{ key: 'wan',  label: 'WAN',  x: 229, w: 44, isWan: true,  isSfp: false },
		{ key: 'lan1', label: 'LAN1', x: 277, w: 44, isWan: false, isSfp: false },
		{ key: 'lan2', label: 'LAN2', x: 325, w: 44, isWan: false, isSfp: false },
		{ key: 'lan3', label: 'LAN3', x: 373, w: 44, isWan: false, isSfp: false },
		{ key: 'lan4', label: 'LAN4', x: 421, w: 44, isWan: false, isSfp: false },
		{ key: 'lan5', label: 'LAN5', x: 469, w: 44, isWan: false, isSfp: false },
		{ key: 'lan6', label: 'LAN6', x: 517, w: 44, isWan: false, isSfp: false },
		{ key: 'sfp',  label: 'SFP+', x: 568, w: 68, isWan: false, isSfp: true }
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

		// Port label above socket
		portNodes.push(S('text', {
			x: rp.x + rp.w / 2, y: 71,
			'text-anchor': 'middle',
			fill: rp.isWan ? '#fbbf24' : (rp.isSfp ? '#67e8f9' : '#cbd5e1'),
			'font-size': 8.2,
			'font-weight': '700',
			'letter-spacing': '0.04em'
		}, rp.isSfp ? '10G SFP+' : rp.label));

		if (rp.isSfp) {
			// Metallic 10G SFP+ transceiver cage
			portNodes.push(S('rect', {
				x: rp.x, y: 75, width: rp.w, height: 26, rx: 3,
				fill: pinfo.link ? pc.fill : 'url(#r9k-sfp-cage)',
				stroke: pinfo.link ? pc.stroke : '#64748b',
				'stroke-width': 1.6
			}));
			portNodes.push(S('rect', {
				x: rp.x + 5, y: 79, width: rp.w - 10, height: 18, rx: 2,
				fill: pinfo.link ? pc.inner : '#04070d',
				stroke: pinfo.link ? pc.dot : '#334155',
				'stroke-width': 1
			}));
			// Side latch notches of SFP+ cage
			portNodes.push(S('rect', { x: rp.x + 1, y: 84, width: 3, height: 8, fill: '#94a3b8', opacity: '0.6' }));
			portNodes.push(S('rect', { x: rp.x + rp.w - 4, y: 84, width: 3, height: 8, fill: '#94a3b8', opacity: '0.6' }));
			// Fiber duplex / link indicator inside SFP+
			portNodes.push(S('circle', {
				cx: rp.x + rp.w - 13, cy: 88, r: 3,
				fill: pc.dot,
				'class': pinfo.link ? 'r9000-port-led-act' : ''
			}));
			portNodes.push(S('text', {
				x: rp.x + rp.w / 2 - 5, y: 91,
				'text-anchor': 'middle',
				fill: pinfo.link ? pc.text : '#64748b',
				'font-size': 8.5,
				'font-weight': '700'
			}, pinfo.link ? formatSpeed(pinfo.speed) : 'SFP+'));
		} else {
			// Realistic RJ-45 jack housing
			portNodes.push(S('rect', {
				x: rp.x, y: 75, width: rp.w, height: 26, rx: 3,
				fill: pc.fill,
				stroke: rp.isWan && !pinfo.link ? '#ca8a04' : pc.stroke,
				'stroke-width': 1.5
			}));
			// RJ-45 recessed inner cavity with top clip notch
			var rx0 = rp.x + 7;
			var rw0 = rp.w - 14;
			portNodes.push(S('path', {
				d: 'M ' + (rx0 + 9) + ' 78 L ' + (rx0 + rw0 - 9) + ' 78 L ' + (rx0 + rw0 - 9) + ' 81 L ' + (rx0 + rw0) + ' 81 L ' + (rx0 + rw0) + ' 98 L ' + rx0 + ' 98 L ' + rx0 + ' 81 L ' + (rx0 + 9) + ' 81 Z',
				fill: pc.inner,
				stroke: pinfo.link ? pc.stroke : '#1e293b',
				'stroke-width': 0.9
			}));
			// 8 gold contact pins inside bottom of RJ-45 socket
			for (var pin = 0; pin < 8; pin++) {
				portNodes.push(S('line', {
					x1: rx0 + 3 + pin * 3.4, y1: 93,
					x2: rx0 + 3 + pin * 3.4, y2: 97,
					stroke: pinfo.link ? pc.text : '#92400e',
					'stroke-width': 1.2,
					opacity: pinfo.link ? '0.9' : '0.55'
				}));
			}
			// Dual top corner RJ-45 LEDs (Link + Activity)
			portNodes.push(S('rect', {
				x: rp.x + 3.5, y: 77.5, width: 5, height: 3, rx: 1,
				fill: pinfo.link ? pc.dot : '#1e293b'
			}));
			portNodes.push(S('rect', {
				x: rp.x + rp.w - 8.5, y: 77.5, width: 5, height: 3, rx: 1,
				fill: pinfo.link ? pc.text : '#1e293b',
				'class': pinfo.link ? 'r9000-port-led-act' : ''
			}));
		}

		// Speed readout under socket
		portNodes.push(S('text', {
			x: rp.x + rp.w / 2, y: 112,
			'text-anchor': 'middle',
			fill: pinfo.link ? pc.text : '#475569',
			'font-size': 8.2,
			'font-weight': pinfo.link ? '700' : '600'
		}, speedTxt));

		elements.push(S('g', { 'class': 'r9000-svg-hover' }, portNodes));
	}

	// Recessed Rear Reboot Button (opens confirmation dialog)
	var rebootNodes = [
		S('title', {}, _('Reboot router (opens confirmation dialog)')),
		S('text', {
			x: 667, y: 71,
			'text-anchor': 'middle',
			fill: '#f87171',
			'font-size': 7.8,
			'font-weight': '700',
			'letter-spacing': '0.05em'
		}, _('REBOOT')),
		S('rect', {
			x: 644, y: 75, width: 46, height: 26, rx: 4,
			fill: '#130b12',
			stroke: 'rgba(248,113,113,0.55)',
			'stroke-width': 1.3
		}),
		S('circle', {
			cx: 667, cy: 88, r: 9,
			fill: 'rgba(239,68,68,0.12)',
			stroke: 'rgba(248,113,113,0.45)',
			'stroke-width': 0.9
		}),
		S('path', {
			d: 'M 663.2 84.5 A 5.2 5.2 0 1 0 670.8 84.5',
			fill: 'none',
			stroke: '#fca5a5',
			'stroke-width': 1.6,
			'stroke-linecap': 'round'
		}),
		S('line', {
			x1: 667, y1: 82.2, x2: 667, y2: 87.6,
			stroke: '#fca5a5',
			'stroke-width': 1.6,
			'stroke-linecap': 'round'
		}),
		S('text', {
			x: 667, y: 112,
			'text-anchor': 'middle',
			fill: '#94a3b8',
			'font-size': 7.6,
			'font-weight': '600'
		}, 'RST')
	];
	var rebootGroup = S('g', { 'class': 'r9000-clickable r9000-svg-btn' }, rebootNodes);
	rebootGroup.addEventListener('click', function() {
		if (callbacks && typeof callbacks.onRebootClick === 'function')
			callbacks.onRebootClick();
	});
	elements.push(rebootGroup);

	// Left side HUD — 2x USB 3.0 SuperSpeed ports
	elements.push(S('text', {
		x: 82, y: 234,
		'text-anchor': 'middle',
		fill: '#94a3b8',
		'font-size': 9,
		'font-weight': '700',
		'letter-spacing': '0.1em'
	}, 'USB 3.0'));

	var usbSlots = [
		{ key: 'usb1', label: 'USB 1', y: 246 },
		{ key: 'usb2', label: 'USB 2', y: 310 }
	];

	for (i = 0; i < usbSlots.length; i++) {
		var us = usbSlots[i];
		var uinfo = usb[us.key] || { connected: false, devices: [] };
		var dev = (uinfo.devices && uinfo.devices.length) ? uinfo.devices[0] : null;
		var isUsb3 = dev && dev.speed >= 5000;
		var uFill = !uinfo.connected ? 'rgba(11,17,32,0.92)' : (isUsb3 ? '#0e1f45' : '#052e23');
		var uStroke = !uinfo.connected ? '#334155' : (isUsb3 ? '#3b82f6' : '#10b981');
		var uDot = !uinfo.connected ? '#475569' : (isUsb3 ? '#60a5fa' : '#34d399');
		var devTitle = dev ? dev.label : _('Empty');
		if (devTitle.length > 18)
			devTitle = devTitle.substring(0, 17) + '\u2026';
		var devSpeed = dev ? (dev.speed >= 5000 ? 'USB 3.0 (5G)' : (dev.speed + 'M')) : _('No device');
		var uTip = us.label + ': ' + (dev ? (dev.label + ' [' + devSpeed + ']') : _('No device connected'));

		elements.push(S('g', { 'class': 'r9000-svg-hover' }, [
			S('title', {}, uTip),
			S('line', { x1: 150, y1: us.y + 24, x2: 174, y2: us.y + 24, stroke: uStroke, 'stroke-width': 1.8 }),
			S('circle', { cx: 174, cy: us.y + 24, r: 3, fill: uDot }),
			S('rect', {
				x: 14, y: us.y, width: 136, height: 48, rx: 7,
				fill: uFill, stroke: uStroke, 'stroke-width': 1.5
			}),
			// Realistic USB-A port cross-section with blue SuperSpeed tongue
			S('rect', {
				x: 131, y: us.y + 11, width: 12, height: 26, rx: 2,
				fill: '#020617', stroke: '#64748b', 'stroke-width': 1.1
			}),
			S('rect', {
				x: 136, y: us.y + 14, width: 4.5, height: 20, rx: 1,
				fill: isUsb3 ? '#2563eb' : (uinfo.connected ? '#10b981' : '#1d4ed8'),
				opacity: uinfo.connected ? '1' : '0.45'
			}),
			S('circle', { cx: 26, cy: us.y + 16, r: 3.5, fill: uDot }),
			S('text', {
				x: 36, y: us.y + 19,
				fill: '#f1f5f9', 'font-size': 10, 'font-weight': '700'
			}, us.label + (dev ? ' \u00b7 ' + (isUsb3 ? '3.0' : '2.0') : '')),
			S('text', {
				x: 22, y: us.y + 36,
				fill: uinfo.connected ? '#cbd5e1' : '#64748b',
				'font-size': 8.5
			}, devTitle)
		]));
	}

	// Right side HUD — Live 5 GHz & 2.4 GHz Band Status Cards
	elements.push(S('text', {
		x: 838, y: 234,
		'text-anchor': 'middle',
		fill: '#94a3b8',
		'font-size': 9,
		'font-weight': '700',
		'letter-spacing': '0.1em'
	}, 'WI-FI RF'));

	var radioCards = [
		{ r: radio5g, title: '5 GHz', y: 246 },
		{ r: radio2g, title: '2.4 GHz', y: 310 }
	];

	for (i = 0; i < radioCards.length; i++) {
		var rc = radioCards[i];
		var rObj = rc.r;
		var rCac = rObj && !rObj.disabled && rObj.dfs_cac_active;
		var rUp = rObj && !rObj.disabled && rObj.up;
		var rMpduTotal = (rObj && rObj.rx_mpdu_ok != null && rObj.rx_mpdu_err != null) ? (rObj.rx_mpdu_ok + rObj.rx_mpdu_err) : 0;
		var rFault = rUp && ((rObj.noise != null && rObj.noise < -106) || (rMpduTotal >= 500 && rObj.rx_mpdu_err_pct >= 25));
		var rStroke = !rObj || rObj.disabled ? '#334155' : (rCac ? '#38bdf8' : (rFault ? '#ef4444' : (rUp ? '#38bdf8' : '#f59e0b')));
		var rFill = !rObj || rObj.disabled ? 'rgba(11,17,32,0.92)' : (rFault ? '#3b0a0a' : '#0a1f36');
		var rDot = rCac ? '#38bdf8' : (rFault ? '#ef4444' : (rUp ? '#38bdf8' : '#64748b'));
		var rMask = rObj ? maskLabel(rObj.tx_ant || rObj.txantenna_cfg) : '-';
		var rSub = !rObj ? _('Not detected')
			: rObj.disabled ? _('Disabled')
			: rCac ? ('DFS CAC ' + (rObj.dfs_cac_left || 0) + 's')
			: (rObj.channel ? 'ch ' + rObj.channel + ' \u00b7 ' + rMask : rMask);
		var rTemp = (rObj && rObj.temp_mc != null) ? formatTemp(rObj.temp_mc) : '';

		var rGroup = S('g', { 'class': 'r9000-clickable r9000-svg-hover' }, [
			S('title', {}, rc.title + ' \u2014 ' + _('Click to open Wi-Fi Repair')),
			S('line', { x1: 746, y1: rc.y + 24, x2: 770, y2: rc.y + 24, stroke: rStroke, 'stroke-width': 1.8 }),
			S('circle', { cx: 746, cy: rc.y + 24, r: 3, fill: rDot }),
			S('rect', {
				x: 770, y: rc.y, width: 136, height: 48, rx: 7,
				fill: rFill, stroke: rStroke, 'stroke-width': 1.5
			}),
			S('circle', { cx: 782, cy: rc.y + 16, r: 3.8, fill: rDot }),
			S('text', {
				x: 792, y: rc.y + 19,
				fill: '#f1f5f9', 'font-size': 10, 'font-weight': '700'
			}, rc.title + (rTemp ? '  ' + rTemp : '')),
			S('text', {
				x: 780, y: rc.y + 36,
				fill: rCac ? '#7dd3fc' : (rFault ? '#fca5a5' : '#94a3b8'),
				'font-size': 8.6
			}, rSub)
		]);
		rGroup.addEventListener('click', function() {
			window.location.href = L.url('admin/system/r9000/wifi');
		});
		elements.push(rGroup);
	}

	// Center Fan Turbine & Thermal Hub (cx=460, cy=244, clickable -> Fan Tuning)
	var spinDuration = rpm > 0 ? Math.max(0.32, Math.min(3.8, 2500 / rpm)).toFixed(2) + 's' : '0s';
	var rpmRatio = Math.max(0, Math.min(1, rpm / 3600));
	var ringCirc = 2 * Math.PI * 61;
	var ringDash = (rpmRatio * ringCirc).toFixed(1) + ' ' + (ringCirc + 2).toFixed(1);

	var blades = [];
	for (i = 0; i < 9; i++) {
		blades.push(S('path', {
			d: 'M 460 244 C 464 218 476 202 490 198 C 483 216 474 232 465 244 Z',
			fill: rpm > 0 ? 'url(#r9k-blade-on)' : 'url(#r9k-blade-off)',
			opacity: rpm > 0 ? '0.9' : '0.52',
			transform: 'rotate(' + (i * 40).toFixed(1) + ' 460 244)'
		}));
	}

	var rotorGroup = S('g', {
		'class': rpm > 0 ? 'r9000-fan-rotor' : '',
		style: rpm > 0 ? ('animation-duration:' + spinDuration) : ''
	}, blades);

	var fanChildren = [
		S('title', {}, _('Fan: %s (target: %s) \u2014 Click to open Fan Tuning').format(formatRpm(fan.rpm), formatRpm(fan.target_rpm))),
		// Outer machined aluminum bezel
		S('circle', { cx: 460, cy: 244, r: 70, fill: '#0b101b', stroke: '#334155', 'stroke-width': 2.5 }),
		S('circle', { cx: 460, cy: 244, r: 65, fill: 'url(#r9k-fan-well)', stroke: '#1e293b', 'stroke-width': 1.2 }),
		// RPM radial gauge track
		S('circle', { cx: 460, cy: 244, r: 61, fill: 'none', stroke: 'rgba(148,163,184,0.14)', 'stroke-width': 3 })
	];

	if (rpm > 0) {
		fanChildren.push(S('circle', {
			cx: 460, cy: 244, r: 61,
			fill: 'none',
			stroke: fan.test_active ? '#f59e0b' : '#38bdf8',
			'stroke-width': 3,
			'stroke-linecap': 'round',
			'stroke-dasharray': ringDash,
			transform: 'rotate(-90 460 244)'
		}));
	}

	fanChildren.push(rotorGroup);
	// Subtle concentric grille wire rings
	fanChildren.push(S('circle', { cx: 460, cy: 244, r: 44, fill: 'none', stroke: 'rgba(148,163,184,0.12)', 'stroke-width': 0.9 }));
	fanChildren.push(S('circle', { cx: 460, cy: 244, r: 28, fill: 'none', stroke: 'rgba(148,163,184,0.14)', 'stroke-width': 0.9 }));
	// Center brushed metallic hub
	fanChildren.push(S('circle', {
		cx: 460, cy: 244, r: 20,
		fill: '#111827',
		stroke: fan.test_active ? '#f59e0b' : (rpm > 0 ? '#38bdf8' : '#475569'),
		'stroke-width': 2
	}));
	fanChildren.push(S('text', {
		x: 460, y: 244, 'text-anchor': 'middle',
		fill: '#f8fafc', 'font-size': 10, 'font-weight': '800'
	}, rpm > 0 ? String(rpm) : '0'));
	fanChildren.push(S('text', {
		x: 460, y: 254, 'text-anchor': 'middle',
		fill: '#64748b', 'font-size': 6.5, 'font-weight': '700', 'letter-spacing': '0.08em'
	}, 'RPM'));

	var fanGroup = S('g', { 'class': 'r9000-clickable r9000-svg-hover' }, fanChildren);
	fanGroup.addEventListener('click', function() {
		window.location.href = L.url('admin/system/r9000/fan');
	});
	elements.push(fanGroup);

	// Integrated deck HUD telemetry panels flanking the central turbine
	var cpuPct = status.cpu_temp_mc != null ? Math.max(8, Math.min(100, ((status.cpu_temp_mc / 1000) - 20) / 70 * 100)) : 0;
	var fanPct = Math.round(rpmRatio * 100);

	elements.push(S('g', {}, [
		// Left HUD: CPU thermal readout
		S('rect', {
			x: 244, y: 198, width: 126, height: 74, rx: 8,
			fill: 'rgba(6,10,19,0.72)', stroke: 'rgba(71,85,105,0.55)', 'stroke-width': 1
		}),
		S('text', { x: 307, y: 214, 'text-anchor': 'middle', fill: '#94a3b8', 'font-size': 8.5, 'font-weight': '700', 'letter-spacing': '0.08em' }, _('CPU TEMP')),
		S('text', { x: 307, y: 237, 'text-anchor': 'middle', fill: cpuColor, 'font-size': 16.5, 'font-weight': '800' }, formatTemp(status.cpu_temp_mc)),
		S('rect', { x: 262, y: 245, width: 90, height: 4, rx: 2, fill: '#1e293b' }),
		S('rect', { x: 262, y: 245, width: (cpuPct * 0.9).toFixed(1), height: 4, rx: 2, fill: cpuColor }),
		S('text', { x: 307, y: 263, 'text-anchor': 'middle', fill: fanRunning ? '#34d399' : '#f87171', 'font-size': 8.5, 'font-weight': '600' },
			fanRunning ? _('Fan daemon ON') : _('Fan daemon OFF')),

		// Right HUD: Fan speed readout
		S('rect', {
			x: 550, y: 198, width: 126, height: 74, rx: 8,
			fill: 'rgba(6,10,19,0.72)', stroke: 'rgba(71,85,105,0.55)', 'stroke-width': 1
		}),
		S('text', { x: 613, y: 214, 'text-anchor': 'middle', fill: '#94a3b8', 'font-size': 8.5, 'font-weight': '700', 'letter-spacing': '0.08em' }, _('FAN SPEED')),
		S('text', { x: 613, y: 237, 'text-anchor': 'middle', fill: fan.test_active ? '#fbbf24' : '#38bdf8', 'font-size': 16.5, 'font-weight': '800' }, formatRpm(fan.rpm)),
		S('rect', { x: 568, y: 245, width: 90, height: 4, rx: 2, fill: '#1e293b' }),
		S('rect', { x: 568, y: 245, width: (fanPct * 0.9).toFixed(1), height: 4, rx: 2, fill: fan.test_active ? '#f59e0b' : '#38bdf8' }),
		S('text', { x: 613, y: 263, 'text-anchor': 'middle', fill: fan.test_active ? '#fbbf24' : '#94a3b8', 'font-size': 8.5, 'font-weight': fan.test_active ? '700' : '500' },
			fan.test_active ? _('Fan test active') : (_('Target') + ': ' + formatRpm(fan.target_rpm)))
	]));

	// 2 Tactile Clickable Hardware Buttons on the Stealth Deck (synced with physical WPS & Wi-Fi buttons)
	var btnCfg = status.buttons || {};
	var hwButtons = [
		{
			key: 'wps',
			hwLabel: 'WPS',
			action: btnCfg.wps_action || 'led_night',
			x: 244, y: 284, w: 126, h: 46
		},
		{
			key: 'wifi',
			hwLabel: 'WI-FI',
			action: btnCfg.wifi_action || 'fan_boost',
			x: 550, y: 284, w: 126, h: 46
		}
	];

	function evalButtonState(actionId) {
		var svcs = status.services || {};
		var mnts = status.mounts || [];
		switch (actionId) {
		case 'led_night':
			return {
				shortName: _('LED Night'),
				stateText: status.leds_night_mode ? _('ON') : _('OFF'),
				active: !!status.leds_night_mode,
				color: '#818cf8',
				bg: 'rgba(99,102,241,0.16)'
			};
		case 'fan_boost':
			return {
				shortName: _('Fan Turbo'),
				stateText: fan.test_active ? ((btnCfg.fan_boost_rpm || 3000) + ' RPM') : _('Ready'),
				active: !!fan.test_active,
				color: '#fbbf24',
				bg: 'rgba(245,158,11,0.16)'
			};
		case 'wifi_5g':
			return {
				shortName: 'Wi-Fi 5 GHz',
				stateText: (r5 && r5.up && !r5.disabled) ? _('ON') : _('OFF'),
				active: !!(r5 && r5.up && !r5.disabled),
				color: '#38bdf8',
				bg: 'rgba(14,165,233,0.16)'
			};
		case 'wifi_all':
			var anyWifi = !!((r5 && r5.up && !r5.disabled) || (r2 && r2.up && !r2.disabled));
			return {
				shortName: _('All Wi-Fi'),
				stateText: anyWifi ? _('ON') : _('OFF'),
				active: anyWifi,
				color: '#38bdf8',
				bg: 'rgba(14,165,233,0.16)'
			};
		case 'dump1090':
			var dRun = !!(svcs.dump1090 && svcs.dump1090.running);
			return {
				shortName: _('ADS-B Radar'),
				stateText: dRun ? _('Active') : _('Stopped'),
				active: dRun,
				color: '#34d399',
				bg: 'rgba(16,185,129,0.16)'
			};
		case 'usb_standby':
			return {
				shortName: _('USB Sleep'),
				stateText: ((usb.usb1 && usb.usb1.connected) || (usb.usb2 && usb.usb2.connected)) ? _('Ready') : _('Empty'),
				active: false,
				color: '#60a5fa',
				bg: 'rgba(59,130,246,0.14)'
			};
		case 'usb_umount':
			return {
				shortName: _('USB Eject'),
				stateText: mnts.length ? (mnts.length + ' ' + _('mounted')) : _('Empty'),
				active: mnts.length > 0,
				color: '#60a5fa',
				bg: 'rgba(59,130,246,0.14)'
			};
		case 'wps':
			return {
				shortName: 'WPS PBC',
				stateText: _('Ready'),
				active: false,
				color: '#38bdf8',
				bg: 'rgba(14,165,233,0.14)'
			};
		default:
			return {
				shortName: _('Disabled'),
				stateText: '\u2014',
				active: false,
				color: '#64748b',
				bg: 'rgba(15,23,42,0.7)'
			};
		}
	}

	for (i = 0; i < hwButtons.length; i++) {
		(function(hb) {
			var bs = evalButtonState(hb.action);
			var disabledBtn = (hb.action === 'none');
			var strokeCol = disabledBtn ? '#334155' : (bs.active ? bs.color : 'rgba(148,163,184,0.45)');
			var fillCol = bs.active ? bs.bg : 'rgba(9,14,26,0.86)';
			var dotCol = disabledBtn ? '#334155' : (bs.active ? bs.color : '#475569');
			var tip = hb.hwLabel + ': ' + bs.shortName + ' (' + bs.stateText + ')' +
				(disabledBtn ? '' : (' \u2014 ' + _('Click to run now')));

			var bNodes = [
				S('title', {}, tip),
				S('rect', {
					x: hb.x, y: hb.y, width: hb.w, height: hb.h, rx: 8,
					fill: fillCol,
					stroke: strokeCol,
					'stroke-width': bs.active ? 1.5 : 1.1
				}),
				S('line', {
					x1: hb.x + 10, y1: hb.y + 1.5, x2: hb.x + hb.w - 10, y2: hb.y + 1.5,
					stroke: bs.active ? bs.color : 'rgba(226,232,240,0.18)',
					'stroke-opacity': bs.active ? 0.6 : 1,
					'stroke-width': 1
				}),
				S('circle', {
					cx: hb.x + 18, cy: hb.y + 23, r: 9.5,
					fill: '#070b13',
					stroke: bs.active ? bs.color : '#334155',
					'stroke-width': 1.2
				}),
				S('circle', {
					cx: hb.x + 18, cy: hb.y + 23, r: 4.5,
					fill: dotCol
				}),
				S('text', {
					x: hb.x + 34, y: hb.y + 16,
					fill: '#94a3b8',
					'font-size': 7.5,
					'font-weight': '700',
					'letter-spacing': '0.07em'
				}, hb.hwLabel),
				S('text', {
					x: hb.x + hb.w - 9, y: hb.y + 16,
					'text-anchor': 'end',
					fill: bs.active ? bs.color : '#64748b',
					'font-size': 7.8,
					'font-weight': '700'
				}, bs.stateText),
				S('text', {
					x: hb.x + 34, y: hb.y + 34,
					fill: disabledBtn ? '#64748b' : '#f1f5f9',
					'font-size': 10.2,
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

	// Front Piano-Black Sloped LED Strip — 8 real GPIO LEDs updated live every 1s
	elements.push(S('polygon', {
		points: '254,348 666,348 680,404 240,404',
		fill: 'url(#r9k-piano)',
		stroke: '#334155',
		'stroke-width': 1.2
	}));
	// Glossy top specular glint on the acrylic LED strip
	elements.push(S('line', {
		x1: 258, y1: 350, x2: 662, y2: 350,
		stroke: 'rgba(226,232,240,0.22)',
		'stroke-width': 1.2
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
		var lx = 278 + i * 52;
		var ly = 371;
		var ledNodes = [
			S('title', {}, ld.key + ': ' + (isOn ? _('ON') : _('OFF')) + ' (trigger: ' + (linfo.trigger || 'none') + ')')
		];
		if (isOn) {
			ledNodes.push(S('circle', { cx: lx, cy: ly, r: 16, fill: 'url(#r9k-led-glow)' }));
		}
		// Recessed LED bezel ring
		ledNodes.push(S('circle', {
			cx: lx, cy: ly, r: 6.2,
			fill: '#070b13',
			stroke: isOn ? 'rgba(186,230,253,0.45)' : '#1e293b',
			'stroke-width': 1
		}));
		// LED emitter lens
		ledNodes.push(S('circle', {
			cx: lx, cy: ly, r: 4,
			fill: isOn ? '#ffffff' : '#182234',
			stroke: isOn ? '#e0f2fe' : '#334155',
			'stroke-width': 0.9
		}));
		ledNodes.push(S('text', {
			x: lx, y: 394,
			'text-anchor': 'middle',
			fill: isOn ? '#f1f5f9' : '#475569',
			'font-size': 8.2,
			'font-weight': '700',
			'letter-spacing': '0.04em'
		}, ld.label));

		elements.push(S('g', {}, ledNodes));
	}

	// Front nose branding: NIGHTHAWK X10
	elements.push(S('text', {
		x: 460, y: 427,
		'text-anchor': 'middle',
		fill: '#94a3b8',
		'font-size': 10.5,
		'font-weight': '800',
		'letter-spacing': '0.24em'
	}, [
		'NIGHTHAWK ',
		S('tspan', { fill: '#38bdf8' }, 'X10'),
		' R9000'
	]));

	elements.push(S('text', {
		x: 460, y: 472,
		'text-anchor': 'middle',
		fill: '#64748b',
		'font-size': 9.5,
		'letter-spacing': '0.14em'
	}, _('FRONT LED PANEL')));

	return S('svg', {
		viewBox: '0 -8 920 500',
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
		{ id: 'led_night',   label: _('LED Night Mode (toggle all front LEDs)') },
		{ id: 'fan_boost',   label: _('Fan Turbo Boost (start / cancel high RPM)') },
		{ id: 'wifi_5g',     label: _('Wi-Fi 5 GHz On/Off (keeps 2.4 GHz untouched)') },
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
	normalizeMask: normalizeMask,
	maskToChains: maskToChains,
	chainsToMask: chainsToMask,
	maskLabel: maskLabel,
	bandTitle: bandTitle,
	renderRouterSVG: renderRouterSVG
});
