// Reconhece esqueletos humanoides (Mixamo, Unreal, Blender/Rigify, KayKit...) e traduz para nomes canônicos.
// Sem dependências: usado pelo jogo e pelo importador.
const T = {
  hips: 'hips pelvis hip', shoulder: 'shoulder clavicle collar', upperArm: 'upperarm uparm arm', lowerArm: 'lowerarm forearm',
  hand: 'hand', upperLeg: 'upperleg upleg thigh', lowerLeg: 'lowerleg leg calf shin', foot: 'foot', toes: 'toe toes toebase ball', neck: 'neck', head: 'head',
};
const REV = {}; for (const [c, l] of Object.entries(T)) for (const n of l.split(' ')) REV[n] = c;
const CENTRO = new Set(['hips', 'neck', 'head']);
export const OBRIGATORIOS = ['hips', 'spine', 'head', ...['L', 'R'].flatMap((s) => ['upperArm', 'lowerArm', 'hand', 'upperLeg', 'lowerLeg', 'foot'].map((b) => b + s))];

export function canonico(nome) { // 'mixamorig:LeftForeArm' -> 'lowerArmL'; 'upperarm.l' -> 'upperArmL'; null se não for osso principal
  let s = nome.replace(/^.*[:|]/, '').replace(/^(mixamorig\d*|bip0*1|bip|def|org|cc_base|armature)[ _\-.:]*/i, '').toLowerCase(), lado = '';
  if (s.includes('left')) { lado = 'L'; s = s.replace('left', ''); } else if (s.includes('right')) { lado = 'R'; s = s.replace('right', ''); }
  else { const m = s.match(/(^|[^a-z])([lr])([^a-z]|$)/); if (m) { lado = m[2].toUpperCase(); s = s.replace(m[0], ' '); } }
  s = s.replace(/[^a-z]/g, '');
  if (/^(spine|chest|upperchest|torso)$/.test(s)) return 'spine*';
  if (!REV[s] && !lado && /[lr]$/.test(s) && REV[s.slice(0, -1)]) { lado = s.at(-1).toUpperCase(); s = s.slice(0, -1); } // 'handl' (three.js remove o ponto)
  const c = REV[s]; if (!c) return null; if (CENTRO.has(c)) return lado ? null : c; return lado ? c + lado : null;
}
// nos: lista em ordem pai -> filho de objetos com .name. Devolve Map canônico -> objeto
export function mapear(nos) {
  const m = new Map(), col = [];
  for (const n of nos) { const c = canonico(n.name || ''); if (c === 'spine*') col.push(n); else if (c && !m.has(c)) m.set(c, n); }
  if (col.length) m.set('spine', col[0]); if (col.length > 1) m.set('chest', col.at(-1)); return m;
}
export const faltando = (m) => OBRIGATORIOS.filter((c) => !m.has(c));
export const DEDO = /(thumb|index|middle|ring|pinky|finger)/i;

// Reconhece a ação pelo nome do clipe ou do arquivo (português ou inglês)
const ACOES = [['morte', /mort|death|die|dying/], ['esquiva', /esquiv|dodge|roll|evade/], ['defesa', /defes|defen|block|parry|guard/], ['interacao', /interac|interact|pick|use_|gather|open/], ['mira', /mira|aim|draw/], ['recarga', /recarg|reload/],
  ['ataque3', /(ataque|attack|slash|chop|stab|shoot|disparo).*3/], ['ataque2', /(ataque|attack|slash|chop|stab|shoot|disparo).*2/], ['ataque1', /ataque|attack|slash|chop|stab|thrust|shoot|disparo|swing/],
  ['dano', /dano|hit|hurt|impact/], ['corrida', /corr|run|sprint|jog/], ['caminhada', /caminh|walk/], ['parado', /parad|idle|stand|breath/]];
export const acaoDoNome = (n) => ACOES.find(([, r]) => r.test(n.toLowerCase()))?.[0] || null;
