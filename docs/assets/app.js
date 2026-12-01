/* JURIS ELITE · Área do Mentorando · check-in diário
   Fala com o Web App do Apps Script (config.js > API_URL). Sem rastreamento, sem cookies.
   ?m=JE-XXXXXXXX abre direto o painel do aluno. ?demo=1 mostra a página com dados fictícios. */
(function () {
  'use strict';

  var CFG = window.JE_CONFIG || {};
  var API = (CFG.API_URL || '').trim();
  var WHATS = CFG.WHATSAPP || '5594991277972';
  var qs = new URLSearchParams(location.search);
  var DEMO = qs.get('demo') === '1' || !API;

  var STATUS = ['Não Iniciado', 'Em Andamento', 'Em Revisão', 'Concluído'];
  var BLOCOS = [
    ['janela', 'Janela principal da noite'], ['almoco', 'Almoço ativo (lei seca)'], ['manha', 'Bloco da manhã'],
    ['tarde', 'Bloco da tarde (questões)'], ['fimTarde', 'Fim de tarde (revisão)'], ['extra', 'Bloco extra']
  ];
  var DIAS = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];

  var estado = { codigo: '', perfil: null, data: '', tipoDia: '', energia: 3, foco: 3, destinatario: 'Ambos' };
  var $ = function (id) { return document.getElementById(id); };

  /* ---------- armazenamento local (protegido: pode não existir) ---------- */
  var mem = {};
  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return mem[k] || null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) { mem[k] = v; } }
  function lsDel(k) { try { localStorage.removeItem(k); } catch (e) { delete mem[k]; } }

  /* ---------- utilitários ---------- */
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function isoLocal(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function br(iso) { var p = iso.split('-'); return p[2] + '/' + p[1] + '/' + p[0]; }
  function horasTxt(h) { var t = Math.round(h * 60), hh = Math.floor(t / 60), mm = t % 60; return hh + 'h' + (mm ? String(mm).padStart(2, '0') : ''); }
  function pct(a, q) { return q > 0 ? Math.round(a / q * 100) + '%' : '0%'; }
  function linkWhats(msg) { return 'https://wa.me/' + WHATS + '?text=' + encodeURIComponent(msg); }
  function mostrar(id) {
    ['tela-codigo', 'tela-carregando', 'tela-erro', 'tela-form', 'tela-ok'].forEach(function (t) { $(t).hidden = t !== id; });
    window.scrollTo(0, 0);
  }
  function chaveRascunho() { return 'je_rascunho_' + estado.codigo + '_' + estado.data; }

  document.querySelectorAll('[data-whats]').forEach(function (a) {
    a.href = linkWhats('Olá, equipe Juris Elite! Sou mentorando e preciso de ajuda com o check-in diário.');
    a.target = '_blank'; a.rel = 'noopener';
  });

  /* ---------- API ---------- */
  function apiGet(params) {
    if (DEMO) return new Promise(function (ok) { setTimeout(function () { ok(demoPerfil(params.data)); }, 350); });
    var u = API + '?' + new URLSearchParams(params).toString();
    return fetch(u, { method: 'GET', redirect: 'follow' }).then(function (r) { return r.json(); });
  }
  function apiPost(corpo) {
    if (DEMO) return new Promise(function (ok) { setTimeout(function () { ok(demoResposta(corpo)); }, 600); });
    // text/plain evita a pré-verificação CORS, que o Apps Script não atende
    return fetch(API, { method: 'POST', redirect: 'follow', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(corpo) })
      .then(function (r) { return r.json(); });
  }

  /* ---------- início ---------- */
  function iniciar() {
    var cod = (qs.get('m') || lsGet('je_codigo') || '').toUpperCase().trim();
    if (DEMO && !cod) cod = 'JE-DEMO2026';
    if (!cod) { mostrar('tela-codigo'); return; }
    estado.codigo = cod;
    estado.data = isoLocal(new Date());
    carregar();
  }

  function carregar() {
    mostrar('tela-carregando');
    apiGet({ acao: 'perfil', m: estado.codigo, data: estado.data }).then(function (r) {
      if (!r || !r.ok) throw new Error((r && r.erro) || 'Resposta inválida do servidor.');
      lsSet('je_codigo', estado.codigo);
      if (qs.get('m')) history.replaceState(null, '', location.pathname + (DEMO && qs.get('demo') ? '?demo=1' : ''));
      estado.perfil = r;
      montar();
      mostrar('tela-form');
    }).catch(function (e) {
      $('erro-texto').textContent = e.message || 'Falha de conexão. Verifique a internet e tente de novo.';
      mostrar('tela-erro');
    });
  }

  $('form-codigo').addEventListener('submit', function (ev) {
    ev.preventDefault();
    var v = $('codigo').value.toUpperCase().replace(/\s/g, '');
    if (!/^JE-[A-Z0-9]{8}$/.test(v)) { $('codigo-erro').textContent = 'O código tem o formato JE- seguido de 8 letras ou números.'; $('codigo-erro').hidden = false; return; }
    estado.codigo = v; estado.data = isoLocal(new Date()); carregar();
  });

  document.addEventListener('click', function (ev) {
    var a = ev.target.closest('[data-acao]');
    if (!a) return;
    if (a.dataset.acao === 'trocar-codigo') { lsDel('je_codigo'); estado.codigo = ''; $('codigo').value = ''; mostrar('tela-codigo'); }
    if (a.dataset.acao === 'novo') { carregar(); }
  });

  /* ---------- montagem do formulário ---------- */
  function montar() {
    var P = estado.perfil, A = P.aluno, H = P.hoje;

    $('hero-titulo').textContent = 'Olá, ' + A.primeiroNome + '. Hora do check-in.';
    $('hero-sub').textContent = 'Registre o estudo de ' + H.diaSemana + ', ' + br(H.data) + '. Sua planilha, suas prioridades e suas revisões se atualizam na hora.';
    var chips = [];
    if (A.diasProva != null && A.diasProva >= 0) chips.push('<span class="je-chip je-chip--ambar"><strong>' + A.diasProva + '</strong> dias para a prova</span>');
    if (A.linha) chips.push('<span class="je-chip">' + esc(A.linha) + '</span>');
    if (A.fase) chips.push('<span class="je-chip">Fase: <strong>' + esc(A.fase) + '</strong></span>');
    chips.push('<span class="je-chip">Sequência: <strong>' + (A.sequencia || 0) + '</strong> ' + (A.sequencia === 1 ? 'dia' : 'dias') + '</span>');
    if (H.jaEnviado) chips.push('<span class="je-chip">Já enviado hoje: <strong>o novo envio substitui</strong></span>');
    $('hero-chips').innerHTML = chips.join(''); $('hero-chips').hidden = false;

    // datas: hoje e até 3 dias atrás
    var sel = $('data'); sel.innerHTML = '';
    for (var i = 0; i <= 3; i++) {
      var d = new Date(); d.setDate(d.getDate() - i);
      var iso = isoLocal(d);
      var o = document.createElement('option'); o.value = iso;
      o.textContent = (i === 0 ? 'Hoje, ' : i === 1 ? 'Ontem, ' : DIAS[d.getDay()] + ', ') + br(iso);
      if (iso === estado.data) o.selected = true;
      sel.appendChild(o);
    }
    sel.onchange = function () { salvarRascunho(); estado.data = sel.value; carregar(); };

    // tipo de dia
    var e12x36 = /12\s*x\s*36|plant/i.test(A.regime || '') || (H.horas && (H.horas.plantao || H.horas.folga));
    var tipos = e12x36 ? [['plantao', 'Plantão'], ['folga', 'Folga'], ['descanso', 'Descanso']] : [['normal', 'Dia de estudo'], ['descanso', 'Descanso']];
    if (!tipos.some(function (t) { return t[0] === estado.tipoDia; })) estado.tipoDia = tipos[0][0];
    segmentado($('tipo-dia'), tipos, estado.tipoDia, function (v) { estado.tipoDia = v; metaDia(); salvarRascunho(); });
    metaDia();

    // tarefas do cronograma
    $('tarefa-titulo').textContent = 'Disciplinas de ' + H.diaSemana;
    $('tarefas').innerHTML = H.disciplinas.length ? H.disciplinas.map(function (d, i) {
      return '<label class="je-check"><input type="checkbox" data-tarefa="' + i + '"><span><strong>' + esc(d) + '</strong>' +
        (H.metaQuestoes ? '<small>Meta: ' + esc(H.metaQuestoes) + '</small>' : '') + '</span></label>';
    }).join('') : '<p class="je-apoio">Seu cronograma não tem disciplina fixa para hoje. Registre abaixo o que estudou.</p>';
    $('tarefa-foco').textContent = H.foco ? 'Foco do dia: ' + H.foco : '';
    $('tarefa-foco').hidden = !H.foco;

    // blocos
    $('blocos').innerHTML = BLOCOS.map(function (b) {
      return '<label class="je-check"><input type="checkbox" data-bloco="' + b[0] + '"><span>' + b[1] + '</span></label>';
    }).join('');

    // tópicos
    $('topicos').innerHTML = '';
    adicionarTopico();

    // revisões
    var R = P.revisoes || [];
    $('cartao-revisoes').hidden = false;
    $('revisoes').innerHTML = R.length ? R.map(function (r) {
      return '<label class="je-check"><input type="checkbox" data-revisao="' + r.linha + '"><span><strong>' + esc(r.etapa) + ' · ' + esc(r.topico) + '</strong>' +
        (r.atrasada ? '<span class="je-etiqueta je-etiqueta--atraso">ATRASADA</span>' : '') +
        '<small>' + esc(r.disciplina) + ' · prevista para ' + esc(r.data) + '</small></span></label>';
    }).join('') : '<p class="je-apoio">Nenhuma revisão programada até hoje. Cada tópico estudado gera revisões em D+1, D+7 e D+30.</p>';

    // simulado
    var D = P.disciplinas || [];
    $('simulado').innerHTML = '<div class="je-tabela-sim__linha cab"><span>Disciplina</span><span>Questões</span><span>Acertos</span></div>' +
      D.map(function (d, i) {
        return '<div class="je-tabela-sim__linha"><span>' + esc(d.nome) + '</span>' +
          '<input type="number" min="0" max="200" inputmode="numeric" data-sim-q="' + i + '" aria-label="Questões de ' + esc(d.nome) + '">' +
          '<input type="number" min="0" max="200" inputmode="numeric" data-sim-a="' + i + '" aria-label="Acertos de ' + esc(d.nome) + '"></div>';
      }).join('');
    $('cartao-simulado').open = new Date(estado.data + 'T12:00:00').getDay() === 0;

    // escalas e destinatário
    document.querySelectorAll('[data-escala]').forEach(function (el) {
      var k = el.dataset.escala;
      segmentado(el, [1, 2, 3, 4, 5].map(function (n) { return [n, String(n)]; }), estado[k], function (v) { estado[k] = v; salvarRascunho(); });
    });
    segmentado($('destinatario'), [['Prof. Walter', 'Prof. Walter'], ['Prof. Diego', 'Prof. Diego'], ['Ambos', 'Ambos']], estado.destinatario,
      function (v) { estado.destinatario = v; salvarRascunho(); });

    $('bloco-taf').hidden = !A.temTAF;
    $('cartao-consentimento').hidden = !!A.consentimento;

    // lateral
    $('prioridades').innerHTML = D.map(function (d) {
      return '<li><span class="je-p je-p--' + d.prioridade + '">' + d.prioridade + '</span><span>' + esc(d.nome) + '</span><span class="pct">' + d.acerto + '%</span></li>';
    }).join('');
    $('sugestoes').innerHTML = (P.sugestoes || []).map(sugHtml).join('') || '<p class="je-apoio">Siga o cronograma do dia.</p>';
    var S = P.semana || {};
    $('semana').innerHTML = '<dt>Check-ins</dt><dd>' + (S.dias || 0) + ' de 7</dd>' +
      '<dt>Horas líquidas</dt><dd>' + horasTxt(S.horas || 0) + (S.meta ? ' de ' + horasTxt(S.meta) : '') + '</dd>' +
      '<dt>Questões</dt><dd>' + (S.questoes || 0) + '</dd><dt>Acerto</dt><dd>' + pct(S.acertos || 0, S.questoes || 0) + '</dd>';

    restaurarRascunho();
    atualizarPlacar();
  }

  function sugHtml(s) {
    return '<div class="je-sugestao je-sugestao--' + s.prioridade + '"><strong>' + esc(s.titulo) + '</strong><p>' + esc(s.texto) + '</p></div>';
  }

  function segmentado(el, opcoes, atual, aoMudar) {
    el.innerHTML = opcoes.map(function (o) {
      return '<button type="button" role="radio" aria-checked="' + (String(o[0]) === String(atual)) + '" data-v="' + esc(o[0]) + '">' + esc(o[1]) + '</button>';
    }).join('');
    el.onclick = function (ev) {
      var b = ev.target.closest('button'); if (!b) return;
      el.querySelectorAll('button').forEach(function (x) { x.setAttribute('aria-checked', String(x === b)); });
      var v = b.dataset.v; aoMudar(/^\d+$/.test(v) ? Number(v) : v);
    };
  }

  function metaDia() {
    var H = estado.perfil.hoje, h = H.horas || {}, t = estado.tipoDia, meta;
    if (t === 'descanso') meta = 0;
    else if (t === 'plantao') meta = h.plantao || 2;
    else if (t === 'folga') meta = h.folga || 4;
    else meta = h.outro || h.folga || h.plantao || 4;
    $('meta-dia').innerHTML = t === 'descanso'
      ? 'Dia de descanso combinado com a mentoria. Registre mesmo assim: descanso também faz parte do plano.'
      : 'Meta de hoje: <strong>' + horasTxt(meta) + ' líquidas</strong>' + (H.horasTexto ? ' <span class="je-apoio">(' + esc(H.horasTexto) + ')</span>' : '') + '. No dia pesado, a regra é não zerar.';
  }

  /* ---------- tópicos ---------- */
  function opcoesTopicos() {
    var P = estado.perfil, prio = {};
    (P.disciplinas || []).forEach(function (d) { prio[d.nome] = d.prioridade; });
    var grupos = {}, ordem = [];
    (P.topicos || []).forEach(function (t) {
      var g = t.disciplina;
      if (!grupos[g]) { grupos[g] = []; ordem.push(g); }
      grupos[g].push(t);
    });
    var html = '<option value="">Escolha o tópico do edital</option>';
    ordem.forEach(function (g) {
      var p = prio[grupos[g][0].oficial] ? ' (' + prio[grupos[g][0].oficial] + ')' : '';
      html += '<optgroup label="' + esc(g + p) + '">' + grupos[g].map(function (t) {
        var marca = t.status === 'Concluído' ? ' ✓' : t.status === 'Em Andamento' ? ' ·' : '';
        return '<option value="' + t.linha + '">' + esc(t.topico) + marca + '</option>';
      }).join('') + '</optgroup>';
    });
    return html;
  }

  function adicionarTopico(dados) {
    var box = document.createElement('div');
    box.className = 'je-topico';
    box.innerHTML =
      '<label class="je-campo" style="margin:0"><span>Tópico</span><select data-t="linha">' + opcoesTopicos() + '</select></label>' +
      '<div class="je-topico__linha">' +
      '<label class="je-campo"><span>Questões</span><input type="number" min="0" max="500" inputmode="numeric" data-t="questoes" placeholder="0"></label>' +
      '<label class="je-campo"><span>Acertos</span><input type="number" min="0" max="500" inputmode="numeric" data-t="acertos" placeholder="0"></label>' +
      '<label class="je-campo je-campo--status"><span>Status do tópico</span><select data-t="status"><option value="">Manter / automático</option>' +
      STATUS.map(function (s) { return '<option>' + s + '</option>'; }).join('') + '</select></label>' +
      '<div class="je-topico__pct">-</div></div>' +
      '<div class="je-topico__info"></div>' +
      '<button type="button" class="je-remover">Remover</button>';
    $('topicos').appendChild(box);
    if (dados) {
      box.querySelector('[data-t=linha]').value = dados.linha || '';
      box.querySelector('[data-t=questoes]').value = dados.questoes || '';
      box.querySelector('[data-t=acertos]').value = dados.acertos || '';
      box.querySelector('[data-t=status]').value = dados.status || '';
    }
    box.querySelector('.je-remover').onclick = function () { box.remove(); if (!$('topicos').children.length) adicionarTopico(); atualizarPlacar(); salvarRascunho(); };
    infoTopico(box);
  }

  function infoTopico(box) {
    var linha = Number(box.querySelector('[data-t=linha]').value);
    var t = (estado.perfil.topicos || []).filter(function (x) { return x.linha === linha; })[0];
    box.querySelector('.je-topico__info').textContent = t
      ? 'No checklist: ' + t.status + ' · ' + t.questoes + ' questões · ' + pct(t.acertos, t.questoes) + ' de acerto acumulado'
      : '';
    var q = Number(box.querySelector('[data-t=questoes]').value) || 0;
    var a = Number(box.querySelector('[data-t=acertos]').value) || 0;
    var el = box.querySelector('.je-topico__pct');
    el.textContent = q ? Math.round(Math.min(a, q) / q * 100) + '%' : '-';
    el.className = 'je-topico__pct' + (q ? (a / q >= 0.7 ? ' bom' : a / q < 0.5 ? ' fraco' : '') : '');
    var invalido = a > q || (q > 0 && !linha);
    box.classList.toggle('je-topico--erro', invalido);
  }

  $('add-topico').onclick = function () { adicionarTopico(); };
  $('topicos').addEventListener('input', function (ev) { var b = ev.target.closest('.je-topico'); if (b) infoTopico(b); atualizarPlacar(); });
  $('topicos').addEventListener('change', function (ev) { var b = ev.target.closest('.je-topico'); if (b) infoTopico(b); atualizarPlacar(); });

  function lerTopicos() {
    var mapa = {};
    (estado.perfil.topicos || []).forEach(function (t) { mapa[t.linha] = t; });
    return Array.prototype.map.call($('topicos').children, function (b) {
      var linha = Number(b.querySelector('[data-t=linha]').value) || 0;
      var t = mapa[linha] || {};
      return {
        linha: linha, topico: t.topico || '', disciplina: t.disciplina || '',
        questoes: Number(b.querySelector('[data-t=questoes]').value) || 0,
        acertos: Number(b.querySelector('[data-t=acertos]').value) || 0,
        status: b.querySelector('[data-t=status]').value
      };
    }).filter(function (t) { return t.linha && (t.questoes || t.status); });
  }

  function atualizarPlacar() {
    var T = lerTopicos(), q = 0, a = 0;
    T.forEach(function (t) { q += t.questoes; a += Math.min(t.acertos, t.questoes); });
    $('placar-q').textContent = q; $('placar-a').textContent = a; $('placar-p').textContent = pct(a, q);
  }

  /* ---------- horas ---------- */
  function horasMudou() { var h = Math.max(0, Math.min(16, Number($('horas').value) || 0)); $('horas-txt').textContent = horasTxt(h); }
  $('horas').addEventListener('input', horasMudou);
  document.querySelectorAll('.je-passo').forEach(function (b) {
    b.onclick = function () { var h = (Number($('horas').value) || 0) + Number(b.dataset.passo); $('horas').value = Math.max(0, Math.min(16, h)); horasMudou(); salvarRascunho(); };
  });

  /* ---------- coleta ---------- */
  function coletar() {
    var P = estado.perfil;
    var blocos = {};
    document.querySelectorAll('[data-bloco]').forEach(function (c) { blocos[c.dataset.bloco] = c.checked; });
    var tarefas = (P.hoje.disciplinas || []).map(function (d, i) {
      var c = document.querySelector('[data-tarefa="' + i + '"]');
      return { disciplina: d, feita: !!(c && c.checked) };
    });
    var sim = (P.disciplinas || []).map(function (d, i) {
      return { disciplina: d.nome, questoes: Number(document.querySelector('[data-sim-q="' + i + '"]').value) || 0, acertos: Number(document.querySelector('[data-sim-a="' + i + '"]').value) || 0 };
    }).filter(function (x) { return x.questoes > 0; });
    return {
      acao: 'checkin', codigo: estado.codigo, data: estado.data, tipoDia: estado.tipoDia,
      horasLiquidas: Number($('horas').value) || 0, blocos: blocos, tarefasDia: tarefas, topicos: lerTopicos(),
      revisoesFeitas: Array.prototype.map.call(document.querySelectorAll('[data-revisao]:checked'), function (c) { return Number(c.dataset.revisao); }),
      leiSecaMin: Number($('lei-seca').value) || 0, cadernoErros: $('caderno-erros').checked,
      simulado: { itens: sim },
      taf: { minutos: Number($('taf-min').value) || 0, km: Number($('taf-km').value) || 0, tipo: $('taf-tipo').value },
      sono: $('sono').value === '' ? '' : Number($('sono').value), energia: estado.energia, foco: estado.foco,
      celularLonge: $('celular-longe').checked,
      dificuldade: $('dificuldade').value, pegadinha: $('pegadinha').value, vitoria: $('vitoria').value,
      pedido: $('pedido').value, destinatario: estado.destinatario,
      consentimento: $('consentimento').checked, site: $('site').value
    };
  }

  /* ---------- rascunho automático ---------- */
  var tRasc;
  function salvarRascunho() {
    if (!estado.perfil) return;
    clearTimeout(tRasc);
    tRasc = setTimeout(function () { try { lsSet(chaveRascunho(), JSON.stringify(coletar())); } catch (e) { /* ignora */ } }, 300);
  }
  $('tela-form').addEventListener('input', salvarRascunho);
  $('tela-form').addEventListener('change', salvarRascunho);

  function restaurarRascunho() {
    var r; try { r = JSON.parse(lsGet(chaveRascunho()) || 'null'); } catch (e) { r = null; }
    if (!r) { horasMudou(); return; }
    estado.tipoDia = r.tipoDia || estado.tipoDia; estado.energia = r.energia || 3; estado.foco = r.foco || 3; estado.destinatario = r.destinatario || 'Ambos';
    document.querySelectorAll('#tipo-dia button').forEach(function (b) { b.setAttribute('aria-checked', String(b.dataset.v === estado.tipoDia)); });
    document.querySelectorAll('[data-escala]').forEach(function (el) { var k = el.dataset.escala; el.querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-checked', String(Number(b.dataset.v) === estado[k])); }); });
    document.querySelectorAll('#destinatario button').forEach(function (b) { b.setAttribute('aria-checked', String(b.dataset.v === estado.destinatario)); });
    metaDia();
    $('horas').value = r.horasLiquidas || 0;
    Object.keys(r.blocos || {}).forEach(function (k) { var c = document.querySelector('[data-bloco="' + k + '"]'); if (c) c.checked = r.blocos[k]; });
    (r.tarefasDia || []).forEach(function (t, i) { var c = document.querySelector('[data-tarefa="' + i + '"]'); if (c) c.checked = t.feita; });
    if (r.topicos && r.topicos.length) { $('topicos').innerHTML = ''; r.topicos.forEach(adicionarTopico); }
    (r.revisoesFeitas || []).forEach(function (l) { var c = document.querySelector('[data-revisao="' + l + '"]'); if (c) c.checked = true; });
    $('lei-seca').value = r.leiSecaMin || 0; $('caderno-erros').checked = !!r.cadernoErros;
    ((r.simulado && r.simulado.itens) || []).forEach(function (it) {
      (estado.perfil.disciplinas || []).forEach(function (d, i) {
        if (d.nome === it.disciplina) { document.querySelector('[data-sim-q="' + i + '"]').value = it.questoes; document.querySelector('[data-sim-a="' + i + '"]').value = it.acertos; }
      });
    });
    if (r.taf) { $('taf-min').value = r.taf.minutos || 0; $('taf-km').value = r.taf.km || ''; $('taf-tipo').value = r.taf.tipo || ''; }
    $('sono').value = r.sono === '' || r.sono == null ? '' : r.sono; $('celular-longe').checked = !!r.celularLonge;
    ['dificuldade', 'pegadinha', 'vitoria', 'pedido'].forEach(function (k) { $(k).value = r[k] || ''; });
    horasMudou();
  }

  /* ---------- envio ---------- */
  $('tela-form').addEventListener('submit', function (ev) {
    ev.preventDefault();
    var erro = $('form-erro'); erro.hidden = true;
    var c = coletar();
    var ruins = document.querySelectorAll('.je-topico--erro');
    if (ruins.length) { erro.textContent = 'Confira os tópicos marcados em vermelho: escolha o tópico e não informe mais acertos do que questões.'; erro.hidden = false; ruins[0].scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
    if (!$('cartao-consentimento').hidden && !c.consentimento) { erro.textContent = 'Marque a autorização no fim do formulário para registrar seu check-in.'; erro.hidden = false; $('cartao-consentimento').scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
    if (!c.horasLiquidas && !c.topicos.length && c.tipoDia !== 'descanso') {
      if (!confirm('Você não informou horas nem questões. Enviar assim mesmo?')) return;
    }
    var bt = $('enviar'); bt.disabled = true; bt.textContent = 'Enviando...';
    salvarRascunho();
    apiPost(c).then(function (r) {
      if (!r || !r.ok) throw new Error((r && r.erro) || 'Não foi possível registrar.');
      lsDel(chaveRascunho());
      sucesso(r, c);
    }).catch(function (e) {
      erro.innerHTML = esc(e.message || 'Falha de conexão.') + ' Seu rascunho está salvo neste aparelho. <a target="_blank" rel="noopener" href="' +
        linkWhats('Olá, equipe! Não consegui enviar meu check-in de ' + br(estado.data) + '.') + '">Avisar a equipe no WhatsApp</a>';
      erro.hidden = false;
    }).then(function () { bt.disabled = false; bt.textContent = 'Enviar check-in'; });
  });

  function sucesso(r, c) {
    var R = r.resumo || {};
    $('ok-titulo').textContent = 'Bom trabalho, ' + estado.perfil.aluno.primeiroNome + '!';
    $('ok-texto').textContent = r.mensagem || 'Check-in registrado.';
    $('ok-numeros').innerHTML =
      '<div><b>' + (R.questoes || 0) + '</b><span>questões</span></div>' +
      '<div><b>' + pct(R.acertos || 0, R.questoes || 0) + '</b><span>de acerto</span></div>' +
      '<div><b>' + horasTxt(R.horas || 0) + '</b><span>de ' + horasTxt(R.meta || 0) + ' previstas</span></div>' +
      '<div><b>' + (R.sequencia || 0) + '</b><span>dias seguidos</span></div>' +
      (R.revisoesAgendadas ? '<div><b>' + R.revisoesAgendadas + '</b><span>revisões agendadas</span></div>' : '');
    $('ok-sugestoes').innerHTML = (r.sugestoes || []).map(sugHtml).join('') || '<p>Siga o cronograma de amanhã.</p>';
    var link = r.planilhaUrl || estado.perfil.aluno.planilhaUrl;
    $('ok-planilha').hidden = !link; if (link) $('ok-planilha').href = link;
    estado.perfil.aluno.consentimento = true;
    mostrar('tela-ok');
  }

  /* ---------- dados fictícios para pré-visualização (?demo=1) ---------- */
  function demoPerfil(data) {
    var d = new Date((data || isoLocal(new Date())) + 'T12:00:00');
    var top = [
      ['Legislação Extravagante/Municipal', 'Lei Federal nº 13.022/2014 (Estatuto Geral das Guardas Municipais)', 'Em Andamento', 12, 9, 'Legislação Extravagante e Municipal GMM'],
      ['Legislação Extravagante/Municipal', 'Lei Federal nº 11.343/2006 (Lei de Drogas)', 'Não Iniciado', 0, 0, 'Legislação Extravagante e Municipal GMM'],
      ['Conhecimentos de Marabá', 'Hidrografia: rios Tocantins e Itacaiúnas', 'Em Andamento', 20, 15, 'Conhecimentos do Município de Marabá'],
      ['Direito Penal e Processual Penal', 'Prisão em Flagrante (arts. 301 a 310 CPP)', 'Não Iniciado', 0, 0, 'Noções de Direito Penal e Processual Penal'],
      ['Direito Administrativo', 'Atos Administrativos: requisitos e atributos', 'Não Iniciado', 0, 0, 'Noções de Direito Administrativo'],
      ['Língua Portuguesa', 'Concordância nominal e verbal', 'Concluído', 30, 25, 'Língua Portuguesa']
    ].map(function (t, i) { return { linha: 10 + i, disciplina: t[0], topico: t[1], status: t[2], questoes: t[3], acertos: t[4], oficial: t[5] }; });
    return {
      ok: true,
      aluno: { primeiroNome: 'Ana (exemplo)', linha: 'GMM Marabá', dataProva: '24/01/2027', diasProva: Math.max(0, Math.round((new Date('2027-01-24T12:00:00') - d) / 864e5)),
        fase: 'Construção', sequencia: 4, temTAF: true, consentimento: false, planilhaUrl: '', regime: '12x36' },
      hoje: { data: isoLocal(d), diaSemana: DIAS[d.getDay()], disciplinas: ['Conhecimentos do Município de Marabá', 'Noções de Direito Penal e Processual Penal'],
        metaQuestoes: '30 a 40 Questões', horas: { plantao: 2.25, folga: 4.5 }, horasTexto: 'Plantão: 2h15 | Folga: 4h30', foco: 'Geografia de Marabá e crimes contra a pessoa', jaEnviado: false },
      disciplinas: [
        { nome: 'Noções de Direito Penal e Processual Penal', prioridade: 'P1', peso: 4, acerto: 14 },
        { nome: 'Noções de Direito Administrativo', prioridade: 'P1', peso: 4, acerto: 0 },
        { nome: 'Legislação Extravagante e Municipal GMM', prioridade: 'P2', peso: 4, acerto: 52 },
        { nome: 'Noções de Direito Constitucional e DH', prioridade: 'P2', peso: 4, acerto: 25 },
        { nome: 'Língua Portuguesa', prioridade: 'P3', peso: 2, acerto: 61 },
        { nome: 'Conhecimentos do Município de Marabá', prioridade: 'P3', peso: 2, acerto: 66 },
        { nome: 'Matemática e Raciocínio Lógico', prioridade: 'P4', peso: 1, acerto: 20 },
        { nome: 'Noções de Informática', prioridade: 'P4', peso: 1, acerto: 40 }],
      topicos: top,
      revisoes: [{ linha: 2, data: br(isoLocal(d)), etapa: 'D+1', disciplina: 'Conhecimentos de Marabá', topico: 'Hidrografia: rios Tocantins e Itacaiúnas', atrasada: false },
        { linha: 3, data: '28/11/2026', etapa: 'D+7', disciplina: 'Língua Portuguesa', topico: 'Concordância nominal e verbal', atrasada: true }],
      semana: { horas: 14.5, meta: 19, questoes: 92, acertos: 61, dias: 5 },
      sugestoes: [
        { prioridade: 1, titulo: 'Prioridade da semana: Noções de Direito Penal e Processual Penal', texto: 'Ainda há cerca de 13,8 pontos em aberto nesta matéria (peso 4). Próximo passo: Prisão em Flagrante. Siga a ordem da casa: Constituição, lei seca, doutrina e jurisprudência, fechando com questões da banca.' },
        { prioridade: 1, titulo: '1 revisão atrasada', texto: 'Comece pelas de D+1: são as que mais seguram a memória.' },
        { prioridade: 2, titulo: 'Sono curto nos últimos dias', texto: 'Média de 5,5h. Horário fixo para deitar e sem telas na última meia hora.' }]
    };
  }
  function demoResposta(c) {
    var q = 0, a = 0; c.topicos.forEach(function (t) { q += t.questoes; a += t.acertos; });
    return { ok: true, mensagem: 'Modo demonstração: nada foi gravado. Com a API configurada, este check-in iria para a planilha do aluno.',
      resumo: { questoes: q, acertos: a, horas: c.horasLiquidas, meta: c.tipoDia === 'folga' ? 4.5 : 2.25, sequencia: 5, revisoesAgendadas: c.topicos.length * 3 },
      sugestoes: demoPerfil(c.data).sugestoes, planilhaUrl: '' };
  }

  iniciar();
})();
