#!/usr/bin/env node
/**
 * Servidor estático do export web (`dist/`) usado pelos testes e2e.
 *
 * O `expo export --platform web` gera uma pasta por rota (`dist/cobrinha/index.html`),
 * então basta resolver diretório -> index.html. Sem dependência de propósito: o
 * projeto não precisa de um pacote a mais só para servir arquivo.
 */
import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(fileURLToPath(new URL('../dist/', import.meta.url)));
const PORT = Number(process.env.E2E_PORT ?? 8099);

const TYPES = {
        '.css': 'text/css; charset=utf-8',
        '.html': 'text/html; charset=utf-8',
        '.ico': 'image/x-icon',
        '.jpg': 'image/jpeg',
        '.js': 'text/javascript; charset=utf-8',
        '.json': 'application/json; charset=utf-8',
        '.map': 'application/json; charset=utf-8',
        '.png': 'image/png',
        '.svg': 'image/svg+xml',
        '.ttf': 'font/ttf',
        '.txt': 'text/plain; charset=utf-8',
        '.woff': 'font/woff',
        '.woff2': 'font/woff2',
};

if (!existsSync(join(ROOT, 'index.html'))) {
        console.error(`[e2e] ${ROOT} está vazio. Rode "npm run build:web" antes.`);
        process.exit(1);
}

/** `/cobrinha` -> `dist/cobrinha/index.html`; `/` -> `dist/index.html`. */
function findFile(pathname) {
        const clean = decodeURIComponent(pathname.split('?')[0]);
        for (const candidate of [clean, `${clean}.html`, join(clean, 'index.html')]) {
                const file = normalize(join(ROOT, candidate));
                if (!file.startsWith(ROOT)) continue;
                if (existsSync(file) && statSync(file).isFile()) return file;
        }
        return null;
}

createServer((request, response) => {
        const { pathname } = new URL(request.url ?? '/', 'http://localhost');
        const file = findFile(pathname);

        if (!file) {
                response.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
                response.end(`404 ${pathname}`);
                return;
        }

        response.writeHead(200, {
                'content-type': TYPES[extname(file)] ?? 'application/octet-stream',
                // Sem cache: o teste sempre enxerga o build que acabou de sair.
                'cache-control': 'no-store',
        });
        createReadStream(file).pipe(response);
}).listen(PORT, '127.0.0.1', () => {
        console.log(`[e2e] servindo ${ROOT} em http://127.0.0.1:${PORT}`);
});
