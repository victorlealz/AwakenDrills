# BJJ Drills - Awaken Drills 5.5.1

Webapp/PWA mobile-first para drills, sparring e simulação de Jiu-Jitsu.

## Alterações 5.5.1

Versão corretiva, sem mudança de arquitetura, paleta, logotipo ou fluxo de deploy.
Veja [CHANGELOG.md](CHANGELOG.md) e [RELATORIO_TESTES.md](RELATORIO_TESTES.md).

- Cronômetro com prazo absoluto e recuperação de fases vencidas; alertas não são reproduzidos em fila. O sistema operacional pode suspender JavaScript e áudio com a tela bloqueada.
- Reinício imediato após FIM/END; antes do fim, o botão continua retornando ao estado pronto para iniciar. A simulação sorteia novamente apenas o que estiver configurado como aleatório.
- Configurações validadas, técnicas preservadas e entradas normalizadas. Falha de armazenamento não impede o treino.
- PWA com cache de versão, navegação offline com query e aviso de atualização fora da sessão. Na migração inicial de 5.5.0, feche todas as abas/instâncias após a atualização ser instalada e reabra o app. Não desinstale nem limpe o armazenamento para preservar as configurações.
- Os MP3 originais não vieram no repositório e não são redistribuídos sem autorização. As quatro fontes originais permanecem disponíveis online, com fallback sintetizado. Para incluir cópias autorizadas, use os nomes indicados em `public/assets/audio/ORIGINAL_SOURCES.txt`, incremente a versão e execute a verificação antes de publicar.

Para novas versões, altere `version` no `package.json` e execute `npm run sync-version` seguido de `npm run verify`. A troca de versão é necessária para ativar uma nova geração de cache; o script sincroniza os marcadores sem exigir edição manual de vários arquivos.

## Alterações 5.5.0

- Sparring: botões vetoriais de etapa anterior e próxima no timer normal e fullscreen. No fullscreen, aparecem ao toque e se ocultam após dois segundos; usam a navegação já existente entre preparação, rounds e descansos.
- Simulação: dois atletas independentes, com nomes, cores, preparação e tempo de luta configuráveis. A escolha da situação é exclusiva: aleatória (20 situações padrão e personalizadas) ou uma situação específica. Duas caixas de seleção mutuamente exclusivas permitem direcionar a situação a um atleta; sem seleção, o atleta é sorteado.
- Cada execução contém uma situação. Após a preparação, a situação é exibida por cinco segundos antes do cronômetro de luta, permanecendo visível durante a luta, inclusive em fullscreen, junto ao atleta selecionado.
- Configurações persistidas localmente, incluindo as situações personalizadas. Tradução PT/EN das situações padrão; texto personalizado preservado. A chave de armazenamento anterior foi mantida para conservar os dados existentes.
- Cache atualizado para 5.5.0. O fluxo de deploy no Cloudflare permanece inalterado.

## Alteração 5.4.5

- Corrigida a sequência de rounds no seletor (1 a 10, incluindo o round 4).
- O botão de saída do modo fullscreen agora usa um ícone de início desenhado em CSS, no mesmo padrão visual do pause/play.
- O botão de entrada em fullscreen também usa um ícone vetorial em CSS, sem depender de glifo Unicode.
- Versão exibida e chave de cache do service worker foram sincronizadas.
- O cronômetro só começa depois da tentativa de entrada em fullscreen/modo imersivo.
- Antes de cada drill, a técnica atribuída àquele atleta naquela série aparece por **2 segundos**.
- Cada atleta mantém sua própria fila de técnicas na ordem de cadastro.
- Com vários atletas, o rodízio ocorre por série e por atleta sem misturar as filas.
- Atleta sem técnica pula somente o seu aviso; os avisos dos outros atletas continuam normalmente.
- Os quatro efeitos originais voltaram às opções: Boxing Bell, I'm gonna smash your boy, Faaah e Dry Fart.
- A identidade visual usa exclusivamente a logo fornecida pelo usuário, armazenada localmente no app para cabeçalho, favicon, Apple Touch Icon e ícones PWA.

### Exemplo de sequência

Com A = `A1, A2, A3` e B = `B1, B2`, a fila de avisos é:

`A1 -> B1 -> A2 -> B2 -> A3 -> B1 ...`

Cada aviso fica 2 segundos na tela e é seguido imediatamente pelo drill do mesmo atleta.

## Verificar

Requer Node.js 18+.

```bash
npm run verify
```

A suíte cobre sintaxe, assets, filas e cenários de treino, TimerRunner com relógio controlado, normalização de dados e ciclo de vida/cache do Service Worker com APIs simuladas.

## Desenvolvimento local

```bash
npx wrangler@latest dev
```

## Deploy

```bash
npm run deploy
```

O `wrangler.jsonc` serve a pasta `./public` como Static Assets.
