// A project-local entry point avoids selecting a parent folder's Wrangler config.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
const root = fileURLToPath(new URL('../',import.meta.url));
process.chdir(root);
const configPath = path.join(root,'wrangler.jsonc');
const config = JSON.parse(fs.readFileSync(configPath,'utf8'));
if (config.name !== 'awakendrills' || config.main !== 'src/worker.mjs' || config.assets?.directory !== './public') {
  throw new Error('Wrong project configuration. No deployment or secret update was performed.');
}
const cli = path.join(root,'node_modules','wrangler','bin','wrangler.js');
if (!fs.existsSync(cli)) throw new Error('Execute npm install nesta pasta antes de continuar.');
const action = process.argv[2];
const extra = process.argv.slice(3);
const commands = {
  login:['login'],
  dev:['dev','--config',configPath,...extra],
  check:['deploy','--config',configPath,'--name','awakendrills','--dry-run'],
  deploy:['deploy','--config',configPath,'--name','awakendrills'],
  secret:['secret','put','GEMINI_API_KEY','--config',configPath,'--name','awakendrills']
};
if (!Object.hasOwn(commands,action) || (action !== 'dev' && extra.length)) throw new Error('Unknown command.');
if (action !== 'login') console.log('Worker: awakendrills\nConfig: '+configPath);
const result=spawnSync(process.execPath,[cli,...commands[action]],{cwd:root,stdio:'inherit',shell:false});
if (result.error) throw result.error;
process.exitCode=result.status ?? 1;
