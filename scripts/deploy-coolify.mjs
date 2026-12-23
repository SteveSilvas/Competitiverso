#!/usr/bin/env node
/**
 * Dispara o deploy do app no Coolify e acompanha até o fim.
 *
 * O Coolify builda o `Dockerfile` deste repositório (export web + nginx), então
 * a automação só precisa avisar que a `main` mudou:
 *
 *   POST /api/v1/deploy?uuid=<app>            enfileira o build
 *   GET  /api/v1/deployments/<deployment>     status até finished/failed
 *
 * Sem as três variáveis o script avisa e sai com 0: o deploy é opcional para
 * quem clona o repositório, e o aviso aparece como anotação no GitHub Actions.
 */

import { appendFileSync } from 'node:fs';

const url = (process.env.COOLIFY_URL ?? '').trim().replace(/\/+$/, '');
const appUuid = (process.env.COOLIFY_APP_UUID ?? '').trim();
const token = (process.env.COOLIFY_TOKEN ?? '').trim();
const appUrl = (process.env.COOLIFY_APP_URL ?? '').trim();
const force = ['1', 'true'].includes((process.env.COOLIFY_FORCE ?? '').toLowerCase());
const timeoutMs = Number(process.env.COOLIFY_TIMEOUT_MS ?? 20 * 60 * 1000);
const pollMs = Number(process.env.COOLIFY_POLL_MS ?? 5000);

/** Status terminais da fila de deploy do Coolify. */
const FINAL = new Set(['finished', 'failed', 'cancelled']);

const summary = [];

function say(line) {
        console.log(line);
        summary.push(line);
}

function warn(line) {
        console.log(`::warning::${line}`);
        summary.push(`⚠️ ${line}`);
}

function fail(line) {
        console.log(`::error::${line}`);
        summary.push(`❌ ${line}`);
}

function skip(reason) {
        warn(`Deploy do Coolify pulado: ${reason}.`);
        writeSummary();
        process.exit(0);
}

function writeSummary() {
        const file = process.env.GITHUB_STEP_SUMMARY;
        if (!file || summary.length === 0) return;
        try {
                appendFileSync(file, `${summary.join('\n')}\n`);
        } catch {
                // resumo é só conveniência: não vale derrubar o deploy por isso
        }
}

async function api(path, init = {}) {
        const response = await fetch(`${url}/api/v1${path}`, {
                ...init,
                headers: {
                        Authorization: `Bearer ${token}`,
                        Accept: 'application/json',
                        ...(init.headers ?? {}),
                },
        });

        const text = await response.text();
        let body = null;
        try {
                body = text ? JSON.parse(text) : null;
        } catch {
                body = text;
        }

        if (!response.ok) {
                const detail = typeof body === 'string' ? body : JSON.stringify(body);
                throw new Error(`${init.method ?? 'GET'} ${path} respondeu ${response.status}: ${detail}`);
        }

        return body;
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Últimas linhas do log do build: é onde mora o motivo da falha. */
function logTail(detail) {
        const lines = (detail?.logs ?? '').trim().split('\n');
        return lines.slice(-40).join('\n');
}

async function waitFor(deploymentUuid) {
        const deadline = Date.now() + timeoutMs;
        let last = '';

        while (Date.now() < deadline) {
                await sleep(pollMs);

                let detail;
                try {
                        detail = await api(`/deployments/${deploymentUuid}`);
                } catch (error) {
                        // o registro pode não existir no primeiro segundo da fila
                        say(`aguardando ${deploymentUuid}: ${error.message}`);
                        continue;
                }

                const status = detail?.status ?? 'desconhecido';
                if (status !== last) {
                        say(`${deploymentUuid}: ${status}`);
                        last = status;
                }
                if (FINAL.has(status)) return { status, detail };
        }

        throw new Error(`deploy ${deploymentUuid} não terminou em ${Math.round(timeoutMs / 1000)}s`);
}

/** Confere se o app responde depois do deploy; falha aqui é aviso, não erro. */
async function checkApp() {
        if (!appUrl) return;

        for (let attempt = 1; attempt <= 6; attempt += 1) {
                try {
                        const response = await fetch(appUrl, { redirect: 'follow' });
                        if (response.ok) {
                                say(`app no ar: ${appUrl} (${response.status})`);
                                return;
                        }
                        say(`${appUrl} respondeu ${response.status} (tentativa ${attempt})`);
                } catch (error) {
                        say(`${appUrl} não respondeu: ${error.message} (tentativa ${attempt})`);
                }
                await sleep(5000);
        }

        warn(`o deploy terminou, mas ${appUrl} não respondeu 200`);
}

async function main() {
        const missing = [
                !url && 'COOLIFY_URL',
                !appUuid && 'COOLIFY_APP_UUID',
                !token && 'COOLIFY_TOKEN',
        ].filter(Boolean);
        if (missing.length > 0) skip(`falta ${missing.join(', ')}`);

        say(`deploy de ${appUuid} em ${url}${force ? ' (sem cache)' : ''}`);

        const query = new URLSearchParams({
                uuid: appUuid,
                force: String(force),
                // dois pushes seguidos: o build antigo sai da fila, não enfileira dois
                cancel_previous: 'queued',
        });
        const queued = await api(`/deploy?${query}`, { method: 'POST' });
        const deployments = queued?.deployments ?? [];
        if (deployments.length === 0) {
                throw new Error(`o Coolify não enfileirou nenhum deploy: ${JSON.stringify(queued)}`);
        }
        for (const deployment of deployments) {
                say(`${deployment.message ?? 'deploy enfileirado'}: ${deployment.deployment_uuid}`);
        }

        const results = [];
        for (const deployment of deployments) {
                results.push({ ...(await waitFor(deployment.deployment_uuid)), uuid: deployment.deployment_uuid });
        }

        const broken = results.filter((result) => result.status !== 'finished');
        for (const result of broken) {
                const tail = logTail(result.detail);
                if (tail) console.log(`--- log de ${result.uuid} ---\n${tail}`);
        }

        await checkApp();

        if (broken.length > 0) {
                throw new Error(`deploy terminou como ${broken.map((r) => r.status).join(', ')}`);
        }

        say('deploy concluído');
        writeSummary();
}

main().catch((error) => {
        fail(error.message);
        writeSummary();
        process.exit(1);
});
