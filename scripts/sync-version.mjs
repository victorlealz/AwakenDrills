import fs from 'node:fs';
const version = JSON.parse(fs.readFileSync('package.json','utf8')).version;
if (!/^\d+\.\d+\.\d+$/.test(version)) throw new Error('Use a numeric major.minor.patch version in package.json');
const changes = {
  'public/index.html': [[/(<meta name="app-version" content=")[\d.]+(">)/g,(_match, before, after) => before + version + after],[/\?v=[\d.]+/g,`?v=${version}`],[/class="version-badge">v[\d.]+/g,`class="version-badge">v${version}`]],
  'public/js/app.mjs': [[/const APP_VERSION = '[\d.]+'/,`const APP_VERSION = '${version}'`],[/engine\.mjs\?v=[\d.]+/g,`engine.mjs?v=${version}`]],
  'public/sw.js': [[/const VERSION = '[\d.]+'/,`const VERSION = '${version}'`],[/const CACHE = 'awaken-drills-v[\d.]+'/,`const CACHE = 'awaken-drills-v${version}'`]],
  'README.md': [[/^# BJJ Drills - Awaken Drills [\d.]+/m,`# BJJ Drills - Awaken Drills ${version}`]]
};
for (const [file, replacements] of Object.entries(changes)) {
  let text = fs.readFileSync(file,'utf8');
  for (const [regex, replacement] of replacements) {
    if (!regex.test(text)) throw new Error(`Missing version marker: ${file} ${regex}`);
    regex.lastIndex=0;
    text = text.replace(regex, replacement);
  }
  fs.writeFileSync(file,text);
}
console.log(`Release markers synchronized: ${version}`);
