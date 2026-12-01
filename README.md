# Juris Elite · Preparação para Carreiras Jurídicas

## Área do Mentorando (check-in diário)

Formulário de tarefas do mentorando, publicado no **GitHub Pages**, que grava tudo na **planilha individualizada** de cada aluno no Google Drive e conversa com o **Gemini** nos horários da rotina da casa.

Metodologia aplicada: **Prof. Walter Ruiz e Prof. Diego Souza** (Volume de Acertos Viáveis, Pareto 80/20, prioridades P1 a P4, revisão espaçada D+1, D+7, D+30, ordem Constituição, lei, doutrina, jurisprudência).

## Como funciona

```
Aluno abre o link pessoal (…/?m=JE-XXXXXXXX)
   │  GET perfil: cronograma do dia, tópicos do checklist, prioridades, revisões
   ▼
Página (docs/) ── POST check-in ──▶ Apps Script (Web App)
                                     ├─ Checklist_Edital_Questoes: status, questões, acertos, %, última data, totais
                                     ├─ Registro_Diario: uma linha por dia (reenvio substitui, não soma)
                                     ├─ Revisoes_Programadas: D+1, D+7, D+30 de cada tópico estudado
                                     ├─ Simulados_Semanais: acerto por disciplina
                                     ├─ Painel_Mentoria: primeira aba, prioridades recalculadas e "o que fazer agora"
                                     ├─ Central (Meu Drive): Mentorandos, Checkins, Fila_Gemini, Retorno_Gemini, Log
                                     └─ e-mail à equipe quando o aluno deixa pedido ao mentor

03h30  Apps Script  cadastra planilhas novas da pasta, atualiza painéis e escreve o documento de cruzamento
04h00  Gemini       ação programada lê o cruzamento e devolve a análise por aluno (gemini/prompt-tarefa-04h.md)
04h40  Apps Script  lê o retorno do Gemini (ou chama a API, plano B) e grava no painel de cada aluno
05h00  Apps Script  painel com o plano do dia + e-mail ao aluno + resumo à equipe
```

Abas montadas pelos professores (Perfil, Diagnóstico, Escada, Cronograma) são **só lidas**. O script nunca apaga nada delas.

## Estrutura

| Pasta | Conteúdo |
|---|---|
| `docs/` | A página (GitHub Pages): `index.html`, `assets/je.css`, `assets/app.js`, `config.js` |
| `apps-script/` | Backend Google: 10 arquivos `.gs` + `appsscript.json` |
| `gemini/` | Prompt da ação programada das 4h |

## Implantação (uma vez, cerca de 20 minutos)

### 1. Apps Script
1. Entre em https://script.google.com com a conta **dona da pasta de mentorandos** (delta.walterruiz@gmail.com) e crie um projeto: "JE · Mentoria Check-in".
2. Crie um arquivo para cada `.gs` de `apps-script/` (mesmos nomes) e cole o conteúdo. Em Configurações do projeto, marque "Mostrar arquivo de manifesto" e cole `appsscript.json`.
3. Selecione a função `instalar` e clique em Executar. Autorize. Ela cria a Central no Meu Drive, a pasta `JE_SYNC_GEMINI`, cadastra as planilhas da pasta e liga os gatilhos das 3h30, 4h40 e 5h.
4. Implantar > Nova implantação > Tipo **App da Web** > Executar como **Eu** > Quem pode acessar **Qualquer pessoa**. Copie a URL que termina em `/exec`.

### 2. GitHub Pages
1. Crie o repositório (ex.: `juris-elite-mentoria`) e envie esta pasta.
2. Em `docs/config.js`, cole a URL `/exec` em `API_URL` e faça o commit.
3. Settings > Pages > Source: **Deploy from a branch** > Branch `main`, pasta `/docs`. O endereço fica `https://USUARIO.github.io/juris-elite-mentoria/`.
4. Opcional: domínio `mentoria.juriselite.com.br`. Crie `docs/CNAME` com esse nome e um registro CNAME no DNS apontando para `USUARIO.github.io`.

### 3. Ligar os dois
1. No Apps Script: Configurações do projeto > Propriedades do script > `URL_FORMULARIO` = endereço do passo 2.3.
2. Execute `registrarMentorandos`. A aba Mentorandos da Central ganha o **link pessoal** de cada aluno.
3. Preencha a coluna **E-mail** de cada aluno na Central (sem e-mail, ele não recebe o envio das 5h).
4. Envie a cada aluno o link pessoal pelo WhatsApp. No primeiro envio ele marca a autorização de uso dos dados.

### 4. Gemini
Siga `gemini/prompt-tarefa-04h.md`.

## Rotina com aluno novo
Basta salvar a planilha dele na pasta `ALUNOS - PLANEJAMENTO E ORGANIZAÇÃO DO CONTEÚDO` com o nome no padrão
`Planejamento Individualizado - Nome Completo (Apelido) | GMM Marabá`. Às 3h30 ele é cadastrado e a equipe recebe por e-mail o código e o link.
Para linha diferente da GMM, preencha a coluna "Data da prova" na Central.

## Propriedades do script

| Chave | Para que serve |
|---|---|
| `URL_FORMULARIO` | Endereço da página no GitHub Pages (gera os links pessoais) |
| `PASTA_CENTRAL_ID` | Opcional. Pasta da Central e da `JE_SYNC_GEMINI`. Padrão: Meu Drive (privado) |
| `GEMINI_API_KEY` / `GEMINI_MODELO` | Opcional. Plano B do cruzamento via API |
| `ENVIAR_EMAIL_ALUNO` | `NÃO` desliga o e-mail das 5h ao aluno (se o Gemini já fizer esse envio) |
| `ENVIAR_RESUMO_EQUIPE` | `NÃO` desliga o resumo das 5h à equipe |

## Funções úteis no editor
`testarPerfilPrimeiroAluno` (mostra o que a página recebe), `testarRotinasAgora` (roda 3h30, 4h40 e 5h agora), `regerarCodigo('M-001')` (código vazou), `verGatilhos`.

## Segurança e LGPD
- Cada aluno só acessa o próprio painel, pelo código de 8 caracteres aleatórios. Limite de consultas e envios por hora.
- Consentimento obrigatório no primeiro envio, registrado com data na Central.
- Textos do aluno passam por limpeza (corte de tamanho e neutralização de fórmula).
- A página não tem pixel, cookie de rastreio nem script de terceiros além das fontes.
- O documento lido pelo Gemini leva só o código M-000 e o primeiro nome do aluno.
- O repositório público não contém nenhum dado de aluno: a demonstração (`?demo=1`) usa aluno fictício.

## Limites conhecidos
- Gatilhos do Apps Script disparam com folga de até 15 minutos em torno do horário.
- Gmail comum envia até 100 e-mails por dia pelo Apps Script.
- O Web App roda como o dono da pasta: se a conta mudar, refaça a implantação.
