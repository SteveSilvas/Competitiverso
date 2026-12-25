/**
 * Tempo que a linha cheia fica na tela antes de sair: ela pisca, o corte a
 * atravessa e só então o tabuleiro cai. O motor conta esse tempo — é ele que
 * segura o jogo — e a animação usa o mesmo número, senão o corte aparece fora
 * do lugar ou some no meio.
 */
export const LINE_CLEAR_MS = 460;
