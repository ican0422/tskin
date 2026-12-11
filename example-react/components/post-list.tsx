import React from 'react';

export function PostList() {
  return React.createElement('s_list', null,
    <section aria-labelledby="list-heading">
      <h2 id="list-heading">{'[##_list_conform_##]'}</h2>
      {React.createElement('s_list_empty', { key: 'empty' }, <p>해당하는 글이 없습니다.</p>)}
      <ul className="post-list" role="list">
        {React.createElement('s_list_rep', null,
          <li><a href="[##_list_rep_link_##]">{'[##_list_rep_title_text_##]'}</a></li>,
        )}
      </ul>
    </section>,
  );
}
