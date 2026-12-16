import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {fileURLToPath} from 'url';
import {defineConfig} from 'vite';
import JavaScriptObfuscator from 'javascript-obfuscator';

const rootDir = path.dirname(fileURLToPath(import.meta.url));

function obfuscateProductionPlugin() {
  return {
    name: 'production-js-obfuscator-and-html-clean',
    apply: 'build' as const,
    enforce: 'post' as const,
    renderChunk(code: string, chunk: { fileName: string; name?: string }) {
      if (!chunk.fileName.endsWith('.js')) {
        return null;
      }
      // Skip heavy obfuscation on third-party vendor bundles (Firebase, React, Lucide)
      // to prevent build timeouts and runtime freezes, while strongly obfuscating app code.
      if (chunk.fileName.includes('vendor') || code.length > 750_000) {
        return null;
      }
      const result = JavaScriptObfuscator.obfuscate(code, {
        compact: true,
        controlFlowFlattening: false,
        deadCodeInjection: false,
        debugProtection: false,
        disableConsoleOutput: true,
        identifierNamesGenerator: 'hexadecimal',
        log: false,
        numbersToExpressions: true,
        renameGlobals: false,
        selfDefending: false,
        simplify: true,
        splitStrings: true,
        splitStringsChunkLength: 8,
        stringArray: true,
        stringArrayCallsTransform: true,
        stringArrayCallsTransformThreshold: 0.75,
        stringArrayEncoding: ['base64'],
        stringArrayIndexShift: true,
        stringArrayRotate: true,
        stringArrayShuffle: true,
        stringArrayWrappersCount: 1,
        stringArrayWrappersType: 'variable',
        stringArrayThreshold: 0.8,
        transformObjectKeys: false,
        unicodeEscapeSequence: false,
      });
      return {
        code: result.getObfuscatedCode(),
        map: null,
      };
    },
    transformIndexHtml(html: string) {
      const cleaned = html.replace(/<!--[\s\S]*?-->/g, '');
      return cleaned.includes('name="referrer"')
        ? cleaned
        : cleaned.replace('</head>', '  <meta name="referrer" content="no-referrer" />\n  </head>');
    },
  };
}

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      obfuscateProductionPlugin(),
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(rootDir, 'dist');
          const srcAssets = path.resolve(rootDir, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
    ],
    build: {
      sourcemap: false,
      cssMinify: true,
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (id.includes('node_modules')) {
              return 'vendor';
            }
          },
          entryFileNames: 'assets/[hash].js',
          chunkFileNames: (chunkInfo) =>
            chunkInfo.name === 'vendor' ? 'assets/vendor-[hash].js' : 'assets/[hash].js',
          assetFileNames: 'assets/[hash][extname]',
        },
      },
    },
    resolve: {
      alias: {
        '@': path.resolve(rootDir, '.'),
      },
    },
    server: {
      hmr: process.env.DISABLE_HMR !== 'true',
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
