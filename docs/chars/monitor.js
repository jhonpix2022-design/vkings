// Monitor de desempenho: FPS, pior 5%, CPU, chamadas de desenho, triângulos e memória. Também dita o orçamento de detalhe.
export class Monitor {
  constructor(renderer, el) { this.r = renderer; this.el = el; this.q = []; this.nivel = 1; this.fps = 60; this.t = 0; this.esp = 0; renderer.info.autoReset = false; }
  inicio() { this.a = performance.now(); this.r.info.reset(); }
  fim(ms, extra) { // ms: tempo real desde o quadro anterior
    this.cpu = (this.cpu || 0) * 0.9 + (performance.now() - this.a) * 0.1; this.q.push(ms); if (this.q.length > 150) this.q.shift(); this.t += ms; if (this.t < 400) return; this.t = 0;
    const s = [...this.q].sort((x, y) => x - y), med = this.q.reduce((x, y) => x + y, 0) / this.q.length; this.fps = 1000 / med; this.p95 = 1000 / s[Math.floor(s.length * 0.95)];
    if (this.q.length > 60) { this.esp = this.fps < 40 ? this.esp - 1 : this.fps > 55 ? this.esp + 1 : 0; if (this.esp <= -3) { this.nivel = Math.max(0.35, this.nivel - 0.15); this.esp = 0; } else if (this.esp >= 10) { this.nivel = Math.min(1, this.nivel + 0.1); this.esp = 0; } }
    if (this.el && !this.el.hidden) this.desenhar(extra?.() || []);
  }
  desenhar(extra) {
    const i = this.r.info, n = (x) => Math.round(x).toLocaleString('pt-BR'), L = [['FPS', `${n(this.fps)} (pior 5%: ${n(this.p95)})`], ['CPU por quadro', this.cpu.toFixed(1) + ' ms'], ['Chamadas de desenho', n(i.render.calls)], ['Triângulos', n(i.render.triangles)], ['Texturas / geometrias', `${n(i.memory.textures)} / ${n(i.memory.geometries)}`], ...(performance.memory ? [['Memória JS', n(performance.memory.usedJSHeapSize / 1048576) + ' MB']] : []), ['Detalhe automático', n(this.nivel * 100) + '%'], ...extra];
    this.el.replaceChildren(...L.flatMap(([a, b]) => { const x = document.createElement('dt'), y = document.createElement('dd'); x.textContent = a; y.textContent = b; return [x, y]; }));
  }
}
