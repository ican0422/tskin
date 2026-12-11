export function RecentNotes() {
  return (
    <section aria-labelledby="notes" className="notes">
      <h2 id="notes">최근 기록</h2>
      <div className="note-grid">
        <article className="note-card" aria-labelledby="walk">
          <h3 id="walk">해가 낮게 걸린 골목</h3>
          <p>늘 지나던 골목에서 오래된 벽돌에 비친 노을을 발견했다.</p>
        </article>
        <article className="note-card" aria-labelledby="work">
          <h3 id="work">책상 위의 초안</h3>
          <p>시작하기 전에 적어둔 세 줄 덕분에 작은 작업 하나를 끝냈다.</p>
        </article>
      </div>
    </section>
  );
}
