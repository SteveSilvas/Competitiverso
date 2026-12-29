import {
        OVNI_BUBBLE_SECONDS,
        OVNI_MAX_LIVES,
        OVNI_PHASES,
        type OvniCollectible,
        type OvniColumn,
        type OvniState,
        type OvniStatus,
} from '@/engines/ovni/ovniEngine';

/**
 * Partida do Ovni guardada para continuar depois. O estado do motor já é JSON
 * puro, então o trabalho aqui é desconfiar do arquivo: partida de outra versão,
 * campo corrompido ou partida que já acabou não podem virar "continuar".
 */

export interface OvniSave {
        state: OvniState;
        shipId: string;
        /** Quando foi gravado (ms desde 1970). */
        at: number;
}

/** O motor mantém poucos obstáculos na tela; acima disso o arquivo está estragado. */
const MAX_OBSTACLES = 24;
const MAX_COLLECTIBLES = 24;
const MAX_COUNT = 10_000_000;

function finite(value: unknown, fallback: number): number {
        return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function clamp(value: number, min: number, max: number): number {
        return Math.min(max, Math.max(min, value));
}

function count(value: unknown): number | null {
        if (typeof value !== 'number' || !Number.isFinite(value)) return null;
        const rounded = Math.floor(value);
        if (rounded < 0 || rounded > MAX_COUNT) return null;
        return rounded;
}

function cleanCollectible(value: unknown): OvniCollectible | null {
        if (!value || typeof value !== 'object') return null;

        const raw = value as Partial<OvniCollectible>;
        const id = count(raw.id);
        if (id === null) return null;
        if (raw.kind !== 'star' && raw.kind !== 'bubble' && raw.kind !== 'ring') return null;

        return {
                id,
                kind: raw.kind,
                x: clamp(finite(raw.x, 2), -1, 2),
                y: clamp(finite(raw.y, 0.5), 0, 1),
        };
}

function cleanObstacle(value: unknown): OvniColumn | null {
        if (!value || typeof value !== 'object') return null;

        const raw = value as Partial<OvniColumn>;
        // Save anterior às colunas não trazia `kind`; tipo que este app não sabe desenhar sai fora.
        if (raw.kind !== undefined && raw.kind !== 'coluna') return null;
        const id = count(raw.id);
        const width = finite(raw.width, 0);
        if (id === null || width <= 0 || width > 1) return null;

        return {
                id,
                kind: 'coluna',
                x: clamp(finite(raw.x, 2), -1, 2),
                width,
                gapCenter: clamp(finite(raw.gapCenter, 0.5), 0, 1),
                gapSize: clamp(finite(raw.gapSize, 0.3), 0.05, 1),
                passed: raw.passed === true,
        };
}

/**
 * Estado retomável. A partida encerrada é recusada (o resultado já saiu, recomeçar
 * da fase é papel do botão de reiniciar) e o status volta como `paused`: gravado
 * no meio do voo, o disco não pode começar a cair sozinho enquanto a tela abre.
 */
export function normalizeOvniState(value: unknown): OvniState | null {
        if (!value || typeof value !== 'object') return null;

        const raw = value as Partial<OvniState>;
        if (raw.status === 'over' || raw.result === 'crash' || raw.result === 'clear') return null;

        const phaseIndex = count(raw.phaseIndex);
        const score = count(raw.score);
        const passed = count(raw.passed);
        const nextId = count(raw.nextId);
        if (phaseIndex === null || phaseIndex >= OVNI_PHASES.length) return null;
        if (score === null || passed === null || nextId === null) return null;

        const status: OvniStatus = raw.status === 'idle' ? 'idle' : 'paused';
        const obstacles = Array.isArray(raw.obstacles)
                ? raw.obstacles
                                .slice(0, MAX_OBSTACLES)
                                .map(cleanObstacle)
                                .filter((obstacle): obstacle is OvniColumn => obstacle !== null)
                : [];

        // Save antigo não tem a escolha: os bônus são o padrão do jogo.
        const bonuses = raw.bonuses !== false;
        const collectibles =
                bonuses && Array.isArray(raw.collectibles)
                        ? raw.collectibles
                                        .slice(0, MAX_COLLECTIBLES)
                                        .map(cleanCollectible)
                                        .filter((item): item is OvniCollectible => item !== null)
                        : [];
        const lives = bonuses ? Math.min(OVNI_MAX_LIVES, count(raw.lives) ?? 0) : 0;
        const rings = bonuses ? count(raw.rings) ?? 0 : 0;
        const bubbleSeconds = bonuses ? clamp(finite(raw.bubbleSeconds, 0), 0, OVNI_BUBBLE_SECONDS) : 0;

        return {
                phaseIndex,
                status,
                y: clamp(finite(raw.y, 0.4), 0, 1),
                vy: clamp(finite(raw.vy, 0), -1, 1),
                thrust: false,
                distance: Math.max(0, finite(raw.distance, 0)),
                obstacles,
                collectibles,
                // O rastro cintilante é passageiro: ids e vida de uma partida pausada
                // já não valem nada quando ela volta.
                sparkles: [],
                nextId: Math.max(1, nextId),
                spawnIn: Math.max(0, finite(raw.spawnIn, 0.9)),
                ringIn: Math.max(0, finite(raw.ringIn, 2.4)),
                passed,
                score,
                lives,
                rings,
                bubbleSeconds,
                // A invulnerabilidade não viaja: quem abre a tela já está a salvo.
                invulnSeconds: 0,
                starSpawned: raw.starSpawned === true,
                bubbleSpawned: raw.bubbleSpawned === true,
                bonuses,
                result: null,
                lastAction: typeof raw.lastAction === 'string' ? raw.lastAction : 'Partida retomada.',
        };
}

/** Sem estado válido não há partida: devolve `null` e a tela abre como se fosse a primeira vez. */
export function normalizeOvniSave(value: unknown): OvniSave | null {
        if (!value || typeof value !== 'object') return null;

        const raw = value as Partial<OvniSave>;
        const state = normalizeOvniState(raw.state);
        if (!state) return null;

        return {
                state,
                shipId: typeof raw.shipId === 'string' ? raw.shipId : '',
                at: Math.max(0, finite(raw.at, 0)),
        };
}

/**
 * A cópia de segurança existe para a gravação interrompida não custar a partida
 * inteira: vale o save válido mais recente dos dois arquivos.
 */
export function pickNewestSave(primary: OvniSave | null, backup: OvniSave | null): OvniSave | null {
        if (!primary) return backup;
        if (!backup) return primary;
        return backup.at > primary.at ? backup : primary;
}

/** Vale oferecer "continuar": a partida decolou (ou pontuou) e não terminou. */
export function isResumableOvni(state: OvniState): boolean {
        if (state.status === 'over' || state.result !== null) return false;
        return state.distance > 0 || state.passed > 0 || state.score > 0;
}
