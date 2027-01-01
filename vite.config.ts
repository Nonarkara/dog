import { createHash } from 'node:crypto';
import { execSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { CSP_POLICY } from "./worker/security";

const portalHtml: Plugin = {
  name: "portal-html",
  transformIndexHtml: {
    order: "pre",
    handler(html) {
      return html
        .replace(/^.*(?:rel="manifest"|apple-touch-icon|apple-mobile-web-app-title|dogs\/oreo\.webp).*\n/gm, "")
        .replace('href="/icons/icon-192.png"', 'href="./icons/icon-192.png"')
        .replace("Tama-Dog-Chi — dog.nonarkara.org", "Tama-Dog-Chi · Play")
        .replace("Save in your browser or sync across devices with an account.", "Play with the pack for this session.");
    },
  },
};

function gitCommit() {
  try { return execSync('git rev-parse HEAD', { encoding: 'utf8' }).trim(); }
  catch { return process.env.GITHUB_SHA || 'dev'; }
}

const BUILD_COMMIT = gitCommit();
const BUILD_AT = new Date().toISOString();
const versionBody = () => JSON.stringify({ commit: BUILD_COMMIT, builtAt: BUILD_AT });

// Stamp the commit into the document and emit /version.json so a live check
// does not need a rebuild and hash comparison.
const buildStamp: Plugin = {
  name: 'build-stamp',
  transformIndexHtml: {
    order: 'pre',
    handler(html) {
      if (html.includes('name="build"')) return html;
      return html.replace('<meta name="color-scheme" content="light" />',
        `<meta name="color-scheme" content="light" />\n    <meta name="build" content="${BUILD_COMMIT}" />`);
    },
  },
  configureServer(server) {
    server.middlewares.use((req, res, next) => {
      if (req.url?.split('?')[0] !== '/version.json') { next(); return; }
      res.setHeader('Content-Type', 'application/json');
      res.setHeader('Cache-Control', 'no-store');
      res.end(versionBody());
    });
  },
  configurePreviewServer(server) {
    server.middlewares.use((req, res, next) => {
      if (req.url?.split('?')[0] !== '/version.json') { next(); return; }
      res.setHeader('Content-Type', 'application/json');
      res.setHeader('Cache-Control', 'no-store');
      res.end(versionBody());
    });
  },
  generateBundle() {
    this.emitFile({ type: 'asset', fileName: 'version.json', source: versionBody() });
  },
};

// Only public game files are eligible. Mutable saves and account responses
// stay out of the service worker cache.
const ownedOffline: Plugin = {
  name: 'owned-offline',
  apply: 'build',
  generateBundle(_, bundle) {
    const entry=Object.values(bundle).find(file=>file.type==='chunk'&&file.isEntry);
    if(!entry)throw new Error('Missing game entry for offline launch');
    const app=Object.keys(bundle).filter(name=>name.startsWith('assets/')).sort();
    const staticFiles=[
      ...readdirSync('public/dogs').filter(name=>name.endsWith('.webp')).sort().map(name=>`dogs/${name}`),
      ...readdirSync('public/dogs/motion').filter(name=>name.endsWith('-lite.webp')||name.endsWith('-flow.webp')).sort().map(name=>`dogs/motion/${name}`),
      ...readdirSync('public/fonts').filter(name=>/\.(woff2|css)$/.test(name)).sort().map(name=>`fonts/${name}`),
    ];
    const build=createHash('sha256').update(JSON.stringify(app));
    for(const asset of staticFiles)build.update(asset).update(readFileSync(`public/${asset}`));
    this.emitFile({type:'asset',fileName:'offline-app.json',source:JSON.stringify({
      version:build.digest('hex').slice(0,20),
      entry:`/${entry.fileName}`,
      assets:[...app,...staticFiles].map(name=>`/${name}`),
    })});
  }
};

export default defineConfig(({ mode }) => {
  const portal = mode === "portal";
  return {
    base: portal ? "./" : "/",
    // Browser checks run on `vite preview`: give them the policy production sends, so a blocked request fails here first.
    preview: { headers: { "Content-Security-Policy": CSP_POLICY } },
    plugins: [react(), tailwindcss(), buildStamp, ...(portal ? [portalHtml] : [ownedOffline])],
    build: {
      outDir: portal ? "dist-portal" : "dist",
      copyPublicDir: !portal,
      emptyOutDir: true,
      chunkSizeWarningLimit: 900,
    },
  };
});
