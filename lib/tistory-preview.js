import { randomUUID } from 'node:crypto';
import { insertInHead } from "./core.js";
function isObject(value) {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}
function parseSettings(value) {
    if (!isObject(value) || !isObject(value.home) || typeof value.home.type !== 'string' ||
        !isObject(value.home.cover) ||
        (!isObject(value.home.cover.settings) && !Array.isArray(value.home.cover.settings)) ||
        !isObject(value.skinSettings) ||
        (!isObject(value.variableSettings) && !Array.isArray(value.variableSettings))) {
        throw new Error('Tistory returned unexpected skin settings.');
    }
    return {
        coverSettings: value.home.cover.settings,
        homeType: value.home.type,
        isDirty: true,
        skinSettings: value.skinSettings,
        variableSettings: value.variableSettings,
    };
}
async function readJson(response, stage) {
    try {
        return await response.json();
    }
    catch {
        throw new Error(`Tistory returned invalid JSON when attempting to ${stage}.`);
    }
}
async function verifyDraft(response, origin) {
    try {
        const body = await response.text();
        const value = body.trim().startsWith('"') ? JSON.parse(body) : body.trim();
        if (typeof value === 'string') {
            const location = new URL(value, origin);
            if (location.origin === origin && !location.username && !location.password &&
                /^\/preview\/skin(?:\/|$)/.test(location.pathname))
                return;
        }
    }
    catch {
        // The response body can contain private data, so report only a generic error.
    }
    throw new Error('Tistory did not acknowledge the preview draft.');
}
export async function renderTistoryPreview({ blog, session, html, css, mode = 'index' }, fetcher = fetch) {
    if (blog.trim() !== blog || !/^https:\/\/[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.tistory\.com\/?$/i.test(blog)) {
        throw new Error('Use the HTTPS origin of a tistory.com blog.');
    }
    if (!session || /[^\x21\x23-\x2b\x2d-\x3a\x3c-\x5b\x5d-\x7e]/.test(session)) {
        throw new Error('Set a valid Tistory session token.');
    }
    if (mode !== 'index')
        throw new Error('Tistory preview currently supports the home page only.');
    const marker = randomUUID();
    const draftHtml = insertInHead(html, `<meta name="tskin-preview" content="${marker}">`);
    if (draftHtml === html)
        throw new Error('The built skin needs a head element for a Tistory preview.');
    const origin = new URL(blog).origin;
    const signal = AbortSignal.timeout(20_000);
    const editorPath = '/manage/design/skin/html.json';
    async function request(path, stage, body) {
        const headers = new Headers({ Cookie: `TSSESSION=${session}`, Referer: `${origin}/` });
        if (body)
            headers.set('Content-Type', 'application/json');
        let response;
        try {
            response = await fetcher(new URL(path, origin), {
                headers,
                method: body ? 'POST' : 'GET',
                body: body ? JSON.stringify(body) : undefined,
                redirect: 'manual',
                signal,
            });
        }
        catch {
            throw new Error(`Unable to ${stage} on Tistory.`);
        }
        if (!response.ok) {
            await response.body?.cancel().catch(() => { });
            if (response.status === 401 || response.status === 403 || (response.status >= 300 && response.status < 400)) {
                throw new Error(`Tistory refused to ${stage}. Check the blog address and session.`);
            }
            throw new Error(`Tistory could not ${stage} (HTTP ${response.status}).`);
        }
        return response;
    }
    const editor = await request(editorPath, 'open the skin editor');
    if (!isObject(await readJson(editor, 'open the skin editor'))) {
        throw new Error('Tistory returned unexpected skin editor data.');
    }
    const draft = await request(editorPath, 'submit the draft', { html: draftHtml, css, isPreview: true });
    await verifyDraft(draft, origin);
    const current = await request('/manage/design/skin/current.json', 'read skin settings');
    const settings = parseSettings(await readJson(current, 'read skin settings'));
    const preview = await request(`/preview/skin/${mode}`, 'render the draft', settings);
    if (!/^text\/html(?:\s*;|$)/i.test(preview.headers.get('Content-Type') ?? '')) {
        await preview.body?.cancel().catch(() => { });
        throw new Error('Tistory did not return an HTML preview.');
    }
    let rendered;
    try {
        rendered = await preview.text();
    }
    catch {
        throw new Error('Unable to read the Tistory preview.');
    }
    if (!/^\s*(?:<!doctype\s+html|<html[\s>])/i.test(rendered) || rendered.includes(session)) {
        throw new Error('Tistory returned unexpected preview HTML.');
    }
    const markerContent = new RegExp(`\\scontent\\s*=\\s*(?:"${marker}"|'${marker}'|${marker}(?=[\\s/>]))`, 'i');
    const markerName = /\sname\s*=\s*(?:"tskin-preview"|'tskin-preview'|tskin-preview(?=[\s/>]))/i;
    if (!rendered.match(/<meta\b[^>]*>/gi)?.some((tag) => markerName.test(tag) && markerContent.test(tag))) {
        throw new Error('Tistory returned a page without the submitted preview draft.');
    }
    return rendered;
}
