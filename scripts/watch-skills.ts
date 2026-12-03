import fs from 'node:fs';
import path from 'node:path';
import chokidar from 'chokidar';
import { scanAgentsDirectory } from '../src/lib/skills-scanner';

function loadEnvLocal() {
  const envPath = path.resolve(process.cwd(), '.env.local');
  if (!fs.existsSync(envPath)) return;
  const raw = fs.readFileSync(envPath, 'utf8');
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    const val = trimmed.slice(eq + 1).trim();
    if (!(key in process.env)) {
      process.env[key] = val;
    }
  }
}

loadEnvLocal();

const AGENTS_ROOT = process.env.AGENTS_ROOT_PATH || 'F:/AI-Setup';
const SYNC_SECRET = process.env.SKILLS_SYNC_SECRET || '';
const IS_PROD_FLAG = process.argv.includes('--prod');
const APP_URL = (
  IS_PROD_FLAG
    ? 'https://agentcoding.naan.my.id'
    : process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'
).replace(/\/$/, '');

const lastIndexHashes = new Map<string, string>();
const lastSkillHashes = new Map<string, string>();
let lastActiveKey = '';
let syncing = false;
let pendingResync = false;

async function waitForServer(retries = 20): Promise<boolean> {
  for (let i = 0; i < retries; i++) {
    try {
      const res = await fetch(`${APP_URL}/api/stats`);
      if (res.ok) return true;
    } catch {
      // Server belum siap
    }
    await new Promise((r) => setTimeout(r, 1500));
  }
  return false;
}

async function runSync(force = false) {
  if (syncing) {
    pendingResync = true;
    return;
  }
  syncing = true;

  try {
    const result = await scanAgentsDirectory(AGENTS_ROOT);

    const changedIndexes = force
      ? result.indexes
      : result.indexes.filter(
          (idx) => lastIndexHashes.get(idx.category_slug) !== idx.content_hash
        );

    const changedSkills = force
      ? result.skills
      : result.skills.filter(
          (s) => lastSkillHashes.get(s.slug) !== s.content_hash
        );

    const activeKey = result.activeSkillSlugs.slice().sort().join(',');
    const listChanged = force || activeKey !== lastActiveKey;

    if (
      changedIndexes.length === 0 &&
      changedSkills.length === 0 &&
      !listChanged
    ) {
      return;
    }

    const res = await fetch(`${APP_URL}/api/skills/sync`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-sync-secret': SYNC_SECRET,
      },
      body: JSON.stringify({
        indexes: changedIndexes,
        skills: changedSkills,
        activeSkillSlugs: result.activeSkillSlugs,
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      console.error(`[watch-skills] Sync gagal (${res.status}): ${errText}`);
      return;
    }

    for (const idx of changedIndexes) {
      lastIndexHashes.set(idx.category_slug, idx.content_hash);
    }
    for (const s of changedSkills) {
      lastSkillHashes.set(s.slug, s.content_hash);
    }
    lastActiveKey = activeKey;

    console.log(
      `[watch-skills] Tersinkronisasi: ${changedIndexes.length} index, ${changedSkills.length} skill berubah (total aktif: ${result.activeSkillSlugs.length}).`
    );
  } catch (err) {
    console.error(
      '[watch-skills] Error:',
      err instanceof Error ? err.message : err
    );
  } finally {
    syncing = false;
    if (pendingResync) {
      pendingResync = false;
      void runSync(false);
    }
  }
}

async function main() {
  const once = process.argv.includes('--once');
  console.log(`[watch-skills] Memantau folder: ${AGENTS_ROOT}`);

  const ready = await waitForServer(once ? 5 : 30);
  if (!ready) {
    console.error(
      `[watch-skills] Server Next.js di ${APP_URL} tidak merespons.`
    );
    if (once) process.exit(1);
  }

  await runSync(true);

  if (once) {
    process.exit(0);
  }

  const watchTargets = [
    path.join(AGENTS_ROOT, 'custom-skills'),
    path.join(AGENTS_ROOT, '.agents', 'skills-index'),
    path.join(AGENTS_ROOT, '.agents', 'skills'),
    path.join(AGENTS_ROOT, 'skills-index'),
    path.join(AGENTS_ROOT, 'skills'),
  ].filter((target) => fs.existsSync(target));

  let debounceTimer: NodeJS.Timeout | null = null;
  const triggerDebounced = () => {
    if (debounceTimer) clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
      void runSync(false);
    }, 600);
  };

  const watcher = chokidar.watch(watchTargets, {
    ignoreInitial: true,
    ignored: (filePath) => {
      const norm = filePath.replace(/\\/g, '/');
      if (
        norm.includes('/scripts/') ||
        norm.includes('/assets/') ||
        norm.includes('/node_modules/')
      ) {
        return true;
      }
      return /\.(json|js|cjs|mjs|py|sh|cmd|bat|svg|png|jpg|jpeg|webp|dart)$/i.test(
        norm
      );
    },
  });

  watcher
    .on('add', triggerDebounced)
    .on('change', triggerDebounced)
    .on('unlink', triggerDebounced)
    .on('unlinkDir', triggerDebounced);
}

void main();
