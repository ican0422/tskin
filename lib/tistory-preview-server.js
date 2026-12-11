import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { join } from 'node:path';
import { insertInHead } from "./core.js";
import { renderTistoryPreview } from "./tistory-preview.js";
export async function serveTistoryPreview(project, blog, session, port = 0) {
    const output = join(project, 'dist', 'skin');
    const [html, css] = await Promise.all([
        readFile(join(output, 'skin.html'), 'utf8'),
        readFile(join(output, 'style.css'), 'utf8'),
    ]);
    const rendered = await renderTistoryPreview({ blog, session, html, css, mode: 'index' });
    const origin = new URL(blog).origin;
    const page = insertInHead(rendered, `<base href="${origin}/">`);
    const path = `/${randomUUID()}/`;
    const server = createServer((request, response) => {
        response.setHeader('Cache-Control', 'no-store');
        if (request.method !== 'GET' || request.url !== path || request.headers.host !== host) {
            response.writeHead(404).end();
            return;
        }
        response.writeHead(200, {
            'Content-Type': 'text/html; charset=utf-8',
            'Content-Security-Policy': `sandbox; default-src 'none'; style-src 'unsafe-inline' https:; img-src https: data:; font-src https:; base-uri ${origin}; frame-ancestors 'none'`,
            'Referrer-Policy': 'no-referrer',
            'X-Content-Type-Options': 'nosniff',
        }).end(page);
    });
    let host = '';
    server.listen(port, '127.0.0.1');
    await once(server, 'listening');
    const address = server.address();
    if (!address || typeof address === 'string')
        throw new Error('Could not start the loopback preview server.');
    host = `127.0.0.1:${address.port}`;
    return `http://${host}${path}`;
}
