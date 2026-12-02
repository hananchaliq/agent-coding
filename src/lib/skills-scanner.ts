import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import matter from 'gray-matter';
import type { SupplementaryFile } from '@/types/database';

export interface ScannedSkillIndex {
  category_slug: string;
  content_md: string;
  mapped_skill_slugs: string[];
  content_hash: string;
}

export interface ScannedSkill {
  slug: string;
  name: string;
  categories: string[];
  description: string;
  content_md: string;
  supplementary_files: SupplementaryFile[];
  file_path: string;
  content_hash: string;
}

export interface ScanAgentsResult {
  rootPath: string;
  indexes: ScannedSkillIndex[];
  skills: ScannedSkill[];
  activeSkillSlugs: string[];
}

const IGNORED_DIRS = new Set(['scripts', 'assets', 'node_modules', '.git']);
const IGNORED_EXTENSIONS = new Set([
  '.json',
  '.js',
  '.cjs',
  '.mjs',
  '.py',
  '.sh',
  '.cmd',
  '.bat',
  '.svg',
  '.png',
  '.jpg',
  '.jpeg',
  '.webp',
  '.dart',
  '.zip',
]);
const SUPPLEMENTARY_ROOT_FILES = new Set([
  'RECIPES.md',
  'API.md',
  'CATALOG.md',
  'AUDIT.md',
]);
const SUPPLEMENTARY_SUBDIRS = new Set([
  'references',
  'reference',
  'prompts',
  'templates',
]);

function sha256(input: string): string {
  return crypto.createHash('sha256').update(input, 'utf8').digest('hex');
}

function isIgnoredEntry(name: string): boolean {
  if (IGNORED_DIRS.has(name)) return true;
  if (/^LICENSE/i.test(name)) return true;
  const ext = path.extname(name).toLowerCase();
  return IGNORED_EXTENSIONS.has(ext);
}

function extractTitleAndDescription(
  rawMd: string,
  fallbackSlug: string
): { name: string; description: string; body: string } {
  let frontmatter: Record<string, unknown> = {};
  let body = rawMd;
  try {
    const parsed = matter(rawMd);
    frontmatter = (parsed.data as Record<string, unknown>) || {};
    body = parsed.content || rawMd;
  } catch {
    body = rawMd;
  }

  let name =
    typeof frontmatter.name === 'string' && frontmatter.name.trim()
      ? frontmatter.name.trim()
      : '';
  let description =
    typeof frontmatter.description === 'string' &&
    frontmatter.description.trim()
      ? frontmatter.description.trim()
      : '';

  const lines = body.split(/\r?\n/);
  if (!name) {
    const h1 = lines.find((l) => /^#\s+/.test(l.trim()));
    name = h1 ? h1.trim().replace(/^#\s+/, '').trim() : fallbackSlug;
  }

  if (!description) {
    const paragraphs: string[] = [];
    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line) {
        if (paragraphs.length > 0) break;
        continue;
      }
      if (line.startsWith('#') || line.startsWith('---') || line.startsWith('|')) {
        continue;
      }
      paragraphs.push(line);
      if (paragraphs.join(' ').length > 220) break;
    }
    description = paragraphs.join(' ').slice(0, 320);
  }

  return { name, description, body: rawMd };
}

async function collectMarkdownInSubdir(
  dirPath: string
): Promise<SupplementaryFile[]> {
  const results: SupplementaryFile[] = [];
  let entries;
  try {
    entries = await fs.readdir(dirPath, { withFileTypes: true });
  } catch {
    return results;
  }

  for (const entry of entries) {
    if (isIgnoredEntry(entry.name)) continue;
    const full = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      const nested = await collectMarkdownInSubdir(full);
      results.push(...nested);
    } else if (entry.isFile() && entry.name.toLowerCase().endsWith('.md')) {
      try {
        const stat = await fs.stat(full);
        results.push({
          path: full.replace(/\\/g, '/'),
          title: entry.name.replace(/\.md$/i, ''),
          size_bytes: stat.size,
        });
      } catch {
        // Lewati file gagal baca
      }
    }
  }
  return results;
}

async function collectSupplementaryFiles(
  skillDir: string
): Promise<SupplementaryFile[]> {
  const files: SupplementaryFile[] = [];
  let entries;
  try {
    entries = await fs.readdir(skillDir, { withFileTypes: true });
  } catch {
    return files;
  }

  for (const entry of entries) {
    if (isIgnoredEntry(entry.name)) continue;
    const full = path.join(skillDir, entry.name);

    if (entry.isFile() && SUPPLEMENTARY_ROOT_FILES.has(entry.name.toUpperCase())) {
      try {
        const stat = await fs.stat(full);
        files.push({
          path: full.replace(/\\/g, '/'),
          title: entry.name.replace(/\.md$/i, ''),
          size_bytes: stat.size,
        });
      } catch {
        // Abaikan
      }
    } else if (
      entry.isDirectory() &&
      SUPPLEMENTARY_SUBDIRS.has(entry.name.toLowerCase())
    ) {
      const subFiles = await collectMarkdownInSubdir(full);
      files.push(...subFiles);
    } else if (entry.isDirectory() && entry.name === 'agents') {
      const openaiYaml = path.join(full, 'openai.yaml');
      try {
        const stat = await fs.stat(openaiYaml);
        files.push({
          path: openaiYaml.replace(/\\/g, '/'),
          title: 'agents/openai.yaml',
          size_bytes: stat.size,
        });
      } catch {
        // Opsional
      }
    }
  }

  return files.sort((a, b) => a.path.localeCompare(b.path));
}

async function discoverSkillDirs(
  baseDir: string,
  depth = 0
): Promise<Array<{ slug: string; dir: string; primaryFile: string }>> {
  const discovered: Array<{ slug: string; dir: string; primaryFile: string }> =
    [];
  let entries;
  try {
    entries = await fs.readdir(baseDir, { withFileTypes: true });
  } catch {
    return discovered;
  }

  for (const entry of entries) {
    if (!entry.isDirectory() || isIgnoredEntry(entry.name)) continue;
    const dirPath = path.join(baseDir, entry.name);

    const skillMdPath = path.join(dirPath, 'SKILL.md');
    const lowerSkillMdPath = path.join(dirPath, 'skill.md');
    const refMdPath = path.join(dirPath, 'REFERENCE.md');
    let primaryFile = '';

    for (const candidate of [skillMdPath, lowerSkillMdPath, refMdPath]) {
      try {
        await fs.access(candidate);
        primaryFile = candidate;
        break;
      } catch {
        // Coba kandidat berikutnya
      }
    }

    if (primaryFile) {
      discovered.push({
        slug: entry.name,
        dir: dirPath,
        primaryFile,
      });
    }

    // Dukung sub-skill bersarang (misal remotion-best-practices/remotion-create)
    if (depth < 2) {
      const nested = await discoverSkillDirs(dirPath, depth + 1);
      discovered.push(...nested);
    }
  }

  return discovered;
}

async function pathExists(targetPath: string): Promise<boolean> {
  try {
    await fs.access(targetPath);
    return true;
  } catch {
    return false;
  }
}

export async function resolveSkillPaths(rootPath: string): Promise<{
  skillRoots: Array<{ dir: string; sourceCategory: string }>;
  indexDirs: string[];
}> {
  const candidates: Array<{ dir: string; sourceCategory: string }> = [
    { dir: path.join(rootPath, 'custom-skills'), sourceCategory: 'custom-skills' },
    { dir: path.join(rootPath, '.agents', 'skills'), sourceCategory: 'ecc-skills' },
    { dir: path.join(rootPath, 'skills'), sourceCategory: 'ecc-skills' },
  ];
  const indexCandidates = [
    path.join(rootPath, '.agents', 'skills-index'),
    path.join(rootPath, 'skills-index'),
  ];

  const skillRoots: Array<{ dir: string; sourceCategory: string }> = [];
  for (const item of candidates) {
    if (await pathExists(item.dir)) {
      skillRoots.push(item);
    }
  }

  const indexDirs: string[] = [];
  for (const dir of indexCandidates) {
    if (await pathExists(dir)) {
      indexDirs.push(dir);
    }
  }

  return { skillRoots, indexDirs };
}

export async function scanAgentsDirectory(
  rootPathInput?: string
): Promise<ScanAgentsResult> {
  const rootPath = (
    rootPathInput ||
    process.env.AGENTS_ROOT_PATH ||
    'F:/AI-Setup'
  ).replace(/\\/g, '/');

  const { skillRoots, indexDirs } = await resolveSkillPaths(rootPath);

  const discoveredDirs: Array<{
    slug: string;
    dir: string;
    primaryFile: string;
    sourceCategory: string;
  }> = [];

  for (const root of skillRoots) {
    const found = await discoverSkillDirs(root.dir);
    for (const item of found) {
      discoveredDirs.push({ ...item, sourceCategory: root.sourceCategory });
    }
  }

  const discoveredSlugSet = new Set(discoveredDirs.map((d) => d.slug));

  // 1. Scan skills-index/*.md
  const indexes: ScannedSkillIndex[] = [];
  const slugToCategories = new Map<string, Set<string>>();

  for (const indexDir of indexDirs) {
    try {
      const indexEntries = await fs.readdir(indexDir, { withFileTypes: true });
      for (const entry of indexEntries) {
        if (!entry.isFile() || !entry.name.toLowerCase().endsWith('.md')) continue;
        const categorySlug = entry.name.replace(/\.md$/i, '');
        const fullPath = path.join(indexDir, entry.name);
        const contentMd = await fs.readFile(fullPath, 'utf8');

        const backtickMatches = Array.from(
          contentMd.matchAll(/`([a-z0-9][a-z0-9-_]*)`/gi)
        ).map((m) => m[1]);

        const mappedSet = new Set<string>();
        for (const token of backtickMatches) {
          if (discoveredSlugSet.has(token)) {
            mappedSet.add(token);
            const catSet = slugToCategories.get(token) ?? new Set<string>();
            catSet.add(categorySlug);
            slugToCategories.set(token, catSet);
          }
        }

        indexes.push({
          category_slug: categorySlug,
          content_md: contentMd,
          mapped_skill_slugs: Array.from(mappedSet),
          content_hash: sha256(contentMd),
        });
      }
    } catch {
      // Folder skills-index mungkin belum ada
    }
  }

  // 2. Scan semua skill root (custom-skills & .agents/skills)
  const skills: ScannedSkill[] = [];
  const seenSlugs = new Set<string>();

  for (const item of discoveredDirs) {
    if (seenSlugs.has(item.slug)) continue;
    seenSlugs.add(item.slug);

    try {
      const contentMd = await fs.readFile(item.primaryFile, 'utf8');
      const supplementary = await collectSupplementaryFiles(item.dir);
      const { name, description } = extractTitleAndDescription(
        contentMd,
        item.slug
      );

      const catSet = new Set<string>(slugToCategories.get(item.slug) ?? []);
      catSet.add(item.sourceCategory);
      const categories = Array.from(catSet);

      const manifestDigest = sha256(
        `${contentMd}\n${JSON.stringify(supplementary)}\n${categories.join(',')}`
      );

      skills.push({
        slug: item.slug,
        name,
        categories,
        description,
        content_md: contentMd,
        supplementary_files: supplementary,
        file_path: item.primaryFile.replace(/\\/g, '/'),
        content_hash: manifestDigest,
      });
    } catch {
      // Lewati jika gagal baca
    }
  }

  return {
    rootPath,
    indexes,
    skills,
    activeSkillSlugs: skills.map((s) => s.slug),
  };
}
