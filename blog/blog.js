/**
 * Rendert Blog-Artikel auf der Homepage (index.html) sowie die eigene
 * Blog-Übersicht mit Kategorie-Filter & Direktlinks (blog.html?artikel=<slug>).
 * Alle Inhalte werden sicher als DOM-Knoten aufgebaut (XSS-Schutz).
 */
(function () {
    const MONTHS_DE = [
        'Januar', 'Februar', 'März', 'April', 'Mai', 'Juni',
        'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'
    ];

    const DEFAULT_CATEGORIES = ['News', 'Guide', 'Event'];

    function formatDateDE(dateStr) {
        if (!dateStr) return '';
        const parts = String(dateStr).split('-');
        if (parts.length !== 3) return String(dateStr);
        const year = Number(parts[0]);
        const month = Number(parts[1]) - 1;
        const day = Number(parts[2]);
        if (!year || month < 0 || month > 11 || !day) return String(dateStr);
        return `${day}. ${MONTHS_DE[month]} ${year}`;
    }

    function getArticleUrl(post) {
        const slug = encodeURIComponent(post.id || '');
        return `blog.html?artikel=${slug}`;
    }

    function getShareUrl(post) {
        try {
            const url = new URL(getArticleUrl(post), window.location.href);
            return url.href;
        } catch (e) {
            return `https://thegridcom.org/${getArticleUrl(post)}`;
        }
    }

    function isSafeUrl(url) {
        if (!url) return false;
        const trimmed = String(url).trim();
        if (/^(https?:\/\/|mailto:|#|\/|assets\/|blog\/|\.\.?\/)/i.test(trimmed)) {
            return true;
        }
        if (!/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed)) {
            return true;
        }
        return false;
    }

    function isSafeImageSrc(src) {
        if (!src) return false;
        const trimmed = String(src).trim();
        if (/^data:image\/(png|jpe?g|webp|gif|avif);base64,/i.test(trimmed)) {
            return true;
        }
        return isSafeUrl(trimmed);
    }

    function appendInlineFormatted(parent, text) {
        const pattern = /(\*\*([^*]+)\*\*|\*([^*]+)\*|\[([^\]]+)\]\(([^)]+)\))/g;
        let lastIndex = 0;
        let match;

        while ((match = pattern.exec(text)) !== null) {
            if (match.index > lastIndex) {
                parent.appendChild(document.createTextNode(text.slice(lastIndex, match.index)));
            }

            if (match[2] !== undefined) {
                const strong = document.createElement('strong');
                strong.textContent = match[2];
                parent.appendChild(strong);
            } else if (match[3] !== undefined) {
                const em = document.createElement('em');
                em.textContent = match[3];
                parent.appendChild(em);
            } else if (match[4] !== undefined && match[5] !== undefined) {
                if (isSafeUrl(match[5])) {
                    const a = document.createElement('a');
                    a.href = match[5].trim();
                    a.textContent = match[4];
                    if (/^https?:\/\//i.test(match[5].trim())) {
                        a.target = '_blank';
                        a.rel = 'noopener noreferrer';
                    }
                    parent.appendChild(a);
                } else {
                    parent.appendChild(document.createTextNode(match[4]));
                }
            }

            lastIndex = pattern.lastIndex;
        }

        if (lastIndex < text.length) {
            parent.appendChild(document.createTextNode(text.slice(lastIndex)));
        }
    }

    function renderArticleContent(container, rawContent) {
        container.innerHTML = '';
        if (!rawContent) return;

        const blocks = String(rawContent).replace(/\r\n/g, '\n').split(/\n{2,}/);

        blocks.forEach((rawBlock) => {
            const block = rawBlock.trim();
            if (!block) return;

            const imgMatch = block.match(/^!\[([^\]]*)\]\(([^)]+)\)$/);
            if (imgMatch && isSafeImageSrc(imgMatch[2])) {
                const figure = document.createElement('figure');
                figure.className = 'blog-inline-figure';
                const img = document.createElement('img');
                img.src = imgMatch[2].trim();
                img.alt = imgMatch[1] || 'Blog-Bild';
                img.loading = 'lazy';
                figure.appendChild(img);
                if (imgMatch[1]) {
                    const cap = document.createElement('figcaption');
                    cap.textContent = imgMatch[1];
                    figure.appendChild(cap);
                }
                container.appendChild(figure);
                return;
            }

            if (block.startsWith('### ')) {
                const h3 = document.createElement('h3');
                appendInlineFormatted(h3, block.slice(4));
                container.appendChild(h3);
                return;
            }
            if (block.startsWith('## ')) {
                const h2 = document.createElement('h2');
                appendInlineFormatted(h2, block.slice(3));
                container.appendChild(h2);
                return;
            }

            const lines = block.split('\n').map((l) => l.trim()).filter(Boolean);
            if (lines.every((l) => l.startsWith('- '))) {
                const ul = document.createElement('ul');
                lines.forEach((line) => {
                    const li = document.createElement('li');
                    appendInlineFormatted(li, line.slice(2));
                    ul.appendChild(li);
                });
                container.appendChild(ul);
                return;
            }

            const p = document.createElement('p');
            lines.forEach((line, idx) => {
                if (idx > 0) p.appendChild(document.createElement('br'));
                appendInlineFormatted(p, line);
            });
            container.appendChild(p);
        });
    }

    function createBlogCard(post) {
        const card = document.createElement('article');
        card.className = 'blog-card glassmorphism';

        if (post.image && isSafeImageSrc(post.image)) {
            const mediaLink = document.createElement('a');
            mediaLink.href = getArticleUrl(post);
            mediaLink.className = 'blog-card-media';
            const img = document.createElement('img');
            img.src = post.image.trim();
            img.alt = post.imageAlt || post.title || 'Blog-Bild';
            img.loading = 'lazy';
            mediaLink.appendChild(img);
            if (post.category) {
                const badge = document.createElement('span');
                badge.className = 'blog-category-badge';
                badge.textContent = post.category;
                mediaLink.appendChild(badge);
            }
            card.appendChild(mediaLink);
        }

        const body = document.createElement('div');
        body.className = 'blog-card-body';

        const meta = document.createElement('div');
        meta.className = 'blog-card-meta';
        if (post.date) {
            const dateSpan = document.createElement('span');
            dateSpan.innerHTML = '<i class="far fa-calendar-alt" aria-hidden="true"></i> ';
            dateSpan.appendChild(document.createTextNode(formatDateDE(post.date)));
            meta.appendChild(dateSpan);
        }
        if (post.author) {
            const authorSpan = document.createElement('span');
            authorSpan.innerHTML = '<i class="far fa-user" aria-hidden="true"></i> ';
            authorSpan.appendChild(document.createTextNode(post.author));
            meta.appendChild(authorSpan);
        }
        body.appendChild(meta);

        const title = document.createElement('h3');
        title.className = 'blog-card-title';
        const titleLink = document.createElement('a');
        titleLink.href = getArticleUrl(post);
        titleLink.textContent = post.title || 'Ohne Titel';
        title.appendChild(titleLink);
        body.appendChild(title);

        if (post.excerpt) {
            const excerpt = document.createElement('p');
            excerpt.className = 'blog-card-excerpt';
            excerpt.textContent = post.excerpt;
            body.appendChild(excerpt);
        }

        const readLink = document.createElement('a');
        readLink.href = getArticleUrl(post);
        readLink.className = 'btn btn-secondary blog-read-btn';
        readLink.innerHTML = 'Weiterlesen <i class="fas fa-arrow-right" aria-hidden="true"></i>';
        body.appendChild(readLink);

        card.appendChild(body);
        return card;
    }

    function copyToClipboard(text, btn) {
        const label = btn.querySelector('span') || btn;
        const original = label.textContent;
        const onSuccess = () => {
            label.textContent = 'Kopiert!';
            setTimeout(() => { label.textContent = original; }, 2000);
        };

        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(text).then(onSuccess).catch(() => {
                fallbackCopy(text, onSuccess);
            });
        } else {
            fallbackCopy(text, onSuccess);
        }
    }

    function fallbackCopy(text, onSuccess) {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        try { document.execCommand('copy'); onSuccess(); } catch (e) {}
        ta.remove();
    }

    function renderGrid(grid, emptyState, posts) {
        grid.innerHTML = '';
        if (posts.length === 0) {
            if (emptyState) emptyState.style.display = 'block';
            return;
        }
        if (emptyState) emptyState.style.display = 'none';
        posts.forEach((post) => grid.appendChild(createBlogCard(post)));
    }

    function initBlog() {
        const grid = document.getElementById('blog-grid');
        const emptyState = document.getElementById('blog-empty');
        const filtersEl = document.getElementById('blog-filters');
        const listView = document.getElementById('blog-list-view');
        const articleView = document.getElementById('blog-article-view');
        if (!grid) return;

        const posts = Array.isArray(window.BLOG_POSTS) ? window.BLOG_POSTS.slice() : [];
        posts.sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));

        // Einzelartikel-Ansicht auf blog.html?artikel=<slug>
        if (articleView && listView) {
            const params = new URLSearchParams(window.location.search);
            const slug = params.get('artikel');
            if (slug) {
                const found = posts.find((p) => String(p.id) === slug);
                if (found) {
                    listView.style.display = 'none';
                    articleView.style.display = 'block';

                    document.title = `${found.title} | Blog | the grid.`;

                    const imgWrap = document.getElementById('article-image-wrap');
                    const imgEl = document.getElementById('article-image');
                    if (found.image && isSafeImageSrc(found.image)) {
                        imgEl.src = found.image.trim();
                        imgEl.alt = found.imageAlt || found.title || 'Blog-Bild';
                        imgWrap.style.display = 'block';
                    } else {
                        imgWrap.style.display = 'none';
                    }

                    const catEl = document.getElementById('article-category');
                    if (found.category) {
                        catEl.textContent = found.category;
                        catEl.style.display = 'inline-flex';
                    } else {
                        catEl.style.display = 'none';
                    }

                    document.getElementById('article-title').textContent = found.title || 'Ohne Titel';
                    document.getElementById('article-date').textContent = formatDateDE(found.date);
                    document.getElementById('article-author').textContent = found.author || '';
                    renderArticleContent(document.getElementById('article-body'), found.content || found.excerpt || '');

                    const shareBtn = document.getElementById('blog-share-btn');
                    if (shareBtn) {
                        shareBtn.addEventListener('click', () => copyToClipboard(getShareUrl(found), shareBtn));
                    }
                    return;
                }
            }
        }

        // Kategorie-Filter nur auf blog.html
        if (filtersEl) {
            const catSet = new Set(DEFAULT_CATEGORIES);
            posts.forEach((p) => {
                if (p.category) catSet.add(p.category.trim());
            });
            const categories = ['Alle', ...Array.from(catSet)];
            let activeCategory = 'Alle';

            const renderFilters = () => {
                filtersEl.innerHTML = '';
                categories.forEach((cat) => {
                    const btn = document.createElement('button');
                    btn.type = 'button';
                    btn.className = 'filter-pill' + (cat === activeCategory ? ' active' : '');
                    btn.textContent = cat;
                    btn.addEventListener('click', () => {
                        activeCategory = cat;
                        renderFilters();
                        const filtered = cat === 'Alle'
                            ? posts
                            : posts.filter((p) => String(p.category || '').toLowerCase() === cat.toLowerCase());
                        renderGrid(grid, emptyState, filtered);
                    });
                    filtersEl.appendChild(btn);
                });
            };

            renderFilters();
            renderGrid(grid, emptyState, posts);
            return;
        }

        // Auf der Homepage (index.html): max. die 3 neuesten Artikel anzeigen
        const limitAttr = Number(grid.getAttribute('data-limit'));
        const displayPosts = limitAttr > 0 ? posts.slice(0, limitAttr) : posts;
        renderGrid(grid, emptyState, displayPosts);
    }

    document.addEventListener('DOMContentLoaded', initBlog);
})();
