// Portfolio Data Loading
var IS_LOCAL_ENV = window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1";
var BACKEND_BASE_URL = IS_LOCAL_ENV ? "http://localhost:5000" : "https://portfolio-backend-h88g.vercel.app";
var PROJECTS_CACHE_KEY = "rumon_projects_cache_v1";

function escapePortfolioHtml(str) {
    return String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function readCachedProjects() {
    try {
        const raw = localStorage.getItem(PROJECTS_CACHE_KEY);
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed?.data) ? parsed.data : null;
    } catch (e) {
        return null;
    }
}

function writeCachedProjects(projects) {
    try {
        localStorage.setItem(PROJECTS_CACHE_KEY, JSON.stringify({
            ts: Date.now(),
            data: Array.isArray(projects) ? projects : []
        }));
    } catch (e) {
        try { localStorage.removeItem(PROJECTS_CACHE_KEY); } catch (_) {}
    }
}

function getProjectsFingerprint(projects) {
    if (!Array.isArray(projects)) return '';
    return projects.slice(0, 8).map(p =>
        `${p._id}|${p.name}|${p.category}|${p.description}|${p.liveLink}|${p.githubLink}|${(p.techStack || []).join(',')}|${(p.image || '').length}|${p.updatedAt || ''}`
    ).join('||');
}

async function fetchProjects() {
    if (window.__projectsPrefetchPromise) {
        const prefetched = await window.__projectsPrefetchPromise;
        window.__projectsPrefetchPromise = null;
        if (Array.isArray(prefetched)) {
            return prefetched;
        }
        if (prefetched && prefetched.__error) {
            throw prefetched.__error;
        }
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 10000);
    try {
        const res = await fetch(`${BACKEND_BASE_URL}/api/projects`, {
            cache: 'no-store',
            signal: controller.signal
        });
        if (!res.ok) {
            throw new Error(`Failed to fetch projects (${res.status})`);
        }
        const data = await res.json();
        return Array.isArray(data) ? data : [];
    } finally {
        clearTimeout(timeoutId);
    }
}

function renderProjectsGrid(portfolioGrid, rawProjects) {
    const projects = rawProjects.slice(0, 8);

    if (projects.length === 0) {
        portfolioGrid.innerHTML = `
            <div class="portfolio-empty">
                <i class="fas fa-folder-open"></i>
                <h3>No Projects Uploaded Yet</h3>
                <p>Projects added from the Admin Dashboard will appear here automatically.</p>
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

    let renderedFingerprint = null;
    const cached = readCachedProjects();
    if (cached !== null) {
        renderProjectsGrid(portfolioGrid, cached);
        renderedFingerprint = getProjectsFingerprint(cached);
    }

    try {
        const freshProjects = await fetchProjects();
        writeCachedProjects(freshProjects);
        const freshFingerprint = getProjectsFingerprint(freshProjects);
        if (renderedFingerprint === null || freshFingerprint !== renderedFingerprint) {
            renderProjectsGrid(portfolioGrid, freshProjects);
        }
    } catch (error) {
        console.error('Error loading projects:', error);
        if (renderedFingerprint === null) {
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
            <span class="card-category-tag">${safeCategory}</span>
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
    if (modalCategory) modalCategory.innerText = project.category || 'General';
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

    window.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && projectModal && projectModal.classList.contains('is-open')) {
            closeProjectModal();
        }
    });
}

// High-Performance Particle System for Portfolio Cards
function initPortfolioCardParticles() {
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

    if (portfolioSection && 'IntersectionObserver' in window) {
        const observer = new IntersectionObserver((entries) => {
            isSectionVisible = entries[0].isIntersecting;
            if (isSectionVisible && !raf) {
                animate();
            }
        }, { threshold: 0.05 });
        observer.observe(portfolioSection);
    } else {
        animate();
    }

    window.addEventListener('resize', () => {
        systems.forEach((s) => s.resize());
    }, { passive: true });

    window.addEventListener('beforeunload', () => {
        if (raf) cancelAnimationFrame(raf);
    });
}

// Initialize
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', loadProjects);
} else {
    loadProjects();
}
