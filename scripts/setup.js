require('dotenv').config();
const fs = require('fs');
const path = require('path');
const readline = require('readline');

const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
const ask = (q) => new Promise((resolve) => rl.question(q, resolve));

async function main() {
  console.log('ApiWatchdog setup -- build config/repos.json\n');
  const repositories = [];

  let addMore = true;
  while (addMore) {
    const name = (await ask('Repo name: ')).trim();
    const url = (await ask('Git URL: ')).trim();
    const type = (await ask('Type (provider/consumer): ')).trim() || 'consumer';
    const repo = { name, url, type };

    if (type === 'provider') {
      const endpoint = (await ask('Endpoint this repo provides (e.g. /verify): ')).trim();
      const method = (await ask('HTTP method [GET]: ')).trim() || 'GET';
      repo.apis = [{ endpoint, method }];
    } else {
      const service = (await ask('Depends on which provider repo name?: ')).trim();
      const endpoint = (await ask('Which endpoint?: ')).trim();
      repo.dependencies = [{ service, endpoint }];
    }

    repositories.push(repo);
    addMore = (await ask('\nAdd another repo? (y/N): ')).trim().toLowerCase() === 'y';
  }

  const configPath = path.join(process.cwd(), 'config', 'repos.json');
  fs.writeFileSync(configPath, JSON.stringify({ repositories }, null, 2));
  console.log(`\nSaved ${repositories.length} repo(s) to ${configPath}`);
  rl.close();
}

main();
