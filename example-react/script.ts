import './style.css';
import './styles/header.css';
import './styles/intro.css';
import './styles/recent-notes.css';
import './styles/post-list.css';
import './styles/tag-list.css';

const content = document.querySelector<HTMLElement>('#content');
if (content) {
  const backToTop = document.createElement('a');
  backToTop.href = '#top';
  backToTop.className = 'back-to-top';
  backToTop.textContent = '맨 위로';
  content.append(backToTop);
}
