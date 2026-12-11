import { createInterface } from 'node:readline';
import { Writable } from 'node:stream';
import { stdin, stdout } from 'node:process';
export async function readPreviewInputs(blog, session) {
    if (blog && session)
        return { blog, session };
    if (!stdin.isTTY || !stdout.isTTY) {
        throw new Error('터미널에서 입력하거나 --blog와 TSKIN_TISTORY_SESSION을 지정하세요.');
    }
    let hidden = false;
    const output = new Writable({
        write(chunk, _encoding, done) {
            if (hidden)
                done();
            else
                stdout.write(chunk, done);
        },
    });
    const readline = createInterface({ input: stdin, output, terminal: true, historySize: 0 });
    try {
        return await new Promise((resolve, reject) => {
            const cancel = () => {
                hidden = true;
                reject(new Error('미리보기 입력을 취소했습니다.'));
            };
            readline.once('SIGINT', cancel);
            readline.once('close', cancel);
            function finish(address) {
                if (session) {
                    resolve({ blog: address, session });
                    return;
                }
                hidden = true;
                stdout.write('티스토리 TSSESSION 값 (입력은 표시되지 않음): ');
                readline.question('', (answer) => {
                    const token = answer.trim();
                    if (token)
                        resolve({ blog: address, session: token });
                    else
                        reject(new Error('티스토리 TSSESSION 값을 입력하세요.'));
                });
            }
            if (blog)
                finish(blog);
            else {
                readline.question('티스토리 블로그 주소: ', (answer) => {
                    hidden = true;
                    const address = answer.trim();
                    if (address)
                        finish(address);
                    else
                        reject(new Error('티스토리 블로그 주소를 입력하세요.'));
                });
            }
        });
    }
    finally {
        readline.close();
        output.end();
        if (hidden)
            stdout.write('\n');
    }
}
