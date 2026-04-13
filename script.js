// ==================== SOUND EFFECTS ====================
let audioCtx = null;
function getAudioCtx() {
    if (!audioCtx) {
        try { audioCtx = new (window.AudioContext || window.webkitAudioContext)(); }
        catch (e) { return null; }
    }
    if (audioCtx.state === 'suspended') audioCtx.resume();
    return audioCtx;
}

function playTone(freq, duration = 0.12, type = 'sine', vol = 0.15, slideTo = null) {
    const ctx = getAudioCtx();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + duration);
    gain.gain.setValueAtTime(0, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(vol, ctx.currentTime + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration);
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + duration);
}

const SFX = {
    click: () => playTone(600, 0.06, 'square', 0.08),
    next:  () => playTone(440, 0.12, 'sine', 0.12, 880),
    page:  () => playTone(330, 0.25, 'sine', 0.14, 660),
    send:  () => playTone(880, 0.08, 'triangle', 0.1, 1320),
    reply: () => { playTone(660, 0.1, 'sine', 0.12); setTimeout(() => playTone(990, 0.12, 'sine', 0.12), 90); },
    greet: () => { playTone(523, 0.1, 'sine', 0.1); setTimeout(() => playTone(659, 0.1, 'sine', 0.1), 100); setTimeout(() => playTone(784, 0.15, 'sine', 0.12), 200); },
};

document.addEventListener('click', (e) => {
    if (e.target.closest('button, .slide-dot, .dropdown-item')) SFX.click();
}, true);

// ==================== MACK GREETING ====================
function addMackGreeting() {
    const chatArea = document.getElementById('teacher-chat');
    if (!chatArea || chatArea.children.length > 0) return;
    const info = document.getElementById('teacher-info');
    if (info) info.style.display = 'none';

    const avatarSvg = `<svg viewBox="0 0 30 30" width="28" height="28">
        <circle cx="15" cy="15" r="13" fill="#f0f4ff" stroke="#e5e7eb" stroke-width="0.5"/>
        <ellipse cx="15" cy="16" rx="9" ry="7" fill="#1a1a2e"/>
        <ellipse cx="12" cy="15.5" rx="2" ry="2.5" fill="white"/>
        <ellipse cx="19" cy="15.5" rx="2" ry="2.5" fill="white"/>
    </svg>`;

    const greet = document.createElement('div');
    greet.className = 'windy-reply';
    greet.innerHTML = `
        <div class="windy-reply-avatar">${avatarSvg}</div>
        <div class="windy-reply-content">Bonjour ! Je suis <strong>Mack</strong>, votre assistant IA chez Enprico. Posez-moi une question ou partagez une préoccupation — je suis là 24h/24, 7j/7 pour vous aider.</div>
    `;
    chatArea.appendChild(greet);
    document.addEventListener('click', () => SFX.greet(), { once: true });
}

document.addEventListener('DOMContentLoaded', addMackGreeting);

// ==================== PAGE NAVIGATION ====================
function goToPage(pageId) {
    const current = document.querySelector('.page.active');
    const targetPage = document.getElementById(pageId);
    if (!targetPage || current === targetPage) return;

    if (pageId === 'page-story') window.__cameFromStory = true;
    const shouldTutorial = pageId === 'page-dashboard' && window.__cameFromStory;
    if (shouldTutorial) window.__cameFromStory = false;

    if (typeof SFX !== 'undefined') SFX.page();

    if (typeof gsap !== 'undefined') {
        gsap.to(current, {
            opacity: 0, y: -12, duration: 0.35, ease: 'power2.in',
            onComplete: () => {
                current.classList.remove('active');
                gsap.set(current, { clearProps: 'all' });
                targetPage.classList.add('active');
                gsap.fromTo(targetPage,
                    { opacity: 0, y: 12 },
                    { opacity: 1, y: 0, duration: 0.5, ease: 'power3.out',
                      onComplete: () => gsap.set(targetPage, { clearProps: 'transform' }) }
                );
                if (pageId === 'page-story') { currentSlide = 0; updateSlides(); }
                if (pageId === 'page-landing') animateHero();
                if (shouldTutorial) setTimeout(startDashboardTutorial, 400);
            }
        });
    } else {
        current.classList.remove('active');
        targetPage.classList.add('active');
        if (pageId === 'page-story') { currentSlide = 0; updateSlides(); }
        if (shouldTutorial) setTimeout(startDashboardTutorial, 400);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

function animateHero() {
    if (typeof gsap === 'undefined') return;
    const targets = ['.hero-badge', '.hero h1', '.hero-subtitle', '.hero-actions'];
    gsap.fromTo(targets,
        { opacity: 0, y: 16 },
        { opacity: 1, y: 0, duration: 0.7, ease: 'power3.out', stagger: 0.09 }
    );
    gsap.fromTo('.hero-robot-wrapper',
        { opacity: 0, scale: 0.85 },
        { opacity: 1, scale: 1, duration: 0.9, ease: 'power3.out', delay: 0.15 }
    );
}

// ==================== STORY SLIDES ====================
let currentSlide = 0;
const totalSlides = 5;
let slideTexts = {}; // Store original texts
let activeTimeouts = []; // Track active timeouts

function storeSlideTexts() { /* no-op: text stays in DOM for smooth fade */ }
function clearActiveTimeouts() {
    activeTimeouts.forEach(t => clearTimeout(t));
    activeTimeouts = [];
}

// Smooth fade-in reveal on slide (no typing, no layout shift)
function runSlideReveal(slideIndex) {
    clearActiveTimeouts();
    const slide = document.querySelector(`.slide[data-slide="${slideIndex}"]`);
    if (!slide) return;

    const badge = slide.querySelector('.step-badge');
    const h2 = slide.querySelector('h2');
    const p = slide.querySelector('p');
    const extras = slide.querySelectorAll('.instruction-card, .chat-preview, .chat-preview .chat-msg');
    const btn = slide.querySelector('.slide-next-btn');
    const robot = slide.querySelector('.slide-robot');

    const els = [badge, h2, p, ...extras, btn].filter(Boolean);

    if (typeof gsap === 'undefined') {
        els.forEach(el => { el.style.opacity = '1'; });
        return;
    }

    gsap.killTweensOf(els);
    gsap.killTweensOf(robot);

    gsap.fromTo(els,
        { opacity: 0, y: 14, filter: 'blur(6px)' },
        { opacity: 1, y: 0, filter: 'blur(0px)', duration: 0.7, ease: 'power3.out', stagger: 0.08,
          onComplete: () => gsap.set(els, { clearProps: 'filter,transform' }) }
    );
    if (robot) {
        gsap.fromTo(robot,
            { opacity: 0, scale: 0.88 },
            { opacity: 1, scale: 1, duration: 0.8, ease: 'power3.out' }
        );
    }
}

function updateSlides() {
    const slides = document.querySelectorAll('.slide');
    const dots = document.querySelectorAll('.slide-dot');
    const progressBar = document.getElementById('slide-progress-bar');
    const prevBtn = document.getElementById('slide-prev');
    const nextBtn = document.getElementById('slide-next');

    slides.forEach((slide, i) => {
        slide.classList.remove('active', 'exit-left');
        if (i === currentSlide) {
            slide.classList.add('active');
        } else if (i < currentSlide) {
            slide.classList.add('exit-left');
        }
    });

    dots.forEach((dot, i) => {
        dot.classList.toggle('active', i === currentSlide);
    });

    if (progressBar) {
        progressBar.style.width = ((currentSlide + 1) / totalSlides * 100) + '%';
    }

    if (prevBtn) prevBtn.disabled = currentSlide === 0;
    if (nextBtn) nextBtn.disabled = currentSlide === totalSlides - 1;

    // Smooth reveal on active slide
    runSlideReveal(currentSlide);
}

function nextSlide() {
    if (currentSlide < totalSlides - 1) {
        currentSlide++;
        updateSlides();
        if (typeof SFX !== 'undefined') SFX.next();
    }
}

function prevSlide() {
    if (currentSlide > 0) {
        currentSlide--;
        updateSlides();
        if (typeof SFX !== 'undefined') SFX.next();
    }
}

function goToSlide(index) {
    currentSlide = index;
    updateSlides();
    if (typeof SFX !== 'undefined') SFX.next();
}

// Keyboard navigation for slides
document.addEventListener('keydown', (e) => {
    const storySection = document.getElementById('story');
    const rect = storySection.getBoundingClientRect();
    const inView = rect.top < window.innerHeight && rect.bottom > 0;

    if (inView) {
        if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
            e.preventDefault();
            nextSlide();
        } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
            e.preventDefault();
            prevSlide();
        }
    }
});

document.addEventListener('DOMContentLoaded', () => {
    updateSlides();
    animateHero();
    if (typeof gsap !== 'undefined') {
        gsap.fromTo('.demo-banner',
            { opacity: 0, y: -12 },
            { opacity: 1, y: 0, duration: 0.7, ease: 'power3.out', delay: 0.2 }
        );
    }
});

// ==================== SMOOTH SCROLL TO STORY ====================
function startStory() {
    document.getElementById('story').scrollIntoView({ behavior: 'smooth' });
}

// ==================== ROBOT EYE TRACKING ====================
const heroRobot = document.getElementById('main-robot-svg');
const robotEyes = document.getElementById('robot-eyes');

if (heroRobot && robotEyes) {
    document.addEventListener('mousemove', (e) => {
        const rect = heroRobot.getBoundingClientRect();
        const robotCenterX = rect.left + rect.width / 2;
        const robotCenterY = rect.top + rect.height / 2;

        const dx = (e.clientX - robotCenterX) / window.innerWidth;
        const dy = (e.clientY - robotCenterY) / window.innerHeight;

        const maxMove = 4;
        const moveX = dx * maxMove;
        const moveY = dy * maxMove;

        robotEyes.style.transform = `translate(${moveX}px, ${moveY}px)`;
    });
}

// ==================== TEACHER DROPDOWN ====================
function toggleDropdown() {
    const menu = document.getElementById('dropdown-menu');
    menu.classList.toggle('open');
}

let currentTeacher = 'Enseignant 1';
const teacherChats = { 'Enseignant 1': '', 'Enseignant 2': '', 'Enseignant 3': '', 'Enseignant 4': '' };

function selectTeacher(name) {
    const chatArea = document.getElementById('teacher-chat');
    teacherChats[currentTeacher] = chatArea.innerHTML;

    currentTeacher = name;
    document.getElementById('selected-teacher').textContent = name;
    document.getElementById('dropdown-menu').classList.remove('open');

    document.querySelectorAll('.dropdown-item').forEach(item => {
        item.classList.toggle('active', item.textContent === name);
    });

    chatArea.innerHTML = teacherChats[name] || '';
    const info = document.getElementById('teacher-info');
    if (info) info.style.display = chatArea.innerHTML.trim() ? 'none' : '';
    chatArea.scrollTop = chatArea.scrollHeight;
}

// ==================== HR RECIPIENT CHIPS ====================
let currentRecipients = new Set(['All']);
const ALL_TEACHERS = ['Enseignant 1', 'Enseignant 2', 'Enseignant 3', 'Enseignant 4'];

function toggleRecipient(name) {
    if (name === 'All') {
        currentRecipients = new Set(['All']);
    } else {
        currentRecipients.delete('All');
        if (currentRecipients.has(name)) currentRecipients.delete(name);
        else currentRecipients.add(name);
        if (currentRecipients.size === 0) currentRecipients = new Set(['All']);
        // If all teachers selected individually, collapse to "All"
        if (ALL_TEACHERS.every(t => currentRecipients.has(t))) {
            currentRecipients = new Set(['All']);
        }
    }
    document.querySelectorAll('#hr-recipients .chip').forEach(chip => {
        chip.classList.toggle('active', currentRecipients.has(chip.dataset.teacher));
    });
}

// Close dropdown when clicking outside
document.addEventListener('click', (e) => {
    if (!e.target.closest('.teacher-dropdown-container')) {
        document.getElementById('dropdown-menu').classList.remove('open');
    }
});

// ==================== HR INSTRUCTIONS STORAGE ====================
// Each entry: { text, teachers: ['All'] | ['Teacher 1', ...] }
let hrInstructions = [];

function recipientsForInstruction(inst) {
    return inst.teachers.includes('All') ? ALL_TEACHERS : inst.teachers;
}

function renderRecipientTags(teachers) {
    if (teachers.includes('All')) {
        return `<div class="instruction-recipients"><span class="tag all">Tous</span></div>`;
    }
    return `<div class="instruction-recipients">${teachers.map(t => `<span class="tag">${escapeHtml(t)}</span>`).join('')}</div>`;
}

// ==================== SEND HR MESSAGE ====================
function sendHRMessage() {
    const input = document.getElementById('hr-input');
    const message = input.value.trim();
    if (!message) return;

    const teachers = Array.from(currentRecipients);
    hrInstructions.push({ text: message, teachers });

    const emptyState = document.getElementById('hr-empty');
    if (emptyState) emptyState.remove();
    document.querySelectorAll('.dash-hr .dash-info-text').forEach(el => el.style.display = 'none');

    const chatArea = document.getElementById('hr-chat');
    const msgEl = document.createElement('div');
    msgEl.className = 'hr-instruction';
    msgEl.innerHTML = `<strong>Instruction ajoutée :</strong> ${escapeHtml(message)}${renderRecipientTags(teachers)}`;
    chatArea.appendChild(msgEl);
    SFX.send();
    chatArea.scrollTop = chatArea.scrollHeight;

    input.value = '';
    input.focus();
}

// ==================== SEND TEACHER MESSAGE ====================
async function sendTeacherMessage() {
    const input = document.getElementById('teacher-input');
    const message = input.value.trim();
    if (!message) return;

    // Remove empty state if present
    const emptyState = document.getElementById('teacher-empty');
    if (emptyState) emptyState.remove();
    document.querySelectorAll('.dash-teacher .dash-info-text').forEach(el => el.style.display = 'none');

    const chatArea = document.getElementById('teacher-chat');

    // Add teacher message
    const msgEl = document.createElement('div');
    msgEl.className = 'teacher-msg';
    msgEl.textContent = message;
    chatArea.appendChild(msgEl);
    SFX.send();
    chatArea.scrollTop = chatArea.scrollHeight;

    input.value = '';
    input.focus();

    // Show typing indicator
    const typingEl = document.createElement('div');
    typingEl.className = 'windy-reply';
    typingEl.innerHTML = `
        <div class="windy-reply-avatar">
            <svg viewBox="0 0 30 30" width="28" height="28">
                <circle cx="15" cy="15" r="13" fill="#f0f4ff" stroke="#e5e7eb" stroke-width="0.5"/>
                <ellipse cx="15" cy="16" rx="9" ry="7" fill="#1a1a2e"/>
                <ellipse cx="12" cy="15.5" rx="2" ry="2.5" fill="white"/>
                <ellipse cx="19" cy="15.5" rx="2" ry="2.5" fill="white"/>
            </svg>
        </div>
        <div class="windy-reply-content typing-indicator">
            <span class="typing-dot"></span>
            <span class="typing-dot"></span>
            <span class="typing-dot"></span>
        </div>
    `;
    chatArea.appendChild(typingEl);
    chatArea.scrollTop = chatArea.scrollHeight;

    // Call backend API with message + HR instructions
    try {
        const applicable = hrInstructions
            .filter(i => recipientsForInstruction(i).includes(currentTeacher))
            .map(i => i.text);

        const res = await fetch('/api/chat', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                message: message,
                instructions: applicable,
                teacher: currentTeacher,
            }),
        });

        const data = await res.json();
        typingEl.remove();

        const reply = data.reply || data.error || 'Erreur de connexion.';

        const replyEl = document.createElement('div');
        replyEl.className = 'windy-reply';
        replyEl.innerHTML = `
            <div class="windy-reply-avatar">
                <svg viewBox="0 0 30 30" width="28" height="28">
                    <circle cx="15" cy="15" r="13" fill="#f0f4ff" stroke="#e5e7eb" stroke-width="0.5"/>
                    <ellipse cx="15" cy="16" rx="9" ry="7" fill="#1a1a2e"/>
                    <ellipse cx="12" cy="15.5" rx="2" ry="2.5" fill="white"/>
                    <ellipse cx="19" cy="15.5" rx="2" ry="2.5" fill="white"/>
                </svg>
            </div>
            <div class="windy-reply-content">${escapeHtml(reply)}</div>
        `;
        chatArea.appendChild(replyEl);
        chatArea.scrollTop = chatArea.scrollHeight;
        SFX.reply();
    } catch (err) {
        typingEl.remove();

        const errorEl = document.createElement('div');
        errorEl.className = 'windy-reply';
        errorEl.innerHTML = `
            <div class="windy-reply-avatar">
                <svg viewBox="0 0 30 30" width="28" height="28">
                    <circle cx="15" cy="15" r="13" fill="#f0f4ff" stroke="#e5e7eb" stroke-width="0.5"/>
                    <ellipse cx="15" cy="16" rx="9" ry="7" fill="#1a1a2e"/>
                    <ellipse cx="12" cy="15.5" rx="2" ry="2.5" fill="white"/>
                    <ellipse cx="19" cy="15.5" rx="2" ry="2.5" fill="white"/>
                </svg>
            </div>
            <div class="windy-reply-content">Désolé, je n'ai pas pu me connecter au serveur. Vérifiez que le serveur est lancé.</div>
        `;
        chatArea.appendChild(errorEl);
        chatArea.scrollTop = chatArea.scrollHeight;
    }
}

// ==================== UTILITIES ====================
function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// ==================== MOBILE MENU ====================
function toggleMobileMenu() {
    const navLinks = document.querySelector('.nav-links');
    navLinks.style.display = navLinks.style.display === 'flex' ? 'none' : 'flex';
    navLinks.style.position = 'absolute';
    navLinks.style.top = '100%';
    navLinks.style.left = '0';
    navLinks.style.right = '0';
    navLinks.style.background = 'white';
    navLinks.style.flexDirection = 'column';
    navLinks.style.padding = '20px 24px';
    navLinks.style.boxShadow = '0 4px 20px rgba(0,0,0,0.1)';
    navLinks.style.gap = '16px';
    navLinks.style.borderTop = '1px solid #e5e7eb';
}

// ==================== NAVBAR SCROLL EFFECT ====================
let lastScroll = 0;
window.addEventListener('scroll', () => {
    const navbar = document.querySelector('.navbar');
    const currentScroll = window.scrollY;

    if (currentScroll > 50) {
        navbar.style.boxShadow = '0 2px 20px rgba(0,0,0,0.06)';
    } else {
        navbar.style.boxShadow = 'none';
    }

    lastScroll = currentScroll;
});

// ==================== DASHBOARD TUTORIAL ====================
const TUTORIAL_STEPS = [
    { selector: '.dash-hr',         text: "Voici l'espace RH. C'est ici que l'équipe de gestion saisit les informations concernant l'école." },
    { selector: '#hr-recipients',   text: "Choisissez les enseignants destinataires : tous, ou une sélection précise." },
    { selector: '#hr-input',        text: "Tapez ici les informations à partager. Appuyez sur Entrée pour envoyer." },
    { selector: '#teacher-dropdown',text: "Côté enseignant : changez de profil depuis ce menu déroulant." },
    { selector: '#teacher-chat',    text: "Mack, l'assistant IA d'Enprico, répond ici aux questions des enseignants, 24h/24." },
    { selector: '#teacher-input',   text: "Les enseignants posent leurs questions ou partagent leurs préoccupations ici." }
];
let __tutoStep = 0;

function startDashboardTutorial() {
    if (document.getElementById('tuto-overlay')) return;
    __tutoStep = 0;
    const overlay = document.createElement('div');
    overlay.id = 'tuto-overlay';
    overlay.innerHTML = `
        <div class="tuto-spot" id="tuto-spot"></div>
        <div class="tuto-skip" onclick="endDashboardTutorial()">Passer ×</div>
        <div class="tuto-box" id="tuto-box">
            <div class="tuto-bot">
                <svg viewBox="0 0 30 30" width="40" height="40">
                    <circle cx="15" cy="15" r="13" fill="#f0f4ff" stroke="#e5e7eb" stroke-width="0.5"/>
                    <ellipse cx="15" cy="16" rx="9" ry="7" fill="#1a1a2e"/>
                    <ellipse cx="12" cy="15.5" rx="2" ry="2.5" fill="white"/>
                    <ellipse cx="19" cy="15.5" rx="2" ry="2.5" fill="white"/>
                </svg>
            </div>
            <div class="tuto-content">
                <div class="tuto-name">Mack</div>
                <div class="tuto-text" id="tuto-text"></div>
                <div class="tuto-actions">
                    <span class="tuto-progress" id="tuto-progress"></span>
                    <button class="tuto-next" id="tuto-next" onclick="nextTutorialStep()">Suivant ›</button>
                </div>
            </div>
        </div>
    `;
    document.body.appendChild(overlay);
    requestAnimationFrame(() => {
        overlay.classList.add('visible');
        renderTutorialStep();
    });
    window.addEventListener('resize', renderTutorialStep);
}

function renderTutorialStep() {
    const overlay = document.getElementById('tuto-overlay');
    if (!overlay) return;
    const step = TUTORIAL_STEPS[__tutoStep];
    const target = document.querySelector(step.selector);
    if (!target) { nextTutorialStep(); return; }

    const r = target.getBoundingClientRect();
    const pad = 14;
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    const radius = Math.max(r.width, r.height) / 2 + pad;

    const spot = document.getElementById('tuto-spot');
    spot.style.left = (cx - radius) + 'px';
    spot.style.top = (cy - radius) + 'px';
    spot.style.width = (radius * 2) + 'px';
    spot.style.height = (radius * 2) + 'px';

    const box = document.getElementById('tuto-box');
    document.getElementById('tuto-text').textContent = step.text;
    document.getElementById('tuto-progress').textContent = `${__tutoStep + 1} / ${TUTORIAL_STEPS.length}`;
    document.getElementById('tuto-next').textContent =
        __tutoStep === TUTORIAL_STEPS.length - 1 ? 'Terminer ✓' : 'Suivant ›';

    const boxW = 340, boxH = box.offsetHeight || 160;
    const vw = window.innerWidth, vh = window.innerHeight;
    let bx = cx - boxW / 2;
    let by = cy + radius + 16;
    if (by + boxH > vh - 16) by = cy - radius - boxH - 16;
    if (by < 16) by = 16;
    bx = Math.max(16, Math.min(vw - boxW - 16, bx));
    box.style.left = bx + 'px';
    box.style.top = by + 'px';
}

function nextTutorialStep() {
    if (typeof SFX !== 'undefined') SFX.next();
    __tutoStep++;
    if (__tutoStep >= TUTORIAL_STEPS.length) { endDashboardTutorial(); return; }
    renderTutorialStep();
}

function endDashboardTutorial() {
    const overlay = document.getElementById('tuto-overlay');
    if (!overlay) return;
    overlay.classList.remove('visible');
    window.removeEventListener('resize', renderTutorialStep);
    setTimeout(() => overlay.remove(), 300);
}
