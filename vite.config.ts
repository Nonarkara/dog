import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

const portalHtml: Plugin = {
  name: "portal-html",
  transformIndexHtml: {
    order: "pre",
    handler(html) {
      return html
        .replace(/^.*(?:rel="manifest"|apple-touch-icon|apple-mobile-web-app-title|dogs\/oreo\.webp).*\n/gm, "")
        .replace("Tama-Dog-Chi — dog.nonarkara.org", "Tama-Dog-Chi · Play")
        .replace("Save in your browser or sync across devices with an account.", "Play with the pack for this session.");
    },
  },
};

export default defineConfig(({ mode }) => {
  const portal = mode === "portal";
  return {
    base: portal ? "./" : "/",
    plugins: [react(), tailwindcss(), ...(portal ? [portalHtml] : [])],
    build: {
      outDir: portal ? "dist-portal" : "dist",
      copyPublicDir: !portal,
      emptyOutDir: true,
      chunkSizeWarningLimit: 900,
    },
  };
});
