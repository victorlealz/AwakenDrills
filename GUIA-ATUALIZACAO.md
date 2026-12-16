# Awaken Drills 5.6.0 — atualização segura

Este ZIP contém o aplicativo completo. **Nenhuma publicação foi feita por esta entrega.**

## 1. Preserve a versão atual

Guarde a pasta e o ZIP antigos. No Cloudflare, confira a versão ativa em **Workers & Pages → awakendrills → Deployments** para ter uma referência de retorno. Não exclua o Worker, não desinstale a PWA e não limpe os dados do site.

Extraia este ZIP em **uma nova pasta**, sem misturar arquivos com o Awaken English. Abra o PowerShell na pasta `AwakenDrills` que contém o `package.json` deste pacote. Não basta copiar somente `public/`: a IA depende também de `src/worker.mjs` e da configuração.

## 2. Instale e verifique

Node.js 22 ou superior. Execute um comando de cada vez:

```powershell
node -v
npm install
npm run verify
```

Resultado esperado: 93 testes aprovados e verificação de assets/versão concluída. O comando usa descoberta nativa de testes, sem o problema de glob do Windows ocorrido antes.

Se houver bloqueio de `npm.ps1`, substitua `npm` por `npm.cmd`. Não ignore falhas nos testes ou na instalação.

## 3. Entre no Cloudflare

```powershell
npm run cloudflare:login
```

Autorize no navegador a conta que possui **awakendrills**.

## 4. Prepare a chave gratuita

No Google AI Studio, use preferencialmente um projeto dedicado ao Drills, no **nível gratuito e sem faturamento pago**. O aplicativo não verifica isso automaticamente. Não reutilize chaves já expostas em capturas de tela.

Após conferir:

```powershell
npm run confirm-free
```

Digite `GRATUITO` quando solicitado. Isso somente registra sua confirmação no arquivo local; não muda planos ou cobranças da conta Google.

É possível publicar apenas a correção visual, sem configurar a IA: nesse caso, pule a confirmação e a etapa de segredo. Os cronômetros continuarão funcionando normalmente.

## 5. Simule e publique somente o Drills

```powershell
npm run deploy:check
```

Confira a saída do script:

```text
Worker: awakendrills
Config: ...\AwakenDrills\wrangler.jsonc
```

O diretório de assets deve ser `public` dentro **deste pacote**, e devem aparecer `ASSETS`, `AI_RATE_LIMITER`, `AI_TOTAL_LIMITER` e `FREE_TIER_CONFIRMED`. A simulação não publica.

Com a simulação sem erros:

```powershell
npm run deploy
```

O destino é **awakendrills**. Os scripts fixam o nome e o caminho absoluto da configuração, sem usar o Awaken English. Não use `npx wrangler deploy` solto em outra pasta.

## 6. Salve a chave como segredo

```powershell
npm run secret:gemini
```

Quando aparecer **Enter a secret value**, cole a chave e confirme. **Não substitua `GEMINI_API_KEY` pela chave em nenhum comando.** O script já especifica o nome correto e o Worker correto.

A mensagem de sucesso deve identificar o segredo `GEMINI_API_KEY`. Os segredos do Awaken English não são alterados. Não é necessário novo deploy após o sucesso desse comando.

## 7. Atualize o app instalado e confira

Abra o endereço do **awakendrills** apresentado no terminal. Fora de um treino, use **Atualizar** quando o aviso aparecer. Se a versão antiga continuar, feche as outras abas/instâncias do Drills e reabra. Não apague o armazenamento: a versão 5.6.0 usa a mesma chave dos seus dados atuais.

Em **Simulação**, confira o texto branco no azul e preto no branco. Sem tocar em **Ativar IA**, inicie uma situação padrão. Depois, volte e toque em **Ativar IA**: devem aparecer 12 situações e o botão **Gerar novo lote**. Em **Desativar IA**, retornam as situações originais.

Recarregar a página descarta o lote e deixa a IA desativada. As situações personalizadas continuam salvas. Falta de conexão, chave inválida ou cota esgotada não desativam os cronômetros.

## Dificuldades comuns

| Mensagem | Providência |
|---|---|
| IA não configurada | Configure o segredo no `awakendrills` e confira os bindings no deploy. |
| Confirme o plano gratuito | Confira o plano, rode `npm run confirm-free` e publique a configuração. |
| Verifique a chave da IA | Confira se a chave é válida, ativa e autorizada para Gemini. Não a envie por mensagem. |
| Limite atingido | Aguarde a renovação da cota aplicável; continue no modo original. |
| IA indisponível | Pode ser rede, modelo temporariamente indisponível ou resposta descartada pela validação. Tente novamente posteriormente. |
| Worker diferente de awakendrills | Pare. Confira se abriu a pasta nova com o `package.json` deste pacote. |

## Limites dos testes da entrega

127 casos locais passaram. A integração com uma chave **real**, a publicação e o teste em iPhone ainda dependem da sua conta/aparelho. O registro nativo do Service Worker não foi exercitado neste ambiente; suas regras foram testadas com APIs simuladas. O npm externo estava inacessível no ambiente de desenvolvimento, por isso o Wrangler não foi instalado/executado aqui. O comando de simulação acima é uma checagem necessária antes da publicação.
