import { expect, test } from '@playwright/test';

/**
 * O link do convite (`competitiverso://sala?lan=IP&code=1234`) chega na rota
 * `/sala`. No navegador a rede local não existe, então o que dá para cobrar é a
 * tela de aviso; no celular a mesma rota abre o modal já conectando.
 */
test.describe('Link da sala', () => {
        test('abre a sala do convite e avisa que a rede local é só no app', async ({ page }) => {
                await page.goto('/sala?lan=192.168.0.10:45455&code=1234');

                await expect(page.getByText('Sala 1234')).toBeVisible();
                await expect(page.getByTestId('sala-link')).toBeVisible();
                await expect(page.getByText('SÓ NO APP')).toBeVisible();
                await expect(page.getByText(/só existe no app Android ou iOS/)).toBeVisible();
                await expect(page.getByRole('button', { name: 'Abrir a sala' })).toBeVisible();
        });

        test('link sem endereço ou sem código não finge que vai conectar', async ({ page }) => {
                await page.goto('/sala?code=12');

                await expect(page.getByText('Link da sala')).toBeVisible();
                await expect(page.getByTestId('sala-link')).toBeVisible();
                await expect(page.getByText('Abra este link no celular para conectar.')).toBeVisible();
        });

        test('Abrir a sala leva para a home com o modal aberto', async ({ page }) => {
                await page.goto('/sala?lan=192.168.0.10:45455&code=1234');
                await page.getByRole('button', { name: 'Abrir a sala' }).click();

                await expect(page.getByText('Sala Bluetooth')).toBeVisible();
                await expect(page.getByRole('button', { name: 'Como funciona a sala local' })).toBeVisible();
        });
});
