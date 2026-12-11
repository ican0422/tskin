import { mkdir, open, readFile, rmdir, unlink } from 'node:fs/promises';
import { basename, join, resolve } from 'node:path';
const snippetsFile = new URL('../.vscode/tistory.code-snippets', import.meta.url);
const templateFiles = [
    'index.xml', 'style.css', 'script.ts', 'mock.json', 'public/preview.gif',
    'public/images/lucide-license.txt',
    'styles/header.css', 'styles/intro.css', 'styles/recent-notes.css',
    'styles/post-list.css', 'styles/tag-list.css',
];
const templateComponents = ['header', 'intro', 'recent-notes', 'post-list', 'tag-list'];
function projectReadme(react) {
    const editSkin = react
        ? '\`skin/skin.tsx\`에서 스킨을 작성하고 \`skin/components/\`에 React 컴포넌트를 둡니다.'
        : '\`skin/skin.html\`에서 치환자를 작성하고 \`skin/components/\`에 재사용할 HTML을 둡니다.';
    const previewScript = react ? 'preview:react' : 'preview:tistory';
    return `# 티스토리 스킨

Node.js 22.18 이상인 22.x 또는 Node.js 24 이상을 사용합니다.

\`\`\`sh
npm install
npm run dev
\`\`\`

${editSkin}
\`skin/mock.json\`에서 로컬 미리보기 데이터를 수정합니다.
티스토리 데이터로 미리보려면 \`npm run ${previewScript}\`을 실행합니다.

\`\`\`sh
npm run lint
npm run build
npm run validate
\`\`\`

배포 파일은 \`dist/skin/\`에 생성됩니다. 스킨 디자인을 수정한 뒤 \`skin/public/preview.gif\`를 112×84 미리보기 이미지로 교체하고 다시 빌드합니다.
`;
}
function packageName(directory) {
    const name = basename(directory).toLowerCase().replace(/[^a-z0-9-]+/g, '-')
        .slice(0, 214).replace(/^-+|-+$/g, '');
    return name || 'tistory-skin';
}
async function optionalSnippets() {
    try {
        return await readFile(snippetsFile);
    }
    catch (error) {
        if (error.code !== 'ENOENT')
            throw error;
    }
}
export async function createProject(directory, packageVersion, dependencySpecifier, cliPackageName = 'tskin', react = false, officialRelease = false) {
    const root = resolve(directory);
    const dependencyName = dependencySpecifier === undefined ? cliPackageName : 'tskin';
    const exampleDirectory = new URL(react ? '../example-react/' : '../example/', import.meta.url);
    const extension = react ? 'tsx' : 'html';
    const exampleFiles = [
        ...templateFiles,
        `skin.${extension}`,
        ...templateComponents.map((name) => `components/${name}.${extension}`),
    ];
    const manifest = {
        name: packageName(root),
        version: '0.0.0',
        private: true,
        type: 'module',
        scripts: {
            dev: 'tskin dev', 'preview:tistory': 'tskin preview',
            ...(react && { 'preview:react': 'tskin preview' }),
            build: 'tskin build', lint: 'tskin lint', validate: 'tskin validate',
        },
        devDependencies: {
            [dependencyName]: dependencySpecifier ?? packageVersion,
            ...(react && { react: '19.3.1', 'react-dom': '19.3.1', 'lucide-react': '1.87.0' }),
        },
        engines: { node: '^22.18.0 || >=24.0.0' },
    };
    // Read package resources before creating the destination.
    const [skin, snippets] = await Promise.all([
        Promise.all(exampleFiles.map((file) => readFile(new URL(file, exampleDirectory)))),
        optionalSnippets(),
    ]);
    const cleanup = [];
    async function makeDirectory(path) {
        await mkdir(path);
        cleanup.push(() => rmdir(path));
    }
    async function writeNewFile(path, contents) {
        const file = await open(path, 'wx');
        cleanup.push(() => unlink(path));
        try {
            await file.writeFile(contents);
        }
        finally {
            await file.close();
        }
    }
    try {
        await makeDirectory(root);
        await makeDirectory(join(root, 'skin'));
        await makeDirectory(join(root, 'skin', 'components'));
        await makeDirectory(join(root, 'skin', 'public'));
        await makeDirectory(join(root, 'skin', 'public', 'images'));
        await makeDirectory(join(root, 'skin', 'styles'));
        for (const [index, file] of exampleFiles.entries()) {
            await writeNewFile(join(root, 'skin', file), skin[index]);
        }
        await writeNewFile(join(root, 'package.json'), JSON.stringify(manifest, null, 2) + '\n');
        await writeNewFile(join(root, 'README.md'), projectReadme(react));
        await writeNewFile(join(root, '.gitignore'), 'node_modules/\ndist/\n' +
            (officialRelease ? '.tskin-install.lock\n' : ''));
        if (officialRelease)
            await writeNewFile(join(root, '.npmrc'), 'allow-git=root\n');
        if (snippets) {
            await makeDirectory(join(root, '.vscode'));
            await writeNewFile(join(root, '.vscode', 'tistory.code-snippets'), snippets);
        }
    }
    catch (error) {
        const cleanupErrors = [];
        for (const undo of cleanup.reverse()) {
            try {
                await undo();
            }
            catch (cleanupError) {
                if (cleanupError.code !== 'ENOENT')
                    cleanupErrors.push(cleanupError);
            }
        }
        if (cleanupErrors.length > 0) {
            throw new AggregateError([error, ...cleanupErrors], 'Project creation failed and cleanup was incomplete', { cause: error });
        }
        throw error;
    }
}
