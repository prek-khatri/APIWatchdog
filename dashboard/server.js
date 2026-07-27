require('dotenv').config();
const express = require('express');
const path = require('path');
const fs = require('fs');
const repoManager = require('../lib/multi-repo-manager');
const crossRepoAnalyzer = require('../lib/cross-repo-analyzer');

const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

const HISTORY_PATH = path.join(process.cwd(), 'data', 'history.json');

function loadHistory() {
  if (!fs.existsSync(HISTORY_PATH)) return [];
  return JSON.parse(fs.readFileSync(HISTORY_PATH, 'utf8'));
}

function saveHistory(history) {
  fs.mkdirSync(path.dirname(HISTORY_PATH), { recursive: true });
  fs.writeFileSync(HISTORY_PATH, JSON.stringify(history, null, 2));
}

app.get('/api/repos', (req, res) => {
  try {
    const config = repoManager.loadConfig();
    const graph = repoManager.buildDependencyGraph(config);
    res.json({ repositories: config.repositories, graph });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/history', (req, res) => {
  res.json(loadHistory());
});

app.post('/api/analyze', async (req, res) => {
  try {
    const { providerName, endpoint, before, after, apply } = req.body;
    const config = repoManager.loadConfig();
    const result = await crossRepoAnalyzer.analyzeChange({
      config,
      providerName,
      endpoint,
      before,
      after,
      dryRun: !apply,
    });

    const history = loadHistory();
    history.unshift({ timestamp: new Date().toISOString(), ...result });
    saveHistory(history.slice(0, 50));

    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`ApiWatchdog dashboard running at http://localhost:${PORT}`);
});
