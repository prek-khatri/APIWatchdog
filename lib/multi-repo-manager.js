const fs = require('fs');
const path = require('path');
const simpleGit = require('simple-git');

const WORKSPACE_DIR = path.join(process.cwd(), '.apiwatchdog-workspace');

function loadConfig(configPath = path.join(process.cwd(), 'config', 'repos.json')) {
  const raw = fs.readFileSync(configPath, 'utf8');
  return JSON.parse(raw);
}

function buildDependencyGraph(config) {
  const graph = {};
  for (const repo of config.repositories) {
    graph[repo.name] = { type: repo.type, apis: repo.apis || [], dependents: [] };
  }
  for (const repo of config.repositories) {
    for (const dep of repo.dependencies || []) {
      if (graph[dep.service]) {
        graph[dep.service].dependents.push({ name: repo.name, endpoint: dep.endpoint });
      }
    }
  }
  return graph;
}

function findAffectedServices(graph, providerName, endpoint) {
  const provider = graph[providerName];
  if (!provider) return [];
  return provider.dependents.filter((d) => d.endpoint === endpoint);
}

function ensureWorkspace() {
  if (!fs.existsSync(WORKSPACE_DIR)) fs.mkdirSync(WORKSPACE_DIR, { recursive: true });
  return WORKSPACE_DIR;
}

async function syncRepo(repo) {
  ensureWorkspace();
  const dest = path.join(WORKSPACE_DIR, repo.name);
  if (fs.existsSync(path.join(dest, '.git'))) {
    await simpleGit(dest).pull();
  } else {
    await simpleGit().clone(repo.url, dest);
  }
  return dest;
}

async function syncAllRepos(config) {
  const paths = {};
  for (const repo of config.repositories) {
    paths[repo.name] = await syncRepo(repo);
  }
  return paths;
}

function scanForFieldUsage(repoDir, fieldPath) {
  const parts = fieldPath.split('.');
  const needle = parts[parts.length - 1];
  const matches = [];
  const exts = new Set(['.js', '.ts', '.jsx', '.tsx']);
  const skipDirs = new Set(['node_modules', '.git']);

  function walk(dir) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (skipDirs.has(entry.name)) continue;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(full);
      } else if (exts.has(path.extname(entry.name))) {
        const content = fs.readFileSync(full, 'utf8');
        if (content.includes(needle)) {
          matches.push({ file: full, content });
        }
      }
    }
  }

  if (fs.existsSync(repoDir)) walk(repoDir);
  return matches;
}

module.exports = {
  WORKSPACE_DIR,
  loadConfig,
  buildDependencyGraph,
  findAffectedServices,
  syncRepo,
  syncAllRepos,
  scanForFieldUsage,
};
