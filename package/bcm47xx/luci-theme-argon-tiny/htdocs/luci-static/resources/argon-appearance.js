'use strict';
'require baseclass';

return baseclass.extend({
	__init__: function() {
		this.root = document.getElementById('argon-appearance');
		if (!this.root)
			return;
		this.preference = window.matchMedia('(prefers-color-scheme: dark)');
		var saved = null;
		try { saved = localStorage.getItem('argon_mode'); } catch (e) {}
		this.mode = this.validMode(saved) ? saved : (document.documentElement.dataset.argonMode || 'normal');
		this.render();
		this.applyMode(this.mode);
		this.root.hidden = false;
		var onSystemChange = function() {
			if (this.mode === 'normal')
				this.applyMode('normal');
		}.bind(this);
		if (this.preference.addEventListener)
			this.preference.addEventListener('change', onSystemChange);
		else
			this.preference.addListener(onSystemChange);
	},

	validMode: function(mode) {
		return mode === 'normal' || mode === 'light' || mode === 'dark';
	},

	render: function() {
		this.labels = { light: _('Light mode'), dark: _('Dark mode'), normal: _('Follow system') };
		this.trigger = E('button', {
			type: 'button', 'class': 'argon-appearance-trigger',
			'aria-label': _('Theme mode'), 'aria-expanded': 'false', 'aria-controls': 'argon-appearance-options',
			click: function() { this.open(this.panel.hidden); }.bind(this)
		});
		this.radios = Object.keys(this.labels).map(function(mode) {
			return E('input', {
				type: 'radio', name: 'argon-appearance-mode', value: mode,
				'class': 'visually-hidden',
				change: function(ev) {
					if (ev.target.checked)
						this.saveMode(mode);
				}.bind(this)
			});
		}.bind(this));
		this.panel = E('fieldset', { id: 'argon-appearance-options', 'class': 'argon-appearance-panel', hidden: true }, [
			E('legend', { 'class': 'visually-hidden' }, _('Theme mode')),
			...this.radios.map(function(radio) {
				return E('label', { 'class': 'argon-appearance-option', 'data-mode': radio.value }, [
					radio, E('span', {}, this.labels[radio.value])
				]);
			}.bind(this))
		]);
		this.root.appendChild(this.trigger);
		this.root.appendChild(this.panel);
		this.root.addEventListener('keydown', function(ev) {
			if (ev.key === 'Escape' && !this.panel.hidden) {
				ev.preventDefault();
				this.open(false, true);
			}
		}.bind(this));
		document.addEventListener('click', function(ev) {
			if (!this.root.contains(ev.target))
				this.open(false);
		}.bind(this));
	},

	open: function(show, restoreFocus) {
		this.panel.hidden = !show;
		this.trigger.setAttribute('aria-expanded', String(show));
		if (show) {
			var checked = this.radios.find(function(r) { return r.checked; });
			if (checked) checked.focus();
		} else if (restoreFocus) {
			this.trigger.focus();
		}
	},

	applyMode: function(mode) {
		var html = document.documentElement;
		html.dataset.argonMode = mode;
		this.mode = mode;
		this.root.dataset.mode = mode;
		this.radios.forEach(function(r) { r.checked = r.value === mode; });
		this.trigger.title = _('Theme mode') + ': ' + this.labels[mode];
		this.trigger.setAttribute('aria-label', this.trigger.title);
	},

	saveMode: function(mode) {
		if (!this.validMode(mode)) return;
		try { localStorage.setItem('argon_mode', mode); } catch (e) {}
		this.applyMode(mode);
		this.open(false, true);
	}
});
