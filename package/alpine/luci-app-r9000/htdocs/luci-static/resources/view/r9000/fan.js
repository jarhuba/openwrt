'use strict';
'require dom';
'require form';
'require poll';
'require uci';
'require view';
'require r9000.common as r9000';

var PRESETS = {
	'default': {
		label: 'Default (R9000)',
		min_temp: '40', min_speed: '0',
		mid_temp: '50', mid_speed: '2500',
		max_temp: '65', max_speed: '4000',
		hysteresis: '2',
		interval: '5'
	},
	'quiet': {
		label: 'Quiet',
		min_temp: '48', min_speed: '0',
		mid_temp: '60', mid_speed: '1800',
		max_temp: '72', max_speed: '3800',
		hysteresis: '3',
		interval: '5'
	},
	'cool': {
		label: 'Cool',
		min_temp: '35', min_speed: '1500',
		mid_temp: '45', mid_speed: '2800',
		max_temp: '58', max_speed: '4200',
		hysteresis: '1',
		interval: '3'
	}
};

function renderFanCurveSVG(curve, cpuTempMc, currentRpm) {
	var S = r9000.S;
	var padL = 56, padR = 24, padT = 20, padB = 34;
	var w = 680, h = 230;
	var plotW = w - padL - padR;
	var plotH = h - padT - padB;
	var minT = 20, maxT = 85;
	var maxRpm = Math.max(4500, (curve.max_speed || 4000) + 400);

	function mapX(t) {
		var clamped = Math.max(minT, Math.min(maxT, t));
		return padL + ((clamped - minT) / (maxT - minT)) * plotW;
	}

	function mapY(r) {
		var clamped = Math.max(0, Math.min(maxRpm, r));
		return padT + plotH - (clamped / maxRpm) * plotH;
	}

	var nodes = [];
	var t, r;

	// Grid lines
	for (r = 0; r <= maxRpm; r += 1000) {
		var gy = mapY(r);
		nodes.push(S('line', { x1: padL, y1: gy, x2: w - padR, y2: gy, stroke: 'rgba(148,163,184,0.16)', 'stroke-width': 1 }));
		nodes.push(S('text', { x: padL - 8, y: gy + 4, 'text-anchor': 'end', fill: '#94a3b8', 'font-size': 10 }, String(r)));
	}

	for (t = 20; t <= 80; t += 10) {
		var gx = mapX(t);
		nodes.push(S('line', { x1: gx, y1: padT, x2: gx, y2: h - padB, stroke: 'rgba(148,163,184,0.12)', 'stroke-width': 1 }));
		nodes.push(S('text', { x: gx, y: h - 14, 'text-anchor': 'middle', fill: '#94a3b8', 'font-size': 10 }, t + '\u00b0C'));
	}

	// Axes
	nodes.push(S('line', { x1: padL, y1: padT, x2: padL, y2: h - padB, stroke: '#475569', 'stroke-width': 1.5 }));
	nodes.push(S('line', { x1: padL, y1: h - padB, x2: w - padR, y2: h - padB, stroke: '#475569', 'stroke-width': 1.5 }));

	var p0x = mapX(minT), p0y = mapY(curve.min_speed);
	var p1x = mapX(curve.min_temp), p1y = mapY(curve.min_speed);
	var p2x = mapX(curve.mid_temp), p2y = mapY(curve.mid_speed);
	var p3x = mapX(curve.max_temp), p3y = mapY(curve.max_speed);
	var p4x = mapX(maxT), p4y = mapY(curve.max_speed);

	var linePoints = [
		p0x + ',' + p0y,
		p1x + ',' + p1y,
		p2x + ',' + p2y,
		p3x + ',' + p3y,
		p4x + ',' + p4y
	].join(' ');

	var areaPoints = linePoints + ' ' + p4x + ',' + mapY(0) + ' ' + p0x + ',' + mapY(0);

	nodes.push(S('polygon', { points: areaPoints, fill: 'rgba(56,189,248,0.14)' }));
	nodes.push(S('polyline', {
		points: linePoints,
		fill: 'none',
		stroke: '#38bdf8',
		'stroke-width': 2.6,
		'stroke-linejoin': 'round'
	}));

	var pts = [
		{ x: p1x, y: p1y, label: curve.min_temp + '\u00b0C / ' + curve.min_speed },
		{ x: p2x, y: p2y, label: curve.mid_temp + '\u00b0C / ' + curve.mid_speed },
		{ x: p3x, y: p3y, label: curve.max_temp + '\u00b0C / ' + curve.max_speed }
	];

	for (var i = 0; i < pts.length; i++) {
		nodes.push(S('circle', { cx: pts[i].x, cy: pts[i].y, r: 5, fill: '#0ea5e9', stroke: '#e0f2fe', 'stroke-width': 1.8 }));
		nodes.push(S('text', {
			x: pts[i].x,
			y: Math.max(padT + 12, pts[i].y - 10),
			'text-anchor': 'middle',
			fill: '#e2e8f0',
			'font-size': 10,
			'font-weight': '600'
		}, pts[i].label));
	}

	// Live operating point
	if (cpuTempMc != null && currentRpm != null) {
		var curT = cpuTempMc / 1000;
		var cx = mapX(curT);
		var cy = mapY(currentRpm);
		nodes.push(S('circle', { cx: cx, cy: cy, r: 9, fill: 'rgba(52,211,153,0.28)' }));
		nodes.push(S('circle', { cx: cx, cy: cy, r: 5, fill: '#34d399', stroke: '#ffffff', 'stroke-width': 1.6 }, [
			S('title', {}, _('Current operating point') + ': ' + curT.toFixed(1) + ' \u00b0C / ' + currentRpm + ' RPM')
		]));
	}

	nodes.push(S('text', { x: 14, y: padT + plotH / 2, fill: '#94a3b8', 'font-size': 10, transform: 'rotate(-90 14 ' + (padT + plotH / 2) + ')', 'text-anchor': 'middle' }, 'RPM'));

	return S('svg', { viewBox: '0 0 ' + w + ' ' + h, role: 'img', 'aria-label': 'Fan speed curve' }, nodes);
}

function renderFanCards(status, fanRunning) {
	var fan = status.fan || {};
	var radios = status.radios || [];
	var r5 = null, r2 = null;
	for (var i = 0; i < radios.length; i++) {
		if (radios[i].band === '5g') r5 = radios[i];
		if (radios[i].band === '2g') r2 = radios[i];
	}

	return E('div', { 'class': 'r9000-grid' }, [
		E('div', { 'class': 'r9000-metric-card' }, [
			E('div', { 'class': 'r9000-metric-label' }, _('Current fan speed')),
			E('div', { 'class': 'r9000-metric-value' }, r9000.formatRpm(fan.rpm)),
			E('div', { 'class': 'r9000-metric-sub' }, _('Target fan speed') + ': ' + r9000.formatRpm(fan.target_rpm))
		]),
		E('div', { 'class': 'r9000-metric-card' }, [
			E('div', { 'class': 'r9000-metric-label' }, _('Service status')),
			E('div', { 'class': 'r9000-metric-value' }, E('span', {
				'class': 'r9000-badge ' + (fanRunning ? 'r9000-badge-ok' : 'r9000-badge-err')
			}, fanRunning ? _('Active') : _('Inactive'))),
			E('div', { 'class': 'r9000-metric-sub' }, _('Controller') + ': ' + (fan.driver || 'g761') + (fan.hwmon ? ' (' + fan.hwmon + ')' : ''))
		]),
		E('div', { 'class': 'r9000-metric-card' }, [
			E('div', { 'class': 'r9000-metric-label' }, _('CPU temperature')),
			E('div', { 'class': 'r9000-metric-value' }, r9000.formatTemp(status.cpu_temp_mc)),
			E('div', { 'class': 'r9000-metric-sub' }, '5 GHz: ' + (r5 ? r9000.formatTemp(r5.temp_mc) : '-') + ' \u00b7 2.4 GHz: ' + (r2 ? r9000.formatTemp(r2.temp_mc) : '-'))
		])
	]);
}

return view.extend({
	load: function() {
		r9000.loadCSS();
		return Promise.all([
			r9000.fetchAll(),
			uci.load('alpine-fan-control')
		]).then(function(res) {
			return res[0];
		});
	},

	render: function(initial) {
		var m, s, o, fanSection;
		var latestData = initial;
		var cardsHost = E('div', { 'id': 'r9000-fan-cards' });
		var curveHost = E('div', { 'class': 'r9000-curve-wrap', 'id': 'r9000-fan-curve' });

		function getFirstSid() {
			var secs = uci.sections('alpine-fan-control', 'alpine-fan-control');
			return secs.length ? secs[0]['.name'] : null;
		}

		function readCurveValues() {
			var sid = getFirstSid();
			function getNum(opt, def) {
				var v = null;
				if (fanSection && sid) {
					var uiEl = fanSection.getUIElement(sid, opt);
					if (uiEl)
						v = uiEl.getValue();
				}
				if (v == null || v === '')
					v = sid ? uci.get('alpine-fan-control', sid, opt) : null;
				var n = parseInt(v, 10);
				return isNaN(n) ? def : n;
			}
			return {
				min_temp: getNum('min_temp', 40),
				min_speed: getNum('min_speed', 0),
				mid_temp: getNum('mid_temp', 50),
				mid_speed: getNum('mid_speed', 2500),
				max_temp: getNum('max_temp', 65),
				max_speed: getNum('max_speed', 4000)
			};
		}

		function refreshVisuals() {
			var status = latestData.status || {};
			var fan = status.fan || {};
			dom.content(cardsHost, renderFanCards(status, latestData.fanRunning));
			dom.content(curveHost, renderFanCurveSVG(readCurveValues(), status.cpu_temp_mc, fan.rpm));
		}

		function applyPreset(key) {
			var p = PRESETS[key];
			var sid = getFirstSid();
			if (!p || !fanSection || !sid)
				return;

			var fields = [ 'min_temp', 'min_speed', 'mid_temp', 'mid_speed', 'max_temp', 'max_speed', 'hysteresis', 'interval' ];
			for (var i = 0; i < fields.length; i++) {
				var el = fanSection.getUIElement(sid, fields[i]);
				if (el)
					el.setValue(p[fields[i]]);
			}
			refreshVisuals();
		}

		m = new form.Map(
			'alpine-fan-control',
			_('R9000 Configuration') + ' \u2014 ' + _('Fan Tuning'),
			_('The fan controller ships with safe factory-tuned defaults. Use presets or fine-tune the temperature-to-RPM curve below.')
		);

		s = m.section(form.NamedSection, '_live', 'live');
		s.anonymous = true;
		s.render = function() {
			refreshVisuals();

			poll.add(function() {
				return r9000.fetchAll().then(function(data) {
					if (!document.getElementById('r9000-fan-cards'))
						return;
					latestData = data;
					refreshVisuals();
				});
			}, 3);

			return E('div', { 'class': 'r9000-wrap', 'style': 'margin-bottom:1rem' }, [
				cardsHost,
				E('div', { 'class': 'cbi-section' }, [
					E('h3', {}, _('Fan Curve & Live Operating Point')),
					curveHost,
					E('div', { 'class': 'r9000-presets' }, [
						E('strong', {}, _('Quick presets') + ': '),
						E('button', {
							'type': 'button',
							'class': 'btn cbi-button cbi-button-action',
							'click': function() { applyPreset('default'); }
						}, _('Default (R9000)')),
						E('button', {
							'type': 'button',
							'class': 'btn cbi-button',
							'click': function() { applyPreset('quiet'); }
						}, _('Quiet')),
						E('button', {
							'type': 'button',
							'class': 'btn cbi-button',
							'click': function() { applyPreset('cool'); }
						}, _('Cool'))
					])
				])
			]);
		};

		fanSection = m.section(form.TypedSection, 'alpine-fan-control', _('Fan Tuning Settings'));
		fanSection.anonymous = true;
		fanSection.addremove = false;

		o = fanSection.option(form.Flag, 'enable', _('Enabled'),
			_('Enables or disables the fan control daemon.'));
		o.default = '1';
		o.rmempty = false;

		o = fanSection.option(form.Flag, 'debug', _('Debug logging'),
			_('Write verbose fan control diagnostics to the system log.'));
		o.default = '0';
		o.rmempty = false;

		o = fanSection.option(form.Value, 'min_temp', _('Minimum temperature (\u00b0C)'),
			_('Temperature threshold for minimum fan speed.'));
		o.datatype = 'uinteger';
		o.default = '40';
		o.rmempty = false;
		o.onchange = refreshVisuals;

		o = fanSection.option(form.Value, 'min_speed', _('Minimum fan speed (RPM)'),
			_('Target fan speed at or below minimum temperature (0 stops the fan).'));
		o.datatype = 'uinteger';
		o.default = '0';
		o.rmempty = false;
		o.onchange = refreshVisuals;

		o = fanSection.option(form.Value, 'mid_temp', _('Medium temperature (\u00b0C)'),
			_('Temperature threshold for medium fan speed.'));
		o.datatype = 'uinteger';
		o.default = '50';
		o.rmempty = false;
		o.onchange = refreshVisuals;
		o.validate = function(section_id, value) {
			var minVal = parseInt(this.section.formvalue(section_id, 'min_temp'), 10);
			var midVal = parseInt(value, 10);
			if (!isNaN(minVal) && !isNaN(midVal) && midVal <= minVal)
				return _('Medium temperature must be greater than minimum temperature.');
			return true;
		};

		o = fanSection.option(form.Value, 'mid_speed', _('Medium fan speed (RPM)'),
			_('Target fan speed at medium temperature.'));
		o.datatype = 'uinteger';
		o.default = '2500';
		o.rmempty = false;
		o.onchange = refreshVisuals;

		o = fanSection.option(form.Value, 'max_temp', _('Maximum temperature (\u00b0C)'),
			_('Temperature threshold for maximum fan speed.'));
		o.datatype = 'uinteger';
		o.default = '65';
		o.rmempty = false;
		o.onchange = refreshVisuals;
		o.validate = function(section_id, value) {
			var midVal = parseInt(this.section.formvalue(section_id, 'mid_temp'), 10);
			var maxVal = parseInt(value, 10);
			if (!isNaN(midVal) && !isNaN(maxVal) && maxVal <= midVal)
				return _('Maximum temperature must be greater than medium temperature.');
			return true;
		};

		o = fanSection.option(form.Value, 'max_speed', _('Maximum fan speed (RPM)'),
			_('Target fan speed at or above maximum temperature.'));
		o.datatype = 'uinteger';
		o.default = '4000';
		o.rmempty = false;
		o.onchange = refreshVisuals;

		o = fanSection.option(form.Value, 'hysteresis', _('Temperature hysteresis (\u00b0C)'),
			_('Cooling margin in degrees Celsius before reducing fan speed (prevents rapid on/off cycling near threshold temperatures).'));
		o.datatype = 'range(0,15)';
		o.default = '2';
		o.rmempty = false;

		o = fanSection.option(form.Value, 'interval', _('Polling interval (s)'),
			_('Interval in seconds between temperature checks and fan speed adjustments.'));
		o.datatype = 'and(uinteger,min(1))';
		o.default = '5';
		o.rmempty = false;

		return m.render();
	}
});
