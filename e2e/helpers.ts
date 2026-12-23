import { Page, expect } from '@playwright/test';

/**
 * Arrasta a partir do centro do elemento, como um dedo: desce, anda em passos e
 * solta. Precisa dos passos porque o direcional só reage a `move` depois do toque.
 */
export async function dragFrom(page: Page, testId: string, dx: number, dy: number, steps = 10) {
        const box = await page.getByTestId(testId).boundingBox();
        if (!box) throw new Error(`elemento sem caixa na tela: ${testId}`);

        const startX = box.x + box.width / 2;
        const startY = box.y + box.height / 2;

        await page.mouse.move(startX, startY);
        await page.mouse.down();
        for (let step = 1; step <= steps; step += 1) {
                await page.mouse.move(startX + (dx * step) / steps, startY + (dy * step) / steps);
        }
        await page.mouse.up();
}

/** Caixa do elemento, para segurar o dedo num ponto específico. */
export async function centerOf(page: Page, testId: string) {
        const box = await page.getByTestId(testId).boundingBox();
        if (!box) throw new Error(`elemento sem caixa na tela: ${testId}`);
        return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

/**
 * Abre a home e dispensa o pedido de apelido do primeiro acesso: enquanto ele
 * está aberto, o pano de fundo do modal engole todos os cliques da página. O
 * pedido só entra depois da hidratação da sessão, então esperamos por ele.
 */
export async function openHome(page: Page) {
        await page.goto('/');
        const later = page.getByRole('button', { name: 'Depois' });
        await later.waitFor({ state: 'visible', timeout: 5_000 }).catch(() => {});
        if (!(await later.isVisible())) return;

        await later.click();
        await expect(later).toBeHidden();
}
