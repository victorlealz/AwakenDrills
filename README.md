# BJJ Drills - Awaken Drills 5.6.0

Atualização do ZIP `AwakenDrills-main.zip` fornecido pelo usuário. O projeto completo está neste pacote; não é um patch.

## O que mudou

- Texto branco sobre todos os fundos coloridos dos cronômetros; texto escuro no branco já existente na paleta (`#F5F7FA`). A mesma regra vale para atleta, situação, técnica, contagem e controles. A paleta não foi modificada.
- Na Simulação: **Ativar IA**, **Desativar IA**, **Gerar novo lote** e **Cancelar**. Nenhuma legenda de infraestrutura foi adicionada.
- A IA gera um lote de **12 situações temporárias** no formato **placar + objetivo**. Com a IA ativa, o seletor e a opção Aleatória utilizam esse lote. Ao desativar, a seleção original retorna.
- Não há chamada à IA ao abrir o app, iniciar um treino original ou reiniciar um cronômetro. Cada ativação/novo lote faz uma solicitação ao servidor; este pode tentar um segundo modelo autorizado.
- Os lotes não entram em localStorage, sessionStorage, cache do Service Worker ou banco de dados. São descartados ao desativar, recarregar ou fechar a página. O navegador pode manter uma página suspensa em memória enquanto ela não for efetivamente fechada.
- Quando um novo lote falha, o lote anterior permanece utilizável. Na primeira ativação, uma falha mantém as situações originais.
- Avisos não interceptam toques nos botões.

**Preservado:** quatro modos, tempos e filas, pausa/reinício, preparação, sons e fallback, logotipo e ícones, 20 situações padrão, situações personalizadas, traduções PT/EN e chave de armazenamento `awaken-drills-v5.4`.

O ciclo de versão/cache foi sincronizado para entregar a atualização. O Worker ganhou somente a rota de geração da IA; os arquivos estáticos continuam em `public/`.

## Atualizar no Cloudflare

Siga **GUIA-ATUALIZACAO.md**. Resumo, na pasta deste pacote que contém `package.json`:

```powershell
npm install
npm run verify
npm run cloudflare:login
npm run confirm-free
npm run deploy:check
npm run deploy
npm run secret:gemini
```

Node.js 22 ou superior. A dependência de desenvolvimento Wrangler está fixada em `4.174.0`, versão mostrada no terminal do usuário. `node_modules` não acompanha o ZIP. Não há instalação global.

O script `cloudflare.mjs` resolve o caminho absoluto deste projeto, confirma `name = awakendrills`, exige o ponto de entrada correto e passa explicitamente nome/configuração ao Wrangler. Não usa o Worker `awaken-english` nem procura configuração em uma pasta superior. Scripts de deploy/chave rejeitam argumentos adicionais que poderiam trocar o destino.

O comando da chave já usa o nome literal `GEMINI_API_KEY`. Cole o valor **apenas no prompt de segredo**. A chave nunca deve ser colocada em `public/`, repositório, captura de tela ou argumento de comando.

## Gratuidade e limites

Os modelos permitidos nesta versão são `gemini-3.5-flash-lite` e `gemini-3.1-flash-lite`, listados com entrada/saída gratuitas no nível gratuito na consulta de 16/12/2026. Uma geração usa a chamada padrão `generateContent`; "lote" significa 12 situações nessa resposta, **não** a Batch API do Google. Não são usados grounding, ferramentas pagas ou descoberta automática de modelos.

**O servidor não consegue verificar o faturamento do projeto Google.** A confirmação `FREE_TIER_CONFIRMED` é uma declaração sua, não um bloqueio de cobranças na conta Google. Use uma chave de projeto dedicado que esteja no nível gratuito, sem faturamento pago. Modelos com faixa gratuita podem gerar cobranças em projetos pagos. As cotas e a disponibilidade podem mudar.

A confirmação vem **false** no pacote. `npm run confirm-free` pede `GRATUITO` após sua conferência e altera apenas a configuração local do Drills. Sem confirmação ou chave, os cronômetros seguem funcionando e a geração fica indisponível.

Proteções: 3 solicitações de lote por minuto por IP e 6 por minuto na chave agregada do Worker, por localidade Cloudflare. São limites aproximados/distribuídos da plataforma, não um teto global de faturamento. A API continua sem autenticação, como solicitado para o aplicativo: segredo no servidor e controle de origem não impedem todo abuso. Terceiros que descobrirem a rota podem tentar consumir cota. Nenhum login foi acrescentado.

## Cenários e referência esportiva

A geração recebe apenas os modelos padrão e os identificadores estruturados do lote anterior; não envia nomes de atletas, técnicas ou situações personalizadas. O Google processa esses dados segundo seus termos, inclusive os aplicáveis ao nível gratuito.

A IA escolhe combinações de placar e objetivo; o servidor valida os campos e monta o texto a partir de termos fixos em PT/EN. Não há texto livre do modelo na tela. Diferenças de pontos ficam entre 1 e 10; vantagens, entre 1 e 2; empate tem campos coerentes. Uma diferença de 1 ponto pode resultar de placares como 3 a 2, sem inventar uma técnica de 1 ponto. Vantagens pressupõem pontos empatados.

São excluídas combinações genéricas originais, repetições internas e o lote imediatamente anterior. Não existe histórico permanente para impedir repetições entre dias. Objetivos não prescrevem golpes, técnicas restritas, idade, faixa, quimono, pontuação por movimento ou prorrogação. "Segurar" é manter ativamente a vantagem, não interromper o combate ou estimular falta de combatividade.

A referência é a documentação oficial da IBJJF, sem alegar certificação ou substituição da arbitragem. As situações originais do aplicativo foram mantidas literalmente. As alterações específicas de regras para 2027 não foram transformadas em instruções técnicas genéricas.

A regra de cores segue o pedido sem mudar a paleta. Texto branco em todos os fundos coloridos não representa promessa de contraste WCAG AA para qualquer tamanho de texto.

## Testes

```powershell
npm run verify
```

Resultado desta entrega: **93/93 testes Node**, verificação de sintaxe, assets e versão. Foram executados também **11/11 casos DOM de regressão original** e **23/23 casos DOM/Worker da atualização** em Chromium. Total: **127 casos aprovados**. Veja **RELATORIO_TESTES.md** e os registros em `docs/testes/`.

Para testes opcionais de navegador:

```powershell
python -m pip install playwright
python -m playwright install chromium
python test/browser-smoke.py
python test/browser-integration.py
```

`CHROMIUM_PATH` pode apontar para um Chromium já instalado. Em ambientes sem rede nativa do navegador, use `$env:AWAKEN_QA_DOM="1"` antes do teste de integração. Esse modo usa DOM real e uma ponte local para o Worker; não testa registro nativo do Service Worker.

**Não validados nesta entrega:** chave real do Gemini, publicação Cloudflare, execução do Wrangler, iPhone físico, WebKit e rede nativa/PWA no navegador deste ambiente. As chamadas ao modelo foram simuladas, e a API de rate limit foi substituída por dublês nos testes. Isso não equivale a validação em produção.

## Desenvolvimento

```powershell
npm install
npm run dev
```

Para usar IA localmente, copie `.dev.vars.example` para `.dev.vars` e configure uma chave privada somente nesse arquivo. Nunca o publique. Sem chave, o modo original permanece funcional.

O servidor `scripts/qa-server.mjs` é exclusivamente de testes, com respostas artificiais. Não é usado pelo app publicado e não serve de demonstração de IA real.

Para outra release: altere `package.json`, execute `npm run sync-version` e `npm run verify`. Não renomeie a chave de armazenamento do usuário.

Os MP3 originais não vieram no ZIP. As quatro URLs e o fallback originais foram preservados; o pacote não redistribui gravações de terceiros. Veja `public/assets/audio/ORIGINAL_SOURCES.txt`.

## Referências técnicas consultadas em 16/12/2026

- Google, preços: https://aistudio.google.com/docs/pricing
- Google, chaves: https://aistudio.google.com/docs/api-key
- Google, saídas estruturadas: https://aistudio.google.com/docs/structured-output
- SDK oficial Google: https://github.com/googleapis/js-genai/blob/main/src/models.ts
- Cloudflare, segredos: https://developers.cloudflare.com/workers/configuration/secrets/
- Cloudflare, static assets: https://developers.cloudflare.com/workers/static-assets/binding/
- Cloudflare, rate limit: https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/
- IBJJF, documentos oficiais: https://ibjjf.com/books-videos/
- IBJJF, alterações 2027: https://ibjjf.com/rule-changes-2027
