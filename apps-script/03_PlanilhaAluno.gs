/**
 * JURIS ELITE · Leitura e escrita na planilha individualizada do mentorando.
 *
 * Abas do modelo da casa (montadas pelos professores) são LIDAS e só o Checklist recebe números:
 *   Perfil_e_Rotina, Diagnostico_Simulado_100Q, Escada_Prioridades, Cronograma_Semanal_12x36  -> leitura
 *   Checklist_Edital_Questoes  -> colunas de andamento (Status, Questões, Acertos, % e Última data) e totais
 * Abas criadas e mantidas pelo script:
 *   Registro_Diario, Revisoes_Programadas, Simulados_Semanais, Painel_Mentoria
 */

const STATUS_TOPICO_ = ['Não Iniciado', 'Em Andamento', 'Em Revisão', 'Concluído'];

/** Cria as abas do script (se faltarem) sem tocar nas abas dos professores. */
function prepararPlanilhaAluno_(ss) {
  const A = JE.ABAS_ALUNO, C = JE.CABECALHOS;
  aba_(ss, A.REGISTRO, C.REGISTRO);
  aba_(ss, A.REVISOES, C.REVISOES);
  aba_(ss, A.SIMULADOS, C.SIMULADOS);
  if (!ss.getSheetByName(A.PAINEL)) {
    const p = ss.insertSheet(A.PAINEL, 0); // painel na frente
    p.setHiddenGridlines(true);
  }
  // colunas novas em versões futuras entram no fim, sem apagar nada
  [[A.REGISTRO, C.REGISTRO], [A.REVISOES, C.REVISOES], [A.SIMULADOS, C.SIMULADOS]].forEach(function (par) {
    const sh = ss.getSheetByName(par[0]);
    const cab = sh.getRange(1, 1, 1, Math.max(1, sh.getLastColumn())).getValues()[0];
    par[1].forEach(function (c) {
      if (cab.indexOf(c) < 0) {
        const col = sh.getLastColumn() + 1;
        sh.getRange(1, col).setValue(c);
        estiloCabecalho_(sh.getRange(1, col));
        cab.push(c);
      }
    });
  });
}

/* ------------------------------------------------------------------ leitura */

/** Disciplinas oficiais com peso e pontos (Escada_Prioridades). Ignora as de peso zero. */
function lerDisciplinas_(ss) {
  const sh = ss.getSheetByName(JE.ABAS_ALUNO.ESCADA);
  const lista = [];
  if (sh) {
    const v = sh.getDataRange().getValues();
    let ini = -1;
    for (let i = 0; i < v.length; i++) {
      if (norm_(v[i][1]) === 'prioridade' && norm_(v[i][2]).indexOf('disciplina') >= 0) { ini = i + 1; break; }
    }
    if (ini > 0) {
      for (let i = ini; i < v.length; i++) {
        const prio = String(v[i][1]).trim();
        if (!prio || /^total$/i.test(prio)) break;
        const peso = num_(v[i][4], 0, 100, 0), pontos = num_(v[i][5], 0, 1000, 0);
        if (peso <= 0 || pontos <= 0) continue;
        lista.push({
          nome: String(v[i][2]).trim(), questoes: num_(v[i][3], 0, 200, 0), peso: peso, pontos: pontos,
          prioridadeCasa: prio, nivel: String(v[i][7] || ''), necessidade: String(v[i][8] || ''),
          topicosCriticos: String(v[i][9] || '')
        });
      }
    }
  }
  return lista;
}

/** % de acerto por disciplina no simulado diagnóstico (Diagnostico_Simulado_100Q). */
function lerSimuladoDiagnostico_(ss) {
  const sh = ss.getSheetByName(JE.ABAS_ALUNO.DIAGNOSTICO);
  const out = {};
  if (!sh) return out;
  const v = sh.getDataRange().getValues();
  let ini = -1;
  for (let i = 0; i < v.length; i++) {
    if (/^disciplina/.test(norm_(v[i][0]))) { ini = i + 1; break; }
  }
  if (ini < 0) return out;
  for (let i = ini; i < v.length; i++) {
    const nome = String(v[i][0]).trim();
    if (!nome || /^total/i.test(nome)) break;
    const f = fracao_(v[i][2]);
    if (f !== null) out[nome] = f;
  }
  return out;
}

/** Linha de produto e nome curto lidos do topo do Perfil. */
function lerCabecalhoPerfil_(ss) {
  const sh = ss.getSheetByName(JE.ABAS_ALUNO.PERFIL);
  if (!sh) return {};
  const v = sh.getRange(1, 1, Math.min(8, sh.getLastRow()), Math.min(8, sh.getLastColumn())).getDisplayValues();
  const out = {};
  for (let i = 0; i < v.length; i++) {
    for (let j = 0; j < v[i].length; j++) {
      const t = String(v[i][j]);
      if (/^ALUNO:/i.test(t)) out.linhaAluno = t;
      if (/^META DE PONTUA/i.test(t) && v[i + 1]) out.metaPontos = v[i + 1][j];
      if (/^REGIME DE TRABALHO/i.test(t) && v[i + 1]) out.regime = v[i + 1][j];
    }
  }
  return out;
}

/**
 * Checklist do edital. Detecta o bloco de tópicos entre a linha "Código" e a linha "TOTAL".
 * Colunas (a partir de B): Código, Disciplina, Tópico, Peso, Prioridade, Material, Status, Questões, Acertos, %, Última data.
 */
function lerChecklist_(ss) {
  const sh = ss.getSheetByName(JE.ABAS_ALUNO.CHECKLIST);
  if (!sh) return null;
  const v = sh.getRange(1, 1, sh.getLastRow(), 12).getValues();
  let ini = -1, fim = -1, resumoCab = -1;
  for (let i = 0; i < v.length; i++) {
    const b = norm_(v[i][1]);
    if (b === 'total de topicos') resumoCab = i;
    if (b === 'codigo' && ini < 0) ini = i + 1;
    else if (ini >= 0 && b === 'total') { fim = i; break; }
  }
  if (ini < 0) return null;
  if (fim < 0) fim = v.length;
  const topicos = [];
  for (let i = ini; i < fim; i++) {
    const topico = String(v[i][3]).trim();
    if (!topico) continue;
    topicos.push({
      linha: i + 1, codigo: v[i][1], disciplina: String(v[i][2]).trim(), topico: topico,
      peso: num_(v[i][4], 0, 100, 0), prioridade: String(v[i][5]).trim(),
      status: normalizarStatus_(v[i][7]), questoes: num_(v[i][8], 0, 100000, 0), acertos: num_(v[i][9], 0, 100000, 0),
      ultima: paraISO_(v[i][11])
    });
  }
  return { sh: sh, topicos: topicos, linhaTotal: fim < v.length ? fim + 1 : -1, linhaResumoCab: resumoCab >= 0 ? resumoCab + 1 : -1 };
}

function normalizarStatus_(s) {
  const n = norm_(s);
  if (n.indexOf('conclu') === 0) return 'Concluído';
  if (n.indexOf('revis') === 0) return 'Em Revisão';
  if (n.indexOf('andamento') >= 0) return 'Em Andamento';
  return 'Não Iniciado';
}

/** "Plantão: 2h15 | Folga: 4h30" -> { plantao: 2.25, folga: 4.5 } */
function lerMetaHoras_(texto) {
  const out = {};
  const re = /(plant[aã]o|folga|manh[aã]\/tarde|manh[aã]|tarde|noite)\s*:\s*(\d{1,2})h(\d{2})?/gi;
  let m;
  while ((m = re.exec(String(texto))) !== null) {
    const chave = norm_(m[1]).indexOf('plant') === 0 ? 'plantao' : (norm_(m[1]) === 'folga' ? 'folga' : 'outro');
    const h = Number(m[2]) + (m[3] ? Number(m[3]) / 60 : 0);
    if (chave === 'outro') out.outro = (out.outro || 0) + h; else out[chave] = h;
  }
  return out;
}

/** Tarefa do dia segundo o cronograma (matriz semanal). */
function cronogramaDoDia_(ss, iso) {
  const sh = ss.getSheetByName(JE.ABAS_ALUNO.CRONOGRAMA);
  const vazio = { diaSemana: diaSemana_(iso), disciplinas: [], metaQuestoes: '', horas: {}, foco: '', horasTexto: '' };
  if (!sh) return vazio;
  const v = sh.getDataRange().getDisplayValues();
  const alvo = norm_(diaSemana_(iso));
  for (let i = 0; i < v.length; i++) {
    if (norm_(v[i][1]) === alvo || norm_(v[i][1]) === alvo.replace(' feira', '')) {
      const disc = [v[i][2], v[i][3]].map(function (x) { return String(x).trim(); }).filter(String);
      return {
        diaSemana: diaSemana_(iso), disciplinas: disc, metaQuestoes: v[i][4], horasTexto: v[i][5],
        horas: lerMetaHoras_(v[i][5]), foco: v[i][6]
      };
    }
  }
  return vazio;
}

/** Horas planejadas para o tipo de dia informado. */
function horasPlanejadas_(crono, tipoDia) {
  if (tipoDia === 'descanso') return 0;
  const h = crono.horas || {};
  if (tipoDia === 'plantao' && h.plantao) return h.plantao;
  if (tipoDia === 'folga' && h.folga) return h.folga;
  if (h.outro) return h.outro;
  return tipoDia === 'plantao' ? 2 : 4; // piso da casa quando o cronograma não informa
}

/* ------------------------------------------------------------------ escrita */

/**
 * Aplica (sinal = +1) ou desfaz (sinal = -1) os lançamentos de tópicos no Checklist.
 * itens: [{ linha, topico, questoes, acertos, status }]
 */
function aplicarTopicos_(chk, itens, iso, sinal) {
  const estudados = [];
  itens.forEach(function (it) {
    let t = chk.topicos.filter(function (x) { return x.linha === it.linha && norm_(x.topico) === norm_(it.topico); })[0];
    if (!t) t = chk.topicos.filter(function (x) { return norm_(x.topico) === norm_(it.topico); })[0]; // linha mudou de lugar
    if (!t) return;
    t.questoes = Math.max(0, t.questoes + sinal * it.questoes);
    t.acertos = Math.max(0, Math.min(t.questoes, t.acertos + sinal * it.acertos));
    if (sinal > 0) {
      if (it.status) t.status = it.status;
      else if (t.status === 'Não Iniciado' && it.questoes > 0) t.status = 'Em Andamento';
      t.ultima = iso;
      estudados.push(t);
    }
    const sh = chk.sh;
    sh.getRange(t.linha, 8).setValue(t.status);
    sh.getRange(t.linha, 9, 1, 3).setValues([[t.questoes, t.acertos, t.questoes > 0 ? t.acertos / t.questoes : 0]]);
    sh.getRange(t.linha, 11).setNumberFormat('0.0%');
    if (t.ultima) sh.getRange(t.linha, 12).setValue(parseISO_(t.ultima)).setNumberFormat('dd/MM/yyyy');
    corStatus_(sh.getRange(t.linha, 8), t.status);
  });
  return estudados;
}

function corStatus_(rg, status) {
  const C = JE.COR;
  const mapa = {
    'Concluído': [C.ACERTO_FUNDO, C.ACERTO], 'Em Revisão': [C.CREME, C.OURO_TEXTO],
    'Em Andamento': ['#FDF3E1', '#8A5A12'], 'Não Iniciado': ['#FFFFFF', C.GRAFITE_SUAVE]
  };
  const c = mapa[status] || mapa['Não Iniciado'];
  rg.setBackground(c[0]).setFontColor(c[1]).setFontWeight('bold');
}

/** Recalcula os quadros de resumo do Checklist (só onde a célula não tem fórmula dos professores). */
function recalcularResumoChecklist_(chk) {
  const sh = chk.sh, T = chk.topicos;
  const total = T.length;
  const concl = T.filter(function (t) { return t.status === 'Concluído'; }).length;
  const q = T.reduce(function (s, t) { return s + t.questoes; }, 0);
  const a = T.reduce(function (s, t) { return s + t.acertos; }, 0);

  function escreve(lin, col, valor, formato) {
    const rg = sh.getRange(lin, col);
    if (rg.getFormula()) return;
    rg.setValue(valor);
    if (formato) rg.setNumberFormat(formato);
  }

  if (chk.linhaResumoCab > 0) {
    const cab = sh.getRange(chk.linhaResumoCab, 1, 1, 12).getValues()[0].map(norm_);
    const lin = chk.linhaResumoCab + 1;
    cab.forEach(function (c, j) {
      if (c === 'total de topicos') escreve(lin, j + 1, total);
      if (c === 'topicos concluidos') escreve(lin, j + 1, concl);
      if (c === 'cobertura edital') escreve(lin, j + 1, total ? concl / total : 0, '0.0%');
      if (c === 'questoes resolvidas') escreve(lin, j + 1, q);
      if (c === 'total de acertos') escreve(lin, j + 1, a);
      if (c === 'taxa de acerto geral') escreve(lin, j + 1, q ? a / q : 0, '0.0%');
    });
  }
  if (chk.linhaTotal > 0) {
    escreve(chk.linhaTotal, 4, total + ' tópicos oficiais mapeados no edital');
    escreve(chk.linhaTotal, 8, concl + ' concluídos');
    escreve(chk.linhaTotal, 9, q);
    escreve(chk.linhaTotal, 10, a);
    escreve(chk.linhaTotal, 11, q ? a / q : 0, '0.0%');
    escreve(chk.linhaTotal, 12, 'Atualizado em ' + agora_());
  }
  return { total: total, concluidos: concl, questoes: q, acertos: a };
}

/** Linha do Registro_Diario para a data (ou -1). */
function linhaRegistroDoDia_(sh, iso) {
  const ult = sh.getLastRow();
  if (ult < 2) return -1;
  const datas = sh.getRange(2, 1, ult - 1, 1).getValues();
  for (let i = datas.length - 1; i >= 0; i--) if (paraISO_(datas[i][0]) === iso) return i + 2;
  return -1;
}

/**
 * Grava o check-in na planilha do aluno. Se já houver registro da mesma data, desfaz o anterior
 * (questões por tópico e simulado) e grava o novo: vale o último envio do dia.
 */
function gravarCheckinAluno_(ss, c) {
  prepararPlanilhaAluno_(ss);
  const A = JE.ABAS_ALUNO;
  const reg = ss.getSheetByName(A.REGISTRO);
  const cab = reg.getRange(1, 1, 1, reg.getLastColumn()).getValues()[0];
  const chk = lerChecklist_(ss);

  const anterior = linhaRegistroDoDia_(reg, c.data);
  if (anterior > 0 && chk) {
    const colJ = cab.indexOf('Tópicos (JSON)');
    let velhos = [];
    try { velhos = JSON.parse(reg.getRange(anterior, colJ + 1).getValue() || '[]'); } catch (e) { velhos = []; }
    aplicarTopicos_(chk, velhos, c.data, -1);
  }

  const estudados = chk ? aplicarTopicos_(chk, c.topicos, c.data, +1) : [];
  const resumo = chk ? recalcularResumoChecklist_(chk) : null;

  const discEstudadas = [];
  c.topicos.forEach(function (t) { if (t.disciplina && discEstudadas.indexOf(t.disciplina) < 0) discEstudadas.push(t.disciplina); });
  c.tarefasDia.forEach(function (t) { if (t.feita && discEstudadas.indexOf(t.disciplina) < 0) discEstudadas.push(t.disciplina); });

  const valores = {
    'Data': parseISO_(c.data), 'Tipo de dia': c.tipoDiaRotulo, 'Horas planejadas': c.horasPlanejadas,
    'Horas líquidas': c.horasLiquidas, '% da meta': c.horasPlanejadas ? c.horasLiquidas / c.horasPlanejadas : '',
    'Disciplinas estudadas': discEstudadas.join(' | '), 'Questões': c.totalQuestoes, 'Acertos': c.totalAcertos,
    '% Acerto': c.totalQuestoes ? c.totalAcertos / c.totalQuestoes : '', 'Revisões feitas': c.revisoesFeitas.length,
    'Sono (h)': c.sono, 'Energia (1-5)': c.energia, 'Foco (1-5)': c.foco, 'Celular longe': c.celularLonge ? 'SIM' : 'NÃO',
    'TAF (min)': c.taf.minutos, 'Maior dificuldade': c.dificuldade, 'Pegadinha anotada': c.pegadinha,
    'Vitória do dia': c.vitoria, 'Pedido ao mentor': c.pedido, 'Registrado em': agora_(),
    'Tarefas do dia cumpridas': c.tarefasDia.filter(function (t) { return t.feita; }).length + ' de ' + c.tarefasDia.length,
    'Lei seca (min)': c.leiSecaMin, 'Caderno de erros': c.cadernoErros ? 'SIM' : 'NÃO',
    'Tópicos (JSON)': JSON.stringify(c.topicos)
  };
  const linhaVals = cab.map(function (h) { return valores.hasOwnProperty(h) ? valores[h] : ''; });
  const lin = anterior > 0 ? anterior : reg.getLastRow() + 1;
  reg.getRange(lin, 1, 1, linhaVals.length).setValues([linhaVals]);
  reg.getRange(lin, 1).setNumberFormat('dd/MM/yyyy');
  ['% da meta', '% Acerto'].forEach(function (h) { const j = cab.indexOf(h); if (j >= 0) reg.getRange(lin, j + 1).setNumberFormat('0%'); });
  reg.getRange(lin, 1, 1, linhaVals.length).setBackground(lin % 2 ? JE.COR.CREME_FUNDO : '#FFFFFF').setFontFamily('Inter');
  const colJson = cab.indexOf('Tópicos (JSON)');
  if (colJson >= 0) reg.hideColumns(colJson + 1);

  agendarRevisoes_(ss, estudados, c.data);
  marcarRevisoesFeitas_(ss, c.revisoesFeitas, c.data);
  if (c.simulado && c.simulado.itens.length) gravarSimulado_(ss, c);
  return { estudados: estudados, resumo: resumo, linhaRegistro: lin, substituiu: anterior > 0 };
}

/** Revisão espaçada D+1, D+7, D+30 para cada tópico estudado (sem duplicar). */
function agendarRevisoes_(ss, topicos, iso) {
  if (!topicos.length) return;
  const sh = ss.getSheetByName(JE.ABAS_ALUNO.REVISOES);
  const ult = sh.getLastRow();
  const existentes = ult > 1 ? sh.getRange(2, 1, ult - 1, 7).getValues() : [];
  const chaves = existentes.map(function (r) { return norm_(r[2]) + '|' + paraISO_(r[4]) + '|' + r[3]; });
  const novas = [];
  topicos.forEach(function (t) {
    JE.REVISAO_ETAPAS.forEach(function (d) {
      const etapa = 'D+' + d;
      const chave = norm_(t.topico) + '|' + iso + '|' + etapa;
      if (chaves.indexOf(chave) >= 0) return;
      chaves.push(chave);
      novas.push([parseISO_(addDias_(iso, d)), t.disciplina, t.topico, etapa, parseISO_(iso), 'Pendente', '']);
    });
  });
  if (novas.length) {
    sh.getRange(sh.getLastRow() + 1, 1, novas.length, 7).setValues(novas);
    sh.getRange(2, 1, sh.getLastRow() - 1, 1).setNumberFormat('dd/MM/yyyy');
    sh.getRange(2, 5, sh.getLastRow() - 1, 1).setNumberFormat('dd/MM/yyyy');
  }
}

/** Revisões pendentes com data prevista até a data informada. */
function revisoesPendentes_(ss, iso) {
  const sh = ss.getSheetByName(JE.ABAS_ALUNO.REVISOES);
  if (!sh || sh.getLastRow() < 2) return [];
  return sh.getRange(2, 1, sh.getLastRow() - 1, 7).getValues().map(function (r, i) {
    return { linha: i + 2, data: paraISO_(r[0]), disciplina: r[1], topico: r[2], etapa: r[3], status: r[5] };
  }).filter(function (r) {
    return r.status === 'Pendente' && r.data && r.data <= iso;
  }).map(function (r) {
    r.atrasada = r.data < iso;
    return r;
  });
}

function marcarRevisoesFeitas_(ss, linhas, iso) {
  if (!linhas || !linhas.length) return;
  const sh = ss.getSheetByName(JE.ABAS_ALUNO.REVISOES);
  linhas.forEach(function (l) {
    const n = Number(l);
    if (!isFinite(n) || n < 2 || n > sh.getLastRow()) return;
    if (sh.getRange(n, 6).getValue() !== 'Pendente') return;
    sh.getRange(n, 6, 1, 2).setValues([['Feita', parseISO_(iso)]]);
    sh.getRange(n, 7).setNumberFormat('dd/MM/yyyy');
    sh.getRange(n, 1, 1, 7).setFontColor(JE.COR.GRAFITE_SUAVE);
  });
}

/** Simulado semanal por disciplina (substitui o da mesma data). */
function gravarSimulado_(ss, c) {
  const sh = ss.getSheetByName(JE.ABAS_ALUNO.SIMULADOS);
  const ult = sh.getLastRow();
  if (ult > 1) {
    const datas = sh.getRange(2, 1, ult - 1, 1).getValues();
    for (let i = datas.length - 1; i >= 0; i--) if (paraISO_(datas[i][0]) === c.data) sh.deleteRow(i + 2);
  }
  const disc = lerDisciplinas_(ss);
  const linhas = c.simulado.itens.map(function (it) {
    const d = disc.filter(function (x) { return x.nome === disciplinaOficial_(it.disciplina, disc); })[0];
    const peso = d ? d.peso : '';
    return [parseISO_(c.data), it.disciplina, it.questoes, it.acertos, it.questoes ? it.acertos / it.questoes : 0,
      peso, peso ? it.acertos * peso : '', agora_()];
  });
  sh.getRange(sh.getLastRow() + 1, 1, linhas.length, 8).setValues(linhas);
  sh.getRange(2, 1, sh.getLastRow() - 1, 1).setNumberFormat('dd/MM/yyyy');
  sh.getRange(2, 5, sh.getLastRow() - 1, 1).setNumberFormat('0%');
}

/** Últimos N dias do Registro_Diario como objetos (mais recente por último). */
function registrosRecentes_(ss, iso, dias) {
  const sh = ss.getSheetByName(JE.ABAS_ALUNO.REGISTRO);
  if (!sh) return [];
  const desde = addDias_(iso, -(dias - 1));
  return lerObjetos_(sh).map(function (r) { r._iso = paraISO_(r['Data']); return r; })
    .filter(function (r) { return r._iso && r._iso >= desde && r._iso <= iso; })
    .sort(function (a, b) { return a._iso < b._iso ? -1 : 1; });
}

/** Último simulado semanal por disciplina: { nome: fração }. */
function ultimoSimuladoSemanal_(ss) {
  const sh = ss.getSheetByName(JE.ABAS_ALUNO.SIMULADOS);
  const out = {};
  if (!sh || sh.getLastRow() < 2) return out;
  const v = sh.getRange(2, 1, sh.getLastRow() - 1, 5).getValues()
    .sort(function (a, b) { return paraISO_(a[0]) < paraISO_(b[0]) ? -1 : 1; });
  v.forEach(function (r) { if (r[2] > 0) out[r[1]] = { fracao: r[3] / r[2], data: paraISO_(r[0]) }; });
  return out;
}
