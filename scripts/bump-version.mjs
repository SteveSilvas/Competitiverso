import { readFileSync, writeFileSync } from 'node:fs';

const APP_FILE = 'app.json';
const README_FILE = 'readme.md';
const BUMPS = new Set(['patch', 'minor', 'major']);

const args = process.argv.slice(2);
const dryRun = args.includes('--dry-run');
const bump = args.find((arg) => !arg.startsWith('--')) ?? 'patch';

if (!BUMPS.has(bump)) {
        console.error(`Bump inválido: ${bump}. Use patch, minor ou major.`);
        process.exit(1);
}

const app = JSON.parse(readFileSync(APP_FILE, 'utf8'));
const oldVersion = app.expo?.version;
const oldCode = app.expo?.android?.versionCode;

if (typeof oldVersion !== 'string' || !/^\d+\.\d+\.\d+$/.test(oldVersion)) {
        console.error(`Versão inválida em ${APP_FILE}: ${oldVersion}`);
        process.exit(1);
}
if (!Number.isInteger(oldCode)) {
        console.error(`versionCode inválido em ${APP_FILE}: ${oldCode}`);
        process.exit(1);
}

const [major, minor, patch] = oldVersion.split('.').map(Number);
const nextVersion =
        bump === 'major'
                ? `${major + 1}.0.0`
                : bump === 'minor'
                  ? `${major}.${minor + 1}.0`
                  : `${major}.${minor}.${patch + 1}`;
const nextCode = oldCode + 1;

if (!dryRun) {
        app.expo.version = nextVersion;
        app.expo.android.versionCode = nextCode;
        writeFileSync(APP_FILE, `${JSON.stringify(app, null, 2)}\n`);

        const readme = readFileSync(README_FILE, 'utf8')
                .replaceAll(`competitiverso-${oldVersion}.apk`, `competitiverso-${nextVersion}.apk`)
                .replaceAll(`android-v${oldVersion}`, `android-v${nextVersion}`);
        writeFileSync(README_FILE, readme);
}

console.log(`version=${nextVersion}`);
console.log(`versionCode=${nextCode}`);
console.log(`tag=android-v${nextVersion}`);
