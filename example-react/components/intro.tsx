export function Intro() {
  return (
    <article className="intro" aria-labelledby="intro">
      <div>
        <h1 id="intro">작은 발견을 <em>기록합니다</em></h1>
        <p>산책에서 마주친 풍경과 작업 중에 배운 것을 한 편씩 모았습니다.</p>
        <a className="intro-link" href="#notes">최근 기록 읽기 <span aria-hidden="true">↓</span></a>
      </div>
      <div className="intro-art" aria-hidden="true" />
    </article>
  );
}
