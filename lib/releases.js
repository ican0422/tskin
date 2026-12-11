import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';
export const repository = 'https://github.com/ican0422/tskin';
const api = 'https://api.github.com/repos/ican0422/tskin/releases/latest';
const officialCommit = /^git\+(https:\/\/|ssh:\/\/git@)github\.com\/ican0422\/tskin(?:\.git)?#[a-f0-9]{40}$/;
const versionPattern = '(0|[1-9][0-9]*)\\.(0|[1-9][0-9]*)\\.(0|[1-9][0-9]*)';
const releaseTag = new RegExp(`^v${versionPattern}$`);
const cacheAge = 24 * 60 * 60 * 1000;
const importanceLabels = {
    optional: '선택',
    recommended: '권장',
    critical: '중요',
};
export function dependencyFor(tag) {
    if (!releaseTag.test(tag))
        throw new Error(`Invalid release tag: ${tag}`);
    return `git+${repository}.git#${tag}`;
}
export function tagForDependency(specifier) {
    if (typeof specifier !== 'string')
        return;
    const tag = specifier.slice(specifier.lastIndexOf('#') + 1);
    if (releaseTag.test(tag) && dependencyFor(tag) === specifier)
        return tag;
}
export function isOfficialCommit(specifier) {
    return typeof specifier === 'string' && officialCommit.test(specifier);
}
export function isNewer(tag, installedTag) {
    const latest = releaseTag.exec(tag);
    const installed = releaseTag.exec(installedTag);
    if (!latest || !installed)
        return false;
    for (let i = 1; i <= 3; i++) {
        const difference = BigInt(latest[i]) - BigInt(installed[i]);
        if (difference !== 0n)
            return difference > 0n;
    }
    return false;
}
async function latestRelease() {
    const response = await fetch(api, {
        headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'tskin-cli' },
        signal: AbortSignal.timeout(2500),
    });
    if (response.status === 404)
        return null;
    if (!response.ok)
        throw new Error(`Could not check GitHub releases (HTTP ${response.status}).`);
    const data = await response.json();
    if (typeof data?.tag_name !== 'string' || !releaseTag.test(data.tag_name) ||
        data.draft !== false || data.prerelease !== false) {
        throw new Error('GitHub did not return a stable tskin release.');
    }
    const body = typeof data.body === 'string' ? data.body : '';
    const metadata = /^<!-- tskin-update: (optional|recommended|critical) -->\r?\n?/.exec(body);
    return {
        tag: data.tag_name,
        importance: metadata ? metadata[1] : 'optional',
        notes: body.slice(metadata?.[0].length ?? 0)
            .replace(/\p{Cc}/gu, character => /[\n\t]/.test(character) ? character : '').trim(),
    };
}
export async function getLatestRelease() {
    try {
        return await latestRelease();
    }
    catch (error) {
        throw new Error('Could not check tskin releases. Check your internet connection and try again.', { cause: error });
    }
}
export function printRelease(current, release) {
    console.log(`현재 버전: ${current}\n최신 버전: ${release.tag}\n업데이트 중요도: ${importanceLabels[release.importance]}`);
}
export async function notifyOfUpdate(installedTag) {
    if (!process.stderr.isTTY || !releaseTag.test(installedTag))
        return;
    try {
        const directory = join(homedir(), '.cache', 'tskin');
        const file = join(directory, 'release-check.json');
        let cache;
        try {
            cache = JSON.parse(await readFile(file, 'utf8'));
        }
        catch {
            // An absent or corrupt cache triggers a fresh check.
        }
        const now = Date.now();
        if (!cache || !(cache.checkedAt <= now && now - cache.checkedAt < cacheAge)) {
            const release = await latestRelease().catch(() => null);
            cache = { checkedAt: now, tag: release?.tag, importance: release?.importance };
            await mkdir(directory, { recursive: true });
            await writeFile(file, JSON.stringify(cache), { mode: 0o600 });
        }
        if (cache.tag && cache.importance && isNewer(cache.tag, installedTag)) {
            console.error(`tskin ${installedTag} → ${cache.tag} (${importanceLabels[cache.importance]})\n` +
                '업데이트는 npx tskin update, 변경 사항은 npx tskin changelog --latest');
        }
    }
    catch {
        // Version checks must never interrupt skin commands.
    }
}
