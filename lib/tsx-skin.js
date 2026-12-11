import { join } from 'node:path';
import { runnerImport } from 'vite';
import { insertInHead, removeTokenizedImagePreloads } from "./core.js";
export async function renderTsxSkin(root, headAssets = '', bodyAssets = '', watch) {
    const entry = join(root, 'skin.tsx');
    const { module, dependencies } = await runnerImport(entry, {
        root,
        oxc: { jsx: { runtime: 'automatic' } },
    });
    watch?.([entry, ...dependencies]);
    if (typeof module.render !== 'function') {
        throw new Error('skin.tsx must export a render() function.');
    }
    const html = module.render();
    if (typeof html !== 'string') {
        throw new Error('skin.tsx render() must return an HTML string.');
    }
    const closing = /<\/body>\s*<\/html>\s*$/i;
    if (!/^\s*(?:<!doctype html>\s*)?<html(?=[\s>])/i.test(html) ||
        !closing.test(html) || insertInHead(html, ' ') === html) {
        throw new Error('skin.tsx render() must return a full HTML document with head and body.');
    }
    // React can hoist an image preload outside the group that supplies its token.
    const withHead = insertInHead(removeTokenizedImagePreloads(html), headAssets);
    const document = withHead.replace(closing, (end) => bodyAssets + end);
    return /^\s*<!doctype html>/i.test(document) ? document : '<!doctype html>\n' + document;
}
