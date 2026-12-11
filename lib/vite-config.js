import { lstat, readFile } from 'node:fs/promises';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { previewSkin, readSkin, validatePublicAssets } from "./skin-project.js";
const privateFiles = new Set(['skin.html', 'skin.tsx', 'index.xml', 'mock.json']);
function previewPathParts(pathname) {
    return pathname.toLowerCase().split('/')
        .map((part) => part.split(':', 1)[0].replace(/[. ]+$/, ''));
}
async function validateOutputDirectory(outDir) {
    for (const path of [dirname(outDir), outDir]) {
        try {
            if (!(await lstat(path)).isDirectory()) {
                throw new Error(`Build output path must be a regular directory: ${path}`);
            }
        }
        catch (error) {
            if (error.code !== 'ENOENT')
                throw error;
        }
    }
}
function skinPlugin(root, publicDir, outDir) {
    return {
        name: 'tskin',
        async configResolved(config) {
            if (config.command === 'build') {
                await validateOutputDirectory(outDir);
            }
        },
        configureServer(server) {
            const tsxDependencies = new Set();
            const privateTsxPaths = new Set();
            const watch = (files) => {
                tsxDependencies.clear();
                for (const file of files) {
                    const localFile = relative(root, file);
                    tsxDependencies.add(localFile);
                    privateTsxPaths.add(previewPathParts(`/${localFile.replaceAll('\\', '/')}`).join('/'));
                    const absolute = resolve(file).replaceAll('\\', '/').replace(/^\//, '');
                    privateTsxPaths.add(previewPathParts(`/@fs/${absolute}`).join('/'));
                }
                server.watcher.add(files);
            };
            const update = (file) => {
                const localFile = relative(root, file);
                if (privateFiles.has(localFile) || tsxDependencies.has(localFile) || localFile.startsWith(`components${sep}`)) {
                    server.ws.send({ type: 'full-reload' });
                }
            };
            server.watcher.on('add', update).on('change', update).on('unlink', update);
            server.middlewares.use(async (request, response, next) => {
                const host = request.headers.host ?? '';
                if (!/^(?:localhost|127\.0\.0\.1)(?::\d{1,5})?$/i.test(host)) {
                    response.statusCode = 403;
                    response.end('Preview is available on localhost.');
                    return;
                }
                let url;
                let pathname;
                try {
                    const base = new URL(`http://${host}`);
                    url = new URL(request.url ?? '/', base);
                    if (url.origin !== base.origin) {
                        throw new Error('Invalid preview origin');
                    }
                    pathname = decodeURIComponent(url.pathname).replaceAll('\\', '/');
                }
                catch {
                    response.statusCode = 400;
                    response.end('Invalid preview path.');
                    return;
                }
                const parts = previewPathParts(pathname);
                if (parts.includes('components') || parts.some((part) => privateFiles.has(part)) ||
                    privateTsxPaths.has(parts.join('/'))) {
                    response.statusCode = 404;
                    response.end('Not found.');
                    return;
                }
                if (pathname !== '/' && pathname !== '/tag') {
                    next();
                    return;
                }
                if (request.method !== 'GET' && request.method !== 'HEAD') {
                    response.statusCode = 405;
                    response.setHeader('Allow', 'GET, HEAD');
                    response.end();
                    return;
                }
                response.setHeader('Cache-Control', 'no-store');
                try {
                    const html = await previewSkin(root, url, watch);
                    const websocket = `ws://${url.host}`;
                    response.setHeader('Content-Type', 'text/html; charset=utf-8');
                    response.setHeader('Content-Security-Policy', [
                        "default-src 'self'",
                        "style-src 'self' 'unsafe-inline'",
                        "img-src 'self' data:",
                        `connect-src 'self' ${websocket}`,
                        "object-src 'none'",
                        "base-uri 'none'",
                        "form-action 'none'",
                    ].join('; '));
                    response.end(request.method === 'HEAD' ? undefined : html);
                }
                catch (error) {
                    response.statusCode = 500;
                    response.setHeader('Content-Type', 'text/plain; charset=utf-8');
                    const failure = error;
                    response.end(failure instanceof Error && !failure.code ? failure.message : 'Could not read skin sources.');
                }
            });
        },
        async buildStart() {
            if (this.meta.watchMode) {
                this.addWatchFile(join(root, 'skin.html'));
                this.addWatchFile(join(root, 'skin.tsx'));
                this.addWatchFile(join(root, 'index.xml'));
                this.addWatchFile(join(root, 'components'));
            }
            await validatePublicAssets(publicDir);
        },
        async generateBundle() {
            const [skin, metadata] = await Promise.all([
                readSkin(root, false, (files) => files.forEach((file) => this.addWatchFile(file))),
                readFile(join(root, 'index.xml')),
            ]);
            this.emitFile({ type: 'asset', fileName: 'skin.html', source: skin });
            this.emitFile({ type: 'asset', fileName: 'index.xml', source: metadata });
        },
    };
}
export function createSkinViteConfig(projectRoot, skinDirectory = 'skin') {
    const root = resolve(projectRoot, skinDirectory);
    const publicDir = join(root, 'public');
    const outDir = resolve(projectRoot, 'dist', 'skin');
    return {
        root,
        publicDir,
        plugins: [skinPlugin(root, publicDir, outDir)],
        server: {
            host: '127.0.0.1',
            strictPort: true,
            fs: {
                deny: [
                    '.env', '.env.*', '*.{crt,pem,key,p12,pfx,cer,der}', '.npmrc', '.yarnrc.yml', '**/.git/**',
                    ...privateFiles, '**/components/**',
                ],
            },
        },
        build: {
            outDir,
            emptyOutDir: true,
            lib: {
                entry: join(root, 'script.ts'),
                name: 'Tskin',
                formats: ['iife'],
                fileName: () => 'images/script.js',
                cssFileName: 'style',
            },
        },
    };
}
