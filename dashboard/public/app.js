async function loadRepos() {
  const el = document.getElementById('repo-list');
  try {
    const res = await fetch('/api/repos');
    const data = await res.json();
    el.innerHTML = data.repositories
      .map((repo) => {
        const deps = (repo.dependencies || [])
          .map((d) => `${d.service}${d.endpoint}`)
          .join(', ');
        return `<div class="repo-card">
          <strong>${repo.name}</strong> <span class="badge">${repo.type}</span>
          ${deps ? `<div class="deps">depends on: ${deps}</div>` : ''}
        </div>`;
      })
      .join('');
  } catch (err) {
    el.textContent = `Error loading repos: ${err.message}`;
  }
}

async function loadHistory() {
  const el = document.getElementById('history-list');
  try {
    const res = await fetch('/api/history');
    const data = await res.json();
    if (!data.length) {
      el.textContent = 'No analyses yet.';
      return;
    }
    el.innerHTML = data
      .map((item) => {
        const breaking = item.breakingChange && item.breakingChange.breaking;
        return `<div class="history-item">
          <div>${new Date(item.timestamp).toLocaleString()} — ${item.providerName}${item.endpoint}</div>
          <div>${breaking ? 'Breaking change detected' : 'No breaking change'} · affected: ${item.affected.length}</div>
        </div>`;
      })
      .join('');
  } catch (err) {
    el.textContent = `Error loading history: ${err.message}`;
  }
}

document.getElementById('analyze-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const form = new FormData(e.target);
  const resultEl = document.getElementById('analyze-result');
  resultEl.textContent = 'Running analysis...';

  try {
    const body = {
      providerName: form.get('providerName'),
      endpoint: form.get('endpoint'),
      before: JSON.parse(form.get('before')),
      after: JSON.parse(form.get('after')),
      apply: form.get('apply') === 'on',
    };
    const res = await fetch('/api/analyze', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const data = await res.json();
    resultEl.textContent = JSON.stringify(data, null, 2);
    loadHistory();
  } catch (err) {
    resultEl.textContent = `Error: ${err.message}`;
  }
});

loadRepos();
loadHistory();
