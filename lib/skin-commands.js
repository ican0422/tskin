import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { lintTistory } from "./tistory-catalog.js";
import { detectSkinTemplate, readSkin } from "./skin-project.js";
async function lintFile(file, optionNames) {
    return lintTistory(await readFile(file, 'utf8'), optionNames).map((issue) => ({ ...issue, file }));
}
export async function lintSkin(root, files) {
    if (files.length === 0) {
        if (await detectSkinTemplate(root) === 'tsx') {
            const file = `${join(root, 'skin.tsx')} (rendered HTML)`;
            return lintTistory(await readSkin(root)).map((issue) => ({ ...issue, file }));
        }
        const directory = join(root, 'components');
        const entries = await readdir(directory, { withFileTypes: true }).catch((error) => {
            if (error.code === 'ENOENT')
                return [];
            throw error;
        });
        files = [join(root, 'skin.html'), ...entries
                .filter((entry) => entry.isFile() && entry.name.endsWith('.html'))
                .map(({ name }) => join(directory, name))];
    }
    return (await Promise.all(files.map((file) => lintFile(file)))).flat();
}
export async function checkDeployment(directory) {
    const { validateDeployment } = await import("./deploy-validation.js");
    const { diagnostics, optionNames } = await validateDeployment(directory);
    if (diagnostics.some(({ severity }) => severity === 'error'))
        return diagnostics;
    return [...diagnostics, ...await lintFile(join(directory, 'skin.html'), optionNames)];
}
export function report(issues) {
    for (const { severity, file, line, column, message } of issues) {
        const location = line === undefined ? file : `${file}:${line}:${column}`;
        console.error(`${location} ${severity} ${message}`);
    }
    return !issues.some(({ severity }) => severity === 'error');
}
