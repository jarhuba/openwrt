'use strict';
'require baseclass';
'require rpc';

var SVG_NS = 'http://www.w3.org/2000/svg';

var callAx6000Status = rpc.declare({
	object: 'luci.ax6000',
	method: 'get_status',
	expect: {}
});

var callSetLedsMode = rpc.declare({
	object: 'luci.ax6000',
	method: 'set_leds_mode',
	params: [ 'mode' ],
	expect: {}
});

var callTriggerButton = rpc.declare({
	object: 'luci.ax6000',
	method: 'trigger_button',
	params: [ 'button', 'action' ],
	expect: {}
});

var callSetButtonsConfig = rpc.declare({
	object: 'luci.ax6000',
	method: 'set_buttons_config',
	params: [ 'mesh_action', 'quick_action' ],
	expect: {}
});

var callSystemReboot = rpc.declare({
	object: 'system',
	method: 'reboot',
	expect: {}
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
	if (!document.getElementById('ax6000-css')) {
		var ver = (L.env && L.env.resource_version)
			? ('?v=' + encodeURIComponent(L.env.resource_version) + '-ax120')
			: '?v=ax120';
		document.head.appendChild(E('link', {
			'id': 'ax6000-css',
			'rel': 'stylesheet',
			'href': L.resource('ax6000/ax6000.css') + ver
		}));
	}
}

function fetchStatus() {
	return L.resolveDefault(callAx6000Status(), {});
}

function setLedsMode(mode) {
	return L.resolveDefault(callSetLedsMode(mode || 'toggle'), {});
}

function triggerButton(button, action) {
	return L.resolveDefault(callTriggerButton(button || '', action || ''), { ok: false });
}

function setButtonsConfig(meshAction, quickAction) {
	return L.resolveDefault(callSetButtonsConfig(
		meshAction || 'guest_24h',
		quickAction || 'wifi_5g'
	), { ok: false });
}

function rebootDevice() {
	return L.resolveDefault(callSystemReboot(), {});
}

function getButtonActions() {
	return [
		{ id: 'guest_24h',  label: _('Guest Wi-Fi 2.4 GHz (24h synced)') },
		{ id: 'led_night',  label: _('LED Night Mode (toggle front LEDs)') },
		{ id: 'wifi_5g',    label: _('Wi-Fi 5 GHz On/Off (QCN9024 4\u00d74)') },
		{ id: 'wifi_all',   label: _('All Main Wi-Fi On/Off (5 GHz + 2.4 GHz)') },
		{ id: 'wifi_aiot',  label: _('AIoT Radio On/Off (QCA9887 1\u00d71)') },
		{ id: 'librespeed', label: _('LibreSpeed Local Server (Start/Stop :8989)') },
		{ id: 'wps',        label: _('Standard WPS Push-Button Pairing') },
		{ id: 'reboot',     label: _('Reboot Router (short press)') },
		{ id: 'none',       label: _('Disabled (no action)') }
	];
}

function formatTemp(mc) {
	if (mc == null || isNaN(mc))
		return '-';
	return (mc / 1000).toFixed(1) + ' \u00b0C';
}

function tempColor(mc) {
	if (mc == null || isNaN(mc))
		return '#94a3b8';
	var c = mc / 1000;
	if (c >= 82) return '#f87171';
	if (c >= 70) return '#fbbf24';
	if (c >= 55) return '#38bdf8';
	return '#34d399';
}

function formatSpeed(speed) {
	if (!speed || speed <= 0)
		return '-';
	if (speed === 2500)
		return '2.5G';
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
	return m + 'm ' + Math.floor(sec % 60) + 's';
}

function countBits(mask) {
	if (mask == null || mask <= 0)
		return 0;
	var n = 0;
	var m = mask;
	while (m > 0) {
		n += (m & 1);
		m >>= 1;
	}
	return n;
}

function formatChains(radio) {
	var tx = radio.tx_ant || radio.avail_tx;
	var rx = radio.rx_ant || radio.avail_rx;
	if (!tx && !rx)
		return radio.antennas ? (radio.antennas + '\u00d7' + radio.antennas) : '-';
	var tc = countBits(tx);
	var rc = countBits(rx);
	return tc + '\u00d7' + rc + ' (0x' + (tx || 0).toString(16) + ')';
}

function radioRoleTitle(role) {
	if (role === '5g_main') return _('5 GHz Main (QCN9024 \u00b7 4\u00d74)');
	if (role === '2g_main') return _('2.4 GHz (IPQ5018 \u00b7 2\u00d72)');
	if (role === 'aiot') return _('AIoT Radio (QCA9887 \u00b7 1\u00d71)');
	return _('Wi-Fi Radio');
}

function radioStateInfo(r) {
	if (!r)
		return { state: 'off', label: _('Disabled'), color: '#64748b' };
	if (r.dfs_cac_active || r.hostapd_status === 'DFS') {
		var left = r.dfs_cac_left ? (' ' + r.dfs_cac_left + 's') : '';
		return { state: 'dfs', label: 'DFS CAC' + left, color: '#f59e0b' };
	}
	if (r.up) {
		var col = (r.role === '5g_main') ? '#38bdf8' : ((r.role === '2g_main') ? '#10b981' : '#a78bfa');
		return { state: 'up', label: _('Active'), color: col };
	}
	if (r.disabled || !r.has_enabled_iface)
		return { state: 'off', label: _('Disabled'), color: '#64748b' };
	return { state: 'down', label: _('Inactive'), color: '#94a3b8' };
}

function portColors(portInfo, is25g) {
	if (!portInfo || !portInfo.link)
		return { fill: '#0b101b', inner: '#060910', stroke: '#334155', dot: '#334155', text: '#64748b' };
	if (is25g && portInfo.speed >= 2500)
		return { fill: '#082f49', inner: '#0c4a6e', stroke: '#22d3ee', dot: '#22d3ee', text: '#67e8f9' };
	if (portInfo.speed >= 1000)
		return { fill: '#063327', inner: '#064e3b', stroke: '#10b981', dot: '#34d399', text: '#6ee7b7' };
	return { fill: '#3b1d06', inner: '#451a03', stroke: '#f59e0b', dot: '#fbbf24', text: '#fde68a' };
}

function renderRouterSVG(status, callbacks) {
	var ports = status.ports || {};
	var leds = status.leds || {};
	var thermals = status.thermals || {};
	var radios = status.radios || [];
	var svcs = status.services || {};
	var btnCfg = status.buttons || {};

	var r5g = null;
	var r2g = null;
	var rAiot = null;
	var i;

	for (i = 0; i < radios.length; i++) {
		if (radios[i].role === '5g_main') r5g = radios[i];
		else if (radios[i].role === '2g_main') r2g = radios[i];
		else if (radios[i].role === 'aiot') rAiot = radios[i];
	}

	var st5g = radioStateInfo(r5g);
	var st2g = radioStateInfo(r2g);
	var stAiot = radioStateInfo(rAiot);
	var anyRadioUp = (st5g.state === 'up' || st2g.state === 'up' || stAiot.state === 'up');

	var elements = [];

	// Studio SVG Gradients, Patterns & Glows
	elements.push(S('defs', {}, [
		// Subtle technical blueprint dot grid
		S('pattern', { id: 'ax6k-grid', width: 22, height: 22, patternUnits: 'userSpaceOnUse' }, [
			S('circle', { cx: 11, cy: 11, r: 0.75, fill: 'rgba(148,163,184,0.14)' })
		]),
		// Soft ambient spotlight behind router
		S('radialGradient', { id: 'ax6k-ambient', cx: '50%', cy: '48%', r: '50%' }, [
			S('stop', { offset: '0%', 'stop-color': anyRadioUp ? '#0ea5e9' : '#38bdf8', 'stop-opacity': anyRadioUp ? '0.16' : '0.09' }),
			S('stop', { offset: '65%', 'stop-color': '#0284c7', 'stop-opacity': '0.03' }),
			S('stop', { offset: '100%', 'stop-color': '#020617', 'stop-opacity': '0' })
		]),
		// Authentic matte-black sloped wedge front face of Xiaomi AX6000
		S('linearGradient', { id: 'ax6k-front-face', x1: '50%', y1: '0%', x2: '50%', y2: '100%' }, [
			S('stop', { offset: '0%', 'stop-color': '#252d3c' }),
			S('stop', { offset: '14%', 'stop-color': '#1b2230' }),
			S('stop', { offset: '78%', 'stop-color': '#111621' }),
			S('stop', { offset: '100%', 'stop-color': '#0b0f17' })
		]),
		// Left & right angled cheek shoulders
		S('linearGradient', { id: 'ax6k-cheek-l', x1: '0%', y1: '0%', x2: '100%', y2: '0%' }, [
			S('stop', { offset: '0%', 'stop-color': '#0b0f18' }),
			S('stop', { offset: '100%', 'stop-color': '#1f2838' })
		]),
		S('linearGradient', { id: 'ax6k-cheek-r', x1: '0%', y1: '0%', x2: '100%', y2: '0%' }, [
			S('stop', { offset: '0%', 'stop-color': '#1f2838' }),
			S('stop', { offset: '100%', 'stop-color': '#0b0f18' })
		]),
		// Signature recessed copper/bronze heatsink spine running across the top ridge
		S('linearGradient', { id: 'ax6k-copper', x1: '0%', y1: '0%', x2: '100%', y2: '0%' }, [
			S('stop', { offset: '0%', 'stop-color': '#6e421f', 'stop-opacity': '0.65' }),
			S('stop', { offset: '22%', 'stop-color': '#c9884c', 'stop-opacity': '0.95' }),
			S('stop', { offset: '50%', 'stop-color': '#ebb37a', 'stop-opacity': '1' }),
			S('stop', { offset: '78%', 'stop-color': '#c9884c', 'stop-opacity': '0.95' }),
			S('stop', { offset: '100%', 'stop-color': '#6e421f', 'stop-opacity': '0.65' })
		]),
		// Louvered lower perimeter vent skirt
		S('linearGradient', { id: 'ax6k-skirt', x1: '50%', y1: '0%', x2: '50%', y2: '100%' }, [
			S('stop', { offset: '0%', 'stop-color': '#0c1018' }),
			S('stop', { offset: '100%', 'stop-color': '#05080f' })
		]),
		// Matte-black rectangular blade antenna bevels
		S('linearGradient', { id: 'ax6k-ant-face-on', x1: '0%', y1: '0%', x2: '100%', y2: '0%' }, [
			S('stop', { offset: '0%', 'stop-color': '#151c29' }),
			S('stop', { offset: '55%', 'stop-color': '#273247' }),
			S('stop', { offset: '100%', 'stop-color': '#37455f' })
		]),
		S('linearGradient', { id: 'ax6k-ant-face-off', x1: '0%', y1: '0%', x2: '100%', y2: '0%' }, [
			S('stop', { offset: '0%', 'stop-color': '#101520' }),
			S('stop', { offset: '60%', 'stop-color': '#1c2434' }),
			S('stop', { offset: '100%', 'stop-color': '#273145' })
		]),
		// Specular ridge rim
		S('linearGradient', { id: 'ax6k-spec', x1: '0%', y1: '0%', x2: '100%', y2: '0%' }, [
			S('stop', { offset: '0%', 'stop-color': '#94a3b8', 'stop-opacity': '0.12' }),
			S('stop', { offset: '50%', 'stop-color': '#e2e8f0', 'stop-opacity': '0.35' }),
			S('stop', { offset: '100%', 'stop-color': '#94a3b8', 'stop-opacity': '0.12' })
		]),
		// Glows
		S('radialGradient', { id: 'ax6k-glow-blue', cx: '50%', cy: '50%', r: '50%' }, [
			S('stop', { offset: '0%', 'stop-color': '#93c5fd', 'stop-opacity': '1' }),
			S('stop', { offset: '50%', 'stop-color': '#3b82f6', 'stop-opacity': '0.55' }),
			S('stop', { offset: '100%', 'stop-color': '#2563eb', 'stop-opacity': '0' })
		]),
		S('radialGradient', { id: 'ax6k-glow-yellow', cx: '50%', cy: '50%', r: '50%' }, [
			S('stop', { offset: '0%', 'stop-color': '#fef08a', 'stop-opacity': '1' }),
			S('stop', { offset: '50%', 'stop-color': '#f59e0b', 'stop-opacity': '0.55' }),
			S('stop', { offset: '100%', 'stop-color': '#d97706', 'stop-opacity': '0' })
		]),
		S('radialGradient', { id: 'ax6k-glow-green', cx: '50%', cy: '50%', r: '50%' }, [
			S('stop', { offset: '0%', 'stop-color': '#a7f3d0', 'stop-opacity': '1' }),
			S('stop', { offset: '50%', 'stop-color': '#10b981', 'stop-opacity': '0.55' }),
			S('stop', { offset: '100%', 'stop-color': '#059669', 'stop-opacity': '0' })
		]),
		S('radialGradient', { id: 'ax6k-glow-cyan', cx: '50%', cy: '50%', r: '50%' }, [
			S('stop', { offset: '0%', 'stop-color': '#a5f3fc', 'stop-opacity': '1' }),
			S('stop', { offset: '50%', 'stop-color': '#0ea5e9', 'stop-opacity': '0.55' }),
			S('stop', { offset: '100%', 'stop-color': '#0284c7', 'stop-opacity': '0' })
		]),
		S('radialGradient', { id: 'ax6k-glow-violet', cx: '50%', cy: '50%', r: '50%' }, [
			S('stop', { offset: '0%', 'stop-color': '#ddd6fe', 'stop-opacity': '1' }),
			S('stop', { offset: '50%', 'stop-color': '#8b5cf6', 'stop-opacity': '0.55' }),
			S('stop', { offset: '100%', 'stop-color': '#6d28d9', 'stop-opacity': '0' })
		])
	]));

	// Studio backdrop grid + spotlight
	elements.push(S('rect', { x: 0, y: -28, width: 960, height: 548, fill: 'url(#ax6k-grid)', opacity: '0.65' }));
	elements.push(S('ellipse', { cx: 480, cy: 255, rx: 440, ry: 220, fill: 'url(#ax6k-ambient)' }));

	// 7 Iconic STRAIGHT VERTICAL PARALLEL Xiaomi AX6000 Blade Antennas
	// (2 outer side pillars mounted to lower left/right cheeks + 5 evenly spaced rear pillars)
	var antDefs = [
		{ id: '5g-1', label: '5G #1',   radio: r5g,   st: st5g,   x: 78,  topY: 16, botY: 344, w: 22, chainIdx: 0, isAiot: false, side: 'left' },
		{ id: '2g-1', label: '2.4G #1', radio: r2g,   st: st2g,   x: 192, topY: 16, botY: 196, w: 26, chainIdx: 0, isAiot: false, side: null },
		{ id: '5g-2', label: '5G #2',   radio: r5g,   st: st5g,   x: 336, topY: 16, botY: 196, w: 26, chainIdx: 1, isAiot: false, side: null },
		{ id: 'aiot', label: 'AIoT',    radio: rAiot, st: stAiot, x: 480, topY: 16, botY: 196, w: 28, chainIdx: 0, isAiot: true,  side: null },
		{ id: '5g-3', label: '5G #3',   radio: r5g,   st: st5g,   x: 624, topY: 16, botY: 196, w: 26, chainIdx: 2, isAiot: false, side: null },
		{ id: '2g-2', label: '2.4G #2', radio: r2g,   st: st2g,   x: 768, topY: 16, botY: 196, w: 26, chainIdx: 1, isAiot: false, side: null },
		{ id: '5g-4', label: '5G #4',   radio: r5g,   st: st5g,   x: 882, topY: 16, botY: 344, w: 22, chainIdx: 3, isAiot: false, side: 'right' }
	];

	var aiotLedOn = leds['green:wlan'] && (leds['green:wlan'].active || leds['green:wlan'].brightness > 0);

	for (i = 0; i < antDefs.length; i++) {
		var a = antDefs[i];
		var r = a.radio;
		var st = a.st;
		var isActive = (st.state === 'up');
		var isDfs = (st.state === 'dfs');
		var mask = (r && (r.tx_ant || r.avail_tx)) ? (r.tx_ant || r.avail_tx) : 0;
		var chainEnabled = mask ? !!((mask >> a.chainIdx) & 1) : true;
		var lit = (isActive || isDfs) && chainEnabled;
		var hw = a.w / 2;
		var topHw = hw - 1.8;

		var tipGlowUrl = isDfs ? 'url(#ax6k-glow-yellow)'
			: (a.isAiot ? 'url(#ax6k-glow-violet)' : (r && r.role === '2g_main' ? 'url(#ax6k-glow-green)' : 'url(#ax6k-glow-cyan)'));

		var tipText = a.label + ' (' + (r ? r.chip : '') + '): ' + st.label +
			(r && r.up && r.channel ? (' \u00b7 ch ' + r.channel + (r.width ? ' ' + r.width : '')) : '') +
			(r && r.temp_mc != null ? (' \u00b7 ' + formatTemp(r.temp_mc)) : '') +
			' \u2014 ' + _('Click to open Wireless');

		var bladeNodes = [ S('title', {}, tipText) ];

		// Lower side swivel bracket connecting outer pillars to the chassis ends (like shot_1 & shot_2)
		if (a.side === 'left') {
			bladeNodes.push(S('rect', {
				x: a.x + hw - 2, y: 318, width: 26, height: 22, rx: 4,
				fill: '#0f1623', stroke: '#334155', 'stroke-width': 1.2
			}));
		} else if (a.side === 'right') {
			bladeNodes.push(S('rect', {
				x: a.x - hw - 24, y: 318, width: 26, height: 22, rx: 4,
				fill: '#0f1623', stroke: '#334155', 'stroke-width': 1.2
			}));
		} else {
			// Rear hinge collar behind top ridge
			bladeNodes.push(S('rect', {
				x: a.x - hw - 2, y: a.botY - 12, width: a.w + 4, height: 14, rx: 3,
				fill: '#0d1320', stroke: '#334155', 'stroke-width': 1.1
			}));
		}

		// Straight vertical rectangular-prism pillar (slightly tapered at top like real AX6000)
		bladeNodes.push(S('polygon', {
			points: (a.x - hw) + ',' + a.botY + ' ' + (a.x + hw) + ',' + a.botY + ' ' +
				(a.x + topHw) + ',' + (a.topY + 4) + ' ' + (a.x + topHw - 3) + ',' + a.topY + ' ' +
				(a.x - topHw + 3) + ',' + a.topY + ' ' + (a.x - topHw) + ',' + (a.topY + 4),
			fill: lit ? 'url(#ax6k-ant-face-on)' : 'url(#ax6k-ant-face-off)',
			stroke: lit ? st.color : '#334155',
			'stroke-opacity': lit ? '0.85' : '0.9',
			'stroke-width': lit ? 1.5 : 1.1
		}));

		// Crisp vertical chamfer line giving 3D prism thickness (as seen in shot_1 & shot_2)
		bladeNodes.push(S('line', {
			x1: a.x + hw * 0.35, y1: a.topY + 4,
			x2: a.x + hw * 0.35, y2: a.botY - 4,
			stroke: lit ? 'rgba(226,232,240,0.22)' : 'rgba(148,163,184,0.12)',
			'stroke-width': 1
		}));

		// Active RF glow & animated pulsing wave arcs above the straight tip
		if (lit) {
			bladeNodes.push(S('circle', {
				cx: a.x, cy: a.topY + 12, r: a.isAiot ? 20 : 15,
				fill: tipGlowUrl
			}));
			if (isActive) {
				bladeNodes.push(S('path', {
					d: 'M ' + (a.x - 14) + ',' + (a.topY - 5) + ' Q ' + a.x + ',' + (a.topY - 16) + ' ' + (a.x + 14) + ',' + (a.topY - 5),
					fill: 'none', stroke: st.color, 'stroke-width': 1.7, 'stroke-linecap': 'round',
					'class': 'ax6000-rf-wave'
				}));
				bladeNodes.push(S('path', {
					d: 'M ' + (a.x - 21) + ',' + (a.topY - 11) + ' Q ' + a.x + ',' + (a.topY - 26) + ' ' + (a.x + 21) + ',' + (a.topY - 11),
					fill: 'none', stroke: st.color, 'stroke-width': 1.2, 'stroke-linecap': 'round',
					'class': 'ax6000-rf-wave ax6000-rf-wave-outer'
				}));
			}
		}

		// Center AIoT Antenna: Authentic inverted triangular illuminated LED cutout at the top tip!
		if (a.isAiot) {
			if (aiotLedOn) {
				bladeNodes.push(S('circle', { cx: a.x, cy: a.topY + 16, r: 16, fill: 'url(#ax6k-glow-green)' }));
			}
			bladeNodes.push(S('polygon', {
				points: (a.x - 7) + ',' + (a.topY + 9) + ' ' + (a.x + 7) + ',' + (a.topY + 9) + ' ' + a.x + ',' + (a.topY + 23),
				fill: aiotLedOn ? '#34d399' : (lit ? '#a78bfa' : '#0b101a'),
				stroke: aiotLedOn ? '#a7f3d0' : (lit ? '#ddd6fe' : '#475569'),
				'stroke-width': 1.2,
				'stroke-linejoin': 'round'
			}));
		} else if (lit) {
			// Subtle glowing top RF status hairline when active
			bladeNodes.push(S('rect', {
				x: a.x - topHw + 3, y: a.topY + 3, width: (topHw - 3) * 2, height: 3.5, rx: 1.5,
				fill: st.color
			}));
		}

		// Crisp pill badge positioned cleanly on the upper shaft
		var pillW = a.label.length > 5 ? 56 : 48;
		var pillY = a.isAiot ? 58 : 48;
		var pillBg = lit
			? (isDfs ? 'rgba(245,158,11,0.2)' : (a.isAiot ? 'rgba(139,92,246,0.22)' : (r && r.role === '2g_main' ? 'rgba(16,185,129,0.2)' : 'rgba(14,165,233,0.2)')))
			: 'rgba(11,16,28,0.92)';
		bladeNodes.push(S('rect', {
			x: a.x - pillW / 2, y: pillY - 9, width: pillW, height: 18, rx: 9,
			fill: pillBg,
			stroke: lit ? st.color : '#334155',
			'stroke-opacity': lit ? '0.75' : '1',
			'stroke-width': 1
		}));
		bladeNodes.push(S('text', {
			x: a.x, y: pillY + 3,
			'text-anchor': 'middle',
			fill: lit ? '#f8fafc' : '#94a3b8',
			'font-size': 8.5,
			'font-weight': '700',
			'letter-spacing': '0.03em'
		}, a.label));

		var antG = S('g', { 'class': 'ax6000-clickable ax6000-svg-hover' }, bladeNodes);
		antG.addEventListener('click', function() {
			window.location.href = L.url('admin/network/wireless');
		});
		elements.push(antG);
	}

	// Ground contact shadow beneath the wide Xiaomi AX6000 wedge bar
	elements.push(S('ellipse', {
		cx: 480, cy: 389, rx: 380, ry: 12,
		fill: 'rgba(2,6,23,0.82)'
	}));

	// Rubber base feet pads (exact left/right positions from shot_1)
	elements.push(S('rect', { x: 136, y: 381, width: 92, height: 8, rx: 4, fill: '#0b0f18', stroke: '#1e293b', 'stroke-width': 1 }));
	elements.push(S('rect', { x: 732, y: 381, width: 92, height: 8, rx: 4, fill: '#0b0f18', stroke: '#1e293b', 'stroke-width': 1 }));

	// === WIDE ELONGATED TRIANGULAR-PRISM BAR CHASSIS (Real Xiaomi AX6000 front profile) ===

	// Signature Recessed Copper/Bronze Heatsink Spine across the top ridge (from shot_2 & shot_5)
	elements.push(S('path', {
		d: 'M 148,186 L 812,186 Q 828,186 833,204 L 127,204 Q 132,186 148,186 Z',
		fill: '#070a12', stroke: '#334155', 'stroke-width': 1.3
	}));
	elements.push(S('rect', { x: 150, y: 190.5, width: 660, height: 3.2, rx: 1.5, fill: 'url(#ax6k-copper)' }));
	elements.push(S('rect', { x: 146, y: 196.2, width: 668, height: 2.2, rx: 1, fill: 'url(#ax6k-copper)', opacity: '0.68' }));

	// Smooth Matte-Black Sloped Front Face with rounded outer corners (matching shot_1)
	elements.push(S('path', {
		d: 'M 142,202 L 818,202 Q 837,202 842,226 L 854,348 L 106,348 L 118,226 Q 123,202 142,202 Z',
		fill: 'url(#ax6k-front-face)',
		stroke: '#3b485e',
		'stroke-width': 1.5,
		'stroke-linejoin': 'round'
	}));

	// Subtle curved left & right side shoulder cheeks
	elements.push(S('path', {
		d: 'M 142,202 Q 123,202 118,226 L 106,348 L 134,348 L 146,202 Z',
		fill: 'url(#ax6k-cheek-l)', opacity: '0.55'
	}));
	elements.push(S('path', {
		d: 'M 818,202 Q 837,202 842,226 L 854,348 L 826,348 L 814,202 Z',
		fill: 'url(#ax6k-cheek-r)', opacity: '0.55'
	}));

	// Top front bevel specular highlight catching light below the copper ridge
	elements.push(S('line', {
		x1: 148, y1: 204, x2: 812, y2: 204,
		stroke: 'url(#ax6k-spec)', 'stroke-width': 1.4
	}));

	// Continuous Horizontal Louvered Vent Skirt wrapping the entire lower base (matching shot_1)
	elements.push(S('path', {
		d: 'M 106,348 L 854,348 L 849,374 Q 846,383 834,383 L 126,383 Q 114,383 111,374 Z',
		fill: 'url(#ax6k-skirt)',
		stroke: '#2c3749',
		'stroke-width': 1.2
	}));
	for (i = 0; i < 4; i++) {
		var ly = 354 + i * 7;
		var lxOff = i * 1.4;
		elements.push(S('line', {
			x1: 112 + lxOff, y1: ly, x2: 848 - lxOff, y2: ly,
			stroke: '#03050a', 'stroke-width': 3.2, 'stroke-linecap': 'round'
		}));
		elements.push(S('line', {
			x1: 112 + lxOff, y1: ly + 1.5, x2: 848 - lxOff, y2: ly + 1.5,
			stroke: 'rgba(148,163,184,0.16)', 'stroke-width': 0.85, 'stroke-linecap': 'round'
		}));
	}

	// Authentic Subtle Copper-Gold Print in Bottom-Right Corner of Front Face (shot_1 & shot_2)
	elements.push(S('text', {
		x: 794, y: 342,
		'text-anchor': 'end',
		fill: '#d9a46c',
		'font-size': 8.2,
		'font-weight': '600',
		'letter-spacing': '0.04em',
		opacity: '0.88'
	}, 'Mi AIoT Router AX6000'));
	elements.push(S('rect', {
		x: 799, y: 333.5, width: 34, height: 10.5, rx: 2,
		fill: 'none', stroke: '#d9a46c', 'stroke-width': 0.8, opacity: '0.8'
	}));
	elements.push(S('text', {
		x: 816, y: 341.3,
		'text-anchor': 'middle',
		fill: '#d9a46c',
		'font-size': 7,
		'font-weight': '700',
		opacity: '0.9'
	}, 'Wi-Fi 6'));

	// === DEAD CENTER: ICONIC DUAL STACKED VERTICAL LED SLITS (matching shot_1 & shot_2!) ===
	var sysBlue = leds['blue:power'] && leds['blue:power'].brightness > 0;
	var sysYellow = leds['yellow:power'] && leds['yellow:power'].brightness > 0;
	var netBlue = leds['blue:wan-online'] && leds['blue:wan-online'].brightness > 0;
	var netYellow = leds['yellow:wan'] && leds['yellow:wan'].brightness > 0;
	var lanGreen = leds['green:lan'] && leds['green:lan'].brightness > 0;
	var rfAiot = leds['ath10k-phy0'] && leds['ath10k-phy0'].brightness > 0;

	var sysOn = sysBlue || sysYellow;
	var netOn = netBlue || netYellow;

	var centerLedNodes = [
		// Recessed matte center bezel housing the iconic dual vertical slits
		S('rect', {
			x: 438, y: 215, width: 84, height: 118, rx: 10,
			fill: 'rgba(6,9,17,0.72)', stroke: 'rgba(71,85,105,0.45)', 'stroke-width': 1
		}),
		// SYSTEM vertical light slit (top)
		S('g', {}, [
			S('title', {}, 'SYSTEM: ' + (sysOn ? _('ON') : _('OFF')) + ' (blue:power=' + (sysBlue ? '1' : '0') + ', yellow:power=' + (sysYellow ? '1' : '0') + ')'),
			sysOn ? S('ellipse', {
				cx: 480, cy: 242, rx: 16, ry: 22,
				fill: sysBlue ? 'url(#ax6k-glow-blue)' : 'url(#ax6k-glow-yellow)'
			}) : null,
			S('rect', {
				x: 477, y: 226, width: 6, height: 32, rx: 3,
				fill: sysBlue ? '#93c5fd' : (sysYellow ? '#fde047' : '#161e2e'),
				stroke: sysBlue ? '#dbeafe' : (sysYellow ? '#fef08a' : '#334155'),
				'stroke-width': 0.9
			}),
			S('text', {
				x: 480, y: 268, 'text-anchor': 'middle',
				fill: sysOn ? '#e2e8f0' : '#475569',
				'font-size': 7.4, 'font-weight': '700', 'letter-spacing': '0.07em'
			}, 'SYSTEM')
		]),
		// INTERNET vertical light slit (bottom)
		S('g', {}, [
			S('title', {}, 'INTERNET: ' + (netOn ? _('ON') : _('OFF')) + ' (blue:wan-online=' + (netBlue ? '1' : '0') + ', yellow:wan=' + (netYellow ? '1' : '0') + ')'),
			netOn ? S('ellipse', {
				cx: 480, cy: 291, rx: 16, ry: 22,
				fill: netBlue ? 'url(#ax6k-glow-blue)' : 'url(#ax6k-glow-yellow)'
			}) : null,
			S('rect', {
				x: 477, y: 275, width: 6, height: 32, rx: 3,
				fill: netBlue ? '#93c5fd' : (netYellow ? '#fde047' : '#161e2e'),
				stroke: netBlue ? '#dbeafe' : (netYellow ? '#fef08a' : '#334155'),
				'stroke-width': 0.9
			}),
			S('text', {
				x: 480, y: 317, 'text-anchor': 'middle',
				fill: netOn ? '#e2e8f0' : '#475569',
				'font-size': 7.4, 'font-weight': '700', 'letter-spacing': '0.07em'
			}, 'INTERNET')
		]),
		// 3 Compact auxiliary indicator micro-dots (AIoT LED, LAN LED, AIoT RF)
		S('g', {}, [
			S('title', {}, 'AIoT LED (green:wlan): ' + (aiotLedOn ? _('ON') : _('OFF'))),
			S('circle', { cx: 454, cy: 326, r: 3, fill: aiotLedOn ? '#34d399' : '#1e293b', stroke: aiotLedOn ? '#a7f3d0' : '#334155', 'stroke-width': 0.8 })
		]),
		S('g', {}, [
			S('title', {}, 'LAN LED (green:lan): ' + (lanGreen ? _('ON') : _('OFF'))),
			S('circle', { cx: 480, cy: 326, r: 3, fill: lanGreen ? '#34d399' : '#1e293b', stroke: lanGreen ? '#a7f3d0' : '#334155', 'stroke-width': 0.8 })
		]),
		S('g', {}, [
			S('title', {}, 'AIoT RF (ath10k-phy0): ' + (rfAiot ? _('ON') : _('OFF'))),
			S('circle', { cx: 506, cy: 326, r: 3, fill: rfAiot ? '#22d3ee' : '#1e293b', stroke: rfAiot ? '#a5f3fc' : '#334155', 'stroke-width': 0.8 })
		])
	];
	elements.push(S('g', {}, centerLedNodes));

	// === LEFT FRONT DECK OVERLAYS: Thermal Hub + 5 GHz Radio + Mesh Tactile Button ===
	var cpuCol = tempColor(thermals.cpu_temp_mc);
	var cpuPct = (thermals.cpu_temp_mc != null)
		? Math.max(5, Math.min(100, Math.round((thermals.cpu_temp_mc / 1000) / 95 * 100)))
		: 0;

	// IPQ5018 Passive Thermal HUD (x: 142..282, y: 215..282)
	elements.push(S('g', {}, [
		S('title', {}, _('IPQ5018 PASSIVE COOLING') + ': CPU ' + formatTemp(thermals.cpu_temp_mc) +
			' · GE PHY ' + formatTemp(thermals.gephy_temp_mc) + ' · UBI32 ' + formatTemp(thermals.ubi32_temp_mc) +
			' · Top Glue ' + formatTemp(thermals.top_glue_temp_mc)),
		S('rect', {
			x: 142, y: 215, width: 140, height: 67, rx: 8,
			fill: 'rgba(6,10,19,0.76)', stroke: 'rgba(201,136,76,0.42)', 'stroke-width': 1.1
		}),
		S('text', { x: 212, y: 229, 'text-anchor': 'middle', fill: '#d9a46c', 'font-size': 7.6, 'font-weight': '700', 'letter-spacing': '0.07em' }, 'IPQ5018 CPU'),
		S('text', { x: 212, y: 251, 'text-anchor': 'middle', fill: cpuCol, 'font-size': 17, 'font-weight': '800' }, formatTemp(thermals.cpu_temp_mc)),
		S('rect', { x: 160, y: 257, width: 104, height: 3.5, rx: 1.75, fill: '#1e293b' }),
		S('rect', { x: 160, y: 257, width: (cpuPct * 1.04).toFixed(1), height: 3.5, rx: 1.75, fill: cpuCol }),
		S('text', { x: 212, y: 274, 'text-anchor': 'middle', fill: '#94a3b8', 'font-size': 7.8, 'font-weight': '600' },
			'PHY ' + formatTemp(thermals.gephy_temp_mc) + ' \u00b7 NPU ' + formatTemp(thermals.ubi32_temp_mc))
	]));

	// 5 GHz 4x4 QCN9024 HUD (x: 290..428, y: 215..282)
	var pod5g = S('g', { 'class': 'ax6000-clickable ax6000-svg-hover' }, [
		S('title', {}, _('5 GHz Main (QCN9024) \u2014 Click to open Wireless')),
		S('rect', {
			x: 290, y: 215, width: 138, height: 67, rx: 8,
			fill: st5g.state === 'up' ? 'rgba(10,31,54,0.88)' : 'rgba(6,10,19,0.76)',
			stroke: st5g.state === 'up' ? '#38bdf8' : (st5g.state === 'dfs' ? '#f59e0b' : 'rgba(71,85,105,0.5)'),
			'stroke-width': st5g.state === 'up' ? 1.5 : 1.1
		}),
		S('circle', { cx: 302, cy: 229, r: 3.6, fill: st5g.color }),
		S('text', { x: 311, y: 232, fill: '#f8fafc', 'font-size': 9.2, 'font-weight': '700' }, '5 GHz 4\u00d74'),
		S('text', { x: 420, y: 232, 'text-anchor': 'end', fill: '#94a3b8', 'font-size': 7.2, 'font-weight': '600' }, 'QCN9024'),
		S('text', { x: 300, y: 252, fill: st5g.color, 'font-size': 10.4, 'font-weight': '700' },
			(r5g && r5g.up && r5g.channel) ? ('ch ' + r5g.channel + (r5g.width ? ' \u00b7 ' + r5g.width : '')) : st5g.label),
		S('text', { x: 300, y: 271, fill: '#94a3b8', 'font-size': 8 },
			(r5g && r5g.temp_mc != null ? formatTemp(r5g.temp_mc) : _('OFF')) + ' \u00b7 ' + (r5g ? (r5g.clients || 0) : 0) + ' ' + _('cl.'))
	]);
	pod5g.addEventListener('click', function() {
		window.location.href = L.url('admin/network/wireless');
	});
	elements.push(pod5g);

	// === RIGHT FRONT DECK OVERLAYS: 2.4 GHz + AIoT Radio + Quick Action Tactile Button ===
	var pod2g = S('g', { 'class': 'ax6000-clickable ax6000-svg-hover' }, [
		S('title', {}, _('2.4 GHz (IPQ5018) \u2014 Click to open Wireless')),
		S('rect', {
			x: 532, y: 215, width: 138, height: 67, rx: 8,
			fill: st2g.state === 'up' ? 'rgba(6,44,34,0.88)' : 'rgba(6,10,19,0.76)',
			stroke: st2g.state === 'up' ? '#10b981' : 'rgba(71,85,105,0.5)',
			'stroke-width': st2g.state === 'up' ? 1.5 : 1.1
		}),
		S('circle', { cx: 544, cy: 229, r: 3.6, fill: st2g.color }),
		S('text', { x: 553, y: 232, fill: '#f8fafc', 'font-size': 9.2, 'font-weight': '700' }, '2.4 GHz 2\u00d72'),
		S('text', { x: 662, y: 232, 'text-anchor': 'end', fill: '#94a3b8', 'font-size': 7.2, 'font-weight': '600' }, 'IPQ5018'),
		S('text', { x: 542, y: 252, fill: st2g.color, 'font-size': 10.4, 'font-weight': '700' },
			(r2g && r2g.up && r2g.channel) ? ('ch ' + r2g.channel + (r2g.width ? ' \u00b7 ' + r2g.width : '')) : st2g.label),
		S('text', { x: 542, y: 271, fill: '#94a3b8', 'font-size': 8 },
			(r2g && r2g.temp_mc != null ? formatTemp(r2g.temp_mc) : _('OFF')) + ' \u00b7 ' + (r2g ? (r2g.clients || 0) : 0) + ' ' + _('cl.'))
	]);
	pod2g.addEventListener('click', function() {
		window.location.href = L.url('admin/network/wireless');
	});
	elements.push(pod2g);

	var podAiot = S('g', { 'class': 'ax6000-clickable ax6000-svg-hover' }, [
		S('title', {}, _('AIoT Radio (QCA9887) \u2014 Click to open Wireless')),
		S('rect', {
			x: 678, y: 215, width: 140, height: 67, rx: 8,
			fill: stAiot.state === 'up' ? 'rgba(46,16,101,0.75)' : 'rgba(6,10,19,0.76)',
			stroke: stAiot.state === 'up' ? '#a78bfa' : 'rgba(71,85,105,0.5)',
			'stroke-width': stAiot.state === 'up' ? 1.5 : 1.1
		}),
		S('circle', { cx: 690, cy: 229, r: 3.6, fill: stAiot.color }),
		S('text', { x: 699, y: 232, fill: '#f8fafc', 'font-size': 9.2, 'font-weight': '700' }, 'AIoT 1\u00d71'),
		S('text', { x: 810, y: 232, 'text-anchor': 'end', fill: '#94a3b8', 'font-size': 7.2, 'font-weight': '600' }, 'QCA9887'),
		S('text', { x: 688, y: 252, fill: stAiot.color, 'font-size': 10.4, 'font-weight': '700' },
			(rAiot && rAiot.up && rAiot.channel) ? ('ch ' + rAiot.channel + (rAiot.width ? ' \u00b7 ' + rAiot.width : '')) : stAiot.label),
		S('text', { x: 688, y: 271, fill: '#94a3b8', 'font-size': 8 },
			(rAiot && rAiot.temp_mc != null ? formatTemp(rAiot.temp_mc) : _('OFF')) + ' \u00b7 ' + (rAiot ? (rAiot.clients || 0) : 0) + ' ' + _('cl.'))
	]);
	podAiot.addEventListener('click', function() {
		window.location.href = L.url('admin/network/wireless');
	});
	elements.push(podAiot);

	// 2 Tactile Interactive Deck Buttons flanking the center LED slits
	function evalButtonState(actionId) {
		switch (actionId) {
		case 'led_night':
			return {
				shortName: _('LED Night'),
				stateText: status.leds_night_mode ? _('ON') : _('OFF'),
				active: !!status.leds_night_mode,
				color: '#818cf8',
				bg: 'rgba(99,102,241,0.18)'
			};
		case 'wifi_5g':
			return {
				shortName: 'Wi-Fi 5 GHz',
				stateText: (st5g.state === 'up') ? _('ON') : (st5g.state === 'dfs' ? 'DFS' : _('OFF')),
				active: (st5g.state === 'up' || st5g.state === 'dfs'),
				color: '#38bdf8',
				bg: 'rgba(14,165,233,0.18)'
			};
		case 'wifi_all':
			var anyMain = (st5g.state === 'up' || st2g.state === 'up');
			return {
				shortName: _('All Wi-Fi'),
				stateText: anyMain ? _('ON') : _('OFF'),
				active: anyMain,
				color: '#10b981',
				bg: 'rgba(16,185,129,0.18)'
			};
		case 'wifi_aiot':
			return {
				shortName: 'AIoT Wi-Fi',
				stateText: (stAiot.state === 'up') ? _('ON') : _('OFF'),
				active: (stAiot.state === 'up'),
				color: '#a78bfa',
				bg: 'rgba(139,92,246,0.18)'
			};
		case 'librespeed':
			var lsRun = !!(svcs['librespeed-go'] && svcs['librespeed-go'].running);
			return {
				shortName: 'LibreSpeed',
				stateText: lsRun ? _('Active') : _('Stopped'),
				active: lsRun,
				color: '#34d399',
				bg: 'rgba(16,185,129,0.18)'
			};
		case 'guest_24h':
			var gw = status.guest_wifi || {};
			return {
				shortName: _('Guest 24h'),
				stateText: gw.active ? _('ON') : _('OFF'),
				active: !!gw.active,
				color: '#22c55e',
				bg: 'rgba(34,197,94,0.18)'
			};
		case 'wps':
			return {
				shortName: 'WPS PBC',
				stateText: _('Ready'),
				active: false,
				color: '#38bdf8',
				bg: 'rgba(14,165,233,0.14)'
			};
		case 'reboot':
			return {
				shortName: _('Reboot'),
				stateText: _('Ready'),
				active: false,
				color: '#f87171',
				bg: 'rgba(239,68,68,0.14)'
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

	var hwButtons = [
		{
			key: 'mesh',
			hwLabel: 'MESH / GPIO38',
			action: btnCfg.mesh_action || 'guest_24h',
			x: 142, y: 290, w: 286, h: 42
		},
		{
			key: 'quick',
			hwLabel: _('QUICK ACTION'),
			action: btnCfg.quick_action || 'wifi_5g',
			x: 532, y: 290, w: 286, h: 42
		}
	];

	for (i = 0; i < hwButtons.length; i++) {
		(function(hb) {
			var bs = evalButtonState(hb.action);
			var disabledBtn = (hb.action === 'none');
			var strokeCol = disabledBtn ? '#334155' : (bs.active ? bs.color : 'rgba(148,163,184,0.4)');
			var fillCol = bs.active ? bs.bg : 'rgba(6,10,19,0.8)';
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
					x1: hb.x + 12, y1: hb.y + 1.5, x2: hb.x + hb.w - 12, y2: hb.y + 1.5,
					stroke: bs.active ? bs.color : 'rgba(226,232,240,0.16)',
					'stroke-opacity': bs.active ? 0.6 : 1,
					'stroke-width': 1
				}),
				S('circle', {
					cx: hb.x + 20, cy: hb.y + 21, r: 9.2,
					fill: '#070b13',
					stroke: bs.active ? bs.color : '#334155',
					'stroke-width': 1.2
				}),
				S('circle', {
					cx: hb.x + 20, cy: hb.y + 21, r: 4.3,
					fill: dotCol
				}),
				S('text', {
					x: hb.x + 38, y: hb.y + 15,
					fill: '#94a3b8',
					'font-size': 7.4,
					'font-weight': '700',
					'letter-spacing': '0.07em'
				}, hb.hwLabel),
				S('text', {
					x: hb.x + hb.w - 11, y: hb.y + 15,
					'text-anchor': 'end',
					fill: bs.active ? bs.color : '#64748b',
					'font-size': 8,
					'font-weight': '700'
				}, bs.stateText),
				S('text', {
					x: hb.x + 38, y: hb.y + 32.5,
					fill: disabledBtn ? '#64748b' : '#f1f5f9',
					'font-size': 10.4,
					'font-weight': '700'
				}, bs.shortName)
			];

			var g = S('g', {
				'class': disabledBtn ? '' : 'ax6000-clickable ax6000-svg-btn'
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

	// === REAR I/O PANEL CUTAWAY BELOW CHASSIS (Exact rear order from shot_3!) ===
	elements.push(S('text', {
		x: 480, y: 417,
		'text-anchor': 'middle',
		fill: '#94a3b8',
		'font-size': 8.6,
		'font-weight': '700',
		'letter-spacing': '0.14em'
	}, _('REAR PANEL \u2014 2.5G WAN, 3\u00d7 1G LAN & REBOOT')));

	elements.push(S('rect', {
		x: 198, y: 425, width: 564, height: 64, rx: 8,
		fill: '#070b13',
		stroke: '#334155',
		'stroke-width': 1.4
	}));

	var portDefs = [
		{ key: 'wan',  label: '2.5G WAN', x: 214, w: 84, is25g: true },
		{ key: 'lan1', label: 'LAN 1',    x: 310, w: 74, is25g: false },
		{ key: 'lan2', label: 'LAN 2',    x: 396, w: 74, is25g: false },
		{ key: 'lan3', label: 'LAN 3',    x: 482, w: 74, is25g: false }
	];

	for (i = 0; i < portDefs.length; i++) {
		var pd = portDefs[i];
		var pi = ports[pd.key] || { link: false, speed: 0, duplex: false };
		var pc = portColors(pi, pd.is25g);
		var speedTxt = pi.link ? formatSpeed(pi.speed) : '\u2014';
		var pTip = pd.label + ': ' + (pi.link
			? (_('Connected') + ' (' + formatSpeed(pi.speed) + (pi.duplex ? ', ' + _('Full duplex') : '') + ')')
			: _('Unplugged'));
		if (pi.rx_bytes != null && pi.tx_bytes != null) {
			pTip += ' | RX: ' + formatBytes(pi.rx_bytes) + ' / TX: ' + formatBytes(pi.tx_bytes);
		}
		pTip += ' \u2014 ' + _('Click to open Interfaces');

		var pNodes = [
			S('title', {}, pTip),
			// Authentic cyan/blue top marker bar on 2.5G WAN port (exact detail from shot_3!)
			pd.is25g ? S('rect', {
				x: pd.x + 8, y: 428.5, width: pd.w - 16, height: 2.2, rx: 1,
				fill: '#22d3ee', opacity: pi.link ? '1' : '0.65'
			}) : null,
			// Port label above socket
			S('text', {
				x: pd.x + pd.w / 2, y: 440,
				'text-anchor': 'middle',
				fill: pd.is25g ? '#67e8f9' : '#cbd5e1',
				'font-size': 8.2,
				'font-weight': '700',
				'letter-spacing': '0.04em'
			}, pd.label),
			// Outer metallic RJ-45 bezel
			S('rect', {
				x: pd.x, y: 444, width: pd.w, height: 28, rx: 3.5,
				fill: pc.fill,
				stroke: pc.stroke,
				'stroke-width': pi.link ? 1.6 : 1.1
			}),
			// Stepped RJ-45 jack notch
			S('path', {
				d: 'M ' + (pd.x + 8) + ' 448 L ' + (pd.x + pd.w - 8) + ' 448 L ' + (pd.x + pd.w - 8) + ' 464 L ' +
					(pd.x + pd.w / 2 + 12) + ' 464 L ' + (pd.x + pd.w / 2 + 12) + ' 468 L ' +
					(pd.x + pd.w / 2 - 12) + ' 468 L ' + (pd.x + pd.w / 2 - 12) + ' 464 L ' + (pd.x + 8) + ' 464 Z',
				fill: pc.inner,
				stroke: pi.link ? 'rgba(148,163,184,0.32)' : '#1e293b',
				'stroke-width': 0.9
			})
		];

		// 8 Gold Contact Pins
		var pinStart = pd.x + pd.w / 2 - 14;
		for (var pin = 0; pin < 8; pin++) {
			pNodes.push(S('line', {
				x1: pinStart + pin * 4, y1: 449.5,
				x2: pinStart + pin * 4, y2: 455.5,
				stroke: pi.link ? '#fbbf24' : '#785f2c',
				'stroke-width': 1.25,
				opacity: pi.link ? '0.92' : '0.45'
			}));
		}

		// Corner PHY LEDs (Link + Blinking Activity)
		pNodes.push(S('rect', {
			x: pd.x + 3.5, y: 446.5, width: 4.5, height: 3.2, rx: 0.8,
			fill: pi.phy_led_on ? '#34d399' : (pi.link ? pc.dot : '#1e293b')
		}));
		pNodes.push(S('rect', {
			x: pd.x + pd.w - 8, y: 446.5, width: 4.5, height: 3.2, rx: 0.8,
			fill: pi.link ? '#fbbf24' : '#1e293b',
			'class': pi.link ? 'ax6000-port-led-act' : null
		}));

		// Speed below socket
		pNodes.push(S('text', {
			x: pd.x + pd.w / 2, y: 483,
			'text-anchor': 'middle',
			fill: pc.text,
			'font-size': 8.2,
			'font-weight': '700'
		}, speedTxt));

		var pG = S('g', { 'class': 'ax6000-clickable ax6000-svg-hover' }, pNodes);
		pG.addEventListener('click', function() {
			window.location.href = L.url('admin/network/network');
		});
		elements.push(pG);
	}

	// Subtle DC 12V Power Barrel Jack (between LAN 3 and Mesh/Reset just like shot_3!)
	elements.push(S('g', {}, [
		S('title', {}, 'DC 12V / 2A Power Input'),
		S('text', { x: 604, y: 440, 'text-anchor': 'middle', fill: '#64748b', 'font-size': 7.8, 'font-weight': '700' }, 'DC 12V'),
		S('circle', { cx: 604, cy: 458, r: 11, fill: '#0b101b', stroke: '#475569', 'stroke-width': 1.4 }),
		S('circle', { cx: 604, cy: 458, r: 6.2, fill: '#04060b', stroke: '#334155', 'stroke-width': 1 }),
		S('circle', { cx: 604, cy: 458, r: 2.2, fill: '#d9a46c' }),
		S('text', { x: 604, y: 483, 'text-anchor': 'middle', fill: '#475569', 'font-size': 7.4, 'font-weight': '600' }, 'PWR')
	]));

	// Recessed Rear Reboot / Mesh Button (right side of rear panel like shot_3)
	var rebootX = 648;
	var rebootW = 96;
	var rebootCx = rebootX + rebootW / 2;
	var rebootNodes = [
		S('title', {}, _('Reboot router (opens confirmation dialog)')),
		S('text', {
			x: rebootCx, y: 440,
			'text-anchor': 'middle',
			fill: '#f87171',
			'font-size': 8,
			'font-weight': '700',
			'letter-spacing': '0.06em'
		}, _('REBOOT')),
		S('rect', {
			x: rebootX, y: 444, width: rebootW, height: 28, rx: 4,
			fill: '#140b12',
			stroke: 'rgba(248,113,113,0.58)',
			'stroke-width': 1.35
		}),
		S('circle', {
			cx: rebootCx, cy: 458, r: 9.5,
			fill: 'rgba(239,68,68,0.13)',
			stroke: 'rgba(248,113,113,0.45)',
			'stroke-width': 0.95
		}),
		S('path', {
			d: 'M ' + (rebootCx - 3.8) + ' 454.5 A 5.3 5.3 0 1 0 ' + (rebootCx + 3.8) + ' 454.5',
			fill: 'none',
			stroke: '#fca5a5',
			'stroke-width': 1.65,
			'stroke-linecap': 'round'
		}),
		S('line', {
			x1: rebootCx, y1: 452.2, x2: rebootCx, y2: 457.8,
			stroke: '#fca5a5',
			'stroke-width': 1.65,
			'stroke-linecap': 'round'
		}),
		S('text', {
			x: rebootCx, y: 483,
			'text-anchor': 'middle',
			fill: '#94a3b8',
			'font-size': 7.8,
			'font-weight': '600'
		}, 'MESH / RST')
	];
	var rebootGroup = S('g', { 'class': 'ax6000-clickable ax6000-svg-btn' }, rebootNodes);
	rebootGroup.addEventListener('click', function() {
		if (callbacks && typeof callbacks.onRebootClick === 'function')
			callbacks.onRebootClick();
	});
	elements.push(rebootGroup);

	return S('svg', {
		viewBox: '0 -28 960 536',
		role: 'img',
		'aria-label': 'Xiaomi Mi AIoT Router AX6000 Live Hardware Diagram'
	}, elements);
}

return baseclass.extend({
	S: S,
	loadCSS: loadCSS,
	fetchStatus: fetchStatus,
	setLedsMode: setLedsMode,
	triggerButton: triggerButton,
	setButtonsConfig: setButtonsConfig,
	rebootDevice: rebootDevice,
	getButtonActions: getButtonActions,
	formatTemp: formatTemp,
	tempColor: tempColor,
	formatSpeed: formatSpeed,
	formatBytes: formatBytes,
	formatUptime: formatUptime,
	formatChains: formatChains,
	radioRoleTitle: radioRoleTitle,
	radioStateInfo: radioStateInfo,
	renderRouterSVG: renderRouterSVG
});
