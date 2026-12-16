import fs from 'node:fs';
import readline from 'node:readline/promises';
const file = new URL('../wrangler.jsonc', import.meta.url);
const config = JSON.parse(fs.readFileSync(file,'utf8'));
if (config.name !== 'awakendrills') throw new Error('Unexpected Worker. Nothing was changed.');
console.log('Confira no Google AI Studio que a chave pertence a um projeto no nivel gratuito, SEM faturamento pago.');
console.log('O aplicativo nao verifica faturamento. Esta confirmacao nao altera sua conta Google.');
const prompt = readline.createInterface({input:process.stdin,output:process.stdout});
try {
  const answer = await prompt.question('Digite GRATUITO depois de conferir: ');
  if (answer.trim() !== 'GRATUITO') { console.log('Cancelado. Nenhuma alteracao.'); process.exitCode=1; }
  else { config.vars = {...config.vars,FREE_TIER_CONFIRMED:'true'}; fs.writeFileSync(file,JSON.stringify(config,null,2)+'\n'); console.log('Confirmacao salva somente para awakendrills.'); }
} finally { prompt.close(); }
