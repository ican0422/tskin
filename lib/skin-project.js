import { readFile, readdir } from 'node:fs/promises';
import { extname, join, resolve } from 'node:path';
import { compileSkin, renderPreview } from "./core.js";
const stylesheet = '<link rel="stylesheet" href="./style.css">';
const script = '<script src="./images/script.js"></script>';
const previewClient = '<script type="module" src="/@vite/client"></script>';
const previewScript = '<script type="module" src="/script.ts"></script>';
const previewFiles = new Set(['preview.gif', 'preview256.jpg', 'preview560.jpg', 'preview1600.jpg']);
async function optionalEntries(directory) {
    try {
        return await readdir(directory, { withFileTypes: true });
    }
    catch (error) {
        if (error.code === 'ENOENT') {
            return [];
        }
        throw error;
    }
}
async function readPreviewSource(read, label) {
    try {
        return await read();
    }
    catch {
        throw new Error(`Could not read ${label}`);
    }
}
export async function detectSkinTemplate(root) {
    const entries = await optionalEntries(root);
    if (!entries.some(({ name }) => name === 'skin.tsx'))
        return 'html';
    if (entries.some(({ name }) => name === 'skin.html')) {
        throw new Error('Choose one skin template: skin.html or skin.tsx.');
    }
    return 'tsx';
}
export async function readSkin(root, preview = false, watch) {
    const builtins = {
        'tskin-style': preview ? '' : stylesheet,
        'tskin-script': preview ? `${previewClient}\n${previewScript}` : script,
    };
    if (await detectSkinTemplate(root) === 'tsx') {
        const { renderTsxSkin } = await import("./tsx-skin.js");
        return renderTsxSkin(resolve(root), builtins['tskin-style'], builtins['tskin-script'], watch);
    }
    const directory = join(root, 'components');
    const [source, files] = await Promise.all([
        readFile(join(root, 'skin.html'), 'utf8'),
        optionalEntries(directory),
    ]);
    const components = await Promise.all(files
        .filter((file) => file.isFile() && extname(file.name) === '.html')
        .map(async ({ name }) => [name.slice(0, -5), await readFile(join(directory, name), 'utf8')]));
    for (const [name] of components) {
        if (Object.hasOwn(builtins, name)) {
            throw new Error(`components/${name}.html uses a reserved component name`);
        }
    }
    const skin = compileSkin(source, { ...Object.fromEntries(components), ...builtins });
    const requiredAssets = preview ? [previewClient] : [stylesheet, script];
    if (!requiredAssets.every((asset) => skin.includes(asset))) {
        const requiredIncludes = preview ? 'tskin-script' : 'tskin-style and tskin-script';
        throw new Error(`Skin template must include ${requiredIncludes}.`);
    }
    return skin;
}
export async function previewSkin(root, baseUrl, watch) {
    const [skin, mock] = await Promise.all([
        readSkin(root, true, watch),
        readPreviewSource(() => readFile(join(root, 'mock.json'), 'utf8'), 'mock.json'),
    ]);
    let data;
    try {
        data = JSON.parse(mock);
    }
    catch {
        throw new Error('mock.json must contain valid JSON');
    }
    return renderPreview(skin, data, baseUrl);
}
async function validateImages(directory, relativeDirectory = '') {
    for (const entry of await optionalEntries(directory)) {
        const relativePath = relativeDirectory + entry.name;
        if (relativePath.toLowerCase() === 'script.js') {
            throw new Error('public/images/script.js is reserved for the bundled script');
        }
        if (entry.isDirectory()) {
            await validateImages(join(directory, entry.name), `${relativePath}/`);
        }
        else if (!entry.isFile()) {
            throw new Error(`public/images/${relativePath}: use a regular file`);
        }
    }
}
export async function validatePublicAssets(directory) {
    for (const file of await optionalEntries(directory)) {
        if (file.name === 'images' && file.isDirectory()) {
            continue;
        }
        if (!file.isFile() || !previewFiles.has(file.name)) {
            throw new Error(`public/${file.name}: place additional assets under public/images/`);
        }
    }
    await validateImages(join(directory, 'images'));
}
