import { NotebookPen } from 'lucide-react';

export function Header() {
  return (
    <header id="top" className="site-header">
      <a className="site-name" href="[##_blog_link_##]">
        <NotebookPen aria-hidden="true" size={20} strokeWidth={1.6} />
        <span>{'[##_title_##]'}</span>
      </a>
      <nav aria-label="스킨 메뉴">
        <a href="#notes">최근 기록</a>
      </nav>
    </header>
  );
}
