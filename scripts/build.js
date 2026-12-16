const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

function copyDir(src, dest) {
  if (!fs.existsSync(dest)) fs.mkdirSync(dest, { recursive: true });
  for (const item of fs.readdirSync(src)) {
    const srcPath = path.join(src, item);
    const destPath = path.join(dest, item);
    if (fs.statSync(srcPath).isDirectory()) {
      copyDir(srcPath, destPath);
    } else {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

async function build() {
  const rootDir = path.resolve(__dirname, '..');
  const webDist = path.join(rootDir, 'apps/web/dist');
  const marketingDist = path.join(rootDir, 'apps/marketing/dist');

  console.log('--- Building Web App ---');
  execSync('pnpm --filter invoiceapp-generator build', { cwd: rootDir, stdio: 'inherit' });

  // Preserve the React SPA entry at app.html so Astro can serve static HTML at /
  const webIndexPath = path.join(webDist, 'index.html');
  const appHtmlPath = path.join(webDist, 'app.html');
  if (!fs.existsSync(webIndexPath)) {
    throw new Error(`Expected web SPA entrypoint at ${webIndexPath}`);
  }
  fs.copyFileSync(webIndexPath, appHtmlPath);

  console.log('--- Building Marketing App (Astro) ---');
  execSync('pnpm --filter marketing build', { cwd: rootDir, stdio: 'inherit' });

  if (!fs.existsSync(marketingDist)) {
    throw new Error(`Expected marketing dist directory at ${marketingDist}`);
  }

  console.log('--- Merging marketing into web dist ---');
  for (const item of fs.readdirSync(marketingDist)) {
    const srcPath = path.join(marketingDist, item);
    const destPath = path.join(webDist, item);
    if (fs.statSync(srcPath).isDirectory()) {
      copyDir(srcPath, destPath);
    } else {
      // Allow Astro index.html, sitemap-index.xml, sitemap-0.xml, etc. to live at dist root
      fs.copyFileSync(srcPath, destPath);
    }
  }

  // Ensure robots.txt is present in output directory
  const rootRobots = path.join(rootDir, 'robots.txt');
  const distRobots = path.join(webDist, 'robots.txt');
  if (fs.existsSync(rootRobots) && !fs.existsSync(distRobots)) {
    fs.copyFileSync(rootRobots, distRobots);
  }

  console.log('Build complete: Astro static landing + sitemaps at /, React SPA at /app.html');
}

build().catch((err) => {
  console.error('Build failed:', err);
  process.exit(1);
});
