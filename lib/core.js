const valuePattern = /\[##_([A-Za-z0-9_-]+)_##\]/g;
const tokenPattern = /<!--[\s\S]*?(?:-->|$)|<\/?[A-Za-z](?:"[^"]*"|'[^']*'|[^"'<>])*(?:>|(?=<)|$)|<![^>]*>|<\?[^>]*>/g;
const includes = /^<!--\s*include:([A-Za-z0-9_-]+)\s*-->$/;
const opaqueElements = new Set([
    'script', 'style', 'title', 'textarea', 'xmp', 'iframe', 'noembed',
    'noframes', 'noscript', 'plaintext',
]);
function diagnostic(source, offset, message) {
    const lines = source.slice(0, offset).split(/\r\n|\r|\n/);
    throw new Error(`${lines.length}:${lines.at(-1).length + 1} ${message}`);
}
function* markup(source) {
    const pattern = new RegExp(tokenPattern);
    for (let token = pattern.exec(source); token; token = pattern.exec(source)) {
        const name = /^<([A-Za-z][\w:-]*)/.exec(token[0])?.[1]?.toLowerCase();
        if (!name || !opaqueElements.has(name)) {
            yield { token: token[0], start: token.index, opaque: false };
            continue;
        }
        if (!token[0].endsWith('>')) {
            yield { token: source.slice(token.index), start: token.index, opaque: true };
            break;
        }
        const closing = new RegExp(`</${name}(?=[\\t\\n\\f\\r />])[^>]*>`, 'ig');
        closing.lastIndex = pattern.lastIndex;
        const bodyStart = pattern.lastIndex;
        let endTag = name === 'plaintext' ? null : closing.exec(source);
        if (name === 'script' && /<!--[\s\S]*<script(?=[\t\n\f\r />])/i.test(source.slice(bodyStart, endTag?.index))) {
            // Legacy double-escaped script can consume apparent closing tags.
            endTag = null;
        }
        const end = endTag ? closing.lastIndex : source.length;
        const textBody = (name === 'title' || name === 'textarea') && endTag
            ? { start: bodyStart, end: endTag.index }
            : undefined;
        yield { token: source.slice(token.index, end), start: token.index, opaque: true, textBody };
        pattern.lastIndex = end;
    }
}
export function insertInHead(source, html) {
    for (const { token, start } of markup(source)) {
        if (!/^<head(?=[\s>])/i.test(token) || !token.endsWith('>'))
            continue;
        const offset = start + token.length;
        return source.slice(0, offset) + html + source.slice(offset);
    }
    return source;
}
export function compileSkin(source, components) {
    function expand(input, parents) {
        let output = '';
        let cursor = 0;
        for (const { token, start, opaque } of markup(input)) {
            const name = opaque ? undefined : includes.exec(token)?.[1];
            if (!name)
                continue;
            const chain = [...parents, name];
            if (!Object.hasOwn(components, name)) {
                diagnostic(input, start, `Unknown component: ${chain.join(' -> ')}`);
            }
            if (parents.includes(name)) {
                diagnostic(input, start, `Circular component: ${chain.join(' -> ')}`);
            }
            output += input.slice(cursor, start) + expand(components[name], chain);
            cursor = start + token.length;
        }
        return output + input.slice(cursor);
    }
    return expand(source, []);
}
function isRecord(value) {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}
function escapeHtml(value) {
    return value.replace(/[&<>"']/g, (character) => {
        switch (character) {
            case '&': return '&amp;';
            case '<': return '&lt;';
            case '>': return '&gt;';
            case '"': return '&quot;';
            default: return '&#39;';
        }
    });
}
function previewTree(source) {
    const root = { start: 0, children: [] };
    const stack = [root];
    let cursor = 0;
    for (const { token, start, opaque, textBody } of markup(source)) {
        const parent = stack.at(-1);
        parent.children.push({ text: source.slice(cursor, start), start: cursor, context: 'text' });
        cursor = start + token.length;
        const group = /^<(\/?)[sS]_([\w-]+)/.exec(token);
        if (!group) {
            if (textBody) {
                parent.children.push({ text: source.slice(start, textBody.start), start, context: 'markup' }, { text: source.slice(textBody.start, textBody.end), start: textBody.start, context: 'rcdata' }, { text: source.slice(textBody.end, cursor), start: textBody.end, context: 'markup' });
                continue;
            }
            parent.children.push({ text: token, start, context: opaque ? 'opaque' : 'markup' });
            continue;
        }
        const [, close, name] = group;
        if ((name !== 't3' && name !== 'tag' && name !== 'tag_rep' &&
            name !== 'list' && name !== 'list_rep' && name !== 'list_empty') ||
            token !== `<${close}s_${name}>`) {
            diagnostic(source, start, `Unsupported preview group: ${token}`);
        }
        if (close) {
            if (parent.group !== name)
                diagnostic(source, start, `Unexpected closing group: ${token}`);
            stack.pop();
            continue;
        }
        if (name === 'tag_rep' && parent.group !== 'tag') {
            diagnostic(source, start, 's_tag_rep must be nested in s_tag');
        }
        if ((name === 'list_rep' || name === 'list_empty') && parent.group !== 'list') {
            diagnostic(source, start, `s_${name} must be nested in s_list`);
        }
        const node = { start, group: name, children: [] };
        parent.children.push(node);
        stack.push(node);
    }
    if (stack.length !== 1)
        diagnostic(source, stack.at(-1).start, 'Unclosed preview group');
    root.children.push({ text: source.slice(cursor), start: cursor, context: 'text' });
    return root.children;
}
const textAttributes = new Set(['alt', 'title', 'aria-label', 'class', 'id']);
const urlAttributes = new Map([['a', 'href'], ['img', 'src']]);
const attributePattern = /[\t\n\f\r ]+([^\t\n\f\r "'<>/=`]+)(?:[\t\n\f\r ]*=[\t\n\f\r ]*(?:"([^"]*)"|'([^']*)'|([^\t\n\f\r "'=<>`]+)))?/gy;
export function removeTokenizedImagePreloads(html) {
    let cursor = 0;
    let output = '';
    for (const { token, start } of markup(html)) {
        if (!/^<link(?=[\s/>])/i.test(token) || token.search(valuePattern) < 0)
            continue;
        const pattern = new RegExp(attributePattern);
        pattern.lastIndex = 5;
        const attributes = new Map();
        for (let match = pattern.exec(token); match; match = pattern.exec(token)) {
            attributes.set(match[1].toLowerCase(), match[2] ?? match[3] ?? match[4] ?? '');
        }
        if (attributes.get('rel')?.toLowerCase() !== 'preload' ||
            attributes.get('as')?.toLowerCase() !== 'image' ||
            !['href', 'imagesrcset', 'imagesizes'].some((name) => (attributes.get(name) ?? '').search(valuePattern) !== -1))
            continue;
        output += html.slice(cursor, start);
        cursor = start + token.length;
    }
    return output + html.slice(cursor);
}
export function renderPreview(compiled, mock, baseUrl) {
    if (!isRecord(mock) || !isRecord(mock.values) || !Array.isArray(mock.tags) || !mock.tags.every(isRecord)) {
        throw new Error('Mock data must contain a values object and a tags array of objects');
    }
    const values = mock.values;
    const tags = mock.tags;
    const rawList = mock.list;
    if (rawList !== undefined && (!Array.isArray(rawList) || !rawList.every(isRecord))) {
        throw new Error('Mock list must be an array of objects');
    }
    const list = rawList;
    function interpolate(text, offset, scope, escape) {
        return text.replace(valuePattern, (_token, key, index) => {
            const item = Object.hasOwn(scope, key) ? scope[key] : Object.hasOwn(values, key) ? values[key] : undefined;
            if (typeof item !== 'string')
                diagnostic(compiled, offset + index, `Missing or non-string Mock value: ${key}`);
            return escape ? escapeHtml(item) : item;
        });
    }
    function interpolateUrl(text, offset, scope) {
        function decodeLiteral(literal, start) {
            return literal.replace(/&(?:[A-Za-z][A-Za-z0-9]*;|#(?:x[\da-f]+|\d+);?|amp(?![A-Za-z0-9=])|AMP(?![A-Za-z0-9=]))/gi, (entity, index) => {
                if (entity === '&amp;' || entity === '&AMP;')
                    return '&';
                diagnostic(compiled, start + index, 'Use &amp; or URL percent-encoding in Mock URL literals');
            });
        }
        let rendered = '';
        let cursor = 0;
        for (const match of text.matchAll(valuePattern)) {
            rendered += decodeLiteral(text.slice(cursor, match.index), offset + cursor);
            rendered += interpolate(match[0], offset + match.index, scope, false);
            cursor = match.index + match[0].length;
        }
        return rendered + decodeLiteral(text.slice(cursor), offset + cursor);
    }
    function renderMarkup(text, start, scope) {
        if (/<\/?s_/i.test(text) && !text.startsWith('<!--')) {
            diagnostic(compiled, start, 'Unsupported preview group inside an HTML tag');
        }
        if (text.search(valuePattern) < 0)
            return text;
        const element = /^<([A-Za-z][\w:-]*)(?=[\t\n\f\r />])/.exec(text);
        if (!element)
            diagnostic(compiled, start, 'Mock value is not supported in this markup');
        const tag = element[1].toLowerCase();
        const attrs = new RegExp(attributePattern);
        attrs.lastIndex = element[0].length;
        let output = element[0];
        let cursor = attrs.lastIndex;
        for (let match = attrs.exec(text); match; match = attrs.exec(text)) {
            const [attribute, name, doubleQuoted, singleQuoted] = match;
            cursor = attrs.lastIndex;
            if (attribute.search(valuePattern) < 0) {
                output += attribute;
                continue;
            }
            const value = doubleQuoted ?? singleQuoted;
            const attr = name.toLowerCase();
            const isUrl = urlAttributes.get(tag) === attr;
            if (value === undefined || (!isUrl && !textAttributes.has(attr))) {
                diagnostic(compiled, start + match.index, `Mock value is not supported in ${name}`);
            }
            const quote = doubleQuoted === undefined ? "'" : '"';
            const prefixLength = attribute.length - value.length - 1;
            const valueOffset = start + match.index + prefixLength;
            const rendered = isUrl ? interpolateUrl(value, valueOffset, scope) : interpolate(value, valueOffset, scope, true);
            if (!isUrl) {
                output += attribute.slice(0, prefixLength) + rendered + quote;
                continue;
            }
            const url = URL.parse(rendered, baseUrl);
            if (!url || !['http:', 'https:'].includes(url.protocol) || url.origin !== baseUrl.origin || url.username || url.password) {
                diagnostic(compiled, valueOffset, 'Mock URL must use the preview origin');
            }
            output += attribute.slice(0, prefixLength) + escapeHtml(url.href) + quote;
        }
        const tail = text.slice(cursor);
        if (!/^[\t\n\f\r ]*\/?>$/.test(tail)) {
            diagnostic(compiled, start + cursor, 'Mock value requires a well-formed HTML start tag');
        }
        return output + tail;
    }
    function render(nodes, scope) {
        return nodes.map(({ start, group, children, text, context }) => {
            if (group === 'tag_rep')
                return tags.map((tag) => render(children, tag)).join('');
            if (group === 'list' && list === undefined)
                return '';
            if (group === 'list_rep')
                return (list ?? []).map((post) => render(children, post)).join('');
            if (group === 'list_empty' && list?.length)
                return '';
            if (group)
                return render(children, scope);
            if (context === 'rcdata')
                return interpolate(text, start, scope, true);
            if (context === 'text') {
                const dynamicTag = text.search(/<\/?\[##_/);
                if (dynamicTag >= 0)
                    diagnostic(compiled, start + dynamicTag, 'Mock value is not supported as an HTML tag name');
                return interpolate(text, start, scope, true);
            }
            if (context === 'markup')
                return renderMarkup(text, start, scope);
            if (text.search(valuePattern) >= 0)
                diagnostic(compiled, start, 'Mock value is not supported in this HTML element');
            return text;
        }).join('');
    }
    return render(previewTree(compiled), {});
}
