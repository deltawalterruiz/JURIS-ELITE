/**
 * JURIS ELITE · Web App (endpoint chamado pela página do GitHub Pages)
 *
 * GET  ?acao=perfil&m=JE-XXXXXXXX[&data=AAAA-MM-DD]  -> dados para montar o formulário personalizado
 * GET  ?acao=status                                  -> teste de vida
 * POST corpo text/plain com JSON { acao:'checkin', codigo, ... } -> grava tudo e devolve sugestões
 *
 * A página envia text/plain para evitar a pré-verificação CORS (o Apps Script não responde OPTIONS).
 * Publicar: Implantar > Nova implantação > App da Web > Executar como: Eu > Quem pode acessar: Qualquer pessoa.
 */

const TIPOS_DIA_ = { plantao: 'Plantão', folga: 'Folga', normal: 'Dia de estudo', descanso: 'Descanso' };

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

/** Limite simples de tentativas (por código e global para códigos inválidos). */
function limite_(chave, max, segundos) {
  const cache = CacheService.getScriptCache();
  const n = Number(cache.get(chave) || 0) + 1;
  cache.put(chave, String(n), segundos);
  return n <= max;
}

function doGet(e) {
  const p = (e && e.parameter) || {};
  try {
    if (p.acao === 'status') return json_({ ok: true, versao: JE.VERSAO, agora: agora_() });
    if (p.acao !== 'perfil') return json_({ ok: false, erro: 'Ação inválida.' });

    const m = mentorandoPorCodigo_(p.m);
    if (!m) {
      limite_('invalidos', 300, 3600);
      return json_({ ok: false, erro: 'Código de acesso não encontrado. Confira o link enviado pela equipe ou fale com a Juris Elite no WhatsApp.' });
    }
    if (!limite_('get_' + m['ID'], 120, 3600)) return json_({ ok: false, erro: 'Muitas consultas em pouco tempo. Tente de novo em alguns minutos.' });

    const iso = dataValida_(p.data);
    const ss = SpreadsheetApp.openById(m['Planilha ID']);
    prepararPlanilhaAluno_(ss);
    const s = snapshotAluno_(ss, m, iso);
    const chk = lerChecklist_(ss);
    const reg = ss.getSheetByName(JE.ABAS_ALUNO.REGISTRO);

    return json_({
      ok: true,
      aluno: {
        primeiroNome: m['Primeiro nome'], linha: m['Linha'] || '', dataProva: s.dataProva ? isoBR_(s.dataProva) : '',
        diasProva: s.diasProva, fase: s.fase, sequencia: s.sequencia, temTAF: s.temTAF,
        consentimento: !!m['Consentimento em'], planilhaUrl: m['Planilha URL'], regime: (s.perfil && s.perfil.regime) || ''
      },
      hoje: {
        data: iso, diaSemana: s.diaSemana, disciplinas: s.cronogramaHoje.disciplinas, metaQuestoes: s.cronogramaHoje.metaQuestoes,
        horas: s.cronogramaHoje.horas, horasTexto: s.cronogramaHoje.horasTexto, foco: s.cronogramaHoje.foco,
        jaEnviado: reg ? linhaRegistroDoDia_(reg, iso) > 0 : false
      },
      disciplinas: s.disciplinas.map(function (d) {
        return { nome: d.nome, prioridade: d.prioridade, peso: d.peso, pontos: d.pontos, acerto: Math.round(d.acerto * 100), proximoTopico: d.proximoTopico };
      }),
      topicos: (chk ? chk.topicos : []).map(function (t) {
        return {
          linha: t.linha, disciplina: t.disciplina, topico: t.topico, status: t.status, questoes: t.questoes, acertos: t.acertos,
          oficial: disciplinaOficial_(t.disciplina, s.disciplinas)
        };
      }),
      revisoes: s.revisoes.lista.map(function (r) { return { linha: r.linha, data: isoBR_(r.data), etapa: r.etapa, disciplina: r.disciplina, topico: r.topico, atrasada: r.atrasada }; }),
      semana: { horas: s.semana.horas, meta: s.semana.meta, questoes: s.semana.questoes, acertos: s.semana.acertos, dias: s.semana.diasComCheckin },
      sugestoes: gerarSugestoes_(s, 'checkin').slice(0, 4)
    });
  } catch (err) {
    log_('ERRO', 'doGet', String(err && err.stack || err));
    return json_({ ok: false, erro: 'Não foi possível carregar seu painel agora. Tente de novo em instantes.' });
  }
}

function doPost(e) {
  let p;
  try { p = JSON.parse((e && e.postData && e.postData.contents) || '{}'); } catch (err) { return json_({ ok: false, erro: 'Envio inválido.' }); }
  if (p.site) return json_({ ok: true, mensagem: 'Recebido.' }); // campo-armadilha preenchido: robô
  if (p.acao !== 'checkin') return json_({ ok: false, erro: 'Ação inválida.' });

  const m = mentorandoPorCodigo_(p.codigo);
  if (!m) { limite_('invalidos', 300, 3600); return json_({ ok: false, erro: 'Código de acesso não encontrado.' }); }
  if (!limite_('post_' + m['ID'], 20, 3600)) return json_({ ok: false, erro: 'Muitos envios em pouco tempo. Aguarde alguns minutos.' });
  if (!m['Consentimento em'] && p.consentimento !== true) {
    return json_({ ok: false, erro: 'Para registrar o check-in, marque a autorização de uso dos dados no fim do formulário.' });
  }

  const lock = LockService.getScriptLock();
  if (!lock.tryLock(25000)) return json_({ ok: false, erro: 'Sistema ocupado. Tente de novo em 1 minuto.' });
  try {
    const ss = SpreadsheetApp.openById(m['Planilha ID']);
    const c = montarCheckin_(p, ss);
    const res = gravarCheckinAluno_(ss, c);

    const campos = { 'Último check-in': isoBR_(c.data) };
    if (!m['Consentimento em'] && p.consentimento === true) campos['Consentimento em'] = agora_();
    const s = snapshotAluno_(ss, m, hoje_());
    campos['Sequência (dias)'] = s.sequencia;
    atualizarMentorando_(m, campos);

    const sug = gerarSugestoes_(s, 'checkin');
    escreverPainel_(ss, s, sug, retornoGeminiDoDia_(m['ID'], hoje_()));
    registrarCheckinCentral_(m, c, sug);
    if (c.pedido) avisarPedidoMentor_(m, c);

    return json_({
      ok: true,
      mensagem: res.substituiu ? 'Check-in de ' + isoBR_(c.data) + ' atualizado. Vale o último envio do dia.' : 'Check-in de ' + isoBR_(c.data) + ' registrado na sua planilha.',
      resumo: {
        questoes: c.totalQuestoes, acertos: c.totalAcertos, horas: c.horasLiquidas, meta: c.horasPlanejadas,
        sequencia: s.sequencia, coberturaEdital: res.resumo ? pctTxt_(res.resumo.concluidos, res.resumo.total) : '',
        revisoesAgendadas: res.estudados.length * JE.REVISAO_ETAPAS.length
      },
      sugestoes: sug.slice(0, 5),
      planilhaUrl: m['Planilha URL']
    });
  } catch (err) {
    log_('ERRO', 'doPost', m['ID'] + ': ' + String(err && err.stack || err));
    return json_({ ok: false, erro: 'Não foi possível gravar agora. Seu rascunho ficou salvo neste aparelho: tente de novo em instantes.' });
  } finally {
    lock.releaseLock();
  }
}

/** Aceita a data enviada só se estiver entre 3 dias atrás e hoje. */
function dataValida_(v) {
  const h = hoje_();
  const iso = paraISO_(v);
  if (!iso || iso > h || iso < addDias_(h, -3)) return h;
  return iso;
}

function bool_(v) { return v === true || v === 'true' || v === 'on' || v === 1 || v === '1'; }

/** Normaliza e valida tudo o que veio da página. */
function montarCheckin_(p, ss) {
  const data = dataValida_(p.data);
  const tipo = TIPOS_DIA_.hasOwnProperty(p.tipoDia) ? p.tipoDia : 'normal';
  const crono = cronogramaDoDia_(ss, data);

  const blocos = {};
  ['janela', 'almoco', 'manha', 'tarde', 'fimTarde', 'extra'].forEach(function (k) { blocos[k] = bool_(p.blocos && p.blocos[k]); });

  const tarefas = (Array.isArray(p.tarefasDia) ? p.tarefasDia : []).slice(0, 6).map(function (t) {
    return { disciplina: safe_(t && t.disciplina, 150), feita: bool_(t && t.feita) };
  }).filter(function (t) { return t.disciplina; });

  const porLinha = {};
  (Array.isArray(p.topicos) ? p.topicos : []).slice(0, 25).forEach(function (t) {
    if (!t) return;
    const linha = Math.round(num_(t.linha, 0, 5000, 0));
    const q = Math.round(num_(t.questoes, 0, 500, 0));
    const a = Math.round(num_(t.acertos, 0, q, 0));
    const st = STATUS_TOPICO_.indexOf(t.status) >= 0 ? t.status : '';
    if (!linha || (!q && !st)) return;
    const k = String(linha);
    if (!porLinha[k]) porLinha[k] = { linha: linha, topico: safe_(t.topico, 300), disciplina: safe_(t.disciplina, 150), questoes: 0, acertos: 0, status: '' };
    porLinha[k].questoes += q;
    porLinha[k].acertos += a;
    if (st) porLinha[k].status = st;
  });
  const topicos = Object.keys(porLinha).map(function (k) { return porLinha[k]; });

  const sim = (p.simulado && Array.isArray(p.simulado.itens) ? p.simulado.itens : []).slice(0, 12).map(function (it) {
    const q = Math.round(num_(it && it.questoes, 0, 200, 0));
    return { disciplina: safe_(it && it.disciplina, 150), questoes: q, acertos: Math.round(num_(it && it.acertos, 0, q, 0)) };
  }).filter(function (it) { return it.disciplina && it.questoes > 0; });

  const dest = ['Prof. Walter', 'Prof. Diego', 'Ambos'].indexOf(p.destinatario) >= 0 ? p.destinatario : 'Ambos';

  const c = {
    data: data, tipoDia: tipo, tipoDiaRotulo: TIPOS_DIA_[tipo],
    horasPlanejadas: horasPlanejadas_(crono, tipo),
    horasLiquidas: Math.round(num_(p.horasLiquidas, 0, 16, 0) * 4) / 4,
    blocos: blocos, tarefasDia: tarefas, topicos: topicos,
    revisoesFeitas: (Array.isArray(p.revisoesFeitas) ? p.revisoesFeitas : []).slice(0, 60).map(function (x) { return Math.round(num_(x, 0, 100000, 0)); }).filter(Boolean),
    leiSecaMin: Math.round(num_(p.leiSecaMin, 0, 600, 0)),
    cadernoErros: bool_(p.cadernoErros),
    simulado: { itens: sim },
    taf: { minutos: Math.round(num_(p.taf && p.taf.minutos, 0, 300, 0)), km: num_(p.taf && p.taf.km, 0, 50, 0), tipo: safe_(p.taf && p.taf.tipo, 120) },
    sono: num_(p.sono, 0, 14, ''), energia: Math.round(num_(p.energia, 1, 5, 3)), foco: Math.round(num_(p.foco, 1, 5, 3)),
    celularLonge: bool_(p.celularLonge),
    dificuldade: safe_(p.dificuldade, 800), pegadinha: safe_(p.pegadinha, 800), vitoria: safe_(p.vitoria, 500),
    pedido: safe_(p.pedido, 1000), destinatario: dest
  };
  c.totalQuestoes = topicos.reduce(function (s, t) { return s + t.questoes; }, 0);
  c.totalAcertos = topicos.reduce(function (s, t) { return s + t.acertos; }, 0);
  return c;
}
