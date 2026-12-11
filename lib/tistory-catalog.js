const guide = 'https://tistory.github.io/document-tistory-skin/';
function entries(page, values, groups) {
    const source = guide + page;
    return [
        ...values.map((name) => ({ name, kind: 'value', source })),
        ...groups.map((name) => ({ name, kind: 'group', source })),
    ];
}
const dateParts = ['year', 'month', 'day', 'hour', 'minute', 'second'];
export const tistoryCatalog = [
    ...entries('common/global.html', [
        'title', 'image', 'blog_image', 'desc', 'blogger',
        'blog_link', 'rss_url', 'taglog_link', 'guestbook_link',
        'page_title', 'blog_menu', 'body_id',
    ], ['s_t3']),
    // The guide's table and template example spell the two ad tokens differently.
    ...['revenue_list_upper', 'revenue_list_lower'].map((name) => ({
        name, kind: 'value', source: guide + 'common/global.html', aliases: [`[##${name}##]`],
    })),
    ...entries('contents/tag.html', ['tag_link', 'tag_class', 'tag_name'], ['s_tag', 's_tag_rep']),
    ...entries('list/list.html', [
        'list_conform', 'list_count', 'list_description', 'list_style', 'list_image',
        'list_rep_link', 'list_rep_regdate', ...dateParts.map((part) => `list_rep_date_${part}`),
        'list_rep_title', 'list_rep_title_text', 'list_rep_category', 'list_rep_category_link',
        'list_rep_rp_cnt', 'list_rep_author', 'list_rep_summary', 'list_rep_thumbnail_url', 'list_rep_thumbnail',
    ], ['s_list', 's_list_image', 's_list_empty', 's_list_rep', 's_list_rep_thumbnail']),
    ...entries('contents/post.html', [
        'article_rep_link', 'article_rep_title', 'article_rep_category_link', 'article_rep_category',
        'article_rep_date', 'article_rep_simple_date', ...dateParts.map((part) => `article_rep_date_${part}`),
        'article_rep_author', 'article_rep_desc', 'article_rep_thumbnail_url', 'article_rep_thumbnail_raw_url',
        'article_rep_rp_link', 'article_rep_rp_cnt', 'article_rep_summary',
        's_ad_m_link', 's_ad_m_onclick', 's_ad_s1_label', 's_ad_s2_onclick', 's_ad_s2_label',
        's_ad_t_onclick', 's_ad_d_onclick', 'tag_label_rep',
        ...['related_rep', 'prev', 'next'].flatMap((group) => ['type', 'link', 'title', 'date', 'thumbnail_link'].map((part) => `article_${group}_${part}`)),
    ], [
        's_article_rep', 's_article_rep_thumbnail', 's_rp_count', 's_ad_div', 's_tag_label',
        's_permalink_article_rep', 's_index_article_rep', 's_article_related', 's_article_related_rep',
        's_article_related_rep_thumbnail', 's_article_prev', 's_article_prev_thumbnail',
        's_article_next', 's_article_next_thumbnail',
    ]),
];
const knownValues = new Set(tistoryCatalog.flatMap(({ name, kind, aliases }) => kind === 'value' ? [`[##_${name}_##]`, ...(aliases ?? [])] : []));
const knownGroups = new Set(tistoryCatalog.filter(({ kind }) => kind === 'group').map(({ name }) => name));
const valueSyntax = /\[##(?:_([A-Za-z0-9_-]+)_|([A-Za-z0-9_-]+))##\]/;
export function lintTistory(source, optionNames) {
    const options = optionNames === undefined ? undefined : new Set(optionNames);
    const diagnostics = [];
    const groups = [];
    // Scan template syntax before HTML parsing. Groups can be inside another tag's attributes.
    const tokens = new RegExp([
        /<!--[\s\S]*?(?:-->|$)/.source,
        /<(script|style|title|textarea)(?=[\t\n\f\r />])(?:"[^"]*"|'[^']*'|[^"'>])*?>/.source,
        valueSyntax.source,
        /<(\/?)(s_[A-Za-z0-9_-]+)(?=[\t\n\f\r />]|$)[^<>]*(?:>|(?=<)|$)/.source,
    ].join('|'), 'gi');
    function warning(offset, token, name) {
        if (name !== undefined) {
            if (options && !options.has(name)) {
                diagnostics.push({ offset, severity: 'warning', code: 'unknown-option', message: `Unknown skin option: ${name}` });
            }
            return;
        }
        diagnostics.push({ offset, severity: 'warning', code: 'unknown-token', message: `Unknown Tistory token: ${token}` });
    }
    function checkValue(token, value, offset) {
        if (!knownValues.has(token))
            warning(offset, token, /^var_(.+)$/.exec(value ?? '')?.[1]);
    }
    for (let match = tokens.exec(source); match; match = tokens.exec(source)) {
        const [token, rawElement, value, legacyValue, closing, group] = match;
        const offset = match.index;
        if (rawElement) {
            const endTag = new RegExp(`</${rawElement}[\\t\\n\\f\\r ]*>`, 'ig');
            endTag.lastIndex = tokens.lastIndex;
            const end = endTag.exec(source);
            const region = source.slice(offset, end ? end.index : source.length);
            for (const rawValue of region.matchAll(new RegExp(valueSyntax, 'g'))) {
                checkValue(rawValue[0], rawValue[1], offset + rawValue.index);
            }
            tokens.lastIndex = end ? endTag.lastIndex : source.length;
        }
        else if (value !== undefined || legacyValue !== undefined) {
            checkValue(token, value, offset);
        }
        else if (group !== undefined && !/^<\/?s_[A-Za-z0-9_-]+[\t\n\f\r ]*>$/.test(token)) {
            diagnostics.push({ offset, severity: 'error', code: 'malformed-group', message: `Malformed Tistory group: ${token}` });
        }
        else if (group !== undefined && !closing) {
            groups.push({ name: group, offset });
            if (!knownGroups.has(group))
                warning(offset, token, /^s_(?:if|not)_var_(.+)$/.exec(group)?.[1]);
        }
        else if (group !== undefined) {
            const open = groups.at(-1);
            if (open?.name === group) {
                groups.pop();
            }
            else if (open) {
                diagnostics.push({
                    offset, severity: 'error', code: 'mismatched-group',
                    message: `Expected </${open.name}> before ${token}`,
                });
                const matchingIndex = groups.findLastIndex(({ name }) => name === group);
                if (matchingIndex !== -1)
                    groups.length = matchingIndex;
            }
            else {
                diagnostics.push({ offset, severity: 'error', code: 'unmatched-group', message: `No opening tag for ${token}` });
            }
        }
    }
    for (const { name, offset } of groups) {
        diagnostics.push({ offset, severity: 'error', code: 'unclosed-group', message: `Unclosed Tistory group: <${name}>` });
    }
    const newline = /\r\n|\r|\n/g;
    let nextLine = newline.exec(source);
    let line = 1;
    let lineStart = 0;
    return diagnostics.sort((a, b) => a.offset - b.offset).map(({ offset, ...diagnostic }) => {
        while (nextLine && newline.lastIndex <= offset) {
            line += 1;
            lineStart = newline.lastIndex;
            nextLine = newline.exec(source);
        }
        return { ...diagnostic, line, column: offset - lineStart + 1 };
    });
}
