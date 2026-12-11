# tskin

티스토리 스킨을 HTML 또는 React로 만들고, 로컬에서 미리 보고, 업로드용 파일로 빌드합니다.

## 새 스킨 만들기

Node.js 22.18 이상인 22.x 또는 Node.js 24 이상과 Git을 준비합니다. 아래 `vX.Y.Z`에는 [최신 정식 릴리스](https://github.com/ican0422/tskin/releases/latest)의 태그를 넣습니다.

```sh
npx ican0422/tskin#vX.Y.Z create my-skin
cd my-skin
npm run dev
```

npm 12처럼 Git 의존성이 기본 차단된 환경에서는 최초 실행에만 `npx --allow-git=all ican0422/tskin#vX.Y.Z create my-skin`을 사용합니다. 생성된 프로젝트에는 직접 선언한 Git 의존성만 허용하는 프로젝트용 설정이 들어갑니다.

React 프로젝트를 만들려면 `create my-skin --react`를 실행합니다. 의존성 설치를 따로 하려면 `init my-skin`으로 생성한 뒤 프로젝트 폴더에서 `npm install`을 실행합니다. 스킨 파일은 `skin/`에 있습니다. 프로젝트를 다른 컴퓨터에서 열 때는 프로젝트 폴더에서 `npm ci`를 실행합니다.

## 개발과 검증

| 작업 | 명령 |
| --- | --- |
| 예제 데이터로 미리보기 | `npm run dev` |
| 티스토리 데이터로 미리보기 | `npm run preview:tistory` 또는 React의 `npm run preview:react` |
| 치환자 검사 | `npm run lint` |
| 업로드용 스킨 만들기 | `npm run build` |
| 업로드 파일 검사 | `npm run validate` |

티스토리 데이터 미리보기에서는 터미널에 블로그 주소와 로그인 세션을 입력한 뒤 표시된 주소를 엽니다. 빌드 결과는 `dist/skin/`에 생성됩니다.

## 프로젝트의 tskin 관리

| 작업 | 명령 |
| --- | --- |
| 설치 버전 확인 | `npx tskin --version` |
| 업데이트 확인 | `npx tskin update --check` |
| 변경 사항 보기 | `npx tskin changelog` 또는 `npx tskin changelog --latest` |
| 동의 후 프로젝트 업데이트 | `npx tskin update` |
| 잠금 파일의 버전으로 의존성 복구 | `npx tskin repair` |

실행 파일도 손상되었다면 프로젝트 폴더에서 `npm ci`로 복구할 수 있습니다. 정식 배포 버전별 변경 사항은 [Releases](https://github.com/ican0422/tskin/releases)와 [CHANGELOG.md](CHANGELOG.md)에서 볼 수 있습니다.
