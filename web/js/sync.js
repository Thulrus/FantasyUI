// Multi-window sync. One window (the leader) runs the ship simulation and broadcasts its state;
// the others follow. Leadership uses the Web Locks API, so closing or hiding the leader hands the
// ship to another window without a hiccup. Without BroadcastChannel every window runs its own ship.

const ID = Math.random().toString(36).slice(2, 9);

export class Sync {
  constructor(h) {
    this.h = h; // { getState, setState, getHistory, setHistory, onLog, onCmd, onPrefs }
    this.role = 'solo'; this.peers = new Map(); this.lastState = 0; this.release = null; this.wantLead = true;
    try { this.bc = new BroadcastChannel('fantasyui-v2'); } catch (e) { this.bc = null; }
    if (!this.bc) return;
    this.role = 'pending';
    this.bc.onmessage = e => this.recv(e.data);
    this.send({ k: 'hello' });
    this.acquire();
    // fallback when Web Locks is missing: lead if nobody else has spoken
    setTimeout(() => { if (this.role === 'pending' && !this.locks) this.become('leader'); }, 900);
    setInterval(() => { this.send({ k: 'ping', role: this.role }); const now = Date.now(); for (const [id, t] of this.peers) if (now - t > 4000) this.peers.delete(id); }, 1500);
    document.addEventListener('visibilitychange', () => {
      // hidden windows get throttled timers: hand leadership to a visible window if one exists
      if (document.hidden && this.role === 'leader' && this.peers.size) { this.wantLead = false; this.drop(); setTimeout(() => { this.wantLead = true; this.acquire(); }, 3000); }
    });
    addEventListener('pagehide', () => this.send({ k: 'bye' }));
  }
  get locks() { try { return navigator.locks || null; } catch (e) { return null; } }
  acquire() {
    const L = this.locks; if (!L || !this.wantLead) return;
    try {
      L.request('fantasyui-leader', () => {
        if (!this.wantLead) return;
        this.become('leader');
        return new Promise(res => { this.release = res; });
      }).catch(() => {});
    } catch (e) {}
  }
  drop() { if (this.release) { this.release(); this.release = null; } this.role = 'follower'; this.h.onRole?.(this.role); }
  become(r) { this.role = r; this.h.onRole?.(r); if (r === 'leader') this.send({ k: 'lead' }); }
  send(m) { if (this.bc) { m.from = ID; try { this.bc.postMessage(m); } catch (e) {} } }
  recv(m) {
    if (!m || m.from === ID) return;
    this.peers.set(m.from, Date.now());
    switch (m.k) {
      case 'hello': if (this.role === 'leader') this.send({ k: 'full', to: m.from, s: this.h.getState(), hist: this.h.getHistory(), log: this.h.getLog() }); break;
      case 'state': if (this.role !== 'leader') { if (this.role === 'pending' || this.role === 'solo') this.become('follower'); this.lastState = Date.now(); this.h.setState(m.s); } break;
      case 'full': if (m.to === ID && this.role !== 'leader') { this.become('follower'); this.lastState = Date.now(); this.h.setState(m.s, true); this.h.setHistory(m.hist); this.h.setLog(m.log); } break;
      case 'log': if (this.role !== 'leader') this.h.onLog(m.e); break;
      case 'cmd': if (this.role === 'leader' || this.role === 'solo') this.h.onCmd(m.c); break;
      case 'prefs': this.h.onPrefs?.(m.p); break;
      case 'bye': this.peers.delete(m.from); break;
    }
  }
  isLeader() { return this.role === 'leader' || this.role === 'solo' || (this.role === 'pending' && false); }
  runsSim() { return this.role === 'leader' || this.role === 'solo' || (this.role === 'follower' && Date.now() - this.lastState > 2500 && !this.locks); }
  broadcastState(s) { if (this.bc && this.role === 'leader') this.send({ k: 'state', s }); }
  broadcastLog(e) { if (this.bc && this.role === 'leader' && e.length) this.send({ k: 'log', e }); }
  command(c) { if (this.role === 'leader' || this.role === 'solo' || !this.bc) this.h.onCmd(c); else this.send({ k: 'cmd', c }); }
  prefs(p) { this.send({ k: 'prefs', p }); }
  get windows() { return this.peers.size + 1; }
}
