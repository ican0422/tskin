import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { Header } from './components/header';
import { Intro } from './components/intro';
import { PostList } from './components/post-list';
import { RecentNotes } from './components/recent-notes';
import { TagList } from './components/tag-list';

function Skin() {
  return (
    <html lang="ko">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <title>{'[##_title_##]'}</title>
      </head>
      <body>
        {React.createElement('s_t3', null,
          <Header />,
          <main id="content">
            <Intro />
            <RecentNotes />
            <PostList />
            <TagList />
          </main>,
        )}
      </body>
    </html>
  );
}

export function render(): string {
  return renderToStaticMarkup(<Skin />);
}
