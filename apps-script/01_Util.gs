/**
 * JURIS ELITE · utilitários de data, texto, planilha e log.
 */

function hoje_() { return Utilities.formatDate(new Date(), JE.TZ, 'yyyy-MM-dd'); }
function agora_() { return Utilities.formatDate(new Date(), JE.TZ, 'dd/MM/yyyy HH:mm'); }

/** 'AAAA-MM-DD' -> Date ao meio-dia (evita erro de fuso na virada do dia). */
function parseISO_(iso) {
  const p = String(iso).slice(0, 10).split('-').map(Number);
  return new Date(p[0], p[1] - 1, p[2], 12, 0, 0);
}

/** Aceita Date, 'AAAA-MM-DD' ou 'DD/MM/AAAA' e devolve 'AAAA-MM-DD' (ou ''). */
function paraISO_(v) {
  if (!v) return '';
  if (Object.prototype.toString.call(v) === '[object Date]') {
    return isNaN(v.getTime()) ? '' : Utilities.formatDate(v, JE.TZ, 'yyyy-MM-dd');
  }
  const s = String(v).trim();
  let m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return m[1] + '-' + m[2] + '-' + m[3];
  m = s.match(/^(\d{2})\/(\d{2})\/(\d{4})/);
  if (m) return m[3] + '-' + m[2] + '-' + m[1];
  return '';
}

function isoBR_(iso) { const p = String(iso).split('-'); return p.length === 3 ? p[2] + '/' + p[1] + '/' + p[0] : iso; }

function addDias_(iso, n) {
  const d = parseISO_(iso);
  d.setDate(d.getDate() + n);
  return Utilities.formatDate(d, JE.TZ, 'yyyy-MM-dd');
}

function diasEntre_(isoA, isoB) { return Math.round((parseISO_(isoB) - parseISO_(isoA)) / 86400000); }

const DIAS_SEMANA_ = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];
function diaSemana_(iso) { return DIAS_SEMANA_[parseISO_(iso).getDay()]; }

/** Remove acentos, baixa a caixa e limpa pontuação. */
function norm_(s) {
  return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
}

const STOP_ = ['de', 'do', 'da', 'e', 'nocoes', 'nocao', 'direito', 'direitos', 'conhecimentos', 'conhecimento',
  'gmm', 'dos', 'das', 'em', 'lei', 'oficial', 'geral'];

function tokens_(s) { return norm_(s).split(' ').filter(function (t) { return t.length > 2 && STOP_.indexOf(t) < 0; }); }

/** Semelhança simples entre nomes de disciplina (planilhas usam rótulos diferentes para a mesma matéria). */
function similar_(a, b) {
  const ta = tokens_(a), tb = tokens_(b);
  let n = 0;
  ta.forEach(function (t) {
    if (tb.indexOf(t) >= 0) { n += 1; return; }
    if (t.length > 4 && tb.some(function (u) { return u.length > 4 && u.slice(0, 5) === t.slice(0, 5); })) n += 0.5;
  });
  return n;
}

/** Devolve o nome oficial mais próximo dentro da lista de disciplinas, ou '' se nada combinar. */
function disciplinaOficial_(nome, disciplinas) {
  let melhor = '', nota = 0;
  disciplinas.forEach(function (d) {
    const s = similar_(nome, d.nome);
    if (s > nota) { nota = s; melhor = d.nome; }
  });
  return nota > 0 ? melhor : '';
}

/** Texto seguro para gravar em célula: corta tamanho e neutraliza fórmula injetada. */
function safe_(v, max) {
  let s = String(v === null || v === undefined ? '' : v).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim();
  s = s.slice(0, max || 500);
  if (/^[=+\-@]/.test(s)) s = "'" + s;
  return s;
}

/** Número dentro de faixa. */
function num_(v, min, max, padrao) {
  const n = Number(String(v === undefined || v === null ? '' : v).replace(',', '.'));
  if (!isFinite(n)) return padrao;
  return Math.min(max, Math.max(min, n));
}

function pct_(a, b) { return b > 0 ? Math.round((a / b) * 1000) / 10 : 0; }
function pctTxt_(a, b) { return b > 0 ? String(pct_(a, b)).replace('.', ',') + '%' : '0%'; }
function horasTxt_(h) {
  const t = Math.round(h * 60), hh = Math.floor(t / 60), mm = t % 60;
  return hh + 'h' + (mm ? String(mm).padStart(2, '0') : '');
}

/** Converte "28%" / "0,28" / 28 em fração 0..1. */
function fracao_(v) {
  if (v === null || v === undefined || v === '') return null;
  if (typeof v === 'number') return v > 1 ? v / 100 : v;
  const s = String(v).replace('%', '').replace(',', '.').trim();
  const n = Number(s);
  if (!isFinite(n)) return null;
  return (String(v).indexOf('%') >= 0 || n > 1) ? n / 100 : n;
}

function escHtml_(s) {
  return String(s === null || s === undefined ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

/** Pega (ou cria) uma aba com cabeçalho no padrão JE. */
function aba_(ss, nome, cabecalho) {
  let sh = ss.getSheetByName(nome);
  if (!sh) {
    sh = ss.insertSheet(nome);
    if (cabecalho && cabecalho.length) {
      sh.getRange(1, 1, 1, cabecalho.length).setValues([cabecalho]);
      estiloCabecalho_(sh.getRange(1, 1, 1, cabecalho.length));
      sh.setFrozenRows(1);
    }
  }
  return sh;
}

function estiloCabecalho_(rg) {
  rg.setBackground(JE.COR.MARINHO).setFontColor(JE.COR.CREME).setFontWeight('bold')
    .setFontFamily('Inter').setFontSize(10).setVerticalAlignment('middle').setWrap(true);
}

/** Lê uma aba como lista de objetos usando a linha 1 como cabeçalho. */
function lerObjetos_(sh) {
  const ult = sh.getLastRow();
  if (ult < 2) return [];
  const dados = sh.getRange(1, 1, ult, sh.getLastColumn()).getValues();
  const cab = dados[0];
  return dados.slice(1).map(function (linha, i) {
    const o = { _linha: i + 2 };
    cab.forEach(function (c, j) { o[c] = linha[j]; });
    return o;
  });
}

function log_(nivel, funcao, msg) {
  try {
    const sh = aba_(central_(), JE.ABAS_CENTRAL.LOG, JE.CABECALHOS.LOG);
    sh.appendRow([agora_(), nivel, funcao, safe_(msg, 2000)]);
  } catch (e) {
    console.log(nivel + ' ' + funcao + ' ' + msg);
  }
}
