// Portfolio Data Loading
var BACKEND_BASE_URL = (window.PORTFOLIO_CONFIG && window.PORTFOLIO_CONFIG.BACKEND_BASE_URL)
    || "https://bortfolio-backend.vercel.app";
var PROJECTS_CACHE_KEY = "rumon_projects_cache_v1";
var CATEGORIES_CACHE_KEY = "rumon_categories_cache_v1";

var homeAllProjects = [];
var homeAllCategories = [];
var homeCurrentCategory = 'all';
var homeCurrentSubCategory = 'all';
var homeFiltersBound = false;
var homeModalKeydownBound = false;
var homeParticleCleanup = null;

function escapePortfolioHtml(str) {
    return String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function readPortfolioCache(key) {
    try {
        const raw = localStorage.getItem(key);
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed?.data) ? parsed.data : null;
    } catch (e) {
        return null;
    }
}

function writePortfolioCache(key, list) {
    try {
        localStorage.setItem(key, JSON.stringify({
            ts: Date.now(),
            data: Array.isArray(list) ? list : []
        }));
    } catch (e) {
        try { localStorage.removeItem(key); } catch (_) {}
    }
}

function getProjectsFingerprint(projects) {
    if (!Array.isArray(projects)) return '';
    return projects.map(p =>
        `${p._id}|${p.name}|${p.category}|${p.subCategory || ''}|${p.description}|${p.liveLink}|${p.githubLink}|${(p.techStack || []).join(',')}|${(p.image || '').length}|${p.updatedAt || ''}`
    ).join('||');
}

function getCategoriesFingerprint(categories) {
    if (!Array.isArray(categories)) return '';
    return categories.map(c =>
        `${c._id}|${c.name}|${(c.subCategories || []).join(',')}`
    ).join('||');
}

async function fetchProjects() {
    if (window.__projectsPrefetchPromise) {
        const prefetched = await window.__projectsPrefetchPromise;
        window.__projectsPrefetchPromise = null;
        if (Array.isArray(prefetched)) return prefetched;
        // Fall through to one clean retry if initial cold-start prefetch failed
    }

    let lastErr = null;
    for (let attempt = 0; attempt < 2; attempt++) {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 10000);
        try {
            const res = await fetch(`${BACKEND_BASE_URL}/api/projects`, {
                cache: 'no-store',
                signal: controller.signal
            });
            clearTimeout(timeoutId);
            if (!res.ok) {
                const body = await res.json().catch(() => null);
                throw new Error(body?.message || `Failed to fetch projects (${res.status})`);
            }
            const data = await res.json();
            return Array.isArray(data) ? data : [];
        } catch (err) {
            clearTimeout(timeoutId);
            lastErr = err;
            if (attempt === 0) await new Promise(r => setTimeout(r, 600));
        }
    }
    throw lastErr || new Error('Unable to load projects from the server.');
}

async function fetchCategories() {
    if (window.__categoriesPrefetchPromise) {
        const prefetched = await window.__categoriesPrefetchPromise;
        window.__categoriesPrefetchPromise = null;
        if (Array.isArray(prefetched)) return prefetched;
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 10000);
    try {
        const res = await fetch(`${BACKEND_BASE_URL}/api/categories`, {
            cache: 'no-store',
            signal: controller.signal
        });
        if (!res.ok) return [];
        const data = await res.json();
        return Array.isArray(data) ? data : [];
    } catch (e) {
        return [];
    } finally {
        clearTimeout(timeoutId);
    }
}

function getMergedHomeCategories() {
    const map = new Map();
    homeAllCategories.forEach(cat => {
        if (!cat?.name) return;
        const key = cat.name.toLowerCase();
        map.set(key, {
            name: cat.name,
            subCategories: Array.isArray(cat.subCategories) ? [...cat.subCategories] : []
        });
    });

    // Include any category/subcategory present on projects so nothing is ever hidden
    homeAllProjects.forEach(proj => {
        const catName = (proj?.category || '').trim();
        if (!catName) return;
        const key = catName.toLowerCase();
        if (!map.has(key)) {
            map.set(key, { name: catName, subCategories: [] });
        }
        const subName = (proj?.subCategory || '').trim();
        if (subName) {
            const entry = map.get(key);
            if (!entry.subCategories.some(s => s.toLowerCase() === subName.toLowerCase())) {
                entry.subCategories.push(subName);
            }
        }
    });

    return Array.from(map.values());
}

function renderHomeFilters() {
    const catWrap = document.getElementById('homeCategoryFilters');
    const subWrap = document.getElementById('homeSubCategoryFilters');
    if (!catWrap || !subWrap) return;

    const merged = getMergedHomeCategories();
    if (homeCurrentCategory !== 'all' && !merged.some(c => c.name.toLowerCase() === homeCurrentCategory.toLowerCase())) {
        homeCurrentCategory = 'all';
        homeCurrentSubCategory = 'all';
    }

    const catButtons = [
        `<button type="button" class="filter-btn ${homeCurrentCategory === 'all' ? 'active' : ''}" data-category="all">All Projects</button>`
    ];
    merged.forEach(cat => {
        const isActive = homeCurrentCategory !== 'all' && cat.name.toLowerCase() === homeCurrentCategory.toLowerCase();
        catButtons.push(
            `<button type="button" class="filter-btn ${isActive ? 'active' : ''}" data-category="${escapePortfolioHtml(cat.name)}">${escapePortfolioHtml(cat.name)}</button>`
        );
    });
    catWrap.innerHTML = catButtons.join('');

    // Render Subcategory pills when a specific category with subcategories is active
    if (homeCurrentCategory === 'all') {
        subWrap.style.display = 'none';
        subWrap.innerHTML = '';
    } else {
        const activeCat = merged.find(c => c.name.toLowerCase() === homeCurrentCategory.toLowerCase());
        const subs = activeCat?.subCategories || [];
        if (subs.length === 0) {
            subWrap.style.display = 'none';
            subWrap.innerHTML = '';
            homeCurrentSubCategory = 'all';
        } else {
            if (homeCurrentSubCategory !== 'all' && !subs.some(s => s.toLowerCase() === homeCurrentSubCategory.toLowerCase())) {
                homeCurrentSubCategory = 'all';
            }
            const subButtons = [
                `<button type="button" class="subfilter-btn ${homeCurrentSubCategory === 'all' ? 'active' : ''}" data-subcategory="all">All ${escapePortfolioHtml(activeCat.name)}</button>`
            ];
            subs.forEach(sub => {
                const isSubActive = homeCurrentSubCategory !== 'all' && sub.toLowerCase() === homeCurrentSubCategory.toLowerCase();
                subButtons.push(
                    `<button type="button" class="subfilter-btn ${isSubActive ? 'active' : ''}" data-subcategory="${escapePortfolioHtml(sub)}">${escapePortfolioHtml(sub)}</button>`
                );
            });
            subWrap.innerHTML = subButtons.join('');
            subWrap.style.display = 'flex';
        }
    }

    if (!homeFiltersBound) {
        homeFiltersBound = true;
        catWrap.addEventListener('click', (e) => {
            const btn = e.target.closest('.filter-btn');
            if (!btn) return;
            homeCurrentCategory = btn.getAttribute('data-category') || 'all';
            homeCurrentSubCategory = 'all';
            renderHomeFilters();
            renderHomeFilteredProjects();
        });

        subWrap.addEventListener('click', (e) => {
            const btn = e.target.closest('.subfilter-btn');
            if (!btn) return;
            homeCurrentSubCategory = btn.getAttribute('data-subcategory') || 'all';
            renderHomeFilters();
            renderHomeFilteredProjects();
        });
    }
}

function renderHomeFilteredProjects() {
    const portfolioGrid = document.getElementById('portfolioGrid');
    if (!portfolioGrid) return;

    if (homeAllProjects.length === 0) {
        portfolioGrid.innerHTML = `
            <div class="portfolio-empty">
                <i class="fas fa-folder-open"></i>
                <h3>No Projects Uploaded Yet</h3>
                <p>Projects added from the Admin Dashboard will appear here automatically.</p>
            </div>
        `;
        return;
    }

    const filtered = homeAllProjects.filter(project => {
        const catMatch = homeCurrentCategory === 'all' ||
            (project.category && project.category.toLowerCase() === homeCurrentCategory.toLowerCase());
        const subMatch = homeCurrentSubCategory === 'all' ||
            (project.subCategory && project.subCategory.toLowerCase() === homeCurrentSubCategory.toLowerCase());
        return catMatch && subMatch;
    });

    const projects = filtered.slice(0, 8);

    if (projects.length === 0) {
        portfolioGrid.innerHTML = `
            <div class="portfolio-empty">
                <i class="fas fa-folder-open"></i>
                <h3>No Projects in This Category Yet</h3>
                <p>Select another category or upload a project from the Admin Dashboard.</p>
            </div>
        `;
        return;
    }

    const frag = document.createDocumentFragment();
    projects.forEach(project => {
        frag.appendChild(createPortfolioCard(project));
    });

    portfolioGrid.innerHTML = '';
    portfolioGrid.appendChild(frag);

    initPortfolioCardParticles();
    initProjectModalListeners();
}

async function loadProjects() {
    const portfolioGrid = document.getElementById('portfolioGrid');
    if (!portfolioGrid) return;

    let renderedProjFp = null;
    let renderedCatFp = null;

    const cachedCats = readPortfolioCache(CATEGORIES_CACHE_KEY);
    if (cachedCats !== null) {
        homeAllCategories = cachedCats;
        renderedCatFp = getCategoriesFingerprint(cachedCats);
    }

    const cachedProjs = readPortfolioCache(PROJECTS_CACHE_KEY);
    if (cachedProjs !== null) {
        homeAllProjects = cachedProjs;
        renderedProjFp = getProjectsFingerprint(cachedProjs);
        renderHomeFilters();
        renderHomeFilteredProjects();
    } else if (cachedCats !== null) {
        renderHomeFilters();
    }

    try {
        const [freshCategories, freshProjects] = await Promise.all([
            fetchCategories(),
            fetchProjects()
        ]);

        writePortfolioCache(CATEGORIES_CACHE_KEY, freshCategories);
        writePortfolioCache(PROJECTS_CACHE_KEY, freshProjects);

        const freshCatFp = getCategoriesFingerprint(freshCategories);
        const freshProjFp = getProjectsFingerprint(freshProjects);

        homeAllCategories = freshCategories;
        homeAllProjects = freshProjects;

        if (renderedCatFp === null || freshCatFp !== renderedCatFp || renderedProjFp === null || freshProjFp !== renderedProjFp) {
            renderHomeFilters();
            renderHomeFilteredProjects();
        }
    } catch (error) {
        console.error('Error loading projects:', error);
        if (renderedProjFp === null) {
            portfolioGrid.innerHTML = '<div class="portfolio-error">Unable to load projects from the server. Please try again later.</div>';
        }
    }
}

function resolveProjectImageUrl(rawUrl) {
    if (!rawUrl || typeof rawUrl !== 'string') return './Assets/1.jpg';
    const trimmed = rawUrl.trim();
    if (!trimmed) return './Assets/1.jpg';
    if (trimmed.startsWith('http://') || trimmed.startsWith('https://') || trimmed.startsWith('data:')) {
        return trimmed;
    }
    if (trimmed.startsWith('Assets/') || trimmed.startsWith('./Assets/')) {
        return trimmed;
    }
    if (trimmed.startsWith('/uploads/')) return `${BACKEND_BASE_URL}${trimmed}`;
    if (trimmed.startsWith('uploads/')) return `${BACKEND_BASE_URL}/${trimmed}`;
    return trimmed;
}

function formatExternalUrl(rawUrl) {
    if (!rawUrl || typeof rawUrl !== 'string') return '';
    const trimmed = rawUrl.trim();
    if (!trimmed || trimmed === '#') return '';
    if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) return trimmed;
    return `https://${trimmed}`;
}

function createPortfolioCard(project) {
    const card = document.createElement('div');
    card.className = 'portfolio-card';
    card.setAttribute('tabindex', '0');
    card.setAttribute('role', 'button');
    card.setAttribute('aria-label', `View details for ${project.name}`);

    const imageUrl = resolveProjectImageUrl(project.image);
    const maxChars = 250;
    const truncatedDesc = project.description && project.description.length > maxChars
        ? project.description.substring(0, maxChars) + '...'
        : (project.description || '');

    const safeName = escapePortfolioHtml(project.name || 'Untitled');
    const safeCategory = escapePortfolioHtml(project.category || 'General');
    const safeSubCategory = project.subCategory ? escapePortfolioHtml(project.subCategory) : '';
    const safeDesc = escapePortfolioHtml(truncatedDesc);

    const techTags = Array.isArray(project.techStack)
        ? project.techStack.slice(0, 4).map(tag => `<span>${escapePortfolioHtml(tag)}</span>`).join('')
        : '';

    const liveUrl = formatExternalUrl(project.liveLink);
    const githubUrl = formatExternalUrl(project.githubLink);

    card.innerHTML = `
        <div class="card-image-box">
            <img src="${escapePortfolioHtml(imageUrl)}" alt="${safeName}" onerror="this.src='./Assets/1.jpg'">
        </div>
        <div class="card-content-box">
            <canvas class="portfolio-card-canvas" aria-hidden="true"></canvas>
            <div class="card-meta-tags">
                <span class="card-category-tag">${safeCategory}</span>
                ${safeSubCategory ? `<span class="card-subcategory-tag">${safeSubCategory}</span>` : ''}
            </div>
            <h3>${safeName}</h3>
            <p>${safeDesc}</p>
            ${techTags ? `<div class="project-tags">${techTags}</div>` : ''}
            <div class="project-links">
                <a href="${liveUrl ? escapePortfolioHtml(liveUrl) : '#'}" ${liveUrl ? 'target="_blank" rel="noopener noreferrer"' : ''} class="project-btn project-btn-live project-link-live ${liveUrl ? '' : 'is-disabled'}" aria-label="Live Preview of ${safeName}" ${liveUrl ? '' : 'title="No live preview link added yet"'}>
                    <i class="fas fa-external-link-alt"></i> Live Preview
                </a>
                <a href="${githubUrl ? escapePortfolioHtml(githubUrl) : '#'}" ${githubUrl ? 'target="_blank" rel="noopener noreferrer"' : ''} class="project-btn project-btn-github project-link-github ${githubUrl ? '' : 'is-disabled'}" aria-label="GitHub Repository for ${safeName}" ${githubUrl ? '' : 'title="No GitHub link added yet"'}>
                    <i class="fab fa-github"></i> GitHub
                </a>
            </div>
        </div>
    `;

    // Live preview link click (native target="_blank" when valid URL exists)
    const liveBtn = card.querySelector('.project-link-live');
    if (liveBtn) {
        liveBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            if (!liveUrl) {
                e.preventDefault();
            }
        });
    }

    // GitHub link click (native target="_blank" when valid URL exists)
    const githubBtn = card.querySelector('.project-link-github');
    if (githubBtn) {
        githubBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            if (!githubUrl) {
                e.preventDefault();
            }
        });
    }

    // Single click anywhere else on card immediately opens details modal
    card.addEventListener('click', (e) => {
        if (e.target.closest('a') || e.target.closest('button')) return;
        openProjectModal(project);
    });

    card.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
            if (e.target.closest('a') || e.target.closest('button')) return;
            e.preventDefault();
            openProjectModal(project);
        }
    });

    return card;
}

// Project Details Modal Handling
function openProjectModal(project) {
    const modal = document.getElementById('projectModal');
    if (!modal) return;

    const modalImg = document.getElementById('modalImg');
    const modalCategory = document.getElementById('modalCategory');
    const modalTitle = document.getElementById('modalTitle');
    const modalDesc = document.getElementById('modalDesc');
    const techContainer = document.getElementById('modalTechStack');
    const liveBtn = document.getElementById('modalLiveBtn');
    const githubBtn = document.getElementById('modalGithubBtn');

    if (modalImg) modalImg.src = resolveProjectImageUrl(project.image);
    if (modalCategory) {
        const cat = project.category || 'General';
        modalCategory.innerText = project.subCategory ? `${cat} • ${project.subCategory}` : cat;
    }
    if (modalTitle) modalTitle.innerText = project.name || 'Untitled';
    if (modalDesc) modalDesc.innerText = project.description || 'No description available.';

    if (techContainer) {
        if (Array.isArray(project.techStack) && project.techStack.length > 0) {
            techContainer.innerHTML = project.techStack.map(t => `<span>${escapePortfolioHtml(t)}</span>`).join('');
            techContainer.style.display = 'flex';
        } else {
            techContainer.style.display = 'none';
        }
    }

    const liveUrl = formatExternalUrl(project.liveLink);
    const githubUrl = formatExternalUrl(project.githubLink);

    if (liveBtn) {
        if (liveUrl) {
            liveBtn.href = liveUrl;
            liveBtn.onclick = (e) => e.stopPropagation();
            liveBtn.style.display = 'inline-flex';
        } else {
            liveBtn.style.display = 'none';
        }
    }

    if (githubBtn) {
        if (githubUrl) {
            githubBtn.href = githubUrl;
            githubBtn.onclick = (e) => e.stopPropagation();
            githubBtn.style.display = 'inline-flex';
        } else {
            githubBtn.style.display = 'none';
        }
    }

    modal.classList.add('is-open');
    modal.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
}

function closeProjectModal() {
    const modal = document.getElementById('projectModal');
    if (!modal) return;
    modal.classList.remove('is-open');
    modal.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = 'auto';
}

function initProjectModalListeners() {
    const modalCloseBtn = document.getElementById('modalCloseBtn');
    const projectModal = document.getElementById('projectModal');

    if (modalCloseBtn) {
        modalCloseBtn.onclick = closeProjectModal;
    }

    if (projectModal) {
        projectModal.onclick = (e) => {
            if (e.target === projectModal) {
                closeProjectModal();
            }
        };
    }

    if (!homeModalKeydownBound) {
        homeModalKeydownBound = true;
        window.addEventListener('keydown', (e) => {
            const modal = document.getElementById('projectModal');
            if (e.key === 'Escape' && modal && modal.classList.contains('is-open')) {
                closeProjectModal();
            }
        });
    }
}

// High-Performance Particle System for Portfolio Cards
function initPortfolioCardParticles() {
    if (typeof homeParticleCleanup === 'function') {
        homeParticleCleanup();
        homeParticleCleanup = null;
    }

    const canvases = Array.from(document.querySelectorAll('.portfolio-card-canvas'));
    if (canvases.length === 0) return;
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const colors = ['#b057d5', '#d45b98', '#ff8453', '#4a4869', '#3e285c'];
    const portfolioSection = document.getElementById('portfolio') || document.querySelector('.portfolio-module');

    const systems = canvases
        .map((canvas) => {
            const ctx = canvas.getContext('2d');
            if (!ctx) return null;

            const parent = canvas.parentElement;
            if (!parent) return null;

            const particleCount = 7;
            const particles = [];

            const sys = {
                canvas,
                ctx,
                parent,
                width: 0,
                height: 0,
                particles,
                resize() {
                    const rect = parent.getBoundingClientRect();
                    const w = Math.max(1, Math.floor(rect.width));
                    const h = Math.max(1, Math.floor(rect.height));
                    this.width = w;
                    this.height = h;
                    canvas.width = w;
                    canvas.height = h;
                    canvas.style.width = `${w}px`;
                    canvas.style.height = `${h}px`;
                },
            };

            class Particle {
                constructor() {
                    this.reset(true);
                }
                reset(isInit = false) {
                    this.x = Math.random() * sys.width;
                    this.y = isInit ? Math.random() * sys.height : sys.height + 10;
                    this.vy = -(Math.random() * 0.3 + 0.08);
                    this.vx = (Math.random() - 0.5) * 0.2;
                    this.size = Math.random() * 2 + 0.5;
                    this.color = colors[Math.floor(Math.random() * colors.length)];
                    this.alpha = Math.random() * 0.4 + 0.1;
                    this.life = Math.random() * 100;
                }
                update() {
                    this.y += this.vy;
                    this.x += this.vx;
                    this.life += 1;
                    this.x += Math.sin(this.life / 60) * 0.2;

                    if (this.y < -10) this.reset(false);
                    if (this.x < -10) this.x = sys.width + 10;
                    if (this.x > sys.width + 10) this.x = -10;
                }
                draw() {
                    const { ctx } = sys;
                    ctx.globalAlpha = this.alpha;
                    ctx.beginPath();
                    ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
                    ctx.fillStyle = this.color;
                    ctx.fill();
                }
            }

            sys.resize();
            for (let i = 0; i < particleCount; i++) particles.push(new Particle());

            return sys;
        })
        .filter(Boolean);

    if (systems.length === 0) return;

    let isSectionVisible = true;
    let raf = 0;

    function animate() {
        if (!isSectionVisible) {
            raf = 0;
            return;
        }

        for (let i = 0; i < systems.length; i++) {
            const s = systems[i];
            s.ctx.clearRect(0, 0, s.width, s.height);
            for (let j = 0; j < s.particles.length; j++) {
                s.particles[j].update();
                s.particles[j].draw();
            }
        }
        raf = requestAnimationFrame(animate);
    }

    let observer = null;
    if (portfolioSection && 'IntersectionObserver' in window) {
        observer = new IntersectionObserver((entries) => {
            isSectionVisible = entries[0].isIntersecting;
            if (isSectionVisible && !raf) {
                animate();
            }
        }, { threshold: 0.05 });
        observer.observe(portfolioSection);
    } else {
        animate();
    }

    const onResize = () => {
        systems.forEach((s) => s.resize());
    };
    window.addEventListener('resize', onResize, { passive: true });

    const cleanup = () => {
        isSectionVisible = false;
        if (raf) {
            cancelAnimationFrame(raf);
            raf = 0;
        }
        if (observer) {
            observer.disconnect();
            observer = null;
        }
        window.removeEventListener('resize', onResize);
    };
    homeParticleCleanup = cleanup;

    window.addEventListener('beforeunload', cleanup, { once: true });
}

// Initialize
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', loadProjects);
} else {
    loadProjects();
}
