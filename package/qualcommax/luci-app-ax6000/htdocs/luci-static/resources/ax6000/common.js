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
			? ('?v=' + encodeURIComponent(L.env.resource_version) + '-ax111')
			: '?v=ax111';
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
		meshAction || 'led_night',
		quickAction || 'wifi_5g'
	), { ok: false });
}

function rebootDevice() {
	return L.resolveDefault(callSystemReboot(), {});
}

function getButtonActions() {
	return [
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
		// Technical blueprint dot grid
		S('pattern', { id: 'ax6k-grid', width: 22, height: 22, patternUnits: 'userSpaceOnUse' }, [
			S('circle', { cx: 11, cy: 11, r: 0.75, fill: 'rgba(148,163,184,0.16)' })
		]),
		// Ambient glow behind sculpted chassis
		S('radialGradient', { id: 'ax6k-ambient', cx: '50%', cy: '54%', r: '50%' }, [
			S('stop', { offset: '0%', 'stop-color': anyRadioUp ? '#0ea5e9' : '#38bdf8', 'stop-opacity': anyRadioUp ? '0.18' : '0.10' }),
			S('stop', { offset: '65%', 'stop-color': '#0284c7', 'stop-opacity': '0.03' }),
			S('stop', { offset: '100%', 'stop-color': '#020617', 'stop-opacity': '0' })
		]),
		// 3D sculpted obsidian & graphite chassis facets
		S('linearGradient', { id: 'ax6k-hull', x1: '50%', y1: '0%', x2: '50%', y2: '100%' }, [
			S('stop', { offset: '0%', 'stop-color': '#212b3e' }),
			S('stop', { offset: '45%', 'stop-color': '#111723' }),
			S('stop', { offset: '100%', 'stop-color': '#070b13' })
		]),
		S('linearGradient', { id: 'ax6k-facet-lt', x1: '0%', y1: '0%', x2: '100%', y2: '100%' }, [
			S('stop', { offset: '0%', 'stop-color': '#273348' }),
			S('stop', { offset: '100%', 'stop-color': '#131b29' })
		]),
		S('linearGradient', { id: 'ax6k-facet-lb', x1: '0%', y1: '0%', x2: '100%', y2: '100%' }, [
			S('stop', { offset: '0%', 'stop-color': '#182233' }),
			S('stop', { offset: '100%', 'stop-color': '#0a0f1a' })
		]),
		S('linearGradient', { id: 'ax6k-facet-rt', x1: '100%', y1: '0%', x2: '0%', y2: '100%' }, [
			S('stop', { offset: '0%', 'stop-color': '#202a3d' }),
			S('stop', { offset: '100%', 'stop-color': '#0f1623' })
		]),
		S('linearGradient', { id: 'ax6k-facet-rb', x1: '100%', y1: '0%', x2: '0%', y2: '100%' }, [
			S('stop', { offset: '0%', 'stop-color': '#141d2d' }),
			S('stop', { offset: '100%', 'stop-color': '#080c15' })
		]),
		S('linearGradient', { id: 'ax6k-deck', x1: '50%', y1: '0%', x2: '50%', y2: '100%' }, [
			S('stop', { offset: '0%', 'stop-color': '#1d2638' }),
			S('stop', { offset: '55%', 'stop-color': '#111827' }),
			S('stop', { offset: '100%', 'stop-color': '#0b101b' })
		]),
		S('linearGradient', { id: 'ax6k-piano', x1: '0%', y1: '0%', x2: '0%', y2: '100%' }, [
			S('stop', { offset: '0%', 'stop-color': '#172031' }),
			S('stop', { offset: '20%', 'stop-color': '#060911' }),
			S('stop', { offset: '100%', 'stop-color': '#020408' })
		]),
		S('linearGradient', { id: 'ax6k-edge-spec', x1: '0%', y1: '0%', x2: '100%', y2: '0%' }, [
			S('stop', { offset: '0%', 'stop-color': '#94a3b8', 'stop-opacity': '0.15' }),
			S('stop', { offset: '50%', 'stop-color': '#e2e8f0', 'stop-opacity': '0.42' }),
			S('stop', { offset: '100%', 'stop-color': '#94a3b8', 'stop-opacity': '0.15' })
		]),
		S('linearGradient', { id: 'ax6k-gold', x1: '0%', y1: '0%', x2: '100%', y2: '0%' }, [
			S('stop', { offset: '0%', 'stop-color': '#92702a', 'stop-opacity': '0.35' }),
			S('stop', { offset: '50%', 'stop-color': '#f5d07a', 'stop-opacity': '0.9' }),
			S('stop', { offset: '100%', 'stop-color': '#92702a', 'stop-opacity': '0.35' })
		]),
		S('linearGradient', { id: 'ax6k-ant-dark-on', x1: '0%', y1: '0%', x2: '100%', y2: '100%' }, [
			S('stop', { offset: '0%', 'stop-color': '#334155' }),
			S('stop', { offset: '100%', 'stop-color': '#0f172a' })
		]),
		S('linearGradient', { id: 'ax6k-ant-dark-off', x1: '0%', y1: '0%', x2: '100%', y2: '100%' }, [
			S('stop', { offset: '0%', 'stop-color': '#1d2534' }),
			S('stop', { offset: '100%', 'stop-color': '#0b1019' })
		]),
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

	// Blueprint grid & ambient spotlight backdrop
	elements.push(S('rect', { x: 0, y: -24, width: 960, height: 524, fill: 'url(#ax6k-grid)', opacity: '0.65' }));
	elements.push(S('ellipse', { cx: 480, cy: 270, rx: 430, ry: 215, fill: 'url(#ax6k-ambient)' }));

	// 7 3D Faceted External Blade Antennas
	var antDefs = [
		{ id: '5g-1', label: '5G #1',   radio: r5g,   st: st5g,   hx: 146, hy: 196, angle: -30, len: 118, w: 18, chainIdx: 0, isAiot: false, pillDy: -136 },
		{ id: '2g-1', label: '2.4G #1', radio: r2g,   st: st2g,   hx: 222, hy: 124, angle: -9,  len: 102, w: 18, chainIdx: 0, isAiot: false, pillDy: -118 },
		{ id: '5g-2', label: '5G #2',   radio: r5g,   st: st5g,   hx: 344, hy: 124, angle: -3,  len: 106, w: 18, chainIdx: 1, isAiot: false, pillDy: -122 },
		{ id: 'aiot', label: 'AIoT',    radio: rAiot, st: stAiot, hx: 480, hy: 124, angle: 0,   len: 116, w: 24, chainIdx: 0, isAiot: true,  pillDy: -132 },
		{ id: '5g-3', label: '5G #3',   radio: r5g,   st: st5g,   hx: 616, hy: 124, angle: 3,   len: 106, w: 18, chainIdx: 2, isAiot: false, pillDy: -122 },
		{ id: '2g-2', label: '2.4G #2', radio: r2g,   st: st2g,   hx: 738, hy: 124, angle: 9,   len: 102, w: 18, chainIdx: 1, isAiot: false, pillDy: -118 },
		{ id: '5g-4', label: '5G #4',   radio: r5g,   st: st5g,   hx: 814, hy: 196, angle: 30,  len: 118, w: 18, chainIdx: 3, isAiot: false, pillDy: -136 }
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
		var tipW = hw - 2.6;

		var tipGlowUrl = isDfs ? 'url(#ax6k-glow-yellow)'
			: (a.isAiot ? 'url(#ax6k-glow-violet)' : (r && r.role === '2g_main' ? 'url(#ax6k-glow-green)' : 'url(#ax6k-glow-cyan)'));

		var tipText = a.label + ' (' + (r ? r.chip : '') + '): ' + st.label +
			(r && r.up && r.channel ? (' \u00b7 ch ' + r.channel + (r.width ? ' ' + r.width : '')) : '') +
			(r && r.temp_mc != null ? (' \u00b7 ' + formatTemp(r.temp_mc)) : '') +
			' \u2014 ' + _('Click to open Wireless');

		var bladeNodes = [
			S('title', {}, tipText),
			// Mounting swivel hinge
			S('rect', {
				x: -hw - 2, y: -12, width: a.w + 4, height: 15, rx: 3,
				fill: '#0f172a', stroke: '#334155', 'stroke-width': 1.2
			}),
			// 3D Faceted blade: dark left bevel + brighter right chamfer
			S('polygon', {
				points: (-hw) + ',-10 0,-10 0,' + (-a.len) + ' ' + (-tipW) + ',' + (-a.len),
				fill: lit ? 'url(#ax6k-ant-dark-on)' : 'url(#ax6k-ant-dark-off)',
				stroke: lit ? '#475569' : '#263042',
				'stroke-width': 0.9
			}),
			S('polygon', {
				points: '0,-10 ' + hw + ',-10 ' + tipW + ',' + (-a.len) + ' 0,' + (-a.len),
				fill: lit ? '#2d3b50' : '#151d2b',
				stroke: lit ? '#64748b' : '#263042',
				'stroke-width': 0.9
			}),
			// Center spine highlight
			S('line', {
				x1: 0, y1: -14, x2: 0, y2: -(a.len - 10),
				stroke: lit ? st.color : '#334155',
				'stroke-width': a.isAiot ? 2 : 1.3,
				opacity: lit ? '0.85' : '0.4'
			})
		];

		// Active RF tip halo & animated pulsing waves
		if (lit) {
			bladeNodes.push(S('circle', {
				cx: 0, cy: -(a.len - 5), r: a.isAiot ? 17 : 14,
				fill: tipGlowUrl
			}));
			if (isActive) {
				bladeNodes.push(S('path', {
					d: 'M -12,' + (-(a.len + 3)) + ' Q 0,' + (-(a.len + 13)) + ' 12,' + (-(a.len + 3)),
					fill: 'none', stroke: st.color, 'stroke-width': 1.6, 'stroke-linecap': 'round',
					'class': 'ax6000-rf-wave'
				}));
				bladeNodes.push(S('path', {
					d: 'M -18,' + (-(a.len + 9)) + ' Q 0,' + (-(a.len + 22)) + ' 18,' + (-(a.len + 9)),
					fill: 'none', stroke: st.color, 'stroke-width': 1.15, 'stroke-linecap': 'round',
					'class': 'ax6000-rf-wave ax6000-rf-wave-outer'
				}));
			}
		}

		// Blade tip cap: AIoT gold bevel + live green:wlan jewel LED vs Wi-Fi 6 gold accent stripe + glowing emitter tip
		if (a.isAiot) {
			bladeNodes.push(S('rect', {
				x: -tipW, y: -a.len, width: tipW * 2, height: 12, rx: 2,
				fill: '#1e293b', stroke: '#e5c158', 'stroke-width': 1.25
			}));
			if (aiotLedOn) {
				bladeNodes.push(S('circle', { cx: 0, cy: -(a.len - 6), r: 12, fill: 'url(#ax6k-glow-green)' }));
			}
			bladeNodes.push(S('circle', {
				cx: 0, cy: -(a.len - 6), r: 3.4,
				fill: aiotLedOn ? '#34d399' : (lit ? '#a78bfa' : '#334155'),
				stroke: aiotLedOn ? '#a7f3d0' : '#64748b',
				'stroke-width': 0.9
			}));
		} else {
			bladeNodes.push(S('rect', {
				x: -tipW, y: -a.len, width: tipW * 2, height: 6.5, rx: 1.5,
				fill: lit ? st.color : '#263245',
				stroke: lit ? '#e0f2fe' : '#334155',
				'stroke-width': 0.7
			}));
			bladeNodes.push(S('line', {
				x1: -(tipW - 0.5), y1: -(a.len - 12), x2: (tipW - 0.5), y2: -(a.len - 12),
				stroke: '#e5c158', 'stroke-width': 1.2, opacity: '0.68'
			}));
		}

		// Floating horizontal pill badge near blade tip
		var pillW = a.label.length > 5 ? 54 : 46;
		var pillBg = lit
			? (isDfs ? 'rgba(245,158,11,0.18)' : (a.isAiot ? 'rgba(139,92,246,0.2)' : (r && r.role === '2g_main' ? 'rgba(16,185,129,0.18)' : 'rgba(14,165,233,0.18)')))
			: 'rgba(15,23,42,0.86)';
		var pillY = -(a.len - 25);
		bladeNodes.push(S('g', { transform: 'rotate(' + (-a.angle) + ' 0 ' + pillY + ')' }, [
			S('rect', {
				x: -pillW / 2, y: pillY - 9, width: pillW, height: 17, rx: 8.5,
				fill: pillBg,
				stroke: lit ? st.color : '#334155',
				'stroke-opacity': lit ? '0.68' : '1',
				'stroke-width': 1
			}),
			S('text', {
				x: 0, y: pillY + 2.5,
				'text-anchor': 'middle',
				fill: lit ? '#f8fafc' : '#94a3b8',
				'font-size': 8.2,
				'font-weight': '700',
				'letter-spacing': '0.03em'
			}, a.label)
		]));

		var antG = S('g', {
			'class': 'ax6000-clickable ax6000-svg-hover',
			transform: 'translate(' + a.hx + ',' + a.hy + ') rotate(' + a.angle + ')'
		}, bladeNodes);
		antG.addEventListener('click', function() {
			window.location.href = L.url('admin/network/wireless');
		});
		elements.push(antG);
	}

	// Ground drop shadow underneath the Xiaomi AX6000 chassis
	elements.push(S('polygon', {
		points: '176,132 784,132 834,232 860,434 804,466 156,466 100,434 126,232',
		fill: 'rgba(2,6,23,0.72)'
	}));

	// Main 3D Sculpted Wide Trapezoidal Bar Chassis (Xiaomi AX6000 silhouette)
	elements.push(S('polygon', {
		points: '176,122 784,122 828,224 852,424 800,456 160,456 108,424 132,224',
		fill: 'url(#ax6k-hull)',
		stroke: '#334155',
		'stroke-width': 2
	}));

	// 3D Sculpted Wing & Nose Facets
	elements.push(S('polygon', {
		points: '176,122 238,142 198,280 132,224',
		fill: 'url(#ax6k-facet-lt)'
	}));
	elements.push(S('polygon', {
		points: '132,224 198,280 222,366 160,456 108,424',
		fill: 'url(#ax6k-facet-lb)'
	}));
	elements.push(S('polygon', {
		points: '784,122 828,224 762,280 722,142',
		fill: 'url(#ax6k-facet-rt)'
	}));
	elements.push(S('polygon', {
		points: '828,224 852,424 800,456 738,366 762,280',
		fill: 'url(#ax6k-facet-rb)'
	}));

	// Elevated Central Stealth Deck
	elements.push(S('polygon', {
		points: '238,142 722,142 762,280 738,366 222,366 198,280',
		fill: 'url(#ax6k-deck)',
		stroke: 'rgba(148,163,184,0.16)',
		'stroke-width': 1
	}));

	// Specular Ridge Crease Lines
	var ridges = [
		[ 176, 122, 238, 142 ],
		[ 784, 122, 722, 142 ],
		[ 132, 224, 198, 280 ],
		[ 828, 224, 762, 280 ],
		[ 108, 424, 222, 366 ],
		[ 852, 424, 738, 366 ],
		[ 160, 456, 222, 366 ],
		[ 800, 456, 738, 366 ]
	];
	for (i = 0; i < ridges.length; i++) {
		elements.push(S('line', {
			x1: ridges[i][0], y1: ridges[i][1],
			x2: ridges[i][2], y2: ridges[i][3],
			stroke: 'rgba(203,213,225,0.17)',
			'stroke-width': 1.1
		}));
	}

	// Top Outer Bevel Specular Highlight
	elements.push(S('polyline', {
		points: '132,224 176,122 784,122 828,224',
		fill: 'none',
		stroke: 'url(#ax6k-edge-spec)',
		'stroke-width': 1.6
	}));

	// Signature Xiaomi AX6000 Diagonal Cooling Louvers on Left & Right Flanks
	var ventNodes = [];
	for (i = 0; i < 5; i++) {
		var vy = 266 + i * 13;
		// Left flank cooling vents
		ventNodes.push(S('line', { x1: 136 + i * 2, y1: vy + 10, x2: 184 + i * 2, y2: vy, stroke: '#04060b', 'stroke-width': 3.5, 'stroke-linecap': 'round' }));
		ventNodes.push(S('line', { x1: 136 + i * 2, y1: vy + 11.6, x2: 184 + i * 2, y2: vy + 1.6, stroke: 'rgba(148,163,184,0.14)', 'stroke-width': 0.8, 'stroke-linecap': 'round' }));
		// Right flank cooling vents (mirror)
		ventNodes.push(S('line', { x1: 824 - i * 2, y1: vy + 10, x2: 776 - i * 2, y2: vy, stroke: '#04060b', 'stroke-width': 3.5, 'stroke-linecap': 'round' }));
		ventNodes.push(S('line', { x1: 824 - i * 2, y1: vy + 11.6, x2: 776 - i * 2, y2: vy + 1.6, stroke: 'rgba(148,163,184,0.14)', 'stroke-width': 0.8, 'stroke-linecap': 'round' }));
	}
	elements.push(S('g', {}, ventNodes));

	// Recessed Metallic Rear I/O Bay (2.5G WAN + LAN1–3 + REBOOT button)
	elements.push(S('text', {
		x: 480, y: 136,
		'text-anchor': 'middle',
		fill: '#94a3b8',
		'font-size': 8.5,
		'font-weight': '700',
		'letter-spacing': '0.14em'
	}, _('REAR PANEL \u2014 2.5G WAN, 3\u00d7 1G LAN & REBOOT')));

	elements.push(S('rect', {
		x: 244, y: 143, width: 472, height: 60, rx: 7,
		fill: '#070b13',
		stroke: '#334155',
		'stroke-width': 1.4
	}));

	var portDefs = [
		{ key: 'wan',  label: '2.5G WAN', x: 258, w: 80, is25g: true },
		{ key: 'lan1', label: 'LAN 1',    x: 350, w: 72, is25g: false },
		{ key: 'lan2', label: 'LAN 2',    x: 434, w: 72, is25g: false },
		{ key: 'lan3', label: 'LAN 3',    x: 518, w: 72, is25g: false }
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
			// Port label above RJ-45 socket
			S('text', {
				x: pd.x + pd.w / 2, y: 154,
				'text-anchor': 'middle',
				fill: pd.is25g ? '#67e8f9' : '#cbd5e1',
				'font-size': 8.2,
				'font-weight': '700',
				'letter-spacing': '0.04em'
			}, pd.label),
			// Outer metallic RJ-45 bezel
			S('rect', {
				x: pd.x, y: 158, width: pd.w, height: 28, rx: 3.5,
				fill: pc.fill,
				stroke: pc.stroke,
				'stroke-width': pi.link ? 1.6 : 1.1
			}),
			// Recessed RJ-45 jack notch (classic stepped Ethernet cutout)
			S('path', {
				d: 'M ' + (pd.x + 8) + ' 162 L ' + (pd.x + pd.w - 8) + ' 162 L ' + (pd.x + pd.w - 8) + ' 178 L ' +
					(pd.x + pd.w / 2 + 12) + ' 178 L ' + (pd.x + pd.w / 2 + 12) + ' 182 L ' +
					(pd.x + pd.w / 2 - 12) + ' 182 L ' + (pd.x + pd.w / 2 - 12) + ' 178 L ' + (pd.x + 8) + ' 178 Z',
				fill: pc.inner,
				stroke: pi.link ? 'rgba(148,163,184,0.32)' : '#1e293b',
				'stroke-width': 0.9
			})
		];

		// 8 Realistic Gold Contact Pins inside RJ-45 socket
		var pinStart = pd.x + pd.w / 2 - 14;
		for (var pin = 0; pin < 8; pin++) {
			pNodes.push(S('line', {
				x1: pinStart + pin * 4, y1: 163.5,
				x2: pinStart + pin * 4, y2: 169.5,
				stroke: pi.link ? '#fbbf24' : '#785f2c',
				'stroke-width': 1.25,
				opacity: pi.link ? '0.92' : '0.45'
			}));
		}

		// Dual corner PHY LEDs (Left = Link, Right = Blinking Activity)
		pNodes.push(S('rect', {
			x: pd.x + 3.5, y: 160.5, width: 4.5, height: 3.2, rx: 0.8,
			fill: pi.phy_led_on ? '#34d399' : (pi.link ? pc.dot : '#1e293b')
		}));
		pNodes.push(S('rect', {
			x: pd.x + pd.w - 8, y: 160.5, width: 4.5, height: 3.2, rx: 0.8,
			fill: pi.link ? '#fbbf24' : '#1e293b',
			'class': pi.link ? 'ax6000-port-led-act' : null
		}));

		// Live speed label below socket
		pNodes.push(S('text', {
			x: pd.x + pd.w / 2, y: 197,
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

	// Recessed Rear Reboot Button (exact R9000 style — opens confirmation dialog)
	var rebootX = 620;
	var rebootW = 78;
	var rebootCx = rebootX + rebootW / 2;
	var rebootNodes = [
		S('title', {}, _('Reboot router (opens confirmation dialog)')),
		S('text', {
			x: rebootCx, y: 154,
			'text-anchor': 'middle',
			fill: '#f87171',
			'font-size': 8,
			'font-weight': '700',
			'letter-spacing': '0.06em'
		}, _('REBOOT')),
		S('rect', {
			x: rebootX, y: 158, width: rebootW, height: 28, rx: 4,
			fill: '#140b12',
			stroke: 'rgba(248,113,113,0.58)',
			'stroke-width': 1.35
		}),
		S('circle', {
			cx: rebootCx, cy: 172, r: 9.5,
			fill: 'rgba(239,68,68,0.13)',
			stroke: 'rgba(248,113,113,0.45)',
			'stroke-width': 0.95
		}),
		S('path', {
			d: 'M ' + (rebootCx - 3.8) + ' 168.5 A 5.3 5.3 0 1 0 ' + (rebootCx + 3.8) + ' 168.5',
			fill: 'none',
			stroke: '#fca5a5',
			'stroke-width': 1.65,
			'stroke-linecap': 'round'
		}),
		S('line', {
			x1: rebootCx, y1: 166.2, x2: rebootCx, y2: 171.8,
			stroke: '#fca5a5',
			'stroke-width': 1.65,
			'stroke-linecap': 'round'
		}),
		S('text', {
			x: rebootCx, y: 197,
			'text-anchor': 'middle',
			fill: '#94a3b8',
			'font-size': 7.8,
			'font-weight': '600'
		}, 'MESH/RST')
	];
	var rebootGroup = S('g', { 'class': 'ax6000-clickable ax6000-svg-btn' }, rebootNodes);
	rebootGroup.addEventListener('click', function() {
		if (callbacks && typeof callbacks.onRebootClick === 'function')
			callbacks.onRebootClick();
	});
	elements.push(rebootGroup);

	// Center Passive Thermal Hub (IPQ5018 Anodized Heatsink — No Fan)
	var finLines = [];
	for (i = 0; i < 6; i++) {
		var fy = 225 + i * 13.5;
		finLines.push(S('line', {
			x1: 382, y1: fy, x2: 578, y2: fy,
			stroke: 'rgba(148, 163, 184, 0.09)', 'stroke-width': 2
		}));
	}

	var cpuCol = tempColor(thermals.cpu_temp_mc);
	var cpuPct = (thermals.cpu_temp_mc != null)
		? Math.max(5, Math.min(100, Math.round((thermals.cpu_temp_mc / 1000) / 95 * 100)))
		: 0;

	elements.push(S('g', {}, [
		S('rect', {
			x: 374, y: 214, width: 212, height: 94, rx: 10,
			fill: 'rgba(6,10,19,0.82)', stroke: 'rgba(71,85,105,0.6)', 'stroke-width': 1.3
		})
	].concat(finLines).concat([
		S('text', {
			x: 480, y: 230, 'text-anchor': 'middle',
			fill: '#94a3b8', 'font-size': 8.3, 'font-weight': '700', 'letter-spacing': '0.1em'
		}, _('IPQ5018 PASSIVE COOLING')),
		S('text', {
			x: 480, y: 256, 'text-anchor': 'middle',
			fill: cpuCol, 'font-size': 21, 'font-weight': '800'
		}, formatTemp(thermals.cpu_temp_mc)),
		// Thermal gauge bar
		S('rect', { x: 420, y: 264, width: 120, height: 4, rx: 2, fill: '#1e293b' }),
		S('rect', { x: 420, y: 264, width: (cpuPct * 1.2).toFixed(1), height: 4, rx: 2, fill: cpuCol }),
		// 3 secondary SoC sensors
		S('text', { x: 412, y: 285, 'text-anchor': 'middle', fill: '#64748b', 'font-size': 7.5, 'font-weight': '700' }, 'GE PHY'),
		S('text', { x: 412, y: 298, 'text-anchor': 'middle', fill: tempColor(thermals.gephy_temp_mc), 'font-size': 9.8, 'font-weight': '700' }, formatTemp(thermals.gephy_temp_mc)),

		S('text', { x: 480, y: 285, 'text-anchor': 'middle', fill: '#64748b', 'font-size': 7.5, 'font-weight': '700' }, 'UBI32'),
		S('text', { x: 480, y: 298, 'text-anchor': 'middle', fill: tempColor(thermals.ubi32_temp_mc), 'font-size': 9.8, 'font-weight': '700' }, formatTemp(thermals.ubi32_temp_mc)),

		S('text', { x: 548, y: 285, 'text-anchor': 'middle', fill: '#64748b', 'font-size': 7.5, 'font-weight': '700' }, 'TOP GLUE'),
		S('text', { x: 548, y: 298, 'text-anchor': 'middle', fill: tempColor(thermals.top_glue_temp_mc), 'font-size': 9.8, 'font-weight': '700' }, formatTemp(thermals.top_glue_temp_mc))
	])));

	// Left Deck Radio HUD: 5 GHz 4x4 QCN9024
	var pod5g = S('g', { 'class': 'ax6000-clickable ax6000-svg-hover' }, [
		S('title', {}, _('5 GHz Main (QCN9024) \u2014 Click to open Wireless')),
		S('rect', {
			x: 206, y: 214, width: 156, height: 94, rx: 9,
			fill: st5g.state === 'up' ? 'rgba(10,31,54,0.92)' : 'rgba(9,14,26,0.86)',
			stroke: st5g.state === 'up' ? '#38bdf8' : (st5g.state === 'dfs' ? '#f59e0b' : 'rgba(71,85,105,0.55)'),
			'stroke-width': st5g.state === 'up' ? 1.6 : 1.1
		}),
		S('circle', { cx: 219, cy: 230, r: 4, fill: st5g.color }),
		S('text', { x: 229, y: 233.5, fill: '#f8fafc', 'font-size': 9.8, 'font-weight': '700' }, '5 GHz \u00b7 4\u00d74'),
		S('text', { x: 353, y: 233.5, 'text-anchor': 'end', fill: '#94a3b8', 'font-size': 7.8, 'font-weight': '600' }, 'QCN9024'),
		S('text', { x: 218, y: 256, fill: st5g.color, 'font-size': 11, 'font-weight': '700' },
			(r5g && r5g.up && r5g.channel) ? ('ch ' + r5g.channel + (r5g.width ? ' \u00b7 ' + r5g.width : '')) : st5g.label),
		S('text', { x: 218, y: 276, fill: '#94a3b8', 'font-size': 8.8 },
			_('Temp') + ': ' + (r5g && r5g.temp_mc != null ? formatTemp(r5g.temp_mc) : _('OFF'))),
		S('text', { x: 218, y: 294, fill: '#94a3b8', 'font-size': 8.8 },
			_('Clients') + ': ' + (r5g ? (r5g.clients || 0) : 0) + ' \u00b7 4 ' + _('ant.'))
	]);
	pod5g.addEventListener('click', function() {
		window.location.href = L.url('admin/network/wireless');
	});
	elements.push(pod5g);

	// Right Deck Radio HUDs: 2.4 GHz (IPQ5018) & AIoT (QCA9887)
	var pod2g = S('g', { 'class': 'ax6000-clickable ax6000-svg-hover' }, [
		S('title', {}, _('2.4 GHz (IPQ5018) \u2014 Click to open Wireless')),
		S('rect', {
			x: 598, y: 214, width: 156, height: 44, rx: 8,
			fill: st2g.state === 'up' ? 'rgba(6,44,34,0.92)' : 'rgba(9,14,26,0.86)',
			stroke: st2g.state === 'up' ? '#10b981' : 'rgba(71,85,105,0.55)',
			'stroke-width': st2g.state === 'up' ? 1.6 : 1.1
		}),
		S('circle', { cx: 611, cy: 229, r: 3.8, fill: st2g.color }),
		S('text', { x: 620, y: 232, fill: '#f8fafc', 'font-size': 9.2, 'font-weight': '700' }, '2.4 GHz \u00b7 2\u00d72'),
		S('text', { x: 745, y: 232, 'text-anchor': 'end', fill: '#94a3b8', 'font-size': 7.6, 'font-weight': '600' }, 'IPQ5018'),
		S('text', { x: 610, y: 249, fill: st2g.color, 'font-size': 9.2, 'font-weight': '700' },
			(r2g && r2g.up && r2g.channel) ? ('ch ' + r2g.channel + ' \u00b7 ' + (r2g.clients || 0) + ' ' + _('cl.')) : st2g.label),
		S('text', { x: 745, y: 249, 'text-anchor': 'end', fill: '#94a3b8', 'font-size': 8.6 },
			r2g && r2g.temp_mc != null ? formatTemp(r2g.temp_mc) : _('OFF'))
	]);
	pod2g.addEventListener('click', function() {
		window.location.href = L.url('admin/network/wireless');
	});
	elements.push(pod2g);

	var podAiot = S('g', { 'class': 'ax6000-clickable ax6000-svg-hover' }, [
		S('title', {}, _('AIoT Radio (QCA9887) \u2014 Click to open Wireless')),
		S('rect', {
			x: 598, y: 264, width: 156, height: 44, rx: 8,
			fill: stAiot.state === 'up' ? 'rgba(46,16,101,0.75)' : 'rgba(9,14,26,0.86)',
			stroke: stAiot.state === 'up' ? '#a78bfa' : 'rgba(71,85,105,0.55)',
			'stroke-width': stAiot.state === 'up' ? 1.6 : 1.1
		}),
		S('circle', { cx: 611, cy: 279, r: 3.8, fill: stAiot.color }),
		S('text', { x: 620, y: 282, fill: '#f8fafc', 'font-size': 9.2, 'font-weight': '700' }, 'AIoT \u00b7 1\u00d71'),
		S('text', { x: 745, y: 282, 'text-anchor': 'end', fill: '#94a3b8', 'font-size': 7.6, 'font-weight': '600' }, 'QCA9887'),
		S('text', { x: 610, y: 299, fill: stAiot.color, 'font-size': 9.2, 'font-weight': '700' },
			(rAiot && rAiot.up && rAiot.channel) ? ('ch ' + rAiot.channel + ' \u00b7 ' + (rAiot.clients || 0) + ' ' + _('cl.')) : stAiot.label),
		S('text', { x: 745, y: 299, 'text-anchor': 'end', fill: '#94a3b8', 'font-size': 8.6 },
			rAiot && rAiot.temp_mc != null ? formatTemp(rAiot.temp_mc) : _('OFF'))
	]);
	podAiot.addEventListener('click', function() {
		window.location.href = L.url('admin/network/wireless');
	});
	elements.push(podAiot);

	// 2 Tactile Clickable Hardware/Quick Buttons on the Stealth Deck (R9000 style)
	function evalButtonState(actionId) {
		switch (actionId) {
		case 'led_night':
			return {
				shortName: _('LED Night'),
				stateText: status.leds_night_mode ? _('ON') : _('OFF'),
				active: !!status.leds_night_mode,
				color: '#818cf8',
				bg: 'rgba(99,102,241,0.16)'
			};
		case 'wifi_5g':
			return {
				shortName: 'Wi-Fi 5 GHz',
				stateText: (st5g.state === 'up') ? _('ON') : (st5g.state === 'dfs' ? 'DFS' : _('OFF')),
				active: (st5g.state === 'up' || st5g.state === 'dfs'),
				color: '#38bdf8',
				bg: 'rgba(14,165,233,0.16)'
			};
		case 'wifi_all':
			var anyMain = (st5g.state === 'up' || st2g.state === 'up');
			return {
				shortName: _('All Wi-Fi'),
				stateText: anyMain ? _('ON') : _('OFF'),
				active: anyMain,
				color: '#10b981',
				bg: 'rgba(16,185,129,0.16)'
			};
		case 'wifi_aiot':
			return {
				shortName: 'AIoT Wi-Fi',
				stateText: (stAiot.state === 'up') ? _('ON') : _('OFF'),
				active: (stAiot.state === 'up'),
				color: '#a78bfa',
				bg: 'rgba(139,92,246,0.16)'
			};
		case 'librespeed':
			var lsRun = !!(svcs['librespeed-go'] && svcs['librespeed-go'].running);
			return {
				shortName: 'LibreSpeed',
				stateText: lsRun ? _('Active') : _('Stopped'),
				active: lsRun,
				color: '#34d399',
				bg: 'rgba(16,185,129,0.16)'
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
			action: btnCfg.mesh_action || 'led_night',
			x: 206, y: 315, w: 256, h: 43
		},
		{
			key: 'quick',
			hwLabel: _('QUICK ACTION'),
			action: btnCfg.quick_action || 'wifi_5g',
			x: 498, y: 315, w: 256, h: 43
		}
	];

	for (i = 0; i < hwButtons.length; i++) {
		(function(hb) {
			var bs = evalButtonState(hb.action);
			var disabledBtn = (hb.action === 'none');
			var strokeCol = disabledBtn ? '#334155' : (bs.active ? bs.color : 'rgba(148,163,184,0.42)');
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
					x1: hb.x + 12, y1: hb.y + 1.5, x2: hb.x + hb.w - 12, y2: hb.y + 1.5,
					stroke: bs.active ? bs.color : 'rgba(226,232,240,0.18)',
					'stroke-opacity': bs.active ? 0.6 : 1,
					'stroke-width': 1
				}),
				S('circle', {
					cx: hb.x + 20, cy: hb.y + 21.5, r: 9.5,
					fill: '#070b13',
					stroke: bs.active ? bs.color : '#334155',
					'stroke-width': 1.2
				}),
				S('circle', {
					cx: hb.x + 20, cy: hb.y + 21.5, r: 4.5,
					fill: dotCol
				}),
				S('text', {
					x: hb.x + 38, y: hb.y + 15.5,
					fill: '#94a3b8',
					'font-size': 7.5,
					'font-weight': '700',
					'letter-spacing': '0.07em'
				}, hb.hwLabel),
				S('text', {
					x: hb.x + hb.w - 11, y: hb.y + 15.5,
					'text-anchor': 'end',
					fill: bs.active ? bs.color : '#64748b',
					'font-size': 8,
					'font-weight': '700'
				}, bs.stateText),
				S('text', {
					x: hb.x + 38, y: hb.y + 33,
					fill: disabledBtn ? '#64748b' : '#f1f5f9',
					'font-size': 10.5,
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

	// Front Piano-Black Sloped LED Strip (5 real logical front/antenna indicators)
	elements.push(S('polygon', {
		points: '240,368 720,368 738,422 222,422',
		fill: 'url(#ax6k-piano)',
		stroke: '#334155',
		'stroke-width': 1.25
	}));
	// Specular acrylic top edge glint
	elements.push(S('line', {
		x1: 244, y1: 370, x2: 716, y2: 370,
		stroke: 'rgba(226,232,240,0.22)',
		'stroke-width': 1.2
	}));

	var sysBlue = leds['blue:power'] && leds['blue:power'].brightness > 0;
	var sysYellow = leds['yellow:power'] && leds['yellow:power'].brightness > 0;
	var netBlue = leds['blue:wan-online'] && leds['blue:wan-online'].brightness > 0;
	var netYellow = leds['yellow:wan'] && leds['yellow:wan'].brightness > 0;
	var lanGreen = leds['green:lan'] && leds['green:lan'].brightness > 0;
	var rfAiot = leds['ath10k-phy0'] && leds['ath10k-phy0'].brightness > 0;

	var frontLeds = [
		{
			label: 'SYSTEM',
			on: sysBlue || sysYellow,
			fill: sysBlue ? '#60a5fa' : (sysYellow ? '#facc15' : '#182234'),
			stroke: sysBlue ? '#bfdbfe' : (sysYellow ? '#fef08a' : '#334155'),
			ring: sysBlue ? 'rgba(96,165,250,0.5)' : (sysYellow ? 'rgba(250,204,21,0.5)' : '#1e293b'),
			glow: sysBlue ? 'url(#ax6k-glow-blue)' : (sysYellow ? 'url(#ax6k-glow-yellow)' : null),
			tip: 'blue:power=' + (sysBlue ? '1' : '0') + ', yellow:power=' + (sysYellow ? '1' : '0')
		},
		{
			label: 'INTERNET',
			on: netBlue || netYellow,
			fill: netBlue ? '#60a5fa' : (netYellow ? '#facc15' : '#182234'),
			stroke: netBlue ? '#bfdbfe' : (netYellow ? '#fef08a' : '#334155'),
			ring: netBlue ? 'rgba(96,165,250,0.5)' : (netYellow ? 'rgba(250,204,21,0.5)' : '#1e293b'),
			glow: netBlue ? 'url(#ax6k-glow-blue)' : (netYellow ? 'url(#ax6k-glow-yellow)' : null),
			tip: 'blue:wan-online=' + (netBlue ? '1' : '0') + ', yellow:wan=' + (netYellow ? '1' : '0')
		},
		{
			label: 'AIoT LED',
			on: !!aiotLedOn,
			fill: aiotLedOn ? '#34d399' : '#182234',
			stroke: aiotLedOn ? '#a7f3d0' : '#334155',
			ring: aiotLedOn ? 'rgba(52,211,153,0.5)' : '#1e293b',
			glow: aiotLedOn ? 'url(#ax6k-glow-green)' : null,
			tip: 'green:wlan=' + (aiotLedOn ? '1' : '0')
		},
		{
			label: 'LAN LED',
			on: !!lanGreen,
			fill: lanGreen ? '#34d399' : '#182234',
			stroke: lanGreen ? '#a7f3d0' : '#334155',
			ring: lanGreen ? 'rgba(52,211,153,0.5)' : '#1e293b',
			glow: lanGreen ? 'url(#ax6k-glow-green)' : null,
			tip: 'green:lan=' + (lanGreen ? '1' : '0')
		},
		{
			label: 'AIoT RF',
			on: !!rfAiot,
			fill: rfAiot ? '#22d3ee' : '#182234',
			stroke: rfAiot ? '#a5f3fc' : '#334155',
			ring: rfAiot ? 'rgba(34,211,238,0.5)' : '#1e293b',
			glow: rfAiot ? 'url(#ax6k-glow-cyan)' : null,
			tip: 'ath10k-phy0=' + (rfAiot ? '1' : '0')
		}
	];

	for (i = 0; i < frontLeds.length; i++) {
		var fl = frontLeds[i];
		var lx = 296 + i * 92;
		var ly = 390;
		var nodes = [
			S('title', {}, fl.label + ': ' + (fl.on ? _('ON') : _('OFF')) + ' (' + fl.tip + ')')
		];
		if (fl.on && fl.glow) {
			nodes.push(S('circle', { cx: lx, cy: ly, r: 17, fill: fl.glow }));
		}
		// Recessed LED bezel ring
		nodes.push(S('circle', {
			cx: lx, cy: ly, r: 6.4,
			fill: '#070b13',
			stroke: fl.ring,
			'stroke-width': 1
		}));
		// LED emitter lens
		nodes.push(S('circle', {
			cx: lx, cy: ly, r: 4.1,
			fill: fl.fill,
			stroke: fl.stroke,
			'stroke-width': 0.9
		}));
		nodes.push(S('text', {
			x: lx, y: 412,
			'text-anchor': 'middle',
			fill: fl.on ? '#f1f5f9' : '#475569',
			'font-size': 8.2,
			'font-weight': '700',
			'letter-spacing': '0.05em'
		}, fl.label));
		elements.push(S('g', {}, nodes));
	}

	// Signature Xiaomi AX6000 Champagne-Gold Front Accent Trim
	elements.push(S('rect', {
		x: 158, y: 425, width: 644, height: 3.2, rx: 1.6,
		fill: 'url(#ax6k-gold)'
	}));

	// Front Nose Branding Wordmark
	elements.push(S('text', {
		x: 480, y: 446,
		'text-anchor': 'middle',
		fill: '#94a3b8',
		'font-size': 10.5,
		'font-weight': '800',
		'letter-spacing': '0.24em'
	}, [
		'XIAOMI Mi ',
		S('tspan', { fill: '#e5c158' }, 'AIoT'),
		' ROUTER ',
		S('tspan', { fill: '#38bdf8' }, 'AX6000')
	]));

	elements.push(S('text', {
		x: 480, y: 484,
		'text-anchor': 'middle',
		fill: '#64748b',
		'font-size': 9.5,
		'letter-spacing': '0.14em'
	}, _('FRONT LED PANEL')));

	return S('svg', {
		viewBox: '0 -24 960 524',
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
