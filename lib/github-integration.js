const { Octokit } = require('@octokit/rest');
const simpleGit = require('simple-git');
const fs = require('fs');

function getOctokit() {
  if (!process.env.GITHUB_TOKEN) {
    throw new Error('GITHUB_TOKEN is not set. Copy .env.example to .env and add a token.');
  }
  return new Octokit({ auth: process.env.GITHUB_TOKEN });
}

function parseOwnerRepo(url) {
  const match = url.match(/github\.com[:/]([^/]+)\/([^/.]+)/);
  if (!match) throw new Error(`Could not parse owner/repo from URL: ${url}`);
  return { owner: match[1], repo: match[2] };
}

async function createFixBranch({ repoDir, repoUrl, branchName, files, commitMessage, prTitle, prBody }) {
  const git = simpleGit(repoDir);
  await git.fetch();
  await git.checkoutLocalBranch(branchName);

  for (const file of files) {
    fs.writeFileSync(file.path, file.content, 'utf8');
    await git.add(file.path);
  }

  await git.commit(commitMessage);
  await git.push('origin', branchName, ['--set-upstream']);

  const octokit = getOctokit();
  const { owner, repo } = parseOwnerRepo(repoUrl);
  const repoInfo = await octokit.repos.get({ owner, repo });
  const base = repoInfo.data.default_branch;

  const pr = await octokit.pulls.create({
    owner,
    repo,
    title: prTitle,
    head: branchName,
    base,
    body: prBody,
  });

  return pr.data.html_url;
}

module.exports = { getOctokit, parseOwnerRepo, createFixBranch };
