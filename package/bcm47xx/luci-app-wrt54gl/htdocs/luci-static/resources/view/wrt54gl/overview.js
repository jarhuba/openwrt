'use strict';
'require view';
'require rpc';
'require poll';
'require ui';

var callStatus = rpc.declare({
	object: 'luci.wrt54gl',
	method: 'get_status',
	expect: {}
});

var callToggleWifi = rpc.declare({
	object: 'luci.wrt54gl',
	method: 'toggle_wifi',
	params: [ 'enable' ]
});

var callReboot = rpc.declare({
	object: 'luci.wrt54gl',
	method: 'reboot'
});

var callSetClkfreq = rpc.declare({
	object: 'luci.wrt54gl',
	method: 'set_clkfreq',
	params: [ 'mhz', 'reboot' ]
});

var callSaveConfig = rpc.declare({
	object: 'luci.wrt54gl',
	method: 'save_config',
	expect: {}
});

var callSetAntenna = rpc.declare({
	object: 'luci.wrt54gl',
	method: 'set_antenna',
	params: [ 'mode' ]
});

function getOcSteps() {
	return [
		{ mhz: 200, tag: _('Stock (default)'), desc: _('100 MHz SDRAM — factory clock') },
		{ mhz: 216, tag: _('+8% (safe)'), desc: _('108 MHz SDRAM — stable without heatsink') },
		{ mhz: 225, tag: _('+12.5% (mild OC)'), desc: _('112.5 MHz SDRAM — usually stable without heatsink') },
		{ mhz: 238, tag: _('+19% (high OC)'), desc: _('119 MHz SDRAM — warmer operation, test carefully') },
		{ mhz: 250, tag: _('+25% (CFE max)'), desc: _('125 MHz SDRAM — heatsink recommended on BCM5352E') }
	];
}

function fmtUptime(s) {
	var d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60);
	return (d ? d + 'd ' : '') + h + 'h ' + m + 'm';
}

function fmtKB(kb) {
	return kb >= 1024 ? (kb / 1024).toFixed(2) + ' MiB' : Math.round(kb) + ' KiB';
}

function bar(pct, color) {
	pct = Math.max(0, Math.min(100, Math.round(pct)));
	return E('div', { style: 'background:var(--progress-bg,#e5e7eb);border-radius:999px;height:8px;width:100%;overflow:hidden;margin-top:5px' },
		E('div', { style: 'height:100%;width:' + pct + '%;background:' + (color || '#2563eb') + ';transition:width .3s' }));
}

function escXml(s) {
	return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function svgDefs() {
	return '<defs>' +
		'<linearGradient id="wrt-ant" x1="0" y1="0" x2="1" y2="0">' +
			'<stop offset="0%" stop-color="#141821"/><stop offset="32%" stop-color="#353d4e"/>' +
			'<stop offset="68%" stop-color="#191e28"/><stop offset="100%" stop-color="#0b0e14"/>' +
		'</linearGradient>' +
		'<linearGradient id="wrt-blue" x1="0" y1="0" x2="0" y2="1">' +
			'<stop offset="0%" stop-color="#3362cc"/><stop offset="45%" stop-color="#2249a8"/>' +
			'<stop offset="100%" stop-color="#152e6e"/>' +
		'</linearGradient>' +
		'<linearGradient id="wrt-blue-foot" x1="0" y1="0" x2="0" y2="1">' +
			'<stop offset="0%" stop-color="#2854ba"/><stop offset="100%" stop-color="#102559"/>' +
		'</linearGradient>' +
		'<linearGradient id="wrt-top" x1="0" y1="0" x2="0" y2="1">' +
			'<stop offset="0%" stop-color="#2a3140"/><stop offset="100%" stop-color="#141923"/>' +
		'</linearGradient>' +
		'<linearGradient id="wrt-face" x1="0" y1="0" x2="0" y2="1">' +
			'<stop offset="0%" stop-color="#141923"/><stop offset="22%" stop-color="#0b0f17"/>' +
			'<stop offset="100%" stop-color="#111621"/>' +
		'</linearGradient>' +
		'<linearGradient id="wrt-brass" x1="0" y1="0" x2="1" y2="0">' +
			'<stop offset="0%" stop-color="#926b1e"/><stop offset="45%" stop-color="#e7c36a"/><stop offset="100%" stop-color="#7c5916"/>' +
		'</linearGradient>' +
		'<radialGradient id="wrt-ses-on" cx="50%" cy="45%" r="55%">' +
			'<stop offset="0%" stop-color="#ffffff"/><stop offset="65%" stop-color="#dbeafe"/><stop offset="100%" stop-color="#93c5fd"/>' +
		'</radialGradient>' +
		'<radialGradient id="wrt-ses-busy" cx="50%" cy="45%" r="55%">' +
			'<stop offset="0%" stop-color="#fef3c7"/><stop offset="65%" stop-color="#f59e0b"/><stop offset="100%" stop-color="#b45309"/>' +
		'</radialGradient>' +
		'<radialGradient id="wrt-ses-off" cx="50%" cy="40%" r="60%">' +
			'<stop offset="0%" stop-color="#334155"/><stop offset="100%" stop-color="#161e2e"/>' +
		'</radialGradient>' +
		'<filter id="wrt-glow-g" x="-80%" y="-80%" width="260%" height="260%">' +
			'<feGaussianBlur stdDeviation="3.2" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>' +
		'</filter>' +
		'<filter id="wrt-glow-w" x="-50%" y="-50%" width="200%" height="200%">' +
			'<feGaussianBlur stdDeviation="4.5" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>' +
		'</filter>' +
		'<filter id="wrt-shadow" x="-10%" y="-10%" width="120%" height="140%">' +
			'<feDropShadow dx="0" dy="8" stdDeviation="7" flood-color="#020617" flood-opacity="0.42"/>' +
		'</filter>' +
	'</defs>' +
	'<style>' +
		'.wrt-btn{cursor:pointer;transition:opacity .15s,filter .15s}' +
		'.wrt-btn:hover{filter:brightness(1.22)}' +
		'@keyframes wrtPulse{0%,100%{opacity:1}50%{opacity:.45}}' +
		'.wrt-pulse{animation:wrtPulse 1s ease-in-out infinite}' +
		'@keyframes wrtWave{0%{opacity:.15}50%{opacity:.75}100%{opacity:.15}}' +
		'.wrt-wave{animation:wrtWave 2.2s ease-in-out infinite}' +
	'</style>';
}

function buildAntennas(wifiOn, rear, antMode) {
	var mode = (antMode === 1 || antMode === 2) ? antMode : 3;
	var leftId = rear ? 2 : 1;
	var rightId = rear ? 1 : 2;
	var leftOn = (mode & leftId) !== 0;
	var rightOn = (mode & rightId) !== 0;
	var lWaves = (wifiOn && leftOn)
		? '<g class="wrt-wave" fill="none" stroke="#60a5fa" stroke-width="2" stroke-linecap="round">' +
			'<path d="M68 28 Q58 38 68 48"/><path d="M60 22 Q46 38 60 54"/></g>'
		: '';
	var rWaves = (wifiOn && rightOn)
		? '<g class="wrt-wave" fill="none" stroke="#60a5fa" stroke-width="2" stroke-linecap="round">' +
			'<path d="M572 28 Q582 38 572 48"/><path d="M580 22 Q594 38 580 54"/></g>'
		: '';
	var lCollar = rear ? '<rect x="77" y="120" width="24" height="10" rx="2" fill="url(#wrt-brass)"/>' : '';
	var rCollar = rear ? '<rect x="539" y="120" width="24" height="10" rx="2" fill="url(#wrt-brass)"/>' : '';
	return '<g class="wrt-btn" data-act="open-ant">' +
		'<title>' + escXml(_('RP-TNC 2.4 GHz antennas (b43) — click to switch antenna')) + '</title>' +
		lWaves +
		'<g opacity="' + (leftOn ? '1' : '0.35') + '">' +
			'<path d="M84 12 C84 7 94 7 94 12 L96 96 L82 96 Z" fill="url(#wrt-ant)"/>' +
			'<rect x="80" y="95" width="18" height="10" rx="3" fill="' + (leftOn ? '#1d4ed8' : '#1e2432') + '" stroke="#0b0e14"/>' +
			'<text x="89" y="102.5" text-anchor="middle" font-size="7.5" font-weight="800" font-family="system-ui,sans-serif" fill="' + (leftOn ? '#ffffff' : '#94a3b8') + '">' + leftId + '</text>' +
			'<rect x="78" y="105" width="22" height="18" rx="3" fill="url(#wrt-ant)"/>' +
			lCollar +
		'</g>' +
		rWaves +
		'<g opacity="' + (rightOn ? '1' : '0.35') + '">' +
			'<path d="M546 12 C546 7 556 7 556 12 L558 96 L544 96 Z" fill="url(#wrt-ant)"/>' +
			'<rect x="542" y="95" width="18" height="10" rx="3" fill="' + (rightOn ? '#1d4ed8' : '#1e2432') + '" stroke="#0b0e14"/>' +
			'<text x="551" y="102.5" text-anchor="middle" font-size="7.5" font-weight="800" font-family="system-ui,sans-serif" fill="' + (rightOn ? '#ffffff' : '#94a3b8') + '">' + rightId + '</text>' +
			'<rect x="540" y="105" width="22" height="18" rx="3" fill="url(#wrt-ant)"/>' +
			rCollar +
		'</g>' +
	'</g>';
}

function buildChassisBase() {
	return '<ellipse cx="320" cy="245" rx="276" ry="11" fill="#020617" opacity="0.24"/>' +
		'<g filter="url(#wrt-shadow)">' +
		'<path d="M98 112 L542 112 L572 132 L68 132 Z" fill="url(#wrt-top)" stroke="#334155" stroke-width="0.8"/>' +
		'<path d="M126 118 L210 118 M230 118 L410 118 M430 118 L514 118" stroke="#0b0f17" stroke-width="2" stroke-linecap="round"/>' +
		'<path d="M62 130 L578 130 Q594 130 596 146 L604 224 Q605 236 590 236 L538 236 Q526 236 522 224 L518 214 L122 214 L118 224 Q114 236 102 236 L50 236 Q35 236 36 224 L44 146 Q46 130 62 130 Z" fill="url(#wrt-blue)"/>' +
		'<path d="M62 131 L578 131" stroke="#60a5fa" stroke-opacity="0.45" stroke-width="1.4"/>' +
		'<path d="M44 156 L82 156 L78 235 L49 235 Q36 235 37 224 Z" fill="url(#wrt-blue-foot)" opacity="0.55"/>' +
		'<path d="M596 156 L558 156 L562 235 L591 235 Q604 235 603 224 Z" fill="url(#wrt-blue-foot)" opacity="0.55"/>' +
		'<rect x="52" y="235" width="44" height="5" rx="2.5" fill="#0f172a"/>' +
		'<rect x="544" y="235" width="44" height="5" rx="2.5" fill="#0f172a"/>' +
		'</g>';
}

function buildFrontSvg(st, wifiBusy) {
	var leds = st.leds || {};
	var on = function(k) { return leds[k] && leds[k].brightness > 0; };
	var pMap = {};
	(st.ports || []).forEach(function(p) { pMap[p.port] = p; });
	var wifiUp = (st.wifi || []).length > 0;
	var wifiWantOn = !st.wifi_disabled;
	var wifiActive = wifiUp || (on('bcm47xx:green:wlan') && wifiWantOn);
	var transitioning = wifiBusy || (wifiWantOn !== wifiUp);

	var sesFill = transitioning ? 'url(#wrt-ses-busy)' : (wifiActive ? 'url(#wrt-ses-on)' : 'url(#wrt-ses-off)');
	var sesStroke = transitioning ? '#fbbf24' : (wifiActive ? '#93c5fd' : '#475569');
	var sesBarColor = transitioning ? '#78350f' : (wifiActive ? '#1d4ed8' : '#94a3b8');
	var sesFilter = (wifiActive || transitioning) ? ' filter="url(#wrt-glow-w)"' : '';
	var sesTitle = transitioning
		? _('Switching Wi-Fi...')
		: (wifiActive ? _('Cisco Systems (SES) button — Wi-Fi ON (click to turn off)') : _('Cisco Systems (SES) button — Wi-Fi OFF (click to turn on)'));

	var ciscoBars = [4, 7, 12, 7, 5, 7, 12, 7, 4].map(function(h, i) {
		var bx = 119 + i * 4.5;
		return '<rect x="' + bx + '" y="' + (186 - h) + '" width="2.2" height="' + h + '" rx="1" fill="' + sesBarColor + '"/>';
	}).join('');

	var led = function(x, isOn, lbl, title, act, amber) {
		var fill = amber ? '#f59e0b' : (isOn ? '#22c55e' : '#1e293b');
		var glow = (isOn || amber) ? ' filter="url(#wrt-glow-g)"' : '';
		var cls = act ? ' class="wrt-btn' + (amber ? ' wrt-pulse' : '') + '" data-act="' + act + '"' : (amber ? ' class="wrt-pulse"' : '');
		return '<g' + cls + '>' +
			'<title>' + escXml(title) + '</title>' +
			'<rect x="' + (x - 16) + '" y="164" width="32" height="44" fill="transparent"/>' +
			'<rect x="' + (x - 6) + '" y="177" width="12" height="5.5" rx="2.5" fill="' + fill + '" stroke="#0f172a" stroke-width="0.6"' + glow + '/>' +
			'<text x="' + x + '" y="199" text-anchor="middle" font-size="8.2" font-weight="600" font-family="system-ui,sans-serif" fill="' + (isOn ? '#e2e8f0' : '#64748b') + '">' + lbl + '</text>' +
		'</g>';
	};

	var pLed = function(portIdx, x, lbl, name) {
		var p = pMap[portIdx];
		var up = !!(p && p.up);
		var tip = name + ': ' + (up ? ('LINK UP — ' + p.speed + 'M ' + p.duplex + '-duplex (' + _('click → Switch') + ')') : (_('no link') + ' (' + _('click → Switch') + ')'));
		return led(x, up, lbl, tip, 'open-switch', false);
	};

	var wifiInfo = (st.wifi && st.wifi[0])
		? ('WLAN: ' + (st.wifi[0].ssid || 'AP') + ' (ch ' + st.wifi[0].channel + ', ' + _('clients') + ': ' + st.wifi[0].clients + ') — ' + _('click to turn off'))
		: _('WLAN: disabled — click to turn Wi-Fi on');

	var cpu = st.cpu || {};
	var actMhz = cpu.actual_mhz || 200;
	var cfgMhz = cpu.clkfreq || actMhz;
	var ocPending = (cfgMhz !== actMhz);
	var clkStroke = actMhz >= 238 ? '#f59e0b' : (actMhz > 200 ? '#10b981' : '#38bdf8');
	var clkTextColor = actMhz >= 238 ? '#fcd34d' : (actMhz > 200 ? '#6ee7b7' : '#7dd3fc');
	var clkLabel = '⚡ ' + actMhz + ' MHz' + (ocPending ? (' → ' + cfgMhz + '*') : '');
	if (st.temps && st.temps.length)
		clkLabel += ' · ' + Math.round(st.temps[0].c) + '°C';
	var clkW = Math.max(96, clkLabel.length * 6.4 + 20);
	var clkTitle = _('BCM5352E CPU clock') + ': ' + actMhz + ' MHz (' + (cpu.bogomips ? cpu.bogomips.toFixed(1) + ' BogoMIPS, ' : '') + 'NVRAM clkfreq=' + cfgMhz + ') — ' + _('click to change frequency');
	var clkBadge = '<g class="wrt-btn" data-act="open-oc">' +
		'<title>' + escXml(clkTitle) + '</title>' +
		'<rect x="' + (320 - clkW / 2) + '" y="135" width="' + clkW + '" height="18" rx="9" fill="#0b1222" fill-opacity="0.82" stroke="' + clkStroke + '" stroke-width="1"/>' +
		'<text x="320" y="147" text-anchor="middle" font-size="9.2" font-weight="700" font-family="system-ui,sans-serif" fill="' + clkTextColor + '">' + escXml(clkLabel) + '</text>' +
	'</g>';

	var antMode = (st.antenna && (st.antenna.tx || st.antenna.cfg)) || 3;

	return '<svg viewBox="0 0 640 258" style="max-width:600px;width:100%;height:auto;display:block;margin:0 auto;user-select:none">' +
		buildAntennas(wifiActive, false, antMode) +
		buildChassisBase() +
		'<text x="92" y="149" font-size="15" font-weight="800" letter-spacing="0.8" font-family="system-ui,sans-serif" fill="#f8fafc">LINKSYS<tspan font-size="8" baseline-shift="super">®</tspan></text>' +
		'<text x="548" y="146" text-anchor="end" font-size="11.5" font-weight="700" letter-spacing="0.4" font-family="system-ui,sans-serif" fill="#dbeafe">WRT54GL</text>' +
		'<text x="548" y="155" text-anchor="end" font-size="7.2" font-family="system-ui,sans-serif" fill="#93c5fd">Wireless-G Broadband Router</text>' +
		clkBadge +
		'<rect x="86" y="158" width="468" height="58" rx="9" fill="url(#wrt-face)" stroke="#334155" stroke-width="1"/>' +
		'<rect x="90" y="162" width="460" height="50" rx="6" fill="none" stroke="#1e293b" stroke-width="0.8"/>' +
		'<g class="wrt-btn' + (transitioning ? ' wrt-pulse' : '') + '" data-act="toggle-wifi">' +
			'<title>' + escXml(sesTitle) + '</title>' +
			'<rect x="102" y="167" width="72" height="40" rx="14" fill="#060910" stroke="#334155" stroke-width="1"/>' +
			'<rect x="107" y="171" width="62" height="32" rx="11" fill="' + sesFill + '" stroke="' + sesStroke + '" stroke-width="1.4"' + sesFilter + '/>' +
			ciscoBars +
			'<text x="138" y="198" text-anchor="middle" font-size="6.4" font-weight="800" letter-spacing="0.7" font-family="system-ui,sans-serif" fill="' + sesBarColor + '">' +
				(transitioning ? 'WAIT...' : (wifiActive ? 'WIFI ON' : 'WIFI OFF')) +
			'</text>' +
		'</g>' +
		'<line x1="186" y1="168" x2="186" y2="206" stroke="#1e293b" stroke-width="1"/>' +
		led(212, on('bcm47xx:green:power') || true, 'POWER', _('Power: OK (BCM5352E)'), null, false) +
		led(252, on('bcm47xx:green:dmz'), 'DMZ', 'DMZ LED', null, false) +
		led(294, wifiActive, 'WLAN', wifiInfo, 'toggle-wifi', transitioning) +
		pLed(3, 344, '1', 'LAN 1 (Port 3)') +
		pLed(2, 382, '2', 'LAN 2 (Port 2)') +
		pLed(1, 420, '3', 'LAN 3 (Port 1)') +
		pLed(0, 458, '4', 'LAN 4 (Port 0)') +
		pLed(4, 512, 'INTERNET', 'Internet / WAN (Port 4)') +
	'</svg>';
}

function buildBackSvg(st) {
	var pMap = {};
	(st.ports || []).forEach(function(p) { pMap[p.port] = p; });
	var wifiUp = (st.wifi || []).length > 0;

	var rj45 = function(portIdx, x, lbl, accent) {
		var p = pMap[portIdx];
		var up = !!(p && p.up);
		var tip = lbl + ': ' + (up ? ('LINK UP — ' + p.speed + 'M ' + p.duplex + '-duplex (' + _('click → Switch') + ')') : (_('unplugged') + ' (' + _('click → Switch') + ')'));
		var pins = '';
		for (var i = 0; i < 6; i++)
			pins += '<line x1="' + (x + 11 + i * 3.5) + '" y1="176" x2="' + (x + 11 + i * 3.5) + '" y2="181" stroke="#d97706" stroke-width="1.2"/>';
		var plug = up
			? '<rect x="' + (x + 6) + '" y="176" width="28" height="24" rx="3" fill="#2563eb" stroke="#93c5fd" stroke-width="1"/>' +
			  '<rect x="' + (x + 13) + '" y="198" width="14" height="10" rx="2" fill="#1e293b"/>' +
			  '<text x="' + (x + 20) + '" y="191" text-anchor="middle" font-size="7.5" font-weight="800" font-family="system-ui,sans-serif" fill="#ffffff">' + p.speed + 'M</text>'
			: pins;
		return '<g class="wrt-btn" data-act="open-switch">' +
			'<title>' + escXml(tip) + '</title>' +
			'<text x="' + (x + 20) + '" y="167" text-anchor="middle" font-size="8" font-weight="700" font-family="system-ui,sans-serif" fill="' + (up ? '#e2e8f0' : '#94a3b8') + '">' + lbl + '</text>' +
			'<rect x="' + x + '" y="171" width="40" height="34" rx="4" fill="#060910" stroke="' + (up ? '#22c55e' : accent) + '" stroke-width="1.3"/>' +
			'<path d="M' + (x + 6) + ' 175 L' + (x + 34) + ' 175 L' + (x + 34) + ' 197 L' + (x + 26) + ' 197 L' + (x + 26) + ' 201 L' + (x + 14) + ' 201 L' + (x + 14) + ' 197 L' + (x + 6) + ' 197 Z" fill="#111827"/>' +
			plug +
			'<circle cx="' + (x + 33) + '" cy="176" r="2.6" fill="' + (up ? '#22c55e' : '#1e293b') + '"' + (up ? ' filter="url(#wrt-glow-g)"' : '') + '/>' +
		'</g>';
	};

	var antMode = (st.antenna && (st.antenna.tx || st.antenna.cfg)) || 3;

	return '<svg viewBox="0 0 640 258" style="max-width:600px;width:100%;height:auto;display:block;margin:0 auto;user-select:none">' +
		buildAntennas(wifiUp, true, antMode) +
		buildChassisBase() +
		'<text x="92" y="148" font-size="11" font-weight="700" letter-spacing="0.5" font-family="system-ui,sans-serif" fill="#dbeafe">' + escXml(_('REAR PANEL — WRT54GL v1.1')) + '</text>' +
		'<text x="548" y="148" text-anchor="end" font-size="9" font-family="system-ui,sans-serif" fill="#93c5fd">BCM5325E 5× 100M Switch</text>' +
		'<rect x="86" y="154" width="468" height="62" rx="9" fill="url(#wrt-face)" stroke="#334155" stroke-width="1"/>' +
		'<g class="wrt-btn" data-act="reboot">' +
			'<title>' + escXml(_('RESET button — click to safely reboot the router (Soft Reboot)')) + '</title>' +
			'<text x="124" y="168" text-anchor="middle" font-size="8" font-weight="700" font-family="system-ui,sans-serif" fill="#fca5a5">RESET</text>' +
			'<circle cx="124" cy="188" r="13" fill="#090d16" stroke="#475569" stroke-width="1.2"/>' +
			'<circle cx="124" cy="188" r="7" fill="#dc2626" stroke="#fca5a5" stroke-width="1"/>' +
			'<text x="124" y="210" text-anchor="middle" font-size="7" font-family="system-ui,sans-serif" fill="#94a3b8">' + escXml(_('Reboot')) + '</text>' +
		'</g>' +
		rj45(4, 166, 'INTERNET', '#60a5fa') +
		'<rect x="234" y="157" width="204" height="55" rx="6" fill="none" stroke="#2563eb" stroke-width="1.2" stroke-opacity="0.75"/>' +
		rj45(3, 242, 'LAN 1', '#3b82f6') +
		rj45(2, 290, 'LAN 2', '#3b82f6') +
		rj45(1, 338, 'LAN 3', '#3b82f6') +
		rj45(0, 386, 'LAN 4', '#3b82f6') +
		'<g>' +
			'<title>' + escXml(_('12V DC Power Input (1A)')) + '</title>' +
			'<text x="498" y="168" text-anchor="middle" font-size="8" font-weight="700" font-family="system-ui,sans-serif" fill="#cbd5e1">12V DC</text>' +
			'<circle cx="498" cy="188" r="13" fill="#05070c" stroke="#64748b" stroke-width="1.5"/>' +
			'<circle cx="498" cy="188" r="8" fill="#1e293b"/>' +
			'<circle cx="498" cy="188" r="2.8" fill="#cbd5e1"/>' +
			'<circle cx="520" cy="188" r="3" fill="#22c55e" filter="url(#wrt-glow-g)"/>' +
		'</g>' +
	'</svg>';
}

return view.extend({
	wifiBusy: false,
	antBusy: false,
	lastStatus: null,

	load: function() { return callStatus(); },

	triggerWifiToggle: function(st) {
		var self = this;
		if (this.wifiBusy) return;
		var nextEnable = !!st.wifi_disabled;
		this.wifiBusy = true;
		this.redraw(st);
		callToggleWifi(nextEnable).then(function() {
			var ticks = 0;
			var fastPoll = function() {
				ticks++;
				callStatus().then(function(next) {
					var done = nextEnable
						? ((next.wifi || []).length > 0 && next.wifi[0].channel > 0)
						: ((next.wifi || []).length === 0 && next.wifi_disabled);
					if (done || ticks >= 10) {
						self.wifiBusy = false;
						self.redraw(next);
					} else {
						self.redraw(next);
						setTimeout(fastPoll, 3000);
					}
				}).catch(function() {
					self.wifiBusy = false;
				});
			};
			setTimeout(fastPoll, 3000);
		}).catch(function(e) {
			self.wifiBusy = false;
			ui.addNotification(null, E('p', {}, _('Failed to toggle Wi-Fi: ') + (e.message || e)));
			self.redraw(st);
		});
	},

	confirmReboot: function() {
		ui.showModal(_('Reboot Linksys WRT54GL'), [
			E('p', {}, _('Are you sure you want to safely reboot the router (Soft Reboot)? Connection will resume in about 45 seconds.')),
			E('div', { 'class': 'right', style: 'margin-top:14px;display:flex;gap:8px;justify-content:flex-end' }, [
				E('button', { 'class': 'btn cbi-button-neutral', click: ui.hideModal }, _('Cancel')),
				E('button', {
					'class': 'btn cbi-button-negative',
					click: function() {
						ui.hideModal();
						ui.addNotification(null, E('p', {}, _('Sending reboot command to WRT54GL...')), 'info');
						callReboot();
					}
				}, _('Reboot now'))
			])
		]);
	},

	openOverclockModal: function(st) {
		var self = this;
		var cpu = (st && st.cpu) || {};
		var actMhz = cpu.actual_mhz || 200;
		var selected = cpu.clkfreq || actMhz;
		var stepEls = [];

		var updateSelection = function(mhz) {
			selected = mhz;
			stepEls.forEach(function(item) {
				var active = (item.mhz === selected);
				item.el.style.borderColor = active ? '#2563eb' : 'var(--border-color,#cbd5e1)';
				item.el.style.background = active ? 'rgba(37,99,235,0.12)' : 'transparent';
			});
		};

		var list = E('div', { style: 'display:flex;flex-direction:column;gap:6px;margin:10px 0' }, getOcSteps().map(function(s) {
			var row = E('div', {
				style: 'display:flex;justify-content:space-between;align-items:center;padding:8px 10px;border-radius:8px;border:1.5px solid var(--border-color,#cbd5e1);cursor:pointer',
				click: function() { updateSelection(s.mhz); }
			}, [
				E('div', {}, [
					E('strong', { style: 'font-size:14px' }, s.mhz + ' MHz'),
					E('span', { style: 'margin-left:8px;font-size:12px;opacity:.85' }, s.tag),
					E('div', { style: 'font-size:11px;opacity:.7;margin-top:2px' }, s.desc)
				]),
				E('span', { style: 'font-size:11px;font-weight:700;opacity:.8' },
					s.mhz === actMhz ? _('ACTIVE') : '')
			]);
			stepEls.push({ mhz: s.mhz, el: row });
			return row;
		}));
		updateSelection(selected);

		var apply = function(doReboot) {
			ui.hideModal();
			callSetClkfreq(selected, doReboot).then(function(res) {
				if (res && res.ok) {
					ui.addNotification(null, E('p', {},
						doReboot
							? _('Saved clkfreq=%d and sdram_ncdl=0x0 to NVRAM. Router is rebooting (~45 s)...').format(selected)
							: _('Saved clkfreq=%d and sdram_ncdl=0x0 to NVRAM. New clock will apply after reboot.').format(selected)),
						'info');
					if (!doReboot)
						callStatus().then(function(next) { self.redraw(next); });
				} else {
					ui.addNotification(null, E('p', {}, _('NVRAM write failed: ') + (res && res.error ? res.error : _('unknown error'))), 'danger');
				}
			}).catch(function(e) {
				ui.addNotification(null, E('p', {}, _('RPC error: ') + (e.message || e)), 'danger');
			});
		};

		ui.showModal(_('CPU Clock — Broadcom BCM5352E (CFE NVRAM)'), [
			E('div', { style: 'font-size:12.5px;margin-bottom:6px' },
				_('Current clock') + ': ' + actMhz + ' MHz' +
				(cpu.bogomips ? (' (' + cpu.bogomips.toFixed(2) + ' BogoMIPS)') : '') +
				' · NVRAM clkfreq=' + (cpu.clkfreq || actMhz) +
				(cpu.sdram_ncdl ? (' · sdram_ncdl=' + cpu.sdram_ncdl) : '')),
			list,
			E('div', { style: 'font-size:11.5px;padding:8px 10px;border-radius:6px;background:rgba(245,158,11,0.12);border:1px solid rgba(245,158,11,0.35);margin-bottom:12px' },
				_('Safety note: sdram_ncdl=0x0 is automatically set on save so CFE safely recalibrates SDRAM delays on reboot. Increase frequency step by step (200 → 216 → 225 → 238 → 250 MHz).')),
			E('div', { 'class': 'right', style: 'display:flex;flex-wrap:wrap;gap:8px;justify-content:flex-end' }, [
				E('button', { 'class': 'btn cbi-button-neutral', click: ui.hideModal }, _('Cancel')),
				E('button', { 'class': 'btn cbi-button-neutral', click: function() { apply(false); } }, _('Save to NVRAM')),
				E('button', { 'class': 'btn cbi-button-action', click: function() { apply(true); } }, _('Save to NVRAM & Reboot'))
			])
		]);
	},

	triggerAntenna: function(mode, st) {
		var self = this;
		if (this.antBusy || this.wifiBusy) return;
		this.antBusy = true;
		this.redraw(st);
		callSetAntenna(mode).then(function(res) {
			if (!res || !res.ok) {
				self.antBusy = false;
				ui.addNotification(null, E('p', {}, _('Failed to set antenna: ') + ((res && res.error) || 'error')), 'danger');
				self.redraw(st);
				return;
			}
			var ticks = 0;
			var waitAnt = function() {
				ticks++;
				callStatus().then(function(next) {
					var cur = next.antenna && next.antenna.tx;
					var ready = (cur === mode) && (next.wifi_disabled || (next.wifi && next.wifi.length > 0));
					if (ready || ticks >= 8) {
						self.antBusy = false;
						self.redraw(next);
					} else {
						self.redraw(next);
						setTimeout(waitAnt, 2500);
					}
				}).catch(function() { self.antBusy = false; });
			};
			setTimeout(waitAnt, res.reloading ? 2500 : 600);
		}).catch(function(e) {
			self.antBusy = false;
			ui.addNotification(null, E('p', {}, _('Failed to set antenna: ') + (e.message || e)), 'danger');
			self.redraw(st);
		});
	},

	openAntennaModal: function(st) {
		var self = this;
		var cur = (st.antenna && (st.antenna.tx || st.antenna.cfg)) || 3;
		var selected = cur;
		var items = [
			{ mode: 3, name: _('Auto (1 + 2 Diversity)'), desc: _('Automatic switching between both RP-TNC antennas (default)') },
			{ mode: 1, name: _('Antenna 1 (Front-Left)'), desc: _('TX + RX locked to Front-Left RP-TNC (Power / SES side)') },
			{ mode: 2, name: _('Antenna 2 (Front-Right)'), desc: _('TX + RX locked to Front-Right RP-TNC (Reset / WAN side)') }
		];
		var els = [];
		var updateSel = function(m) {
			selected = m;
			els.forEach(function(it) {
				var act = (it.mode === selected);
				it.el.style.borderColor = act ? '#2563eb' : 'var(--border-color,#cbd5e1)';
				it.el.style.background = act ? 'rgba(37,99,235,0.12)' : 'transparent';
			});
		};
		var list = E('div', { style: 'display:flex;flex-direction:column;gap:6px;margin:10px 0' }, items.map(function(it) {
			var row = E('div', {
				style: 'display:flex;justify-content:space-between;align-items:center;padding:8px 10px;border-radius:8px;border:1.5px solid var(--border-color,#cbd5e1);cursor:pointer',
				click: function() { updateSel(it.mode); }
			}, [
				E('div', {}, [
					E('strong', { style: 'font-size:13.5px' }, it.name),
					E('div', { style: 'font-size:11px;opacity:.72;margin-top:2px' }, it.desc)
				]),
				E('span', { style: 'font-size:11px;font-weight:700;opacity:.8' }, it.mode === cur ? _('ACTIVE') : '')
			]);
			els.push({ mode: it.mode, el: row });
			return row;
		}));
		updateSel(selected);
		ui.showModal(_('Wi-Fi Antenna Selection (RP-TNC / b43)'), [
			list,
			E('div', { style: 'font-size:11.5px;opacity:.78;margin-bottom:12px' },
				_('Changing antenna briefly reloads Wi-Fi (~3 s) so b43 updates TX and RX hardware chains.')),
			E('div', { 'class': 'right', style: 'display:flex;flex-wrap:wrap;gap:8px;justify-content:flex-end' }, [
				E('button', { 'class': 'btn cbi-button-neutral', click: function() { location.href = L.url('admin/network/wireless'); } }, _('Wireless Settings') + ' →'),
				E('button', { 'class': 'btn cbi-button-neutral', click: ui.hideModal }, _('Cancel')),
				E('button', { 'class': 'btn cbi-button-action', click: function() { ui.hideModal(); self.triggerAntenna(selected, st); } }, _('Apply'))
			])
		]);
	},

	handleSvgClick: function(ev) {
		var el = ev.target;
		while (el && el !== ev.currentTarget) {
			var act = el.getAttribute && el.getAttribute('data-act');
			if (act) {
				if (act === 'toggle-wifi' && this.lastStatus)
					this.triggerWifiToggle(this.lastStatus);
				else if (act === 'open-oc' && this.lastStatus)
					this.openOverclockModal(this.lastStatus);
				else if (act === 'open-ant' && this.lastStatus)
					this.openAntennaModal(this.lastStatus);
				else if (act === 'reboot')
					this.confirmReboot();
				else if (act === 'open-wifi')
					location.href = L.url('admin/network/wireless');
				else if (act === 'open-switch')
					location.href = L.url('admin/network/switch');
				return;
			}
			el = el.parentNode;
		}
	},

	redraw: function(st) {
		this.lastStatus = st;
		if (!this.container) return;
		this.container.innerHTML = '';
		this.container.appendChild(this.renderBody(st));
	},

	triggerSaveConfig: function() {
		if (this.saveBusy) return;
		var self = this;
		this.saveBusy = true;
		if (this.lastStatus) this.redraw(this.lastStatus);
		callSaveConfig().then(function(res) {
			self.saveBusy = false;
			if (!res || !res.ok) {
				ui.addNotification(null, E('p', _('Failed to save config: ') + ((res && (res.error || res.output)) || 'error')), 'danger');
			} else {
				var changed = (res.changed === true) || (res.output && res.output.indexOf('saved') >= 0);
				var msg = changed
					? _('Config saved to Flash: ') + res.output
					: _('Flash config is already up to date (no write needed).');
				ui.addNotification(null, E('p', msg), 'info');
				if (self.lastStatus && res.cfgab) {
					self.lastStatus.cfgab = res.cfgab;
				}
			}
			if (self.lastStatus) self.redraw(self.lastStatus);
		}).catch(function(e) {
			self.saveBusy = false;
			ui.addNotification(null, E('p', _('Failed to save config: ') + (e.message || e)), 'danger');
			if (self.lastStatus) self.redraw(self.lastStatus);
		});
	},

	renderBody: function(st) {
		var self = this;
		var m = st.mem || {}, z = m.zram, ov = st.overlay;
		var used = Math.max(0, (m.total || 0) - (m.avail || m.free || 0));
		var ramPct = m.total ? (used * 100 / m.total) : 0;
		var swapPct = m.swap_total ? (m.swap_used * 100 / m.swap_total) : 0;
		var ovUsed = ov ? (ov.total_kb - ov.free_kb) : 0;
		var ovPct = (ov && ov.total_kb) ? (ovUsed * 100 / ov.total_kb) : 0;
		var ratio = (z && z.compr > 0) ? (z.orig / z.compr).toFixed(2) + 'x' : '-';
		var upPorts = (st.ports || []).filter(function(p) { return p.up; }).length;
		var wifiUp = (st.wifi || []).length > 0;
		var temps = st.temps || [];
		var cpu = st.cpu || {};
		var actMhz = cpu.actual_mhz || 200;
		var cfgMhz = cpu.clkfreq || actMhz;

		var topBar = E('div', { style: 'display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:8px;margin-bottom:10px' }, [
			E('div', { style: 'display:flex;flex-wrap:wrap;gap:6px;align-items:center' }, [
				E('button', {
					'class': 'btn ' + (this.wifiBusy ? 'cbi-button-neutral' : (wifiUp ? 'cbi-button-positive' : 'cbi-button-neutral')),
					disabled: this.wifiBusy ? 'disabled' : null,
					click: function() { self.triggerWifiToggle(st); }
				}, this.wifiBusy ? _('Wi-Fi: switching...') : (wifiUp ? _('Wi-Fi: ON') : _('Wi-Fi: OFF'))),
				E('button', {
					'class': 'btn ' + (actMhz > 200 ? 'cbi-button-action' : 'cbi-button-neutral'),
					click: function() { self.openOverclockModal(st); }
				}, '⚡ CPU: ' + actMhz + ' MHz' + (cfgMhz !== actMhz ? (' → ' + cfgMhz + '*') : '')),
				E('a', {
					'class': 'btn cbi-button-neutral',
					href: 'https://github.com/jarhuba/openwrt/blob/linksys-wrt54gl-24.10/docs/WRT54GL-HARDWARE-MODS.md',
					target: '_blank',
					rel: 'noopener noreferrer',
					title: _('Open WRT54GL hardware upgrade & modding guide on GitHub')
				}, '🔧 ' + _('Hardware Mods') + ' ↗')
			]),
			E('span', { style: 'font-size:12px;opacity:.75' },
				'LAN: ' + upPorts + '/5 UP · ' + _('Free RAM') + ': ' + fmtKB(m.avail || m.free || 0))
		]);

		var sharedDefs = E('div', { style: 'position:absolute;width:0;height:0;overflow:hidden;pointer-events:none' });
		sharedDefs.innerHTML = '<svg width="0" height="0" aria-hidden="true">' + svgDefs() + '</svg>';

		var frontBox = E('div', { style: 'min-width:0' });
		frontBox.innerHTML = buildFrontSvg(st, this.wifiBusy);
		var backBox = E('div', { style: 'min-width:0' });
		backBox.innerHTML = buildBackSvg(st);

		var svgGrid = E('div', {
			style: 'display:grid;grid-template-columns:repeat(auto-fit,minmax(320px,1fr));gap:12px;align-items:start;padding:4px 0 8px',
			click: function(ev) { self.handleSvgClick(ev); }
		}, [
			E('div', { style: 'text-align:center' }, [
				frontBox,
				E('div', { style: 'font-size:11.5px;opacity:.72;margin-top:2px' }, _('Front — click Cisco (SES) / WLAN → Wi-Fi · ⚡ MHz → CPU OC'))
			]),
			E('div', { style: 'text-align:center' }, [
				backBox,
				E('div', { style: 'font-size:11.5px;opacity:.72;margin-top:2px' }, _('Rear — click RESET → safe Reboot · RJ-45 ports → Switch'))
			])
		]);

		var portRows = (st.ports || []).map(function(p) {
			var name = p.port === 4 ? 'Internet / WAN (Port 4)' : 'LAN ' + (4 - p.port) + ' (Port ' + p.port + ')';
			return E('tr', { 'class': 'tr' }, [
				E('td', { 'class': 'td' }, name),
				E('td', { 'class': 'td' }, p.up ? ('UP — ' + p.speed + 'M ' + p.duplex + '-duplex') : 'DOWN')
			]);
		});

		var wifiRows = (st.wifi || []).map(function(w) {
			return E('tr', { 'class': 'tr' }, [
				E('td', { 'class': 'td' }, w.ifname + ' — ' + (w.ssid || _('no SSID'))),
				E('td', { 'class': 'td' }, 'Ch ' + w.channel + ' (' + w.freq + ' MHz), ' +
					(w.txpower != null ? w.txpower + ' dBm, ' : '') + _('Clients') + ': ' + w.clients +
					(w.signal != null ? (', ' + _('Signal') + ': ' + w.signal + ' dBm') : ''))
			]);
		});

		var antMode = (st.antenna && (st.antenna.tx || st.antenna.cfg)) || 3;
		var antBtn = function(mode, lbl) {
			var act = (antMode === mode);
			return E('button', {
				'class': 'btn ' + (act ? 'cbi-button-action' : 'cbi-button-neutral'),
				style: 'padding:2px 9px;font-size:12px',
				disabled: (self.antBusy || self.wifiBusy) ? 'disabled' : null,
				click: function() { if (!act) self.triggerAntenna(mode, st); }
			}, lbl);
		};
		var antRow = E('tr', { 'class': 'tr' }, [
			E('td', { 'class': 'td' }, _('RP-TNC Antenna (b43)')),
			E('td', { 'class': 'td' }, E('div', { style: 'display:inline-flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:6px' }, [
				antBtn(3, _('Auto (1+2)')),
				antBtn(1, _('Ant 1 (L)')),
				antBtn(2, _('Ant 2 (R)')),
				E('span', { style: 'font-size:11.5px;opacity:.72' }, self.antBusy ? _('switching...') : ('TX/RX: ' + antMode + '/' + (st.antenna ? st.antenna.rx : antMode)))
			]))
		]);

		var tempText = temps.length
			? temps.map(function(t) { return t.name + ': ' + t.c.toFixed(1) + ' °C'; }).join(' | ')
			: _('No hardware thermal sensor in BCM5352E / G-PHY');

		return E('div', {}, [
			E('div', { 'class': 'cbi-section', style: 'padding:14px' }, [
				sharedDefs,
				topBar,
				svgGrid,
				E('table', { 'class': 'table', style: 'margin-top:8px' }, [
					E('tr', { 'class': 'tr' }, [ E('td', { 'class': 'td left', width: '33%' }, _('Model / CPU')), E('td', { 'class': 'td left' }, (st.model || 'Linksys WRT54GL') + ' — BCM5352E @ ' + actMhz + ' MHz' + (cpu.bogomips ? (' (' + cpu.bogomips.toFixed(1) + ' BogoMIPS)') : '') + (cfgMhz !== actMhz ? (' [' + _('after reboot') + ': ' + cfgMhz + ' MHz]') : '')) ]),
					E('tr', { 'class': 'tr' }, [ E('td', { 'class': 'td left' }, _('Kernel / Uptime')), E('td', { 'class': 'td left' }, 'Linux ' + st.kernel + ' | ' + _('Uptime') + ': ' + fmtUptime(st.uptime || 0) + ' | ' + _('Load') + ': ' + (st.load || []).join(', ')) ]),
					E('tr', { 'class': 'tr' }, [ E('td', { 'class': 'td left' }, _('Temperature')), E('td', { 'class': 'td left' }, tempText) ]),
					E('tr', { 'class': 'tr' }, [ E('td', { 'class': 'td left' }, _('RAM (16 MiB)')), E('td', { 'class': 'td left' }, [ fmtKB(used) + ' / ' + fmtKB(m.total || 0) + ' (' + _('available') + ': ' + fmtKB(m.avail || m.free || 0) + ')', bar(ramPct, ramPct > 85 ? '#dc2626' : '#2563eb') ]) ]),
					E('tr', { 'class': 'tr' }, [ E('td', { 'class': 'td left' }, _('ZRAM Swap (LZO-RLE)')), E('td', { 'class': 'td left' }, [ m.swap_total ? (fmtKB(m.swap_used) + ' / ' + fmtKB(m.swap_total) + ' (' + _('ratio') + ': ' + ratio + ')') : _('disabled'), bar(swapPct, '#0ea5e9') ]) ]),
					(function() {
						var c = st.cfgab;
						if (c && c.size > 0) {
							var actSlot = c.active === 'A' ? c.slot_a : (c.active === 'B' ? c.slot_b : null);
							var bakName = c.active === 'A' ? 'B' : (c.active === 'B' ? 'A' : null);
							var bakSlot = bakName === 'A' ? c.slot_a : (bakName === 'B' ? c.slot_b : null);
							var usedB = actSlot ? actSlot.used : 0;
							var maxB = actSlot ? actSlot.max : 65520;
							var pct = maxB ? (usedB * 100 / maxB) : 0;
							var desc = actSlot
								? ((usedB / 1024).toFixed(1) + ' / ' + (maxB / 1024).toFixed(0) + ' KiB (Slot ' + c.active + ' #' + actSlot.seq +
									' · ' + _('Backup') + ' ' + bakName + ': ' + (bakSlot ? ('#' + bakSlot.seq) : _('empty')) + ')')
								: _('empty (unsaved)');
							return E('tr', { 'class': 'tr' }, [
								E('td', { 'class': 'td left' }, _('Flash Config (A/B)')),
								E('td', { 'class': 'td left' }, [
									E('div', { style: 'display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px' }, [
										E('span', {}, desc),
										E('button', {
											'class': 'btn cbi-button-action',
											style: 'padding:2px 10px;font-size:12px',
											disabled: self.saveBusy ? 'disabled' : null,
											click: function() { self.triggerSaveConfig(); }
										}, self.saveBusy ? _('Saving...') : ('💾 ' + _('Save to Flash')))
									]),
									bar(pct, pct > 75 ? '#f59e0b' : '#16a34a')
								])
							]);
						}
						return E('tr', { 'class': 'tr' }, [ E('td', { 'class': 'td left' }, _('Flash /overlay (JFFS2)')), E('td', { 'class': 'td left' }, [ ov ? (fmtKB(ovUsed) + ' / ' + fmtKB(ov.total_kb) + ' (' + _('free') + ': ' + fmtKB(ov.free_kb) + ')') : _('read-only / tmpfs'), bar(ovPct, '#16a34a') ]) ]);
					})()
				])
			]),
			E('div', { 'class': 'cbi-section' }, [
				E('h3', {}, _('BCM5325E Switch (5× 100M) & Wi-Fi 802.11b/g (b43)')),
				E('table', { 'class': 'table' }, portRows.concat(wifiRows.length ? wifiRows : [
					E('tr', { 'class': 'tr' }, [ E('td', { 'class': 'td' }, 'Wi-Fi (radio0)'), E('td', { 'class': 'td' }, st.wifi_disabled ? _('Disabled (click the Cisco SES button above to enable)') : _('Initializing...')) ])
				]).concat([ antRow ]))
			])
		]);
	},

	render: function(st) {
		this.lastStatus = st;
		this.container = E('div', { id: 'wrt54gl-panel' }, this.renderBody(st));
		var self = this;
		poll.add(function() {
			if (self.wifiBusy || self.saveBusy || self.antBusy) return;
			return callStatus().then(function(next) {
				self.redraw(next);
			});
		}, 15);
		return E('div', { 'class': 'cbi-map' }, [
			E('h2', {}, _('Linksys WRT54GL — Hardware Panel')),
			this.container
		]);
	},

	handleSaveApply: null,
	handleSave: null,
	handleReset: null
});
