## 5.6.0 — 2026-12-16

- Cor de primeiro plano padronizada conforme pedido: branco nas cores, escuro no branco; paleta intacta.
- IA Gemini opcional na Simulação, com lote de 12 situações estruturadas, PT/EN, temporárias e isoladas das situações personalizadas.
- Worker para `/api/ai/situations`, segredo de servidor, confirmação explícita do plano gratuito, rate limits, limites de payload, validação e fallback limitado.
- Avisos deixam de bloquear toques. Identidade visual, sons, tempos, sequências e situações padrão preservados.
- Scripts de Cloudflare fixam o destino `awakendrills` e o caminho absoluto do projeto.
- Marcadores de versão/cache sincronizados. Testes legados ajustados somente onde divergiam da versão/formatação existentes.
- 93 testes Node, 11 casos DOM legados e 23 casos DOM/Worker novos aprovados. Limitações de integração real documentadas no relatório.

# Awaken Drills — Changelog

## 5.5.1 — Versão corretiva (03/12/2026)

Base: ZIP `AwakenDrills-main.zip` enviado pelo usuário, versão 5.5.0 (identificador do arquivo Git exportado: `d5bdc81eaa6f71a282be54696c48cf866bff0744`). Nenhuma alteração foi publicada no GitHub ou na Cloudflare.

### Cronometragem e controles

- A sessão passa a usar prazos absolutos encadeados. Após bloqueio, suspensão ou atraso de callback, todas as fases vencidas são contabilizadas sem somar atraso a cada fase.
- Ao retornar após várias transições, só é emitido o sinal correspondente à entrada na etapa atual ou ao encerramento, se aplicável. Não há fila de alarmes atrasados.
- Contagem infinita usa arredondamento para baixo; contagens regressivas continuam arredondando para cima. Pausa mantém o tempo restante e evita repetir o bipe da mesma marca de segundo. Os sinais não são mais acionados pelo método de renderização.
- Os controles de etapa ficam desabilitados nos limites. A navegação antes de iniciar conserva o rótulo Iniciar. A passagem manual de etapa não adquire Wake Lock repetidamente.
- Wake Lock: uma solicitação por vez, liberação da referência correta, descarte de solicitações obsoletas, nova aquisição quando a tela voltar a ficar visível e liberação na pausa, ocultação e encerramento.
- Após FIM/END, o botão principal do timer normal e o novo controle no modo imersivo reiniciam a sessão imediatamente. O controle imersivo permanece disponível no encerramento. Antes do fim, o reset mantém o comportamento original de voltar ao estado pronto para iniciar.
- A Simulação reconstrói o plano em cada reset, sorteando novamente apenas a situação e/ou o atleta configurados como aleatórios. Escolhas explícitas, tempos e textos permanecem os mesmos. O sorteio pode legitimamente repetir o mesmo resultado.

### Configurações e dados

- `localStorage` indisponível não impede o vínculo de eventos nem o funcionamento do app. Configurações ficam em memória com aviso único de possível perda de persistência.
- Validação de modo, contagem de atletas, cores, nomes, idioma, áudio, opções dos seletores e tempos armazenados. Chave `awaken-drills-v5.4` e leitura das chaves legadas preservadas.
- Técnicas existentes acima do limite são conservadas quando recuperáveis; novas inclusões são bloqueadas a partir de 20 por atleta. Não há truncamento na leitura.
- Atualização incremental dos cards mantém os campos de edição, foco e seleção do texto quando possível; rascunhos ficam em memória durante a sessão da página.
- Tempos digitados são normalizados ao total de segundos inteiros, com transporte de segundos excedentes, ajuste de negativos e limites originais de 60 min para treino/luta e 30 min para descanso; um aviso informa os ajustes.
- Novas situações personalizadas são aparadas. Textos antigos válidos não são alterados. Seleção de situação personalizada é reindexada quando necessário.
- Restaurar padrões requer confirmação e volta ao Drill, conforme a autorização.

### Áudio e PWA

- As quatro opções de áudio originais e URLs canônicas foram mantidas. Preparação do player e do AudioContext no gesto do usuário; fallback sintetizado em caso de bloqueio, falha ou espera excessiva. Os bipes não competem com o sino ativo.
- Suporte preparado para MP3 locais autorizados em `public/assets/audio/`, com detecção por tipo de conteúdo, precache opcional, respostas HEAD e Range (206). Não foram incluídos MP3 porque não vieram no ZIP e não há comprovação de autorização de redistribuição.
- Service Worker: shell e módulos associados à versão, navegação com consulta online e fallback para shell em cache (inclusive com query string), rejeição de shell de versão incompatível, atualização com aviso e ação explícita fora da tela de treino. Se houver outra aba aberta, não força ativação. Não usa cache opaco de mídia remota.
- `npm run sync-version` sincroniza marcadores a partir da versão em `package.json`; `npm run verify` confere a consistência. Para cada release, é necessário incrementar a versão. O `wrangler.jsonc` original não foi modificado.
- Tema PWA igual ao HTML. Ícones maskable adicionais gerados a partir dos ícones originais com margem de segurança; os arquivos originais continuam intactos.

### Apresentação e acessibilidade

- Safe-area nos elementos de topo, rodapé, menu, conteúdo e aviso. Controles permanecem ao alcance em paisagem e durante o aviso de técnica. Textos longos podem quebrar linha; relógio usa números tabulares.
- Ajustes pontuais de contraste de textos pequenos, indicação da cor selecionada, contorno da cor escura, alvos de toque de 44 px nas cores e remoção de chips, foco visível e fechamento do menu por Escape.
- Ícones vetoriais no botão de configurações, retorno e navegação de fases. Labels de acessibilidade, opções de sinos sintetizados, títulos, subtítulos e metadados traduzidos em PT/EN.
- Paleta, logo, favicon, ícones PWA anteriores, fontes, telas, ordem dos modos, avisos de 2 s e 5 s, filas de técnicas, rodízio, seleção exclusiva na Simulação e arquitetura HTML/CSS/JS estático preservados.

### Limitações

- PWA não garante execução de áudio com a tela bloqueada se o sistema operacional suspender o processo. A recuperação é baseada no relógio do dispositivo; alterações manuais significativas de data/hora podem afetá-la. Se o sistema encerrar o processo em vez de suspendê-lo, uma sessão em andamento não é persistida (o comportamento de persistência de sessão não foi ampliado).
- A versão inicial 5.5.0 não possui interface para solicitar ativação do novo worker. Na primeira migração, depois de instalar a atualização, é necessário fechar todas as abas/instâncias antigas e reabrir. Não limpar o armazenamento nem desinstalar o PWA para não perder personalizações.
- Reprodução física dos MP3 e validação real em iOS/Safari/Android ainda dependem de teste nos aparelhos. Consultar o relatório de testes.
