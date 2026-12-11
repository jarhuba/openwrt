'use strict';
'require view';
'require rpc';
'require poll';

var callStatus = rpc.declare({
	object: 'luci.wrt54gl',
	method: 'get_status',
	expect: {}
});

var callSetLed = rpc.declare({
	object: 'luci.wrt54gl',
	method: 'set_led',
	params: [ 'name', 'state' ]
});

function fmtUptime(s) {
	var d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60);
	return (d ? d + 'd ' : '') + h + 'h ' + m + 'm';
}

function fmtKB(kb) {
	return kb >= 1024 ? (kb / 1024).toFixed(2) + ' MiB' : Math.round(kb) + ' KiB';
}

function bar(pct, color) {
	pct = Math.max(0, Math.min(100, Math.round(pct)));
	return E('div', { style: 'background:#e5e7eb;border-radius:4px;height:10px;width:100%;overflow:hidden;margin-top:4px' },
		E('div', { style: 'height:100%;width:' + pct + '%;background:' + (color || '#2563eb') }));
}

function buildSvg(st) {
	var leds = st.leds || {};
	var on = function(k) { return leds[k] && leds[k].brightness > 0; };
	var pMap = {};
	(st.ports || []).forEach(function(p) { pMap[p.port] = p; });
	var wifiUp = (st.wifi || []).length > 0;
	var sesColor = on('bcm47xx:orange:wps') ? '#f59e0b' : (on('bcm47xx:white:wps') ? '#f8fafc' : '#334155');
	var sesGlow = (on('bcm47xx:orange:wps') || on('bcm47xx:white:wps')) ? '0.95' : '0.35';
	var portLed = function(idx, x, lbl) {
		var u = pMap[idx] && pMap[idx].up;
		return '<circle cx="' + x + '" cy="134" r="4.5" fill="' + (u ? '#22c55e' : '#334155') + '"/>' +
			'<text x="' + x + '" y="149" text-anchor="middle" font-size="8" fill="#94a3b8">' + lbl + '</text>';
	};
	return '<svg viewBox="0 0 420 175" style="max-width:520px;width:100%;height:auto;display:block;margin:0 auto">' +
		'<rect x="64" y="8" width="12" height="66" rx="5" fill="#1e2430"/>' +
		'<rect x="344" y="8" width="12" height="66" rx="5" fill="#1e2430"/>' +
		'<rect x="59" y="66" width="22" height="12" rx="3" fill="#0f172a"/>' +
		'<rect x="339" y="66" width="22" height="12" rx="3" fill="#0f172a"/>' +
		'<path d="M36 74 L384 74 Q396 74 396 86 L396 112 L24 112 L24 86 Q24 74 36 74 Z" fill="#1d4ed8"/>' +
		'<text x="52" y="99" font-size="13" font-weight="700" font-family="sans-serif" fill="#e2e8f0">LINKSYS</text>' +
		'<text x="368" y="99" text-anchor="end" font-size="11" font-family="sans-serif" fill="#bfdbfe">WRT54GL</text>' +
		'<rect x="20" y="112" width="380" height="52" rx="8" fill="#111827"/>' +
		'<rect x="34" y="120" width="352" height="36" rx="5" fill="#0b0f19" stroke="#1f2937"/>' +
		'<circle cx="58" cy="134" r="4.5" fill="' + (on('bcm47xx:green:power') ? '#22c55e' : '#334155') + '"/>' +
		'<text x="58" y="149" text-anchor="middle" font-size="8" fill="#94a3b8">PWR</text>' +
		'<circle cx="92" cy="134" r="4.5" fill="' + (on('bcm47xx:green:dmz') ? '#22c55e' : '#334155') + '"/>' +
		'<text x="92" y="149" text-anchor="middle" font-size="8" fill="#94a3b8">DMZ</text>' +
		'<circle cx="128" cy="134" r="4.5" fill="' + ((on('bcm47xx:green:wlan') || wifiUp) ? '#22c55e' : '#334155') + '"/>' +
		'<text x="128" y="149" text-anchor="middle" font-size="8" fill="#94a3b8">WLAN</text>' +
		portLed(3, 174, '1') + portLed(2, 202, '2') + portLed(1, 230, '3') + portLed(0, 258, '4') + portLed(4, 294, 'WAN') +
		'<circle cx="348" cy="137" r="12" fill="' + sesColor + '" fill-opacity="' + sesGlow + '" stroke="#475569" stroke-width="1.5"/>' +
		'<text x="348" y="140" text-anchor="middle" font-size="7.5" font-weight="700" fill="#0f172a">SES</text>' +
		'</svg>';
}

return view.extend({
	load: function() { return callStatus(); },

	renderBody: function(st) {
		var m = st.mem || {}, z = m.zram, ov = st.overlay;
		var used = Math.max(0, (m.total || 0) - (m.avail || m.free || 0));
		var ramPct = m.total ? (used * 100 / m.total) : 0;
		var swapPct = m.swap_total ? (m.swap_used * 100 / m.swap_total) : 0;
		var ovUsed = ov ? (ov.total_kb - ov.free_kb) : 0;
		var ovPct = (ov && ov.total_kb) ? (ovUsed * 100 / ov.total_kb) : 0;
		var ratio = (z && z.compr > 0) ? (z.orig / z.compr).toFixed(2) + 'x' : '-';

		var svgWrap = E('div', { style: 'padding:8px 0 12px' });
		svgWrap.innerHTML = buildSvg(st);

		var ledBtns = [];
		Object.keys(st.leds || {}).forEach(function(k) {
			var isOn = st.leds[k].brightness > 0;
			ledBtns.push(E('button', {
				'class': 'btn ' + (isOn ? 'cbi-button-positive' : 'cbi-button-neutral'),
				style: 'margin:0 6px 6px 0',
				click: function() {
					callSetLed(k, isOn ? 'off' : 'on').then(function() { location.reload(); });
				}
			}, k.replace('bcm47xx:', '') + ': ' + (isOn ? 'ON' : 'OFF')));
		});
		ledBtns.push(E('button', {
			'class': 'btn cbi-button-reset',
			style: 'margin:0 6px 6px 0',
			click: function() { callSetLed('all_off', 'off').then(function() { location.reload(); }); }
		}, 'Tryb nocny (LED OFF)'));
		ledBtns.push(E('button', {
			'class': 'btn cbi-button-action',
			style: 'margin:0 6px 6px 0',
			click: function() { callSetLed('all_default', 'on').then(function() { location.reload(); }); }
		}, 'Domyślne LED'));

		var portRows = (st.ports || []).map(function(p) {
			var name = p.port === 4 ? 'WAN (Port 4)' : 'LAN ' + (4 - p.port) + ' (Port ' + p.port + ')';
			return E('tr', { 'class': 'tr' }, [
				E('td', { 'class': 'td' }, name),
				E('td', { 'class': 'td' }, p.up ? ('UP (' + p.speed + 'M ' + p.duplex + ')') : 'DOWN')
			]);
		});

		var wifiRows = (st.wifi || []).map(function(w) {
			return E('tr', { 'class': 'tr' }, [
				E('td', { 'class': 'td' }, w.ifname + ' — ' + (w.ssid || '(brak SSID)')),
				E('td', { 'class': 'td' }, 'Ch ' + w.channel + ' (' + w.freq + ' MHz), ' +
					(w.txpower != null ? w.txpower + ' dBm, ' : '') + 'Klientów: ' + w.clients)
			]);
		});

		return E('div', {}, [
			E('div', { 'class': 'cbi-section' }, [
				svgWrap,
				E('table', { 'class': 'table' }, [
					E('tr', { 'class': 'tr' }, [ E('td', { 'class': 'td left', width: '33%' }, 'Model / CPU'), E('td', { 'class': 'td left' }, (st.model || 'Linksys WRT54GL') + ' — BCM5352E @ 200 MHz (BMIPS3300)') ]),
					E('tr', { 'class': 'tr' }, [ E('td', { 'class': 'td left' }, 'Kernel / Uptime'), E('td', { 'class': 'td left' }, 'Linux ' + st.kernel + ' | Uptime: ' + fmtUptime(st.uptime || 0) + ' | Load: ' + (st.load || []).join(', ')) ]),
					E('tr', { 'class': 'tr' }, [ E('td', { 'class': 'td left' }, 'RAM (16 MiB)'), E('td', { 'class': 'td left' }, [ fmtKB(used) + ' / ' + fmtKB(m.total || 0) + ' (dostępne: ' + fmtKB(m.avail || m.free || 0) + ')', bar(ramPct, ramPct > 85 ? '#dc2626' : '#2563eb') ]) ]),
					E('tr', { 'class': 'tr' }, [ E('td', { 'class': 'td left' }, 'ZRAM Swap (LZO-RLE)'), E('td', { 'class': 'td left' }, [ m.swap_total ? (fmtKB(m.swap_used) + ' / ' + fmtKB(m.swap_total) + ' (kompresja: ' + ratio + ')') : 'wyłączony', bar(swapPct, '#0ea5e9') ]) ]),
					E('tr', { 'class': 'tr' }, [ E('td', { 'class': 'td left' }, 'Flash /overlay (JFFS2)'), E('td', { 'class': 'td left' }, [ ov ? (fmtKB(ovUsed) + ' / ' + fmtKB(ov.total_kb) + ' (wolne: ' + fmtKB(ov.free_kb) + ')') : 'tylko do odczytu / tmpfs', bar(ovPct, '#16a34a') ]) ])
				])
			]),
			E('div', { 'class': 'cbi-section' }, [
				E('h3', {}, 'Switch BCM5325E (5× 100M) i Wi-Fi 802.11b/g (b43)'),
				E('table', { 'class': 'table' }, portRows.concat(wifiRows.length ? wifiRows : [ E('tr', { 'class': 'tr' }, [ E('td', { 'class': 'td' }, 'Wi-Fi'), E('td', { 'class': 'td' }, 'brak aktywnego interfejsu') ]) ]))
			]),
			E('div', { 'class': 'cbi-section' }, [
				E('h3', {}, 'Sterowanie diodami LED (Power / DMZ / WLAN / Cisco SES)'),
				E('div', { style: 'padding:6px 0' }, ledBtns)
			])
		]);
	},

	render: function(st) {
		var container = E('div', { id: 'wrt54gl-panel' }, this.renderBody(st));
		var self = this;
		poll.add(function() {
			return callStatus().then(function(next) {
				container.innerHTML = '';
				container.appendChild(self.renderBody(next));
			});
		}, 15);
		return E('div', { 'class': 'cbi-map' }, [
			E('h2', {}, 'Linksys WRT54GL — Panel Sprzętowy'),
			container
		]);
	},

	handleSaveApply: null,
	handleSave: null,
	handleReset: null
});
