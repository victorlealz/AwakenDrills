# Relatório de testes — Awaken Drills 5.6.0

Data: 16/12/2026. Base: `AwakenDrills-main.zip` recebido do usuário. Ambiente: Linux, Node.js 22.16.0 e Chromium headless em viewports 390×844 e 844×390.

## Resultado

| Grupo executado | Aprovados | Falhas finais |
|---|---:|---:|
| Node: testes originais e novos da API, engine, timers e Service Worker simulado | 93 | 0 |
| Chromium: regressão DOM original | 11 | 0 |
| Chromium: novas cores e IA, DOM com ponte HTTP local para o Worker | 23 | 0 |
| **Total de casos executados com sucesso** | **127** | **0** |

Sintaxe, 17 assets/arquivos essenciais e marcadores de release verificados adicionalmente. Os resultados brutos estão em `docs/testes/`.

## Linha de base

Antes das alterações, `npm test` executou 62 casos: 54 passaram e 8 falharam. Cinco falhas estavam associadas à divergência entre a versão 5.5.2 de `package.json` e marcadores 5.5.1. Três dependiam de formatação literal/espaços ou seletores que o CSS consolidado já havia substituído. A release foi sincronizada e essas asserções foram atualizadas para as mesmas propriedades funcionais, sem remover a verificação. As regras visuais também foram conferidas no navegador.

## Correções verificadas

**Cores:** as seis cores da paleta foram exercitadas na apresentação da situação e durante o cronômetro. Atleta, texto, relógio e metadados usam branco nos fundos coloridos e `#050608` no fundo branco `#F5F7FA`. Drill, Sparring, descanso e Contagem infinita foram conferidos. Não foram alteradas as cores de fundo. Screenshots foram inspecionados.

**IA:** desligada inicialmente; nenhuma requisição ao abrir o app ou treinar sem IA; ativação explícita; 12 situações por lote; idioma PT/EN; escolha manual e aleatória; reutilização na apresentação, luta e reinício sem novas chamadas; novo lote sem repetir o anterior; cancelamento e descarte de resposta tardia; restauração da seleção original ao desativar.

**Persistência:** lote, ativação e seleção IA separados do estado salvo; nova inicialização descarta IA; nomes, configurações, técnicas e situações personalizadas mantidos. Nenhuma renomeação da chave de armazenamento existente.

**Falhas:** chave ausente/inválida, falta de confirmação do plano gratuito, rede indisponível, rate limit, cotas esgotadas, JSON inválido, resposta incompleta, cenários incoerentes, duplicatas, excesso de tamanho e timeout. O modo original continua acessível. Um lote anterior continua disponível quando sua substituição falha.

**Problema encontrado e corrigido no navegador:** avisos de erro mais longos interceptavam o toque no botão Iniciar simulação. O toast, sem controles interativos, agora usa `pointer-events: none`. A configuração original de abertura/fechamento do menu foi preservada; os testes fecham o menu antes de trocar de aba.

**Servidor:** rota e método fixos; validação de origem e tipo/tamanho; bloqueio de prompts/modelos arbitrários; chave somente em header da chamada do servidor; erros sem eco de conteúdo privado; dois modelos autorizados no máximo; rate limit obrigatório; resposta `no-store`; API fora do cache do Service Worker. O simulador de IA existe apenas no servidor de testes, nunca no código de produção publicado.

**Regressão:** filas por atleta, preparação, pausas, reinício, contagem, sequência dos rounds, navegação, recuperação de suspensão, nomes, técnicas legadas, situações originais, dados inválidos, idioma, entrada de tempo, foco e fallback de áudio simulado. Assets de imagem e o manifesto original foram preservados byte a byte.

## Testes que não foram executados / limites

- **Gemini real:** nenhuma chave foi fornecida/usada. Respostas, cotas e falhas do provedor são simuladas. Os testes verificam validação, fluxo e contrato, não a qualidade ou disponibilidade de um modelo remoto naquele instante.
- **Cloudflare real/Workerd:** não houve publicação, autenticação ou validação dos rate limits distribuídos. O Worker foi executado localmente em Node com bindings substituídos.
- **Wrangler/dependências:** a consulta ao registro npm falhou por DNS (`EAI_AGAIN`). Não foi possível executar instalação ou dry-run do Wrangler neste ambiente. A instalação e a simulação estão no guia e devem preceder o deploy.
- **Rede nativa/PWA em navegador:** a navegação para o servidor local foi bloqueada pela política do Chromium (`ERR_BLOCKED_BY_ADMINISTRATOR`), antes de carregar o app. Por isso, a rodada HTTP nativa não conta como teste funcional executado. A validação foi refeita em DOM real, com ponte local para o mesmo Worker. O registro nativo do Service Worker e a instalação PWA não foram exercitados; seus contratos foram testados em Node.
- **Dispositivos:** não houve iPhone físico, WebKit/Safari, áudio físico, tela bloqueada ou permissões reais de Wake Lock/fullscreen. Viewports móveis não substituem esses testes.
- **Acessibilidade:** a cor solicitada foi aplicada sem alterar a paleta; não foi declarada conformidade WCAG AA para todas as combinações.

## Reprodução

```powershell
npm run verify
python test/browser-smoke.py
$env:AWAKEN_QA_DOM="1"
python test/browser-integration.py
```

Os dois testes Python requerem Playwright e Chromium. Em um ambiente com rede nativa liberada, remova `AWAKEN_QA_DOM` para executar o teste HTTP/PWA adicional. O servidor de testes escuta somente em `127.0.0.1`.
