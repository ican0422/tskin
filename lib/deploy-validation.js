import { lstat, readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { SaxesParser } from 'saxes';
const required = ['index.xml', 'skin.html', 'style.css'];
const previewSizes = new Map([
    ['preview.gif', [112, 84]],
    ['preview256.jpg', [256, 192]],
    ['preview560.jpg', [560, 420]],
    ['preview1600.jpg', [1600, 1200]],
]);
const decoder = new TextDecoder('utf-8', { fatal: true });
function readMetadata(source, report) {
    const parser = new SaxesParser({ xmlns: true, fileName: 'index.xml' });
    const stack = [];
    const metadata = new Map();
    const optionNames = new Set();
    const optionPath = 'skin/variables/variablegroup/variable/name';
    let root = '';
    let informationCount = 0;
    parser.on('doctype', () => {
        throw new Error('DOCTYPE is not supported.');
    });
    parser.on('opentag', (tag) => {
        const name = tag.uri ? '' : tag.name;
        const parent = stack.at(-1);
        if (parent) {
            parent.hasChildren = true;
        }
        else {
            root = name;
        }
        stack.push({ name, text: '', hasChildren: false });
        if (stack.length === 2 && root === 'skin' && name === 'information') {
            informationCount++;
        }
    });
    const collect = (text) => {
        const current = stack.at(-1);
        if (current && (current.name === 'name' || current.name === 'version')) {
            current.text += text;
        }
    };
    parser.on('text', collect);
    parser.on('cdata', collect);
    parser.on('closetag', () => {
        const element = stack.pop();
        if (element.name !== 'name' && element.name !== 'version')
            return;
        const path = [...stack.map(({ name }) => name), element.name].join('/');
        const value = element.hasChildren ? '' : element.text.trim();
        if (path === 'skin/information/name' || path === 'skin/information/version') {
            const values = metadata.get(path) ?? [];
            values.push(value);
            metadata.set(path, values);
        }
        else if (path === optionPath) {
            if (!value) {
                report('index.xml', 'Each option name must contain text.');
            }
            else if (optionNames.has(value)) {
                report('index.xml', `Duplicate option name: ${value}`);
            }
            else {
                optionNames.add(value);
            }
        }
    });
    try {
        parser.write(source).close();
    }
    catch (error) {
        report('index.xml', error instanceof Error ? error.message : 'Invalid XML.');
        return [];
    }
    if (root !== 'skin') {
        report('index.xml', 'Expected a <skin> root element.');
    }
    else if (informationCount !== 1) {
        report('index.xml', 'Expected one <information> element within <skin>.');
    }
    else {
        for (const key of ['name', 'version']) {
            const values = metadata.get(`skin/information/${key}`) ?? [];
            if (values.length !== 1 || !values[0]) {
                report('index.xml', `Expected one non-empty <${key}> element within <information>.`);
            }
        }
    }
    return [...optionNames];
}
function gifSize(buffer) {
    const header = buffer.toString('latin1', 0, 6);
    if (buffer.length >= 13 && (header === 'GIF87a' || header === 'GIF89a')) {
        return [buffer.readUInt16LE(6), buffer.readUInt16LE(8)];
    }
    return undefined;
}
function jpegSize(buffer) {
    if (buffer[0] !== 0xff || buffer[1] !== 0xd8)
        return undefined;
    for (let offset = 2; offset < buffer.length;) {
        if (buffer[offset++] !== 0xff)
            return undefined;
        while (buffer[offset] === 0xff)
            offset++;
        const marker = buffer[offset++];
        if (marker < 0xc0 || marker === 0xd9 || marker === 0xda || offset + 2 > buffer.length) {
            return undefined;
        }
        const length = buffer.readUInt16BE(offset);
        if (length < 2 || offset + length > buffer.length)
            return undefined;
        if (marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
            if (length < 11 || length !== 8 + buffer[offset + 7] * 3)
                return undefined;
            return [buffer.readUInt16BE(offset + 5), buffer.readUInt16BE(offset + 3)];
        }
        offset += length;
    }
    return undefined;
}
async function listImages(directory, report, assets, relative = 'images') {
    let entries;
    try {
        entries = await readdir(join(directory, relative), { withFileTypes: true });
    }
    catch {
        report(relative, 'Could not list asset directory.');
        return;
    }
    for (const entry of entries) {
        const key = `${relative}/${entry.name}`;
        if (entry.isDirectory()) {
            await listImages(directory, report, assets, key);
        }
        else if (entry.isFile()) {
            assets.add(key);
        }
        else {
            report(key, 'Expected a regular file or directory.');
        }
    }
}
function checkAssetReferences(source, file, assets, report) {
    // The skin guide also allows a conditional group directly inside an opening tag.
    const markup = /<!--[\s\S]*?(?:-->|$)|<(\/?)([a-z][\w:-]*)((?:'[^']*'|"[^"]*"|<s_([\w-]+)>(?:'[^']*'|"[^"]*"|[^"'<>])*<\/s_\4>|[^"'<>])*)>/gi;
    const attributes = /(?:\s+|>)([a-z][\w:-]*)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=\x60<>]+))/gi;
    const css = /\/\*[\s\S]*?(?:\*\/|$)|"(?:\\[\s\S]|[^"\\])*"|'(?:\\[\s\S]|[^'\\])*'|\burl\(\s*(?:"([^"]*)"|'([^']*)'|([^\s)]+))\s*\)/gi;
    const references = new Set();
    const add = (value) => {
        const path = /^\.\/(images\/[\p{L}\p{M}\p{N}_.@-]+(?:\/[\p{L}\p{M}\p{N}_.@-]+)*)(?:[?#][^\s]*)?$/u.exec(value)?.[1];
        if (path && !path.split('/').some((part) => part === '.' || part === '..')) {
            references.add(path);
        }
    };
    const addCss = (text) => {
        for (const match of text.matchAll(css)) {
            add(match[1] ?? match[2] ?? match[3] ?? '');
        }
    };
    if (file === 'style.css') {
        addCss(source);
    }
    else {
        let openCommonGroup = false;
        let hasCommonGroup = false;
        for (let match = markup.exec(source); match; match = markup.exec(source)) {
            const name = match[2]?.toLowerCase();
            if (!name)
                continue;
            if (name === 's_t3') {
                if (match[1]) {
                    hasCommonGroup ||= openCommonGroup;
                }
                else if (!match[3].trimEnd().endsWith('/')) {
                    openCommonGroup = true;
                }
            }
            if (match[1])
                continue;
            for (const attribute of match[3].matchAll(attributes)) {
                const kind = attribute[1].toLowerCase();
                const value = attribute[2] ?? attribute[3] ?? attribute[4] ?? '';
                if (kind === 'src' || kind === 'href')
                    add(value);
                if (kind === 'style')
                    addCss(value);
            }
            if (name === 'plaintext')
                break;
            if (['script', 'style', 'textarea', 'title', 'xmp', 'iframe',
                'noembed', 'noframes', 'noscript'].includes(name)) {
                const end = new RegExp(`</${name}(?=[\\t\\n\\f\\r />])[^>]*>`, 'gi');
                end.lastIndex = markup.lastIndex;
                const closing = end.exec(source);
                if (name === 'style')
                    addCss(source.slice(markup.lastIndex, closing?.index));
                markup.lastIndex = closing ? end.lastIndex : source.length;
            }
        }
        if (!hasCommonGroup)
            report(file, 'Expected the required <s_t3> common group and closing tag.');
    }
    for (const path of references) {
        if (!assets.has(path))
            report(file, `Missing asset: ./${path}`);
    }
}
export async function validateDeployment(directory) {
    const diagnostics = [];
    const report = (file, message, severity = 'error') => {
        diagnostics.push({ severity, file, message });
    };
    let entries;
    try {
        if (!(await lstat(directory)).isDirectory()) {
            report('.', 'Expected a deployment directory.');
            return { diagnostics, optionNames: [] };
        }
        entries = await readdir(directory, { withFileTypes: true });
    }
    catch {
        report('.', 'Could not open deployment directory.');
        return { diagnostics, optionNames: [] };
    }
    const assets = new Set();
    const files = new Map(entries.map((entry) => [entry.name, entry]));
    for (const name of required) {
        if (!files.has(name))
            report(name, 'Required deployment file is missing.');
    }
    if (!files.has('preview.gif')) {
        report('preview.gif', 'Missing fallback preview required by the older upload guide.', 'warning');
    }
    if (files.get('images')?.isDirectory()) {
        await listImages(directory, report, assets);
    }
    let optionNames = [];
    for (const entry of entries) {
        const file = entry.name;
        if (file === 'images') {
            if (!entry.isDirectory())
                report(file, 'Expected an asset directory.');
            continue;
        }
        const size = previewSizes.get(file);
        if (!size && !required.includes(file)) {
            report(file, 'Unexpected root item. Place extra assets under images/.');
            continue;
        }
        if (!entry.isFile()) {
            report(file, 'Expected a regular file.');
            continue;
        }
        let buffer;
        try {
            buffer = await readFile(join(directory, file));
        }
        catch {
            report(file, 'Could not read file.');
            continue;
        }
        if (size) {
            const gif = file.endsWith('.gif');
            const dimensions = gif ? gifSize(buffer) : jpegSize(buffer);
            if (!dimensions) {
                report(file, `Expected a readable ${gif ? 'GIF' : 'JPEG'} header.`);
            }
            else if (dimensions[0] !== size[0] || dimensions[1] !== size[1]) {
                report(file, `Expected dimensions ${size.join('×')} (found ${dimensions.join('×')}).`);
            }
            continue;
        }
        let source;
        try {
            source = decoder.decode(buffer);
        }
        catch {
            report(file, 'Expected UTF-8 text.');
            continue;
        }
        if (file === 'index.xml') {
            optionNames = readMetadata(source, report);
        }
        else {
            checkAssetReferences(source, file, assets, report);
        }
    }
    return { diagnostics, optionNames };
}
