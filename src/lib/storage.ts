// Where the editor reads and saves content.
// - On Vercel (GITHUB_TOKEN set): the GitHub repository. Saving makes one commit, which triggers a deploy.
// - In local development: the files in this folder.

import { createHash } from 'node:crypto';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { docPath } from './content';
import { env, isDev } from './env';

export interface SaveRequest {
  /** document name -> new content */
  docs: Record<string, unknown>;
  /** documents to remove */
  deletes: string[];
  /** repo path (public/uploads/...) -> staged upload ref */
  assets: Record<string, string>;
  message: string;
}

export interface Storage {
  remote: boolean;
  readDoc(name: string): Promise<{ data: any; sha: string } | null>;
  listProjects(): Promise<string[]>;
  stage(bytes: Uint8Array): Promise<string>;
  readStaged(ref: string): Promise<Uint8Array | null>;
  readFile(repoPath: string): Promise<Uint8Array | null>;
  save(req: SaveRequest): Promise<string>;
}

export class StorageError extends Error {
  constructor(
    message: string,
    public status = 500,
  ) {
    super(message);
  }
}

const json = (data: unknown) => JSON.stringify(data, null, 2) + '\n';

/** Only these repo paths may be read or written by the editor */
export function assertSafePath(p: string, prefix: 'public/' | 'content/') {
  const norm = path.posix.normalize(p);
  if (norm !== p || !norm.startsWith(prefix) || norm.includes('..')) throw new StorageError('Invalid path', 400);
}

// ---------------------------------------------------------------- local files

class LocalStorage implements Storage {
  remote = false;
  root = process.cwd();
  stagingDir = path.join(this.root, '.editor-staging');

  private abs(p: string) {
    return path.join(this.root, ...p.split('/'));
  }

  async readDoc(name: string) {
    try {
      const text = await fs.readFile(this.abs(docPath(name)), 'utf8');
      return { data: JSON.parse(text), sha: createHash('sha1').update(text).digest('hex') };
    } catch (e: any) {
      if (e.code === 'ENOENT') return null;
      throw e;
    }
  }

  async listProjects() {
    const files = await fs.readdir(this.abs('content/projects')).catch(() => []);
    return files.filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5));
  }

  async stage(bytes: Uint8Array) {
    const ref = createHash('sha256').update(bytes).digest('hex');
    await fs.mkdir(this.stagingDir, { recursive: true });
    await fs.writeFile(path.join(this.stagingDir, ref), bytes);
    return ref;
  }

  async readStaged(ref: string) {
    if (!/^[a-f0-9]{64}$/.test(ref)) return null;
    return fs.readFile(path.join(this.stagingDir, ref)).catch(() => null);
  }

  async readFile(repoPath: string) {
    assertSafePath(repoPath, 'public/');
    return fs.readFile(this.abs(repoPath)).catch(() => null);
  }

  async save(req: SaveRequest) {
    for (const [repoPath, ref] of Object.entries(req.assets)) {
      assertSafePath(repoPath, 'public/');
      const bytes = await this.readStaged(ref);
      if (!bytes) throw new StorageError(`Uploaded image is missing: ${repoPath}`, 400);
      await fs.mkdir(path.dirname(this.abs(repoPath)), { recursive: true });
      await fs.writeFile(this.abs(repoPath), bytes);
    }
    for (const [name, data] of Object.entries(req.docs)) {
      const p = this.abs(docPath(name));
      await fs.mkdir(path.dirname(p), { recursive: true });
      await fs.writeFile(p, json(data), 'utf8');
    }
    for (const name of req.deletes) await fs.rm(this.abs(docPath(name)), { force: true });
    return 'local';
  }
}

// ---------------------------------------------------------------- GitHub

class GitHubStorage implements Storage {
  remote = true;
  constructor(
    private token: string,
    private repo: string,
    private branch: string,
  ) {}

  private async api(route: string, init: RequestInit & { accept?: string } = {}) {
    const res = await fetch(`https://api.github.com/repos/${this.repo}${route}`, {
      ...init,
      headers: {
        Authorization: `Bearer ${this.token}`,
        Accept: init.accept ?? 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
        'User-Agent': 'site-editor',
        ...(init.body ? { 'Content-Type': 'application/json' } : {}),
      },
    });
    return res;
  }

  private async apiJson(route: string, init: RequestInit = {}) {
    const res = await this.api(route, init);
    if (!res.ok) {
      const body = await res.text();
      throw new StorageError(`GitHub ${res.status}: ${body.slice(0, 300)}`, res.status === 422 ? 409 : 502);
    }
    return res.json();
  }

  async readDoc(name: string) {
    const res = await this.api(`/contents/${docPath(name)}?ref=${encodeURIComponent(this.branch)}`);
    if (res.status === 404) return null;
    if (!res.ok) throw new StorageError(`GitHub ${res.status} reading ${docPath(name)}`, 502);
    const file = await res.json();
    const text = Buffer.from(file.content, 'base64').toString('utf8');
    return { data: JSON.parse(text), sha: file.sha as string };
  }

  async listProjects() {
    const res = await this.api(`/contents/content/projects?ref=${encodeURIComponent(this.branch)}`);
    if (res.status === 404) return [];
    if (!res.ok) throw new StorageError(`GitHub ${res.status} listing projects`, 502);
    const items: { name: string }[] = await res.json();
    return items.filter((f) => f.name.endsWith('.json')).map((f) => f.name.slice(0, -5));
  }

  async stage(bytes: Uint8Array) {
    // A blob is stored in the repo without committing, so nothing is deployed yet
    const blob = await this.apiJson('/git/blobs', {
      method: 'POST',
      body: JSON.stringify({ content: Buffer.from(bytes).toString('base64'), encoding: 'base64' }),
    });
    return blob.sha as string;
  }

  async readStaged(ref: string) {
    if (!/^[a-f0-9]{40}$/.test(ref)) return null;
    const res = await this.api(`/git/blobs/${ref}`);
    if (!res.ok) return null;
    const blob = await res.json();
    return new Uint8Array(Buffer.from(blob.content, 'base64'));
  }

  async readFile(repoPath: string) {
    assertSafePath(repoPath, 'public/');
    const res = await this.api(`/contents/${repoPath}?ref=${encodeURIComponent(this.branch)}`, {
      accept: 'application/vnd.github.raw+json',
    });
    if (!res.ok) return null;
    return new Uint8Array(await res.arrayBuffer());
  }

  async save(req: SaveRequest) {
    const tree: any[] = [];
    for (const [repoPath, ref] of Object.entries(req.assets)) {
      assertSafePath(repoPath, 'public/');
      tree.push({ path: repoPath, mode: '100644', type: 'blob', sha: ref });
    }
    for (const [name, data] of Object.entries(req.docs)) {
      tree.push({ path: docPath(name), mode: '100644', type: 'blob', content: json(data) });
    }
    for (const name of req.deletes) tree.push({ path: docPath(name), mode: '100644', type: 'blob', sha: null });

    // Retry once if someone else pushed between reading the branch and updating it
    for (let attempt = 0; attempt < 2; attempt++) {
      const ref = await this.apiJson(`/git/ref/heads/${encodeURIComponent(this.branch)}`);
      const head: string = ref.object.sha;
      const headCommit = await this.apiJson(`/git/commits/${head}`);
      const newTree = await this.apiJson('/git/trees', {
        method: 'POST',
        body: JSON.stringify({ base_tree: headCommit.tree.sha, tree }),
      });
      const commit = await this.apiJson('/git/commits', {
        method: 'POST',
        body: JSON.stringify({ message: req.message, tree: newTree.sha, parents: [head] }),
      });
      const res = await this.api(`/git/refs/heads/${encodeURIComponent(this.branch)}`, {
        method: 'PATCH',
        body: JSON.stringify({ sha: commit.sha, force: false }),
      });
      if (res.ok) return commit.sha as string;
      if (res.status !== 422 || attempt === 1) {
        throw new StorageError(`GitHub ${res.status} updating branch: ${(await res.text()).slice(0, 300)}`, 502);
      }
    }
    throw new StorageError('Could not save', 502);
  }
}

export function getStorage(): Storage {
  const token = env('GITHUB_TOKEN');
  if (token) return new GitHubStorage(token, env('GITHUB_REPO') ?? 'Markarrow44/drew-page', env('GITHUB_BRANCH') ?? 'main');
  if (isDev) return new LocalStorage();
  throw new StorageError('The editor is not set up yet: GITHUB_TOKEN is missing in the Vercel settings.', 503);
}
