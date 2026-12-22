const fs = require('fs/promises');
const path = require('path');
const { execSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const SRC = path.join(ROOT, 'frontend');
const DEST = path.join(ROOT, 'dist');

const TEXT_EXTENSIONS = new Set(['.html', '.xml', '.txt', '.webmanifest', '.json']);
const SITE_URL_PLACEHOLDER = '__SITE_URL__';
const FALLBACK_SITE_URL = 'https://your-domain.example';

function normalizeSiteUrl(raw) {
  if (!raw || !raw.trim()) return '';
  let url = raw.trim().replace(/\/+$/, '');
  if (!/^https?:\/\//i.test(url)) {
    url = `https://${url}`;
  }
  // Enforce HTTPS for production canonical URLs
  url = url.replace(/^http:\/\//i, 'https://');
  return url;
}

function resolveSiteUrl() {
  const fromEnv =
    normalizeSiteUrl(process.env.SITE_URL) ||
    normalizeSiteUrl(process.env.VERCEL_PROJECT_PRODUCTION_URL) ||
    normalizeSiteUrl(process.env.VERCEL_URL);

  if (fromEnv) {
    return { url: fromEnv, isFallback: false };
  }

  return { url: FALLBACK_SITE_URL, isFallback: true };
}

function getFileLastMod(filePath) {
  try {
    const rel = path.relative(ROOT, filePath).replace(/\\/g, '/');
    const gitDate = execSync(`git log -1 --format=%cs -- "${rel}"`, {
      cwd: ROOT,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore']
    }).trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(gitDate)) {
      return gitDate;
    }
  } catch {
    // Fall back to filesystem mtime when git metadata is unavailable
  }

  try {
    const stat = require('fs').statSync(filePath);
    return stat.mtime.toISOString().slice(0, 10);
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

async function copyDirWithTokens(src, dest, siteUrl) {
  await fs.mkdir(dest, { recursive: true });
  const entries = await fs.readdir(src, { withFileTypes: true });

  for (const entry of entries) {
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);

    if (entry.isDirectory()) {
      await copyDirWithTokens(srcPath, destPath, siteUrl);
    } else if (entry.isFile()) {
      const ext = path.extname(entry.name).toLowerCase();
      if (TEXT_EXTENSIONS.has(ext)) {
        const content = await fs.readFile(srcPath, 'utf8');
        const processed = content.replaceAll(SITE_URL_PLACEHOLDER, siteUrl);
        await fs.writeFile(destPath, processed, 'utf8');
      } else {
        await fs.copyFile(srcPath, destPath);
      }
    }
  }
}

async function generateSitemap(siteUrl) {
  const routes = [
    { urlPath: '/', file: path.join(SRC, 'index.html'), changefreq: 'monthly', priority: '1.0' },
    { urlPath: '/projects/tamad', file: path.join(SRC, 'projects', 'tamad.html'), changefreq: 'monthly', priority: '0.8' },
    { urlPath: '/projects/ecivres', file: path.join(SRC, 'projects', 'ecivres.html'), changefreq: 'monthly', priority: '0.8' },
    { urlPath: '/projects/greengrid-ai', file: path.join(SRC, 'projects', 'greengrid-ai.html'), changefreq: 'monthly', priority: '0.8' },
    { urlPath: '/projects/segora', file: path.join(SRC, 'projects', 'segora.html'), changefreq: 'monthly', priority: '0.8' }
  ];

  const entries = [];
  for (const route of routes) {
    try {
      await fs.access(route.file);
      const lastmod = getFileLastMod(route.file);
      entries.push(
        [
          '  <url>',
          `    <loc>${siteUrl}${route.urlPath}</loc>`,
          `    <lastmod>${lastmod}</lastmod>`,
          `    <changefreq>${route.changefreq}</changefreq>`,
          `    <priority>${route.priority}</priority>`,
          '  </url>'
        ].join('\n')
      );
    } catch {
      // Skip missing route files
    }
  }

  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...entries,
    '</urlset>',
    ''
  ].join('\n');

  await fs.writeFile(path.join(DEST, 'sitemap.xml'), xml, 'utf8');
}

async function main() {
  const { url: siteUrl, isFallback } = resolveSiteUrl();

  await fs.rm(DEST, { recursive: true, force: true });
  await copyDirWithTokens(SRC, DEST, siteUrl);

  // Copy resume PDF with clean public filename
  const resumeSource = path.join(ROOT, 'pictures', 'Jagadesh_Resume (5).pdf');
  const resumeDest = path.join(DEST, 'Jagadesh_Resume.pdf');
  await fs.copyFile(resumeSource, resumeDest);

  // Generate sitemap.xml dynamically with accurate lastmod dates
  await generateSitemap(siteUrl);

  // Copy generated sitemap to stdout info
  console.log(`Built frontend static output to dist/ (SITE_URL=${siteUrl})`);
  if (isFallback) {
    console.warn(
      `[SEO WARNING] No SITE_URL / VERCEL_PROJECT_PRODUCTION_URL / VERCEL_URL detected. ` +
      `Using placeholder "${FALLBACK_SITE_URL}". Set SITE_URL in your deployment environment ` +
      `for accurate canonical URLs, sitemap.xml, robots.txt, and Open Graph metadata.`
    );
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
