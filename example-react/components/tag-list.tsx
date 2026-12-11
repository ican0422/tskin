import React from 'react';

export function TagList() {
  return React.createElement('s_tag', null,
    <section aria-labelledby="tags">
      <h2 id="tags">태그</h2>
      <ul className="tags" role="list">
        {React.createElement('s_tag_rep', null,
          <li><a href="[##_tag_link_##]">{'[##_tag_name_##]'}</a></li>,
        )}
      </ul>
    </section>,
  );
}
