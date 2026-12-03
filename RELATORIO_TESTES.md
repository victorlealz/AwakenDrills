# Relatório de validação — Awaken Drills 5.5.1

Data: 03/12/2026. Base: arquivo original AwakenDrills-main.zip, versão 5.5.0.

## Resultados

| Validação | Original | Corrigido | Ambiente |
|---|---:|---:|---|
| `npm run verify` (testes Node) | 39/39 | 62/62 | Node.js 22.16.0 |
| Casos adicionais de DOM e CSS | — | 11/11 | Chromium headless, Playwright, conteúdo local em documento em branco |
| Arquivos essenciais do projeto | 14 assets essenciais verificados no script original | 16 assets essenciais verificados no script atualizado | verificação por script, incluindo SHA-256 da logo e dimensões dos ícones |
| Marcadores de versão | — | 5.5.1 consistentes | `scripts/verify-assets.mjs` |

Total: 73 casos aprovados (62 testes Node, 11 casos de navegador DOM). Os testes originais de contrato foram adaptados somente quando se referiam à versão ou à assinatura/implementação do TimerRunner que mudou; os cenários originais de engine e simulação foram mantidos. Foram acrescentados 15 testes comportamentais de cronometragem, configuração e contraste e 8 testes do Service Worker com APIs simuladas.

## Testes comportamentais adicionais (Node)

- Recuperação de diversas fases vencidas, prazo absoluto sem deriva cumulativa, alerta único de fim, liberação do Wake Lock e ausência de callback após encerramento.
- Entrada em cue após suspensão sem reproduzir alertas antigos, pausa e retomada, precedência do sino em fase curta, separação entre renderização e alerta, limites de navegação e rótulo de início.
- Reinício imediato após conclusão, preservação do comportamento anterior do reset durante o treino, reconstrução do plano de simulação e respeito à escolha explícita.
- Contagem infinita sem arredondamento antecipado, normalização dos tempos, estado corrompido, preservação de 22 técnicas legadas e contraste de texto pequeno nas seis cores originais.
- Service Worker: instalação sem ativação forçada, rejeição de shell de outra versão, navegação offline com query string, proteção contra misturar releases, cache local de áudio/HEAD/Range 206 e 416, não interceptação de áudio opaco de terceiros, recusa de atualização com outra aba e limpeza seletiva dos caches após ativação autorizada.

## Validação de DOM no Chromium (11/11)

| Caso | Resultado |
|---|---|
| Inicialização e preservação do texto, foco e cursor dos campos | Aprovado |
| 21 técnicas anteriores recuperadas; inclusão acima do limite bloqueada | Aprovado |
| Tradução para inglês, Escape no menu, normalização com aviso | Aprovado |
| Aparar situação e confirmação/restauração para Drill | Aprovado |
| Controles do cue, paisagem 844 × 390, etapa final e reset após FIM | Aprovado |
| Novo sorteio da Simulação e botão de reset imersivo persistente após FIM | Aprovado |
| Sparring recupera o tempo transcorrido através do descanso | Aprovado |
| Contagem infinita e corrida de Wake Lock (API simulada) | Aprovado |
| Fallback de áudio com reprodução bloqueada (API simulada) | Aprovado |
| Inicialização e uso com localStorage indisponível (API simulada) | Aprovado |
| Modo e quantidade de atletas inválidos são recuperados | Aprovado |

A interface foi exercitada em Chromium com viewport de 390 × 844 e 844 × 390, sem acesso a servidor externo. Os screenshots de controle foram inspecionados para verificar a visibilidade dos botões durante a técnica e a legibilidade dos cards. Não houve erros JavaScript não tratados nesses 11 cenários.

## Escopo e limitações da verificação

- A tentativa de abrir um servidor HTTP local no Chromium foi impedida por `ERR_BLOCKED_BY_ADMINISTRATOR` (política administrativa do ambiente). A validação de DOM foi feita com HTML/CSS e código do projeto inseridos diretamente em uma página em branco, sem navegação HTTP; os imports foram reunidos somente para esse harness. Não se alterou a política do navegador. Não é um teste end-to-end da instalação PWA real.
- Audio, AudioContext, Wake Lock, localStorage e relógio foram simulados nos cenários pertinentes. O tempo transcorrido foi simulado por deslocamento de relógio, não por bloqueio físico da tela. Service Worker foi exercitado em VM Node com CacheStorage/fetch/clients simulados, não por instalação real no Chromium.
- Os MP3 originais não estão no ZIP; os quatro links e opções foram preservados. O suporte local foi testado com bytes fictícios exclusivamente nos testes, não com os sons originais. Reprodução real, disponibilidade e autorização dos MP3 não foram verificadas.
- Não foram realizados deploy em Cloudflare Workers, acesso ao repositório remoto, instalação em PWA de aparelho físico, testes em Safari iOS, Chrome Android ou validação real de notch/tela bloqueada. São pendências de homologação. Não houve alteração da estrutura de hospedagem.
- O mecanismo de atualização não força a interrupção de uma tela de treino, mas a migração da versão 5.5.0 requer o fechamento de todas as instâncias antigas. Nas próximas versões, a ação Atualizar fica disponível fora da sessão e a ativação forçada é recusada se outra aba estiver aberta.
- É necessária uma nova versão em `package.json` e execução de `npm run sync-version` a cada release: a verificação evita divergência entre marcadores, mas não adivinha se o número de versão foi esquecido em todos os arquivos.

## Reproduzir

```sh
npm run verify
```

Teste opcional de DOM (requer Python Playwright e Chromium instalado; não é dependência do app nem requisito do deploy):

```sh
python test/browser-smoke.py
```

Se necessário, informe `CHROMIUM_PATH` para o executável instalado. `AWAKEN_QA_SCREENSHOTS` permite salvar screenshots numa pasta existente.

## Checklist de homologação antes do deploy definitivo

- [ ] Publicar em preview/staging da Cloudflare, mantendo o mesmo `wrangler.jsonc`.
- [ ] Abrir no Safari/iOS e Chrome/Android, inclusive instalados como PWA, em retrato/paisagem.
- [ ] Executar Drill com vários atletas, Sparring com descansos, Simulação e Contagem Infinita.
- [ ] Bloquear a tela, retornar e conferir fase/tempo/fim; verificar áudio quando permitido pelo sistema.
- [ ] Testar áudio real com os MP3 autorizados (caso venham a ser fornecidos) e fallback offline.
- [ ] Testar atualização 5.5.0 → 5.5.1 em dispositivo com dados existentes, sem limpar armazenamento; testar próxima versão com treino ativo em outra aba e depois sem abas adicionais.
- [ ] Conferir safe-area, área de toque, reset imersivo e controle de foco nos aparelhos.

Nenhum deploy automático foi realizado. A aprovação automatizada não equivale a homologação em dispositivo físico.
