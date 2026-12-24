'use strict';
'require dom';
'require form';
'require poll';
'require uci';
'require ui';
'require view';
'require bpir4.common as bpir4';

var PRESETS = {
	'default': {
		label: 'Default (BPI-R4)',
		sensor_mode: 'max',
		min_temp: '42', min_pwm: '64',
		mid_temp: '58', mid_pwm: '140',
		max_temp: '72', max_pwm: '255',
		hysteresis: '3',
		interval: '5'
	},
	'quiet': {
		label: 'Quiet / Zero-RPM',
		sensor_mode: 'max',
		min_temp: '48', min_pwm: '0',
		mid_temp: '62', mid_pwm: '115',
		max_temp: '76', max_pwm: '240',
		hysteresis: '4',
		interval: '5'
	},
	'cool': {
		label: 'Cool / Heavy Load',
		sensor_mode: 'max',
		min_temp: '36', min_pwm: '90',
		mid_temp: '50', mid_pwm: '175',
		max_temp: '64', max_pwm: '255',
		hysteresis: '2',
		interval: '3'
	}
};

function pwmToPct(pwm) {
	return Math.round((Math.max(0, Math.min(255, Number(pwm) || 0)) * 100) / 255);
}

function renderFanCurveSVG(curve, thermals, fan) {
	var S = bpir4.S;
	var padL = 56, padR = 24, padT = 26, padB = 38;
	var w = 680, h = 250;
	var plotW = w - padL - padR;
	var plotH = h - padT - padB;
	var minT = 20, maxT = 90;

	function mapX(t) {
		var clamped = Math.max(minT, Math.min(maxT, t));
		return padL + ((clamped - minT) / (maxT - minT)) * plotW;
	}
	function mapY(pct) {
		var clamped = Math.max(0, Math.min(100, pct));
		return padT + plotH - (clamped / 100) * plotH;
	}

	var nodes = [];
	var p, t, i;

	for (p = 0; p <= 100; p += 25) {
		var gy = mapY(p);
		nodes.push(S('line', { x1: padL, y1: gy, x2: w - padR, y2: gy, stroke: 'rgba(148,163,184,0.16)', 'stroke-width': 1 }));
		nodes.push(S('text', { x: padL - 8, y: gy + 4, 'text-anchor': 'end', fill: '#94a3b8', 'font-size': 10 }, p + '%'));
	}

	for (t = 20; t <= 90; t += 10) {
		var gx = mapX(t);
		nodes.push(S('line', { x1: gx, y1: padT, x2: gx, y2: h - padB, stroke: 'rgba(148,163,184,0.12)', 'stroke-width': 1 }));
		nodes.push(S('text', { x: gx, y: h - 16, 'text-anchor': 'middle', fill: '#94a3b8', 'font-size': 10 }, t + '\u00b0C'));
	}

	nodes.push(S('line', { x1: padL, y1: padT, x2: padL, y2: h - padB, stroke: '#475569', 'stroke-width': 1.5 }));
	nodes.push(S('line', { x1: padL, y1: h - padB, x2: w - padR, y2: h - padB, stroke: '#475569', 'stroke-width': 1.5 }));

	// Wi-Fi 7 & NVMe sensor vertical markers
	var wifiSensors = (thermals && thermals.wifi_sensors) || [];
	for (i = 0; i < wifiSensors.length; i++) {
		if (wifiSensors[i].temp_mc == null) continue;
		var rt = wifiSensors[i].temp_mc / 1000;
		var rx = mapX(rt);
		var col = wifiSensors[i].band === '6g' ? '#a78bfa' : (wifiSensors[i].band === '5g' ? '#38bdf8' : '#34d399');
		var lbl = wifiSensors[i].band.toUpperCase();
		nodes.push(S('g', {}, [
			S('title', {}, 'Wi-Fi ' + lbl + ': ' + rt.toFixed(1) + ' \u00b0C'),
			S('line', { x1: rx, y1: padT, x2: rx, y2: h - padB, stroke: col, 'stroke-width': 1.2, 'stroke-dasharray': '3,4', opacity: '0.65' }),
			S('text', { x: rx, y: h - 3, 'text-anchor': 'middle', fill: col, 'font-size': 8.5, 'font-weight': '700' }, lbl + ' ' + Math.round(rt) + '\u00b0')
		]));
	}

	var minPct = pwmToPct(curve.min_pwm);
	var midPct = pwmToPct(curve.mid_pwm);
	var maxPct = pwmToPct(curve.max_pwm);

	var p0x = mapX(minT), p0y = mapY(minPct);
	var p1x = mapX(curve.min_temp), p1y = mapY(minPct);
	var p2x = mapX(curve.mid_temp), p2y = mapY(midPct);
	var p3x = mapX(curve.max_temp), p3y = mapY(maxPct);
	var p4x = mapX(maxT), p4y = mapY(maxPct);

	var linePoints = [ p0x + ',' + p0y, p1x + ',' + p1y, p2x + ',' + p2y, p3x + ',' + p3y, p4x + ',' + p4y ].join(' ');
	var areaPoints = linePoints + ' ' + p4x + ',' + mapY(0) + ' ' + p0x + ',' + mapY(0);
	nodes.push(S('polygon', { points: areaPoints, fill: 'rgba(56,189,248,0.14)' }));

	var hyst = curve.hysteresis || 0;
	if (hyst > 0) {
		var hPoints = [
			mapX(minT) + ',' + p0y,
			mapX(curve.min_temp - hyst) + ',' + p1y,
			mapX(curve.mid_temp - hyst) + ',' + p2y,
			mapX(curve.max_temp - hyst) + ',' + p3y,
			mapX(maxT) + ',' + p4y
		].join(' ');
		nodes.push(S('polyline', {
			points: hPoints, fill: 'none', stroke: '#f59e0b',
			'stroke-width': 1.8, 'stroke-dasharray': '5,4', 'stroke-linejoin': 'round', opacity: '0.88'
		}));
	}

	nodes.push(S('polyline', { points: linePoints, fill: 'none', stroke: '#38bdf8', 'stroke-width': 2.6, 'stroke-linejoin': 'round' }));

	var pts = [
		{ x: p1x, y: p1y, label: curve.min_temp + '\u00b0C / ' + minPct + '%' },
		{ x: p2x, y: p2y, label: curve.mid_temp + '\u00b0C / ' + midPct + '%' },
		{ x: p3x, y: p3y, label: curve.max_temp + '\u00b0C / ' + maxPct + '%' }
	];
	for (i = 0; i < pts.length; i++) {
		nodes.push(S('circle', { cx: pts[i].x, cy: pts[i].y, r: 5, fill: '#0ea5e9', stroke: '#e0f2fe', 'stroke-width': 1.8 }));
		nodes.push(S('text', { x: pts[i].x, y: Math.max(padT + 12, pts[i].y - 10), 'text-anchor': 'middle', fill: '#e2e8f0', 'font-size': 10, 'font-weight': '600' }, pts[i].label));
	}

	// Compact legend
	nodes.push(S('line', { x1: padL + 10, y1: 12, x2: padL + 28, y2: 12, stroke: '#38bdf8', 'stroke-width': 2.4 }));
	nodes.push(S('text', { x: padL + 34, y: 15, fill: '#cbd5e1', 'font-size': 9.5 }, _('Ramp-up')));
	if (hyst > 0) {
		nodes.push(S('line', { x1: padL + 115, y1: 12, x2: padL + 133, y2: 12, stroke: '#f59e0b', 'stroke-width': 1.8, 'stroke-dasharray': '5,4' }));
		nodes.push(S('text', { x: padL + 139, y: 15, fill: '#fde68a', 'font-size': 9.5 }, _('Cool-down (-%d \u00b0C)').format(hyst)));
	}

	// Live operating point
	var effTempMc = (fan && fan.effective_temp_mc != null) ? fan.effective_temp_mc : (thermals && thermals.cpu_temp_mc);
	if (effTempMc != null && fan && fan.pwm_pct != null) {
		var curT = effTempMc / 1000;
		var cx = mapX(curT);
		var cy = mapY(fan.pwm_pct);
		nodes.push(S('circle', { cx: cx, cy: cy, r: fan.test_active ? 12 : 9, fill: fan.test_active ? 'rgba(251,191,36,0.34)' : 'rgba(52,211,153,0.28)' }));
		nodes.push(S('circle', { cx: cx, cy: cy, r: 5, fill: fan.test_active ? '#fbbf24' : '#34d399', stroke: '#ffffff', 'stroke-width': 1.6 }, [
			S('title', {}, _('Current operating point') + ': ' + curT.toFixed(1) + ' \u00b0C / ' + fan.pwm_pct + '% (PWM ' + fan.pwm + ')')
		]));
	}

	nodes.push(S('text', { x: 14, y: padT + plotH / 2, fill: '#94a3b8', 'font-size': 10, transform: 'rotate(-90 14 ' + (padT + plotH / 2) + ')', 'text-anchor': 'middle' }, 'PWM %'));

	return S('svg', { viewBox: '0 0 ' + w + ' ' + h, role: 'img', 'aria-label': 'PWM Fan Curve' }, nodes);
}

function renderFanCards(status) {
	var fan = status.fan || {};
	var thermals = status.thermals || {};
	var statusBadge = fan.test_active
		? E('span', { 'class': 'bpir4-badge bpir4-badge-warn' }, _('Testing (100% PWM)'))
		: E('span', { 'class': 'bpir4-badge ' + (fan.daemon_running ? 'bpir4-badge-ok' : 'bpir4-badge-info') },
			fan.daemon_running ? _('Custom PWM Active') : _('Kernel Governor'));

	return E('div', { 'class': 'bpir4-grid' }, [
		E('div', { 'class': 'bpir4-metric-card' }, [
			E('div', { 'class': 'bpir4-metric-label' }, _('Current PWM duty')),
			E('div', { 'class': 'bpir4-metric-value' }, (fan.pwm_pct != null ? (fan.pwm_pct + '%') : '-')),
			E('div', { 'class': 'bpir4-metric-sub' }, 'PWM raw: ' + (fan.pwm != null ? fan.pwm : '-') + ' / 255 \u00b7 ' + (fan.hwmon || 'pwmfan'))
		]),
		E('div', { 'class': 'bpir4-metric-card' }, [
			E('div', { 'class': 'bpir4-metric-label' }, _('Thermal Controller')),
			E('div', { 'class': 'bpir4-metric-value' }, statusBadge),
			E('div', { 'class': 'bpir4-metric-sub' }, _('Kernel policy') + ': ' + (fan.policy || '-') +
				(fan.effective_source ? (' \u00b7 ' + _('Driver sensor') + ': ' + fan.effective_source) : ''))
		]),
		E('div', { 'class': 'bpir4-metric-card' }, [
			E('div', { 'class': 'bpir4-metric-label' }, _('Peak / CPU Temperature')),
			E('div', { 'class': 'bpir4-metric-value' }, bpir4.formatTemp(fan.effective_temp_mc != null ? fan.effective_temp_mc : thermals.cpu_temp_mc)),
			E('div', { 'class': 'bpir4-metric-sub' }, 'CPU: ' + bpir4.formatTemp(thermals.cpu_temp_mc) + ' \u00b7 TOPS: ' + bpir4.formatTemp(thermals.tops_temp_mc))
		])
	]);
}

return view.extend({
	load: function() {
		bpir4.loadCSS();
		return Promise.all([
			bpir4.fetchStatus(),
			uci.load('bpir4-fan-control')
		]).then(function(res) {
			return res[0];
		});
	},

	render: function(initial) {
		var latestStatus = initial || {};
		var cardsHost = E('div');
		var curveHost = E('div', { 'class': 'bpir4-curve-wrap' });

		function getFirstSid() {
			var secs = uci.sections('bpir4-fan-control', 'bpir4-fan-control');
			return secs.length ? secs[0]['.name'] : null;
		}

		function readCurve() {
			var sid = getFirstSid();
			function num(opt, def) {
				var v = sid ? uci.get('bpir4-fan-control', sid, opt) : null;
				var n = parseInt(v, 10);
				return isNaN(n) ? def : n;
			}
			return {
				min_temp: num('min_temp', 42),
				min_pwm: num('min_pwm', 64),
				mid_temp: num('mid_temp', 58),
				mid_pwm: num('mid_pwm', 140),
				max_temp: num('max_temp', 72),
				max_pwm: num('max_pwm', 255),
				hysteresis: num('hysteresis', 3)
			};
		}

		function updateVisuals(st) {
			if (st) latestStatus = st;
			dom.content(cardsHost, renderFanCards(latestStatus));
			dom.content(curveHost, renderFanCurveSVG(readCurve(), latestStatus.thermals, latestStatus.fan));
		}

		var m = new form.Map('bpir4-fan-control', _('Banana Pi BPI-R4 PWM Fan Tuning'),
			_('Configure smooth PWM duty cycle interpolation and cool-down hysteresis for the BPI-R4 case fan. Disable custom control to hand fan speed back to the Linux kernel thermal governor.'));

		var s = m.section(form.TypedSection, 'bpir4-fan-control', _('Fan Controller Settings'));
		s.anonymous = true;
		s.addremove = false;

		var o;
		o = s.option(form.Flag, 'enable', _('Enable custom PWM curve'));
		o.default = '1';
		o.rmempty = false;

		o = s.option(form.ListValue, 'sensor_mode', _('Temperature sensor source'));
		o.value('max', _('Hottest of CPU, Wi-Fi 7 BE14, and NVMe (Recommended)'));
		o.value('cpu', _('CPU SoC thermal zone only'));
		o.default = 'max';

		o = s.option(form.Value, 'min_temp', _('Low temperature (\u00b0C)'));
		o.datatype = 'range(20,80)';
		o.default = '42';

		o = s.option(form.Value, 'min_pwm', _('Low PWM duty (0–255)'));
		o.datatype = 'range(0,255)';
		o.default = '64';

		o = s.option(form.Value, 'mid_temp', _('Mid temperature (\u00b0C)'));
		o.datatype = 'range(25,90)';
		o.default = '58';

		o = s.option(form.Value, 'mid_pwm', _('Mid PWM duty (0–255)'));
		o.datatype = 'range(0,255)';
		o.default = '140';

		o = s.option(form.Value, 'max_temp', _('High temperature (\u00b0C)'));
		o.datatype = 'range(35,100)';
		o.default = '72';

		o = s.option(form.Value, 'max_pwm', _('High PWM duty (0–255)'));
		o.datatype = 'range(64,255)';
		o.default = '255';

		o = s.option(form.Value, 'hysteresis', _('Cool-down hysteresis (\u00b0C)'));
		o.datatype = 'range(0,15)';
		o.default = '3';

		o = s.option(form.Value, 'interval', _('Polling interval (seconds)'));
		o.datatype = 'range(1,30)';
		o.default = '5';

		o = s.option(form.Flag, 'debug', _('Enable syslog debug messages'));
		o.default = '0';

		var presetButtons = Object.keys(PRESETS).map(function(key) {
			var pr = PRESETS[key];
			return E('button', {
				'type': 'button',
				'class': 'btn cbi-button',
				'click': function() {
					var sid = getFirstSid();
					if (!sid) return;
					uci.set('bpir4-fan-control', sid, 'enable', '1');
					uci.set('bpir4-fan-control', sid, 'sensor_mode', pr.sensor_mode);
					uci.set('bpir4-fan-control', sid, 'min_temp', pr.min_temp);
					uci.set('bpir4-fan-control', sid, 'min_pwm', pr.min_pwm);
					uci.set('bpir4-fan-control', sid, 'mid_temp', pr.mid_temp);
					uci.set('bpir4-fan-control', sid, 'mid_pwm', pr.mid_pwm);
					uci.set('bpir4-fan-control', sid, 'max_temp', pr.max_temp);
					uci.set('bpir4-fan-control', sid, 'max_pwm', pr.max_pwm);
					uci.set('bpir4-fan-control', sid, 'hysteresis', pr.hysteresis);
					uci.set('bpir4-fan-control', sid, 'interval', pr.interval);
					m.save().then(function() {
						ui.addNotification(null, E('p', _('Preset applied — click Save & Apply to activate: %s').format(pr.label)), 'info');
						window.location.reload();
					});
				}
			}, pr.label);
		});

		var testBtn = E('button', {
			'type': 'button',
			'class': 'btn cbi-button cbi-button-action',
			'click': function() {
				bpir4.testFan().then(function() {
					ui.addNotification(null, E('p', _('Running 5-second 100% PWM fan test...')), 'info');
					return bpir4.fetchStatus();
				}).then(updateVisuals);
			}
		}, _('Test Fan (5s @ 100%)'));

		updateVisuals(latestStatus);
		poll.add(function() {
			return bpir4.fetchStatus().then(updateVisuals);
		}, 3);

		return m.render().then(function(formEl) {
			return E('div', { 'class': 'bpir4-wrap' }, [
				cardsHost,
				curveHost,
				E('div', { 'class': 'bpir4-presets-bar' }, [
					E('strong', {}, _('Presets') + ':')
				].concat(presetButtons).concat([ testBtn ])),
				formEl
			]);
		});
	}
});
