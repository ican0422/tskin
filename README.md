# tskin

![tskin](./assets/tskin-logo-light.png#gh-dark-mode-only)![tskin](./assets/tskin-logo-dark.png#gh-light-mode-only)

**티스토리 스킨 개발을 위한 프레임워크**

tskin은 티스토리 스킨을 로컬 환경에서 개발하고, 미리 보고, 검증할 수 있도록 제작된 프레임워크입니다.

HTML 기반의 스킨 개발 방식과 React 기반의 컴포넌트 개발 방식을 지원하며, 티스토리 치환자 처리부터 업로드용 스킨 빌드까지 일관된 개발 환경을 제공합니다.

[최신 릴리스](https://github.com/ican0422/tskin/releases/latest) · [변경 사항](CHANGELOG.md)

---

<a name="contents"></a>

## │ 목차

- [│ 주요 특징](#features)
- [│ 개발 환경](#requirements)
- [│ 시작하기](#getting-started)
- [│ 스킨 개발](#development)
- [│ 빌드 및 티스토리 적용](#build)
- [│ tskin 버전 관리](#version-management)
- [│ 활용 사례](#showcase)
- [│ 릴리스 및 변경 사항](#releases)

---

<a name="features"></a>

## │ 주요 특징

| 특징 | 설명 |
| --- | --- |
| 로컬 개발 환경 | 티스토리에 직접 업로드하지 않고 개발 결과를 확인할 수 있습니다. |
| HTML 및 React 지원 | 원하는 개발 방식에 따라 스킨 프로젝트를 구성할 수 있습니다. |
| 티스토리 치환자 지원 | 티스토리 치환자를 활용한 스킨 개발 및 검사를 지원합니다. |
| 데이터 기반 미리보기 | 예제 데이터와 실제 티스토리 데이터를 활용한 미리보기를 제공합니다. |
| 빌드 및 검증 | 티스토리에 업로드할 수 있는 스킨 파일을 생성하고 검증합니다. |
| 프로젝트 단위 버전 관리 | 스킨 프로젝트마다 독립적으로 tskin의 버전을 관리할 수 있습니다. |

---

<a name="requirements"></a>

## │ 개발 환경

tskin을 사용하기 위해 다음 개발 환경이 필요합니다.

| 항목 | 요구 사항 |
| --- | --- |
| Node.js | 22.18 이상인 22.x 또는 24 이상 |
| npm | Node.js와 함께 설치 |
| Git | 설치 필요 |

<details>
<summary><b>개발 환경 설치 여부 확인</b></summary>

터미널에서 다음 명령어를 실행하여 설치된 버전을 확인할 수 있습니다.

```sh
node --version
npm --version
git --version
```

개발 환경이 구성되어 있지 않다면 다음 링크에서 설치할 수 있습니다.

- [Node.js](https://nodejs.org/)
- [Git](https://git-scm.com/)

</details>

---

<a name="getting-started"></a>

## │ 시작하기

### 프로젝트 생성

아래 명령어의 `vX.Y.Z`를 [최신 정식 릴리스](https://github.com/ican0422/tskin/releases/latest)의 태그로 변경하여 실행합니다.

**HTML 기반 프로젝트**

```sh
npx ican0422/tskin#vX.Y.Z create my-skin
```

**React 기반 프로젝트**

```sh
npx ican0422/tskin#vX.Y.Z create my-skin --react
```

`my-skin`은 생성할 프로젝트의 이름이며, 원하는 이름으로 변경할 수 있습니다.

프로젝트 생성과 함께 개발에 필요한 의존성이 설치됩니다.

> **프로젝트 생성이 제한되는 경우**
>
> npm 환경에 따라 설치가 제한될 수 있습니다. 이 경우 `npx` 뒤에 `--allow-git=all` 옵션을 추가하여 실행해 주세요.
>
> ```sh
> npx --allow-git=all ican0422/tskin#vX.Y.Z create my-skin
> ```
>
> 프로젝트 생성 이후에는 해당 옵션을 별도로 지정할 필요가 없습니다.

<details>
<summary><b>프로젝트 생성과 의존성 설치를 별도로 진행하는 방법</b></summary>

의존성을 자동으로 설치하지 않으려면 `create` 대신 `init` 명령어를 사용합니다.

**HTML 기반 프로젝트**

```sh
npx ican0422/tskin#vX.Y.Z init my-skin
```

**React 기반 프로젝트**

```sh
npx ican0422/tskin#vX.Y.Z init my-skin --react
```

프로젝트 생성 후 해당 디렉터리로 이동하여 의존성을 설치합니다.

```sh
cd my-skin
npm install
```

</details>

<details>
<summary><b>기존 프로젝트를 다른 개발 환경에서 실행하는 방법</b></summary>

기존 스킨 프로젝트를 다른 컴퓨터에서 개발하는 경우, 프로젝트 폴더에서 다음 명령어를 실행합니다.

```sh
npm ci
```

잠금 파일(`package-lock.json`)에 기록된 의존성 버전을 기준으로 개발 환경을 구성합니다.

</details>

### 개발 서버 실행

생성된 프로젝트 폴더로 이동한 뒤 개발 서버를 실행합니다.

```sh
cd my-skin
npm run dev
```

터미널에 표시된 주소를 브라우저에서 열어 스킨을 확인할 수 있습니다.

스킨 개발에 필요한 파일은 `skin/` 디렉터리에 위치합니다.

---

<a name="development"></a>

## │ 스킨 개발

### 개발 흐름

tskin을 활용한 스킨 개발은 다음과 같은 흐름으로 진행됩니다.

```text
프로젝트 생성
    ↓
스킨 개발 및 미리보기
    ↓
치환자 검사
    ↓
스킨 빌드 및 검증
    ↓
티스토리 적용
```

### 개발 명령어

| 명령어 | 설명 |
| --- | --- |
| `npm run dev` | 예제 데이터 기반 미리보기 |
| `npm run preview:tistory` | HTML 기반 티스토리 데이터 미리보기 |
| `npm run preview:react` | React 기반 티스토리 데이터 미리보기 |
| `npm run lint` | 티스토리 치환자 검사 |

>현재 로컬 미리보기에서는 홈 화면의 디자인과 구성을 확인할 수 있습니다. 페이지 이동이나 버튼 동작은 스킨을 티스토리에 적용한 뒤 확인해 주세요.

<details>
<summary><b>예제 데이터 기반 미리보기</b></summary>

```sh
npm run dev
```

기본으로 제공되는 예제 데이터를 활용하여 스킨을 미리 볼 수 있습니다.

별도의 티스토리 로그인 정보 없이 로컬 환경에서 스킨의 디자인과 화면 구성을 확인하며 개발할 수 있습니다.

</details>

<details>
<summary><b>티스토리 데이터 기반 미리보기</b></summary>

실제 티스토리 블로그의 데이터를 활용하여 개발 중인 스킨을 확인할 수 있습니다.

### 실행 명령어

**HTML 기반 프로젝트**

```sh
npm run preview:tistory
```

**React 기반 프로젝트**

```sh
npm run preview:react
```

### 필요한 정보

| 항목 | 설명 |
| --- | --- |
| 블로그 주소 | 미리보기에 사용할 티스토리 블로그 주소 |
| TSSESSION | 티스토리 로그인 상태를 인증하기 위한 세션 쿠키 값 |

### TSSESSION 확인 방법

Chrome 및 Microsoft Edge 브라우저를 기준으로 설명합니다.

1. [티스토리](https://www.tistory.com/)에 로그인합니다.
2. 미리보기에 사용할 본인의 블로그에 접속합니다.
3. `F12`를 눌러 개발자 도구를 실행합니다.
4. 상단의 `Application(애플리케이션)` 탭으로 이동합니다.
5. 왼쪽 메뉴에서 `Storage(저장용량)` → `Cookies(쿠키)`를 펼칩니다.
6. 티스토리 주소를 선택합니다.
7. 쿠키 목록에서 `TSSESSION` 항목을 찾습니다.
8. 해당 항목의 `Value(값)`를 복사합니다.

### 미리보기 실행

터미널의 안내에 따라 블로그 주소와 복사한 `TSSESSION` 값을 입력합니다.

```text
티스토리 블로그 주소: https://example.tistory.com
티스토리 TSSESSION 값 (입력은 표시되지 않음):
```

`TSSESSION` 값은 보안을 위해 입력 중에도 터미널에 표시되지 않습니다.

입력이 완료되면 터미널에 표시된 로컬 주소를 브라우저에서 열어 실제 티스토리 데이터를 기반으로 스킨을 확인할 수 있습니다.

### 주의 사항

- 본인이 소유하거나 관리 권한을 가진 블로그에서 사용해 주세요.
- `TSSESSION`은 티스토리 로그인 상태를 인증하는 민감한 정보입니다.
- 세션 값을 외부에 공유하거나 소스 코드 및 Git 저장소에 기록하지 않도록 주의해 주세요.
- 세션이 만료되었다면 티스토리에 다시 로그인한 뒤 새로운 값을 확인해 주세요.

</details>

<details>
<summary><b>티스토리 치환자 검사</b></summary>

```sh
npm run lint
```

스킨 개발 과정에서 사용한 티스토리 치환자를 검사합니다.

스킨 개발 중이나 빌드 전에 실행하여 치환자 사용에 문제가 없는지 확인할 수 있습니다.

</details>

---

<a name="build"></a>

## │ 빌드 및 티스토리 적용

개발이 완료된 스킨을 티스토리에 업로드할 수 있는 형태로 빌드하고 검증합니다.

```sh
npm run lint
npm run build
npm run validate
```

| 명령어 | 설명 |
| --- | --- |
| `npm run lint` | 티스토리 치환자 검사 |
| `npm run build` | 업로드용 스킨 파일 생성 |
| `npm run validate` | 빌드 결과물 검증 |

빌드 결과물은 다음 디렉터리에 생성됩니다.

```text
dist/skin/
```

<details>
<summary><b>티스토리에 스킨을 적용하는 방법</b></summary>

1. 티스토리 블로그 관리 페이지에 접속합니다.
2. `꾸미기` → `스킨 변경` 메뉴로 이동합니다.
3. `스킨 등록`을 선택합니다.
4. `dist/skin/` 디렉터리에 생성된 파일을 업로드합니다.
5. 스킨을 저장합니다.
6. 등록한 스킨을 선택하여 블로그에 적용합니다.

</details>

---

<a name="version-management"></a>

## │ tskin 버전 관리

tskin은 전역 설치가 아닌 프로젝트 단위로 관리됩니다.

각 스킨 프로젝트는 독립적으로 tskin의 버전을 유지하며, 새로운 정식 릴리스가 배포되더라도 원하는 시점에 업데이트할 수 있습니다.

다음 명령어는 스킨 프로젝트 폴더에서 실행합니다.

| 명령어 | 설명 |
| --- | --- |
| `npx tskin --version` | 현재 설치된 버전 확인 |
| `npx tskin update --check` | 업데이트 가능 여부 확인 |
| `npx tskin update` | 프로젝트의 tskin 업데이트 |
| `npx tskin changelog` | 설치된 버전의 변경 사항 문서 확인 |
| `npx tskin changelog --latest` | 최신 릴리스 변경 사항 확인 |
| `npx tskin repair` | 잠금 파일을 기준으로 의존성 복구 |

<details>
<summary><b>tskin 업데이트 방법</b></summary>

**현재 설치된 버전 확인**

```sh
npx tskin --version
```

현재 스킨 프로젝트에 설치된 tskin의 버전을 확인합니다.

**업데이트 확인**

```sh
npx tskin update --check
```

새로운 정식 릴리스가 존재하는지 확인합니다.

**최신 릴리스 변경 사항 확인**

```sh
npx tskin changelog --latest
```

업데이트를 진행하기 전에 최신 정식 릴리스의 변경 사항을 확인할 수 있습니다.

**업데이트 실행**

```sh
npx tskin update
```

사용자의 동의를 거쳐 현재 프로젝트의 tskin이 업데이트됩니다.

</details>

<details>
<summary><b>의존성 및 개발 환경 복구 방법</b></summary>

의존성이 손상되었거나 정상적으로 동작하지 않는 경우 다음 명령어를 사용합니다.

```sh
npx tskin repair
```

잠금 파일(`package-lock.json`)에 기록된 버전을 기준으로 프로젝트의 의존성을 복구합니다.

tskin 실행 파일 자체가 손상되어 복구 명령어를 실행할 수 없는 경우에는 다음 명령어를 사용합니다.

```sh
npm ci
```

</details>

---

<a name="showcase"></a>

## │ 활용 사례

**Layer**

tskin의 React 개발 환경을 활용하여 제작한 반응형 티스토리 스킨입니다.

[스킨 적용 블로그](https://hyun-my-it-blog.tistory.com/) · [프로젝트 소개](https://hyun-my-it-blog.tistory.com/entry/Layer-tskin-기반의-반응형-티스토리-스킨)

---

<a name="releases"></a>

## │ 릴리스 및 변경 사항

tskin은 정식 릴리스를 통해 배포되며, 버전별 변경 사항은 다음 링크에서 확인할 수 있습니다.

| 항목 | 설명 |
| --- | --- |
| [Latest Release](https://github.com/ican0422/tskin/releases/latest) | 최신 정식 릴리스 |
| [Releases](https://github.com/ican0422/tskin/releases) | 전체 정식 릴리스 목록 |
| [CHANGELOG.md](CHANGELOG.md) | 버전별 변경 사항 |

---

[목차로 돌아가기 ↑](#contents)
