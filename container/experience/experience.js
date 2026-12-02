function initExperience() {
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
