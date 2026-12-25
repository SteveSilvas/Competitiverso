/** Página de releases: é lá que ficam todas as versões do APK. */
export const LATEST_RELEASE_URL = 'https://github.com/SteveSilvas/Competitiverso/releases/latest';

/**
 * APK universal da última versão. O release publica o arquivo com este nome
 * fixo (ver `android-release.yml`), então o link não muda a cada versão.
 */
export const APK_DOWNLOAD_URL = `${LATEST_RELEASE_URL}/download/competitiverso.apk`;
