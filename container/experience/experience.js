// Shared vector icons for portrait floating badges and Technical Skills pills
const ABOUT_ICONS = {
    wordpress: `<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><circle cx="12" cy="12" r="10.5" fill="#0073aa"></circle><path fill="#0b0c16" d="M3.2 12c0 3.5 2 6.5 4.9 8L4.1 9.1C3.5 10 3.2 11 3.2 12zm14.7-.4c0-1.1-.4-1.8-.7-2.4-.4-.7-.9-1.3-.9-2 0-.8.6-1.5 1.4-1.5h.1A8.8 8.8 0 0 0 12 3.2c-3 0-5.7 1.5-7.3 3.9h.6c.9 0 2.3-.1 2.3-.1.5 0 .5.7.1.7 0 0-.5.1-1 .1l3.2 9.4 1.9-5.7-1.4-3.7c-.5 0-.9-.1-.9-.1-.5 0-.4-.7.1-.7 0 0 1.4.1 2.3.1.9 0 2.3-.1 2.3-.1.5 0 .5.7.1.7 0 0-.5.1-1 .1l3.1 9.4.9-2.9c.4-1.2.7-2.1.7-2.9zm-5.8 1.2L9.5 20.4c.8.2 1.6.4 2.5.4 1 0 2-.2 2.9-.5l-.1-.1-2.7-7.4zm7.7-4.5c0 .7-.1 1.4-.5 2.4l-2.6 7.5a8.8 8.8 0 0 0 3.1-9.9z"></path></svg>`,
    elementor: `<span class="tsp-icon tsp-elementor-box"><svg viewBox="0 0 24 24" width="13" height="13" fill="#ffffff" aria-hidden="true"><rect x="3" y="4" width="3.6" height="16" rx="0.8"></rect><rect x="9.5" y="4" width="11.5" height="3.2" rx="0.8"></rect><rect x="9.5" y="10.4" width="11.5" height="3.2" rx="0.8"></rect><rect x="9.5" y="16.8" width="11.5" height="3.2" rx="0.8"></rect></svg></span>`,
    gutenberg: `<span class="tsp-icon tsp-gutenberg-box">G</span>`,
    jetengine: `<span class="tsp-icon tsp-jetengine-box"><i class="fas fa-cogs"></i></span>`,
    woocommerce: `<span class="tsp-icon tsp-woo"><svg viewBox="0 0 36 24" width="26" height="19" aria-hidden="true"><rect x="1" y="2" width="34" height="17" rx="4" fill="#8b5cf6"></rect><polygon points="18,19 23,19 21,23" fill="#8b5cf6"></polygon><path fill="#ffffff" d="M6.8 7h1.6l1.1 5 1.2-5h1.5l1.2 5 1.1-5h1.6l-1.9 7.2h-1.6l-1.2-4.6-1.2 4.6H8.7L6.8 7zm11.2 3.6c0-1.9 1.3-3.3 3.1-3.3s3.1 1.4 3.1 3.3c0 1.9-1.3 3.3-3.1 3.3s-3.1-1.4-3.1-3.3zm4.7 0c0-1.1-.6-1.9-1.6-1.9s-1.6.8-1.6 1.9.6 1.9 1.6 1.9 1.6-.8 1.6-1.9zm2.6 0c0-1.9 1.3-3.3 3.1-3.3s3.1 1.4 3.1 3.3c0 1.9-1.3 3.3-3.1 3.3s-3.1-1.4-3.1-3.3zm4.7 0c0-1.1-.6-1.9-1.6-1.9s-1.6.8-1.6 1.9.6 1.9 1.6 1.9 1.6-.8 1.6-1.9z"></path></svg></span>`,
    shopify: `<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path fill="#95bf47" d="M19.2 6.3c-.1-.5-.5-.8-.9-.8h-1.6c-.4-1.4-1.6-2.5-3.1-2.5-.3 0-.6 0-.9.1C12.3 2.4 11.6 2 10.8 2 9.1 2 7.8 3.6 7.4 5.5H5.7c-.4 0-.8.3-.9.8L3.2 20.1c-.1.5.3.9.8.9h15.9c.5 0 .9-.4.8-.9L19.2 6.3zm-5.6-1.8c.7 0 1.4.5 1.7 1.2h-3.4c.3-.7.9-1.2 1.7-1.2z"></path><path fill="#5e8e3e" d="M18.3 5.5h-1.6l1.7 15.5h1.5c.5 0 .9-.4.8-.9L19.2 6.3c-.1-.5-.5-.8-.9-.8z"></path><path fill="#ffffff" d="M13.3 10.6c-.4-.2-.9-.3-1.4-.3-1 0-1.6.5-1.6 1.2 0 .6.4 1 1.4 1.3.9.3 1.7.7 1.7 1.8 0 1.3-1 2.2-2.6 2.2-.8 0-1.5-.2-2-.5l.4-1.1c.5.3 1.1.4 1.6.4.7 0 1.2-.3 1.2-.9 0-.5-.4-.8-1.3-1.1-1-.3-1.8-.8-1.8-1.9 0-1.2 1-2.1 2.5-2.1.7 0 1.3.1 1.7.4l-.4 1.1z"></path></svg>`,
    wix: `<span class="tsp-icon tsp-wix">W</span>`,
    squarespace: `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="#ffffff" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M5.5 14.5l5.5-5.5c1.4-1.4 3.6-1.4 5 0s1.4 3.6 0 5l-2 2"></path><path d="M18.5 9.5L13 15c-1.4 1.4-3.6 1.4-5 0s-1.4-3.6 0-5l2-2"></path><path d="M8.5 17.5l7-7"></path></svg>`,
    squareup: `<span class="tsp-icon tsp-squareup-box"><svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="4" fill="none" stroke="#0b0c16" stroke-width="3.2"></rect><rect x="9" y="9" width="6" height="6" rx="1.2" fill="#0b0c16"></rect></svg></span>`,
    webflow: `<span class="fb-webflow-box">W</span>`,
    pagefly: `<span class="tsp-icon tsp-pagefly-box">PF</span>`,
    antigravity: `<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><polygon points="12,1.5 15.2,8.1 22.5,9.2 17.2,14.3 18.5,21.5 12,18.1 5.5,21.5 6.8,14.3 1.5,9.2 8.8,8.1" fill="#ff5722"></polygon><path fill="#181926" d="M11.1 8.5h1.8l2.5 7h-1.6l-.5-1.5h-2.6l-.5 1.5H8.6l2.5-7zm.9 1.9l-.9 2.5h1.8l-.9-2.5z"></path></svg>`,
    claude: `<svg viewBox="0 0 24 24" width="22" height="22" stroke="#ea580c" stroke-width="2.1" stroke-linecap="round" aria-hidden="true"><line x1="12" y1="2.5" x2="12" y2="21.5"></line><line x1="2.5" y1="12" x2="21.5" y2="12"></line><line x1="5.3" y1="5.3" x2="18.7" y2="18.7"></line><line x1="18.7" y1="5.3" x2="5.3" y2="18.7"></line><line x1="8.2" y1="3.2" x2="15.8" y2="20.8"></line><line x1="20.8" y1="8.2" x2="3.2" y2="15.8"></line></svg>`,
    mysql: `<svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="#e2e8f0" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 17c2-4 5-9 9-10 2.5-.6 4.8.4 6 2.5-1.5 0-2.5.6-3.2 1.6 1.2 1.2 2 3 2.5 5.4-1.5-1-3-1.4-4.5-1.2-1.8 1.5-3.4 2-5.2 1.7"></path><circle cx="14.5" cy="9.2" r="0.6" fill="#e2e8f0"></circle></svg>`,
    kalilinux: `<svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="#38bdf8" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3c4.5 1.5 7 5 6.5 9.5-.4 3.5-3 6-6.5 8.5-3.5-2.5-6.1-5-6.5-8.5C5 8 7.5 4.5 12 3z"></path><path d="M8.5 12.5c1.5-2 3.5-3 6-2.5-1.5 1.5-2 3-1 5"></path></svg>`,
    ubuntu: `<svg viewBox="0 0 24 24" width="21" height="21" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="#e95420"></circle><circle cx="12" cy="12" r="4.5" fill="none" stroke="#ffffff" stroke-width="1.8"></circle><circle cx="12" cy="5.8" r="1.5" fill="#ffffff"></circle><circle cx="6.7" cy="15.1" r="1.5" fill="#ffffff"></circle><circle cx="17.3" cy="15.1" r="1.5" fill="#ffffff"></circle></svg>`,
    wireshark: `<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><rect x="2" y="2" width="20" height="20" rx="5" fill="#1679a7"></rect><path d="M5 17c3.5 0 4.5-9 10-10-1 3.5 0 7.5 3.5 10H5z" fill="#ffffff"></path></svg>`,
    webdev: `<span class="tsp-icon tsp-webdev-box"><i class="fas fa-code"></i></span>`,
    seogeo: `<span class="tsp-icon tsp-seogeo-box"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6"></circle><line x1="15" y1="15" x2="20.5" y2="20.5"></line><polyline points="7.5,11.5 9.8,9.2 11.4,10.6 13.5,8.2"></polyline></svg></span>`,
    ispnetworking: `<span class="tsp-icon tsp-isp-box"><i class="fas fa-network-wired"></i></span>`,
    cisconetworking: `<svg viewBox="0 0 28 20" width="24" height="17" aria-hidden="true"><g fill="#049fd9"><rect x="1" y="7" width="2.2" height="6" rx="1.1"></rect><rect x="5.2" y="4" width="2.2" height="12" rx="1.1"></rect><rect x="9.4" y="1.5" width="2.2" height="15" rx="1.1"></rect><rect x="13.6" y="4" width="2.2" height="12" rx="1.1"></rect><rect x="17.8" y="1.5" width="2.2" height="15" rx="1.1"></rect><rect x="22" y="4" width="2.2" height="12" rx="1.1"></rect><rect x="26.2" y="7" width="1.8" height="6" rx="0.9"></rect></g></svg>`,
    cybersecurity: `<span class="tsp-icon tsp-cyber-box"><i class="fas fa-shield-halved"></i></span>`,
    networkadmin: `<span class="tsp-icon tsp-netadmin-box"><i class="fas fa-diagram-project"></i></span>`,
    linuxadmin: `<span class="tsp-icon tsp-linux-box"><i class="fab fa-linux"></i></span>`,
    serverhosting: `<span class="tsp-icon tsp-server-box"><i class="fas fa-server"></i></span>`,
    seo: `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" fill="rgba(16, 185, 129, 0.16)" stroke="#34d399" stroke-width="2"></circle><line x1="15.4" y1="15.4" x2="21" y2="21" stroke="#34d399" stroke-width="2.4" stroke-linecap="round"></line><polyline points="6.8,12.2 9.4,9.6 11.2,11.1 14.2,7.8" stroke="#38bdf8" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"></polyline><polyline points="12.2,7.8 14.2,7.8 14.2,9.8" stroke="#38bdf8" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"></polyline></svg>`,
    nmap: `<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M2 12s3.8-6.2 10-6.2S22 12 22 12s-3.8 6.2-10 6.2S2 12 2 12z" fill="none" stroke="#38bdf8" stroke-width="1.9" stroke-linejoin="round"></path><circle cx="12" cy="12" r="4.2" fill="#0284c7"></circle><circle cx="12" cy="12" r="1.8" fill="#ffffff"></circle><path d="M12 4v2M12 18v2M4 12h2M18 12h2" stroke="#7dd3fc" stroke-width="1.4" stroke-linecap="round"></path></svg>`
};

const PORTRAIT_BADGES = [
    { cls: 'badge-wp', title: 'WordPress', key: 'wordpress' },
    { cls: 'badge-wix', title: 'Wix', key: 'wix' },
    { cls: 'badge-shopify', title: 'Shopify', key: 'shopify' },
    { cls: 'badge-seo', title: 'SEO', key: 'seo' },
    { cls: 'badge-kali', title: 'Kali Linux', key: 'kalilinux' },
    { cls: 'badge-ubuntu', title: 'Ubuntu', key: 'ubuntu' },
    { cls: 'badge-wireshark', title: 'Wireshark', key: 'wireshark' },
    { cls: 'badge-nmap', title: 'Nmap', key: 'nmap' }
];

const TECHNICAL_SKILL_ROWS = [
    [
        { label: 'Web Development', key: 'webdev' },
        { label: 'SEO & GEO', key: 'seogeo' },
        { label: 'Claude', key: 'claude' }
    ],
    [
        { label: 'Antigravity', key: 'antigravity' },
        { label: 'ISP Networking', key: 'ispnetworking' },
        { label: 'Cisco Networking', key: 'cisconetworking' }
    ],
    [
        { label: 'Cybersecurity', key: 'cybersecurity' },
        { label: 'Network Administration', key: 'networkadmin' }
    ],
    [
        { label: 'Linux Administration', key: 'linuxadmin' },
        { label: 'Server & Hosting Management', key: 'serverhosting' }
    ]
];

function renderAboutWidgets() {
    const badgesEl = document.getElementById('portraitFloatingBadges');
    if (badgesEl) {
        badgesEl.innerHTML = PORTRAIT_BADGES
            .map(b => `<div class="float-badge ${b.cls}" title="${b.title}">${ABOUT_ICONS[b.key]}</div>`)
            .join('');
    }

    const skillsEl = document.getElementById('techSkillsRows');
    if (skillsEl) {
        skillsEl.innerHTML = TECHNICAL_SKILL_ROWS
            .map(row => `
                <div class="tech-skills-row">
                    ${row.map(skill => `
                        <div class="tech-skill-pill">
                            <span class="tsp-icon">${ABOUT_ICONS[skill.key]}</span>
                            <span>${skill.label}</span>
                        </div>
                    `).join('')}
                </div>
            `)
            .join('');
    }
}

function initExperience() {
    renderAboutWidgets();

    const workTogetherBtn = document.querySelector('.work-together-btn');
    if (workTogetherBtn) {
        workTogetherBtn.addEventListener('click', (e) => {
            const contactSection = document.getElementById('contact');
            if (contactSection) {
                e.preventDefault();
                window.history.pushState(null, null, '#contact');
                const headerOffset = document.getElementById('main-header')?.offsetHeight || 80;
                const elementPosition = contactSection.getBoundingClientRect().top;
                const offsetPosition = elementPosition + window.scrollY - headerOffset;
                window.scrollTo({
                    top: offsetPosition,
                    behavior: 'smooth'
                });
            }
        });
    }
}

// Support both direct load and dynamic component injection
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initExperience);
} else {
    initExperience();
}
