import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { lstat, open, readFile, unlink, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { createInterface } from 'node:readline/promises';
import { dependencyFor, getLatestRelease, isNewer, isOfficialCommit, printRelease, tagForDependency } from "./releases.js";
function npmArguments(args) {
    const npmExecPath = process.env.npm_execpath;
    if (npmExecPath && /(?:^|[\\/])npm-cli\.js$/i.test(npmExecPath)) {
        return [process.execPath, npmExecPath, ...args];
    }
    if (process.platform !== 'win32')
        return ['npm', ...args];
    const paths = [...(process.env.Path ?? '').split(';'), dirname(process.execPath)];
    const npmCli = paths.map(path => join(path.replace(/^"|"$/g, ''), 'node_modules', 'npm', 'bin', 'npm-cli.js'))
        .find(existsSync);
    if (!npmCli)
        throw new Error('Could not find npm. Run tskin through npx or an npm script.');
    return [process.execPath, npmCli, ...args];
}
function runProjectNpm(project, args) {
    const [executable, ...parameters] = npmArguments([
        ...args, '--prefix', project, '--global=false', '--workspaces=false', '--include=dev', '--ignore-scripts', '--no-audit',
    ]);
    const execSettings = ['npm_config_call', 'npm_config_package', 'npm_config_allow_git'];
    const env = Object.fromEntries(Object.entries(process.env).filter(([name]) => !execSettings.includes(name.toLowerCase())));
    return new Promise((resolve, reject) => {
        const child = spawn(executable, parameters, { cwd: project, stdio: 'inherit', env });
        child.once('error', reject);
        child.once('close', (code, signal) => {
            if (code === 0)
                resolve();
            else
                reject(new Error(`npm ${args[0]} failed (${signal ?? `exit ${code}`}).`));
        });
    });
}
export async function projectTag(project) {
    const manifest = JSON.parse(await readFile(join(project, 'package.json'), 'utf8'));
    if (manifest.workspaces)
        return;
    return tagForDependency(manifest.devDependencies?.tskin);
}
async function checkLock(project, tag) {
    const lock = JSON.parse(await readFile(join(project, 'package-lock.json'), 'utf8'));
    const lockedTskin = lock.packages?.['node_modules/tskin'];
    if (lock.packages?.['']?.devDependencies?.tskin !== dependencyFor(tag) ||
        `v${lockedTskin?.version}` !== tag || !isOfficialCommit(lockedTskin?.resolved)) {
        throw new Error('The lockfile does not match the project’s tskin release.');
    }
}
export async function installProject(project, tag) {
    await runProjectNpm(project, ['install', '--package-lock=true', '--allow-git=root']);
    await checkLock(project, tag);
}
async function withInstallLock(project, action) {
    const lockfile = join(project, '.tskin-install.lock');
    const lock = await open(lockfile, 'wx').catch(error => {
        if (error.code === 'EEXIST') {
            throw new Error('Another tskin install may be running. If it terminated, remove .tskin-install.lock and retry.');
        }
        throw error;
    });
    try {
        for (const name of ['package.json', 'package-lock.json', 'npm-shrinkwrap.json', 'node_modules']) {
            const location = await lstat(join(project, name)).catch(error => {
                if (error.code !== 'ENOENT')
                    throw error;
            });
            if (location?.isSymbolicLink() || (location && name === 'npm-shrinkwrap.json')) {
                throw new Error(`Cannot manage this project while it uses ${name} in this form.`);
            }
        }
        await action();
    }
    finally {
        await lock.close();
        await unlink(lockfile);
    }
}
export async function updateProject(project, checkOnly) {
    const current = await projectTag(project);
    if (!current)
        throw new Error('Run this command in a project with an official tskin tag in devDependencies.');
    const release = await getLatestRelease();
    if (!release) {
        console.log('아직 정식 릴리스가 없습니다.');
        return;
    }
    printRelease(current, release);
    if (!isNewer(release.tag, current)) {
        console.log('설치할 새 버전이 없습니다.');
        return;
    }
    console.log(release.notes);
    if (checkOnly)
        return;
    if (!process.stdin.isTTY || !process.stdout.isTTY) {
        throw new Error('Open an interactive terminal to approve the update.');
    }
    const prompt = createInterface({ input: process.stdin, output: process.stdout });
    try {
        if (!/^(y|yes)$/i.test((await prompt.question('이 프로젝트를 업데이트할까요? [y/N] ')).trim()))
            return;
    }
    finally {
        prompt.close();
    }
    await withInstallLock(project, async () => {
        if (await projectTag(project) !== current)
            throw new Error('The project version changed. Run the update again.');
        await checkLock(project, current);
        const packageFile = join(project, 'package.json');
        const lockFile = join(project, 'package-lock.json');
        const [manifest, lock] = await Promise.all([readFile(packageFile), readFile(lockFile)]);
        try {
            // npm 12 root-only mode admits a Git spec only after it is in the root manifest.
            const next = JSON.parse(manifest.toString('utf8'));
            next.devDependencies.tskin = dependencyFor(release.tag);
            await writeFile(packageFile, JSON.stringify(next, null, 2) + '\n');
            // Resolve the new direct dependency first. npm can classify Git extraction as
            // non-root when replacing a package in-place with allow-git=root.
            await runProjectNpm(project, ['update', 'tskin', '--package-lock-only', '--package-lock=true', '--allow-git=root']);
            await checkLock(project, release.tag);
            await runProjectNpm(project, ['ci', '--allow-git=root']);
        }
        catch (error) {
            await Promise.all([writeFile(packageFile, manifest), writeFile(lockFile, lock)]);
            throw new Error('Update failed. The original dependency files were restored. Run npm ci to restore the installation.', {
                cause: error,
            });
        }
    });
    console.log(`tskin ${release.tag} 업데이트 완료`);
}
export async function repairProject(project) {
    await withInstallLock(project, async () => {
        const tag = await projectTag(project);
        if (!tag)
            throw new Error('Run this command in a project with an official tskin tag in devDependencies.');
        await checkLock(project, tag);
        await runProjectNpm(project, ['ci', '--allow-git=root']);
        console.log(`tskin ${tag} 복구 완료`);
    });
}
