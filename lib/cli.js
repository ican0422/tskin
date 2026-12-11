#!/usr/bin/env node
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { dependencyFor, getLatestRelease, notifyOfUpdate, repository } from "./releases.js";
const initUsage = 'init <directory> [--react] [--package <specifier>]';
const usage = `Usage: tskin <command>

  ${initUsage}   Create a starter skin project
  create <directory> [--react]              Create a project and install dependencies
  update [--check]                          Check or update this project's tskin
  changelog [--latest]                      Read the installed or latest release notes
  repair                                    Reinstall this project's locked dependencies
  dev [--skin-dir <directory>] [--port <port>] [--open]  Start the local mock preview
  preview [--blog <https-url>]               Build and preview with Tistory data
    [--skin-dir <directory>] [--port <port>]
  build [--skin-dir <directory>]             Build the skin into dist/skin
  lint [--skin-dir <directory>] [files...]   Check Tistory tokens
  validate [directory]                      Check the compiled deployment files
  --version                                 Print the CLI version`;
async function readManifest() {
    const manifest = await readFile(new URL('../package.json', import.meta.url), 'utf8');
    return JSON.parse(manifest);
}
async function notify(project) {
    if (!process.stderr.isTTY)
        return;
    try {
        const { projectTag } = await import("./project-package.js");
        const tag = await projectTag(project);
        if (tag)
            await notifyOfUpdate(`v${(await readManifest()).version}`);
    }
    catch {
        // The command can run without a managed npm project.
    }
}
async function main(args) {
    const [command, ...rest] = args;
    if (command === undefined || command === '--help' || command === '-h') {
        console.log(usage);
        return;
    }
    if (command === '--version' && rest.length === 0) {
        console.log((await readManifest()).version);
        return;
    }
    const project = process.cwd();
    switch (command) {
        case 'create': {
            const { positionals, values } = parseArgs({
                args: rest,
                allowPositionals: true,
                options: { react: { type: 'boolean' } },
            });
            if (positionals.length !== 1)
                throw new Error('Usage: tskin create <directory> [--react]');
            const manifest = await readManifest();
            if (manifest.private)
                throw new Error('Run create using a tagged tskin distribution.');
            const directory = resolve(positionals[0]);
            const { createProject } = await import("./create-project.js");
            const { installProject } = await import("./project-package.js");
            const tag = `v${manifest.version}`;
            await createProject(directory, manifest.version, dependencyFor(tag), manifest.name, values.react, true);
            try {
                await installProject(directory, tag);
            }
            catch (error) {
                throw new Error(`Created ${directory}, but npm install failed. Run npm install in that directory to retry.`, { cause: error });
            }
            console.log(`Created ${directory}\nRun npm run dev in that directory.`);
            return;
        }
        case 'update': {
            const { values } = parseArgs({ args: rest, options: { check: { type: 'boolean' } } });
            const { updateProject } = await import("./project-package.js");
            await updateProject(project, values.check === true);
            return;
        }
        case 'changelog': {
            const { values } = parseArgs({ args: rest, options: { latest: { type: 'boolean' } } });
            if (values.latest) {
                const release = await getLatestRelease();
                console.log(release ? `${release.tag}\n\n${release.notes}` : '아직 정식 릴리스가 없습니다.');
                return;
            }
            try {
                console.log((await readFile(new URL('../CHANGELOG.md', import.meta.url), 'utf8')).trim());
            }
            catch (error) {
                if (error.code !== 'ENOENT')
                    throw error;
                console.log(`${repository}/releases`);
            }
            return;
        }
        case 'repair': {
            parseArgs({ args: rest });
            const { repairProject } = await import("./project-package.js");
            await repairProject(project);
            return;
        }
        case 'init': {
            const { positionals, values } = parseArgs({
                args: rest,
                allowPositionals: true,
                options: { package: { type: 'string' }, react: { type: 'boolean' } },
            });
            if (positionals.length !== 1)
                throw new Error(`Usage: tskin ${initUsage}`);
            const manifest = await readManifest();
            if (manifest.private && !values.package) {
                throw new Error(`This build requires --package, for example --package file:../tskin-${manifest.version}.tgz.`);
            }
            const { createProject } = await import("./create-project.js");
            const directory = resolve(positionals[0]);
            const officialRelease = !values.package && manifest.name === 'tskin' && manifest.private === false;
            const specifier = officialRelease ? dependencyFor(`v${manifest.version}`) : values.package;
            await createProject(directory, manifest.version, specifier, manifest.name, values.react, officialRelease);
            console.log(`Created ${directory}\nInstall dependencies and run npm run dev in that directory.`);
            return;
        }
        case 'dev':
        case 'preview':
        case 'build': {
            const { values } = parseArgs({
                args: rest,
                options: {
                    'skin-dir': { type: 'string' },
                    ...(command !== 'build' && { port: { type: 'string' } }),
                    ...(command === 'dev' && { open: { type: 'boolean' } }),
                    ...(command === 'preview' && { blog: { type: 'string' } }),
                },
            });
            const port = typeof values.port === 'string'
                ? (values.port.trim() ? Number(values.port) : NaN)
                : undefined;
            const minimumPort = command === 'dev' ? 0 : 1;
            if (port !== undefined && (!Number.isInteger(port) || port < minimumPort || port > 65535)) {
                throw new Error(`Port must be an integer from ${minimumPort} to 65535.`);
            }
            const [{ build, createServer }, { createSkinViteConfig }] = await Promise.all([
                import('vite'),
                import("./vite-config.js"),
            ]);
            const skinDirectory = typeof values['skin-dir'] === 'string' ? values['skin-dir'] : undefined;
            const config = { ...createSkinViteConfig(project, skinDirectory), configFile: false };
            if (command === 'preview') {
                const { readPreviewInputs } = await import("./preview-input.js");
                const { blog, session } = await readPreviewInputs(typeof values.blog === 'string' ? values.blog : undefined, process.env.TSKIN_TISTORY_SESSION);
                await build(config);
                const { serveTistoryPreview } = await import("./tistory-preview-server.js");
                console.log(await serveTistoryPreview(project, blog, session, port));
                return;
            }
            if (command === 'build') {
                await build(config);
                return;
            }
            if (port !== undefined)
                config.server = { ...config.server, port };
            if (values.open === true)
                config.server = { ...config.server, open: true };
            const server = await createServer(config);
            try {
                await server.listen();
                server.printUrls();
            }
            catch (error) {
                await server.close();
                throw error;
            }
            return;
        }
        case 'lint':
        case 'validate': {
            const { positionals, values } = parseArgs({
                args: rest,
                allowPositionals: true,
                options: command === 'lint' ? { 'skin-dir': { type: 'string' } } : {},
            });
            const { checkDeployment, lintSkin, report } = await import("./skin-commands.js");
            if (command === 'lint') {
                const skinDirectory = typeof values['skin-dir'] === 'string' ? values['skin-dir'] : 'skin';
                if (!report(await lintSkin(skinDirectory, positionals)))
                    process.exitCode = 1;
                return;
            }
            if (positionals.length > 1)
                throw new Error('Usage: tskin validate [directory]');
            const directory = positionals[0] ?? 'dist/skin';
            if (report(await checkDeployment(directory))) {
                console.log(`Deployment checked: ${directory}`);
            }
            else {
                process.exitCode = 1;
            }
            return;
        }
        default:
            throw new Error(`Unknown command: ${command}\n${usage}`);
    }
}
try {
    await main(process.argv.slice(2));
    if (['dev', 'preview', 'build', 'lint', 'validate'].includes(process.argv[2] ?? '')) {
        await notify(process.cwd());
    }
}
catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
}
