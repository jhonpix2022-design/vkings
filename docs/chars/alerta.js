// Quem sente perigo: usado por moradores, bando e jogador para tirar o escudo das costas (guardas andam sempre com ele na mão).
export const CALMA = 5; // segundos sem ameaça até o escudo voltar para as costas
export function perigo(G, x, z, r = 15) {
  for (const e of G.enemies) if (e.alive && e.state !== 'buried' && e.state !== 'dead') { const d = Math.hypot(e.pos.x - x, e.pos.z - z); if (d < (e.state === 'idle' ? r * 0.8 : r)) return true; }
  for (const b of G.fauna?.lista || []) if (b.hostil && b.alive && Math.hypot(b.pos.x - x, b.pos.z - z) < r) return true;
  return false;
}
