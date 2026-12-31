const GITHUB_API = "https://api.github.com";

export function detectDefaultRepo() {
  if (typeof window === "undefined") return { owner: "", repo: "", branch: "main" };
  const host = window.location.hostname || "";
  if (host.endsWith(".github.io")) {
    const owner = host.slice(0, -".github.io".length);
    const firstSegment = (window.location.pathname || "/").split("/").filter(Boolean)[0] || "";
    const repo = firstSegment || `${owner}.github.io`;
    return { owner, repo, branch: "main" };
  }
  return { owner: "", repo: "", branch: "main" };
}

function githubHeaders(token, accept = "application/vnd.github+json") {
  return {
    Authorization: `Bearer ${token}`,
    Accept: accept,
    "X-GitHub-Api-Version": "2022-11-28",
  };
}

async function githubJson(url, token, options = {}) {
  const response = await fetch(url, {
    cache: "no-store",
    ...options,
    headers: {
      ...githubHeaders(token),
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...(options.headers || {}),
    },
  });
  const text = await response.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = { message: text };
  }
  if (!response.ok) {
    const message = data?.message || `GitHub API HTTP ${response.status}`;
    const error = new Error(message);
    error.status = response.status;
    throw error;
  }
  return data;
}

export async function verifyRepoAccess({ token, owner, repo, branch = "main" }) {
  const cleanToken = (token || "").trim();
  const cleanOwner = (owner || "").trim();
  const cleanRepo = (repo || "").trim();
  if (!cleanToken) throw new Error("请先粘贴你的 GitHub Fine-Grained Token。");
  if (!cleanOwner || !cleanRepo) throw new Error("请填写 GitHub 仓库（格式：owner/repo）。");

  const [user, repoData] = await Promise.all([
    githubJson(`${GITHUB_API}/user`, cleanToken),
    githubJson(`${GITHUB_API}/repos/${encodeURIComponent(cleanOwner)}/${encodeURIComponent(cleanRepo)}`, cleanToken),
  ]);

  if (!repoData?.permissions?.push) {
    throw new Error(`账号 @${user.login} 对 ${cleanOwner}/${cleanRepo} 没有写入权限（需要 Contents: Read and write）。`);
  }

  return {
    login: user.login,
    avatarUrl: user.avatar_url,
    fullName: repoData.full_name,
    defaultBranch: branch || repoData.default_branch || "main",
    htmlUrl: repoData.html_url,
  };
}

export async function loadRemoteConfigs({ token, owner, repo, branch = "main", filenames }) {
  const cleanOwner = encodeURIComponent(owner.trim());
  const cleanRepo = encodeURIComponent(repo.trim());
  const ref = encodeURIComponent(branch || "main");
  const loaded = {};

  await Promise.all(
    filenames.map(async (filename) => {
      try {
        const res = await fetch(
          `${GITHUB_API}/repos/${cleanOwner}/${cleanRepo}/contents/config/${encodeURIComponent(filename)}?ref=${ref}`,
          { cache: "no-store", headers: githubHeaders(token, "application/vnd.github.raw+json") },
        );
        if (!res.ok) return;
        const raw = await res.text();
        if (filename.endsWith(".jsonc")) {
          const stripped = raw
            .replace(/\/\*[\s\S]*?\*\//g, "")
            .replace(/(^|[^:\\])\/\/.*$/gm, "$1");
          loaded[filename] = JSON.parse(stripped);
        } else {
          loaded[filename] = JSON.parse(raw);
        }
      } catch {
        // Ignore missing optional remote config files and fall back to local bundled defaults.
      }
    }),
  );

  return loaded;
}

export async function publishAtomicCommit({
  token,
  owner,
  repo,
  branch = "main",
  message,
  configs,
  uploads = [],
}) {
  const cleanOwner = encodeURIComponent(owner.trim());
  const cleanRepo = encodeURIComponent(repo.trim());
  const baseUrl = `${GITHUB_API}/repos/${cleanOwner}/${cleanRepo}`;

  const blobEntries = [];

  for (const [filename, data] of Object.entries(configs || {})) {
    const content = `${JSON.stringify(data, null, 2)}\n`;
    const blob = await githubJson(`${baseUrl}/git/blobs`, token, {
      method: "POST",
      body: JSON.stringify({ content, encoding: "utf-8" }),
    });
    blobEntries.push({
      path: `config/${filename}`,
      mode: "100644",
      type: "blob",
      sha: blob.sha,
    });
  }

  for (const upload of uploads) {
    const blob = await githubJson(`${baseUrl}/git/blobs`, token, {
      method: "POST",
      body: JSON.stringify({ content: upload.base64, encoding: "base64" }),
    });
    blobEntries.push({
      path: upload.path,
      mode: "100644",
      type: "blob",
      sha: blob.sha,
    });
  }

  const commitOntoLatestHead = async () => {
    const refData = await githubJson(
      `${baseUrl}/git/ref/heads/${encodeURIComponent(branch)}?t=${Date.now()}`,
      token,
    );
    const headCommitSha = refData.object.sha;
    const headCommit = await githubJson(`${baseUrl}/git/commits/${headCommitSha}`, token);
    const baseTreeSha = headCommit.tree.sha;

    const newTree = await githubJson(`${baseUrl}/git/trees`, token, {
      method: "POST",
      body: JSON.stringify({ base_tree: baseTreeSha, tree: blobEntries }),
    });

    const newCommit = await githubJson(`${baseUrl}/git/commits`, token, {
      method: "POST",
      body: JSON.stringify({
        message: message || "Update homepage content via Owner Studio",
        tree: newTree.sha,
        parents: [headCommitSha],
      }),
    });

    await githubJson(`${baseUrl}/git/refs/heads/${encodeURIComponent(branch)}`, token, {
      method: "PATCH",
      body: JSON.stringify({ sha: newCommit.sha, force: false }),
    });

    return {
      commitSha: newCommit.sha,
      commitUrl: `https://github.com/${owner.trim()}/${repo.trim()}/commit/${newCommit.sha}`,
    };
  };

  try {
    return await commitOntoLatestHead();
  } catch (error) {
    if (error?.status === 422 || /fast forward/i.test(error?.message || "")) {
      return await commitOntoLatestHead();
    }
    throw error;
  }
}

export async function pollLatestWorkflowRun({ token, owner, repo, commitSha }) {
  const cleanOwner = encodeURIComponent(owner.trim());
  const cleanRepo = encodeURIComponent(repo.trim());
  const data = await githubJson(
    `${GITHUB_API}/repos/${cleanOwner}/${cleanRepo}/actions/runs?head_sha=${encodeURIComponent(commitSha)}&per_page=1`,
    token,
  );
  const run = data?.workflow_runs?.[0];
  if (!run) return null;
  return {
    id: run.id,
    status: run.status,
    conclusion: run.conclusion,
    htmlUrl: run.html_url,
  };
}
