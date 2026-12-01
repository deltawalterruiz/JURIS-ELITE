/**
 * JURIS ELITE · Motor de sugestões (Metodologia Walter & Diego)
 *
 * 1. Foco no Volume de Acertos Viáveis: para cada disciplina, pontos em aberto = pontos da prova x (1 - acerto atual).
 * 2. Pareto 80/20: o tempo vai para onde estão os pontos em aberto; matéria de peso baixo já dominada fica em manutenção.
 * 3. Prioridade P1 a P4 recalculada a cada check-in, a partir do desempenho REAL do aluno (checklist + simulados).
 * 4. Ordem de fundamentação: Constituição, lei, doutrina, jurisprudência, e fecho com questões da banca.
 * 5. Revisão espaçada D+1, D+7, D+30 e leitura da rotina (horas, sono, celular, TAF).
 *
 * Nenhuma sugestão promete aprovação. O texto é direto e acolhedor, sem travessão (regra da casa).
 */

/** Fotografia completa do aluno numa data: base do painel, do e-mail das 5h e do documento do Gemini. */
function snapshotAluno_(ss, m, iso) {
  const disciplinas = lerDisciplinas_(ss);
  const chk = lerChecklist_(ss);
  const topicos = chk ? chk.topicos : [];
  const simDiag = lerSimuladoDiagnostico_(ss);
  const simSem = ultimoSimuladoSemanal_(ss);

  // casa os rótulos de disciplina do checklist e dos simulados com os nomes oficiais da Escada
  const disc = disciplinas.map(function (d) {
    const ts = topicos.filter(function (t) { return disciplinaOficial_(t.disciplina, disciplinas) === d.nome; });
    const q = ts.reduce(function (s, t) { return s + t.questoes; }, 0);
    const a = ts.reduce(function (s, t) { return s + t.acertos; }, 0);
    const concl = ts.filter(function (t) { return t.status === 'Concluído' || t.status === 'Em Revisão'; }).length;

    let base = null, fonte = 'sem dado';
    Object.keys(simSem).forEach(function (k) { if (disciplinaOficial_(k, disciplinas) === d.nome) { base = simSem[k].fracao; fonte = 'simulado semanal'; } });
    if (base === null) Object.keys(simDiag).forEach(function (k) { if (disciplinaOficial_(k, disciplinas) === d.nome) { base = simDiag[k]; fonte = 'simulado diagnóstico'; } });

    let acerto;
    if (q > 0) {
      const w = Math.min(q, 60) / 60; // quanto mais questões no checklist, mais ele pesa
      acerto = base === null ? a / q : w * (a / q) + (1 - w) * base;
      fonte = base === null ? 'checklist' : 'checklist + ' + fonte;
    } else {
      acerto = base === null ? 0.3 : base; // sem dado: estimativa conservadora
    }
    const cobertura = ts.length ? concl / ts.length : 0;
    const emAberto = d.pontos * (1 - acerto);
    const proximo = ts.filter(function (t) { return t.status === 'Em Andamento'; })[0] ||
      ts.filter(function (t) { return t.status === 'Não Iniciado'; })[0] ||
      ts.filter(function (t) { return t.questoes > 0; }).sort(function (x, y) { return x.acertos / x.questoes - y.acertos / y.questoes; })[0] || null;
    return {
      nome: d.nome, peso: d.peso, pontos: d.pontos, questoesProva: d.questoes,
      acerto: acerto, fonte: fonte, questoesFeitas: q, acertosFeitos: a,
      topicos: ts.length, concluidos: concl, cobertura: cobertura,
      emAberto: emAberto, indice: emAberto * (1 + 0.5 * (1 - cobertura)),
      proximoTopico: proximo ? proximo.topico : ''
    };
  });

  // P1 a P4 pelo índice de acertos viáveis
  const ord = disc.slice().sort(function (x, y) { return y.indice - x.indice; });
  ord.forEach(function (d, i) {
    let p = i < 2 ? 1 : i < 4 ? 2 : i < 6 ? 3 : 4;
    if (d.peso <= 1 && d.acerto >= 0.7) p = 4; // manutenção
    d.prioridade = 'P' + p;
  });

  const regs = registrosRecentes_(ss, iso, 7);
  const regs14 = registrosRecentes_(ss, iso, 14);
  const soma = function (arr, k) { return arr.reduce(function (s, r) { return s + (Number(r[k]) || 0); }, 0); };
  const sonos = regs.slice(-3).map(function (r) { return Number(r['Sono (h)']); }).filter(function (x) { return x > 0; });
  const ultTaf = regs14.filter(function (r) { return Number(r['TAF (min)']) > 0; }).map(function (r) { return r._iso; }).pop() || '';

  const prova = paraISO_(m['Data da prova']);
  const dias = prova ? diasEntre_(iso, prova) : null;
  const pend = revisoesPendentes_(ss, iso);
  const q7 = soma(regs, 'Questões'), a7 = soma(regs, 'Acertos');

  return {
    id: m['ID'], nome: m['Nome'], primeiroNome: m['Primeiro nome'], linha: m['Linha'] || '',
    data: iso, diaSemana: diaSemana_(iso), dataProva: prova, diasProva: dias, fase: faseDaProva_(dias),
    perfil: lerCabecalhoPerfil_(ss),
    disciplinas: ord,
    checklist: {
      total: topicos.length,
      concluidos: topicos.filter(function (t) { return t.status === 'Concluído'; }).length,
      questoes: topicos.reduce(function (s, t) { return s + t.questoes; }, 0),
      acertos: topicos.reduce(function (s, t) { return s + t.acertos; }, 0)
    },
    topicosFracos: topicos.filter(function (t) { return t.questoes >= 10 && t.acertos / t.questoes < 0.6; })
      .sort(function (x, y) { return x.acertos / x.questoes - y.acertos / y.questoes; }).slice(0, 3),
    topicosProntos: topicos.filter(function (t) { return t.questoes >= 20 && t.acertos / t.questoes >= 0.8 && t.status === 'Em Andamento'; }).slice(0, 3),
    semana: {
      diasComCheckin: regs.length, horas: soma(regs, 'Horas líquidas'), meta: soma(regs, 'Horas planejadas'),
      questoes: q7, acertos: a7, revisoes: soma(regs, 'Revisões feitas'),
      sonoMedio: sonos.length ? sonos.reduce(function (s, x) { return s + x; }, 0) / sonos.length : null,
      celularPerto: regs.filter(function (r) { return r['Celular longe'] === 'NÃO'; }).length,
      ultimoTaf: ultTaf,
      pedidos: regs.filter(function (r) { return String(r['Pedido ao mentor']).trim(); }).map(function (r) { return isoBR_(r._iso) + ': ' + r['Pedido ao mentor']; }),
      dificuldades: regs.filter(function (r) { return String(r['Maior dificuldade']).trim(); }).map(function (r) { return isoBR_(r._iso) + ': ' + r['Maior dificuldade']; })
    },
    ultimoCheckin: regs.length ? regs[regs.length - 1]._iso : paraISO_(m['Último check-in']),
    sequencia: sequencia_(regs14, iso),
    revisoes: { pendentes: pend.length, atrasadas: pend.filter(function (r) { return r.atrasada; }).length, lista: pend.slice(0, 8) },
    cronogramaHoje: cronogramaDoDia_(ss, iso),
    temTAF: /gmm|guarda/i.test(String(m['Linha']) + ' ' + ss.getName())
  };
}

function faseDaProva_(dias) {
  if (dias === null) return 'Sem data de prova';
  if (dias < 0) return 'Pós-prova';
  if (dias === 0) return 'Dia da prova';
  if (dias <= 15) return 'Reta final';
  if (dias <= 45) return 'Consolidação';
  return 'Construção';
}

/** Dias seguidos com check-in, contando até hoje (ou até ontem, se hoje ainda não houve envio). */
function sequencia_(regs, iso) {
  const datas = regs.map(function (r) { return r._iso; });
  let d = datas.indexOf(iso) >= 0 ? iso : addDias_(iso, -1), n = 0;
  while (datas.indexOf(d) >= 0) { n += 1; d = addDias_(d, -1); }
  return n;
}

function p100_(f) { return Math.round(f * 100) + '%'; }
function pts_(x) { return String(Math.round(x * 10) / 10).replace('.', ','); }

/**
 * Lista de sugestões ordenada (prioridade 1 = mais urgente). contexto: 'checkin' | 'email'
 * Cada item: { prioridade, tipo, titulo, texto }
 */
function gerarSugestoes_(s, contexto) {
  const out = [];
  const add = function (p, tipo, titulo, texto) { out.push({ prioridade: p, tipo: tipo, titulo: titulo, texto: texto }); };

  // 0. sumiu: só no e-mail das 5h
  if (contexto === 'email' && s.ultimoCheckin && diasEntre_(s.ultimoCheckin, s.data) >= 3) {
    add(1, 'retomada', 'Vamos retomar hoje',
      'Seu último check-in foi em ' + isoBR_(s.ultimoCheckin) + '. Não precisa compensar tudo de uma vez: cumpra a janela principal de hoje e registre no formulário. Constância vence intensidade.');
  }

  // 1. disciplinas P1: onde estão os acertos viáveis
  s.disciplinas.filter(function (d) { return d.prioridade === 'P1'; }).forEach(function (d) {
    add(1, 'prioridade', 'Prioridade da semana: ' + d.nome,
      'Ainda há cerca de ' + pts_(d.emAberto) + ' pontos em aberto nesta matéria (peso ' + d.peso + ', acerto estimado de ' + p100_(d.acerto) + ').' +
      (d.proximoTopico ? ' Próximo passo: ' + d.proximoTopico + '.' : '') +
      ' Siga a ordem da casa: Constituição, lei seca, doutrina e jurisprudência, fechando com questões da banca.');
  });

  // 2. tópicos fracos
  s.topicosFracos.slice(0, 2).forEach(function (t) {
    add(1, 'reforco', 'Reforço: ' + t.topico,
      'Acerto de ' + p100_(t.acertos / t.questoes) + ' em ' + t.questoes + ' questões. Antes da próxima bateria, releia a lei seca do tópico e anote no caderno de erros o motivo de cada erro (conteúdo, leitura ou pegadinha).');
  });

  // 3. revisões
  if (s.revisoes.atrasadas > 0) {
    add(1, 'revisao', s.revisoes.atrasadas + ' revisão(ões) atrasada(s)',
      'Comece pelas de D+1: são as que mais seguram a memória. Uma revisão leva de 10 a 20 minutos (lei seca grifada e 5 questões).');
  } else if (s.revisoes.pendentes > 0) {
    add(2, 'revisao', s.revisoes.pendentes + ' revisão(ões) para hoje',
      'Faça antes do conteúdo novo. Marque no check-in para o sistema agendar a próxima etapa.');
  }

  // 4. horas da semana
  const w = s.semana;
  if (w.diasComCheckin >= 3 && w.meta > 0) {
    const r = w.horas / w.meta;
    if (r < 0.8) {
      add(1, 'rotina', 'Horas abaixo do planejado',
        'Foram ' + horasTxt_(w.horas) + ' de ' + horasTxt_(w.meta) + ' previstas nos últimos 7 dias (' + p100_(r) + '). Proteja a janela principal do seu cronograma e, no dia mais pesado, cumpra o mínimo: nunca zerar.');
    } else if (r >= 1) {
      add(3, 'rotina', 'Meta de horas cumprida',
        horasTxt_(w.horas) + ' líquidas em 7 dias. Ótimo ritmo. Agora o ganho está na qualidade: questões comentadas e revisão no prazo.');
    }
  }

  // 5. tópico pronto para revisão
  s.topicosProntos.slice(0, 1).forEach(function (t) {
    add(2, 'avanco', 'Pode avançar: ' + t.topico,
      'Você está com ' + p100_(t.acertos / t.questoes) + ' em ' + t.questoes + ' questões. Marque como "Em Revisão" no próximo check-in e libere tempo para o tópico seguinte.');
  });

  // 6. manutenção (Pareto)
  const manut = s.disciplinas.filter(function (d) { return d.prioridade === 'P4' && d.peso <= 1 && d.acerto >= 0.7; });
  if (manut.length) {
    add(2, 'pareto', 'Só manutenção: ' + manut.map(function (d) { return d.nome; }).join(' e '),
      'Acerto já acima de 70% em matéria de peso baixo. Faça de 10 a 15 questões por semana e leve o tempo extra para as matérias de maior peso.');
  }

  // 7. fase da prova
  if (s.fase === 'Reta final') {
    add(1, 'fase', 'Reta final: ' + s.diasProva + ' dias para a prova',
      'Nada de conteúdo novo de baixa incidência. Lei seca, revisão do caderno de erros e simulado no horário da prova.');
  } else if (s.fase === 'Consolidação') {
    add(2, 'fase', 'Fase de consolidação: ' + s.diasProva + ' dias para a prova',
      'Um simulado completo por semana, no tempo da prova, e devolutiva por disciplina no formulário de domingo.');
  }

  // 8. sono e celular
  if (w.sonoMedio !== null && w.sonoMedio < 6) {
    add(2, 'sono', 'Sono curto nos últimos dias',
      'Média de ' + String(Math.round(w.sonoMedio * 10) / 10).replace('.', ',') + 'h. Memória de longo prazo se consolida dormindo: horário fixo para deitar e sem telas na última meia hora.');
  }
  if (w.celularPerto >= 2) {
    add(2, 'foco', 'Celular por perto em ' + w.celularPerto + ' dias',
      'Use o ciclo 50/10: 50 minutos de estudo com o aparelho em outro cômodo e 10 minutos de pausa ativa.');
  }

  // 9. TAF (linha Guarda)
  if (s.temTAF && s.fase !== 'Pós-prova') {
    const sem = !w.ultimoTaf || diasEntre_(w.ultimoTaf, s.data) > 7;
    if (sem) add(3, 'taf', 'TAF sem treino registrado há mais de 7 dias',
      'O TAF é eliminatório. Retome 3 vezes por semana nos dias de folga, de 30 a 40 minutos, sem exaustão.');
  }

  return out.sort(function (a, b) { return a.prioridade - b.prioridade; }).slice(0, 7);
}
