'use strict';
'require view';
'require rpc';
'require poll';
'require ui';

var callGetLogs = rpc.declare({
	object: 'luci.wrt54gl',
	method: 'get_logs',
	params: ['source', 'lines']
});

var callExecCmd = rpc.declare({
	object: 'luci.wrt54gl',
	method: 'exec_cmd',
	params: ['cmd']
});

var PRESETS = [
	['logread -l 50', 'logread -l 50'],
	['dmesg', 'dmesg | tail -n 45'],
	['RAM & ZRAM', 'free; echo "--- zram0 mm_stat ---"; cat /sys/block/zram0/mm_stat 2>/dev/null'],
	['Switch', 'swconfig dev switch0 show | grep -E "link:|vlan|ports"'],
	['Wi-Fi', 'iw dev; echo "--- iwinfo ---"; iwinfo'],
	['Processes', 'ps'],
	['Storage', 'df -h; echo "--- wrtcfg ---"; wrtcfg status 2>/dev/null'],
	['Uptime', 'uptime; uname -a']
];

return view.extend({
	mode: 'syslog',
	live: true,
	lines: 120,
	filter: '',
	rawLog: '',
	history: [],
	histIdx: -1,
	busy: false,

	load: function() {
		return callGetLogs('syslog', 120).catch(function() {
			return { ok: false, out: '' };
		});
	},

	applyFilter: function(text) {
		var q = (this.filter || '').trim().toLowerCase();
		if (!q) return text || '';
		return (text || '').split('\n').filter(function(l) {
			return l.toLowerCase().indexOf(q) !== -1;
		}).join('\n');
	},

	updateLogView: function(out, scrollBottom) {
		this.rawLog = out || '';
		if (!this.termEl) return;
		var filtered = this.applyFilter(this.rawLog);
		this.termEl.textContent = filtered || _('(no log entries)');
		if (scrollBottom)
			this.termEl.scrollTop = this.termEl.scrollHeight;
	},

	refreshLogs: function(scrollBottom) {
		var self = this;
		if (this.mode === 'shell') return Promise.resolve();
		return callGetLogs(this.mode, this.lines).then(function(res) {
			if (self.mode !== 'shell')
				self.updateLogView(res && res.out ? res.out : '', scrollBottom);
		}).catch(function(e) {
			if (self.termEl && self.mode !== 'shell')
				self.termEl.textContent = 'Error: ' + (e.message || e);
		});
	},

	runCommand: function(cmd) {
		var self = this;
		cmd = (cmd || '').trim();
		if (!cmd || this.busy) return;
		this.busy = true;
		if (this.history[this.history.length - 1] !== cmd) {
			this.history.push(cmd);
			if (this.history.length > 40) this.history.shift();
		}
		this.histIdx = this.history.length;
		if (this.inputEl) this.inputEl.value = '';
		this.appendShell('$ ' + cmd + '\n', true);
		this.setStatus(_('Running...'), '#f59e0b');

		callExecCmd(cmd).then(function(res) {
			var out = (res && res.out) ? res.out : '';
			if (out && out.slice(-1) !== '\n') out += '\n';
			if (res && res.truncated) out += '[... output truncated at 32 KiB ...]\n';
			if (out) self.appendShell(out, false);
			var rc = (res && typeof res.code === 'number') ? res.code : 0;
			self.setStatus('exit ' + rc, rc === 0 ? '#10b981' : '#ef4444');
		}).catch(function(e) {
			self.appendShell('RPC error: ' + (e.message || e) + '\n', false);
			self.setStatus('error', '#ef4444');
		}).finally(function() {
			self.busy = false;
			if (self.inputEl) self.inputEl.focus();
		});
	},

	appendShell: function(text, isCmd) {
		if (!this.shellOutEl) return;
		var span = E('span', {
			style: isCmd ? 'color:#60a5fa;font-weight:700' : 'color:#e2e8f0'
		}, [text]);
		this.shellOutEl.appendChild(span);
		while (this.shellOutEl.childNodes.length > 120)
			this.shellOutEl.removeChild(this.shellOutEl.firstChild);
		this.shellOutEl.scrollTop = this.shellOutEl.scrollHeight;
	},

	setStatus: function(label, color) {
		if (!this.statusEl) return;
		this.statusEl.textContent = label;
		this.statusEl.style.background = color;
	},

	switchMode: function(nextMode) {
		this.mode = nextMode;
		for (var k in this.tabBtns) {
			var active = (k === nextMode);
			this.tabBtns[k].className = active ? 'btn cbi-button-action' : 'btn cbi-button-neutral';
		}
		var isShell = (nextMode === 'shell');
		this.logBarEl.style.display = isShell ? 'none' : 'flex';
		this.termEl.style.display = isShell ? 'none' : 'block';
		this.shellBoxEl.style.display = isShell ? 'block' : 'none';
		if (isShell) {
			if (this.inputEl) this.inputEl.focus();
		} else {
			this.refreshLogs(true);
		}
	},

	render: function(initial) {
		var self = this;
		this.tabBtns = {};

		var termStyle =
			'background:#0b1120;color:#e2e8f0;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;' +
			'font-size:12px;line-height:1.45;padding:12px 14px;border-radius:8px;border:1px solid #1e293b;' +
			'height:60vh;min-height:320px;overflow:auto;white-space:pre-wrap;word-break:break-word;margin:0;';

		var tabBar = E('div', {
			style: 'display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-bottom:12px'
		}, [
			this.tabBtns.syslog = E('button', {
				'class': 'btn cbi-button-action',
				'click': function() { self.switchMode('syslog'); }
			}, [_('System Log (logread)')]),
			this.tabBtns.dmesg = E('button', {
				'class': 'btn cbi-button-neutral',
				'click': function() { self.switchMode('dmesg'); }
			}, [_('Kernel Log (dmesg)')]),
			this.tabBtns.shell = E('button', {
				'class': 'btn cbi-button-neutral',
				'click': function() { self.switchMode('shell'); }
			}, [_('Shell Console')])
		]);

		var filterInput = E('input', {
			'type': 'text',
			'placeholder': _('Filter logs...'),
			'style': 'flex:1;min-width:160px;max-width:300px',
			'input': function(ev) {
				self.filter = ev.target.value;
				self.updateLogView(self.rawLog, false);
			}
		});

		var linesSelect = E('select', {
			'style': 'width:auto',
			'change': function(ev) {
				self.lines = parseInt(ev.target.value, 10) || 120;
				self.refreshLogs(true);
			}
		}, [
			E('option', { 'value': '50' }, [_('50 lines')]),
			E('option', { 'value': '120', 'selected': 'selected' }, [_('120 lines')]),
			E('option', { 'value': '250' }, [_('250 lines')])
		]);

		var liveBtn = E('button', {
			'class': 'btn cbi-button-positive',
			'click': function() {
				self.live = !self.live;
				liveBtn.textContent = self.live ? _('Live: ON') : _('Live: PAUSED');
				liveBtn.className = self.live ? 'btn cbi-button-positive' : 'btn cbi-button-neutral';
				if (self.live) self.refreshLogs(true);
			}
		}, [_('Live: ON')]);

		this.logBarEl = E('div', {
			style: 'display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-bottom:10px'
		}, [
			filterInput,
			linesSelect,
			liveBtn,
			E('button', {
				'class': 'btn cbi-button-neutral',
				'click': function() { self.refreshLogs(true); }
			}, [_('Refresh')]),
			E('button', {
				'class': 'btn cbi-button-neutral',
				'click': function() {
					if (self.termEl) self.termEl.scrollTop = self.termEl.scrollHeight;
				}
			}, [_('Bottom')])
		]);

		this.termEl = E('pre', { style: termStyle }, ['']);
		this.updateLogView(initial && initial.out ? initial.out : '', true);

		this.statusEl = E('span', {
			style: 'display:inline-block;padding:2px 8px;border-radius:999px;font-size:11px;font-weight:700;color:#fff;background:#334155'
		}, [_('ready')]);

		this.shellOutEl = E('pre', { style: termStyle }, [
			E('span', { style: 'color:#94a3b8' }, [
				_('WRT54GL Web Console (8s timeout, 32 KiB cap) — pick a preset or type any shell command.') + '\n'
			])
		]);

		this.inputEl = E('input', {
			'type': 'text',
			'placeholder': _('e.g. logread -l 40, free, iwinfo, swconfig dev switch0 show ...'),
			'autocomplete': 'off',
			'spellcheck': 'false',
			'style': 'flex:1;min-width:200px;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace',
			'keydown': function(ev) {
				if (ev.key === 'Enter') {
					ev.preventDefault();
					self.runCommand(ev.target.value);
				} else if (ev.key === 'ArrowUp') {
					if (self.history.length && self.histIdx > 0) {
						ev.preventDefault();
						self.histIdx--;
						ev.target.value = self.history[self.histIdx];
					}
				} else if (ev.key === 'ArrowDown') {
					if (self.histIdx < self.history.length - 1) {
						ev.preventDefault();
						self.histIdx++;
						ev.target.value = self.history[self.histIdx];
					} else if (self.histIdx === self.history.length - 1) {
						self.histIdx = self.history.length;
						ev.target.value = '';
					}
				} else if (ev.ctrlKey && ev.key.toLowerCase() === 'l') {
					ev.preventDefault();
					self.shellOutEl.textContent = '';
				}
			}
		});

		var presetRow = E('div', {
			style: 'display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px'
		}, PRESETS.map(function(p) {
			return E('button', {
				'class': 'btn cbi-button-neutral',
				'style': 'padding:4px 10px;font-size:12px',
				'click': function() { self.runCommand(p[1]); }
			}, [_(p[0])]);
		}));

		var promptRow = E('div', {
			style: 'display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-top:10px'
		}, [
			E('code', { style: 'font-weight:700;color:#2563eb' }, ['root@Wrt54GL:~#']),
			this.inputEl,
			E('button', {
				'class': 'btn cbi-button-action',
				'click': function() { self.runCommand(self.inputEl.value); }
			}, [_('Run')]),
			E('button', {
				'class': 'btn cbi-button-neutral',
				'click': function() { self.shellOutEl.textContent = ''; }
			}, [_('Clear')]),
			this.statusEl
		]);

		this.shellBoxEl = E('div', { style: 'display:none' }, [
			presetRow,
			this.shellOutEl,
			promptRow
		]);

		poll.add(function() {
			if (self.live && self.mode !== 'shell')
				return self.refreshLogs(false);
		}, 5);

		return E('div', { 'class': 'cbi-map' }, [
			E('h2', {}, [_('WRT54GL Console & Live Logs')]),
			E('div', { 'class': 'cbi-section', 'style': 'padding:14px' }, [
				tabBar,
				this.logBarEl,
				this.termEl,
				this.shellBoxEl
			])
		]);
	},

	handleSaveApply: null,
	handleSave: null,
	handleReset: null
});
