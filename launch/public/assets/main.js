import { calculateSystem } from './model.js';
const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const mobile = window.matchMedia('(pointer: coarse)');
const device = navigator;
const lowPower = (device.deviceMemory ?? 8) <= 4 || navigator.hardwareConcurrency <= 4 || device.connection?.saveData;
if (lowPower)
    document.documentElement.dataset.lowPower = '';
const themeButton = $('.theme-toggle');
function updateThemeLabel() { themeButton?.setAttribute('aria-label', `Switch to ${document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'} theme`); }
updateThemeLabel();
themeButton?.addEventListener('click', () => {
    const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    try {
        localStorage.setItem('theme', next);
    }
    catch { /* Preferences are optional. */ }
    updateThemeLabel();
});
const menuButton = $('.menu-toggle');
const menu = $('#mobile-nav');
function closeMenu() { if (menu)
    menu.hidden = true; menuButton?.setAttribute('aria-expanded', 'false'); menuButton?.setAttribute('aria-label', 'Open navigation'); }
menuButton?.addEventListener('click', () => {
    if (!menu)
        return;
    menu.hidden = !menu.hidden;
    menuButton.setAttribute('aria-expanded', String(!menu.hidden));
    menuButton.setAttribute('aria-label', menu.hidden ? 'Open navigation' : 'Close navigation');
});
window.matchMedia('(min-width: 851px)').addEventListener('change', event => { if (event.matches)
    closeMenu(); });
document.addEventListener('keydown', event => { if (event.key === 'Escape' && menu && !menu.hidden) {
    closeMenu();
    menuButton?.focus();
} });
let toastTimer;
function toast(message) { const node = $('#toast'); if (!node)
    return; node.textContent = message; clearTimeout(toastTimer); toastTimer = setTimeout(() => { node.textContent = ''; }, 4000); }
async function copy(text) { try {
    await navigator.clipboard.writeText(text);
    toast('Copied to clipboard.');
}
catch {
    toast('Clipboard unavailable. Select and copy the text manually.');
} }
$$('.share-button').forEach(button => button.addEventListener('click', () => void copy(window.location.href)));
$$('.back-top').forEach(link => link.addEventListener('click', event => { event.preventDefault(); window.scrollTo({ top: 0, behavior: reducedMotion.matches ? 'instant' : 'smooth' }); $('.brand')?.focus({ preventScroll: true }); }));
let pages = [];
let searchLoaded = false;
const dialog = $('.command-dialog');
const search = $('#site-search');
const results = $('#search-results');
let searchOpener = null;
function renderSearch() {
    if (!results)
        return;
    const query = (search?.value ?? '').trim().toLowerCase();
    const matches = pages.filter(p => (p.title + ' ' + p.description).toLowerCase().includes(query)).slice(0, 10);
    results.replaceChildren();
    if (!matches.length) {
        const p = document.createElement('p');
        p.textContent = searchLoaded ? 'No matches. Try “lab”, “work” or “about”.' : 'Loading pages…';
        results.append(p);
        return;
    }
    for (const p of matches) {
        const a = document.createElement('a');
        a.href = p.path;
        a.textContent = p.title;
        const small = document.createElement('small');
        small.textContent = p.path;
        a.append(small);
        results.append(a);
    }
}
async function openSearch() {
    if (!dialog || dialog.open)
        return;
    searchOpener = document.activeElement;
    dialog.showModal();
    search?.focus();
    renderSearch();
    if (!searchLoaded) {
        try {
            const response = await fetch('/search.json');
            if (!response.ok)
                throw new Error('Search unavailable');
            pages = await response.json();
            searchLoaded = true;
            renderSearch();
        }
        catch {
            if (results)
                results.textContent = 'Search is temporarily unavailable. Use the navigation links to explore.';
        }
    }
}
$$('.search-trigger').forEach(button => button.addEventListener('click', () => void openSearch()));
$('.close-search')?.addEventListener('click', () => dialog?.close());
dialog?.addEventListener('close', () => searchOpener?.focus());
dialog?.addEventListener('click', event => { if (event.target === dialog) {
    const r = dialog.getBoundingClientRect();
    if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom)
        dialog.close();
} });
search?.addEventListener('input', renderSearch);
search?.addEventListener('keydown', event => { if (event.key === 'ArrowDown') {
    $('#search-results a')?.focus();
    event.preventDefault();
} if (event.key === 'Enter') {
    $('#search-results a')?.click();
    event.preventDefault();
} });
document.addEventListener('keydown', event => { if (event.key === 'Escape' && dialog?.open) {
    event.preventDefault();
    dialog.close();
    return;
} if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
    event.preventDefault();
    if (dialog?.open)
        dialog.close();
    else
        void openSearch();
} });
$$('.filter').forEach(button => button.addEventListener('click', () => {
    const category = button.dataset.filter;
    $$('.filter').forEach(b => { const active = b === button; b.classList.toggle('active', active); b.setAttribute('aria-pressed', String(active)); });
    let count = 0;
    $$('.project-card').forEach(card => { const visible = category === 'All' || card.dataset.category === category; card.hidden = !visible; if (visible)
        count++; });
    const status = $('.filter-count');
    if (status)
        status.textContent = `${count} project${count === 1 ? '' : 's'}`;
}));
const inputIds = ['demand', 'intake', 'process', 'dispatch'];
function updateSimulation() {
    const values = inputIds.map(id => Number($(`#${id}`)?.value ?? 0));
    const demand = values[0];
    if (demand === undefined)
        return;
    const capacities = values.slice(1);
    const model = calculateSystem(demand, capacities);
    inputIds.forEach((id, i) => { const output = $(`#${id}-value`); if (output)
        output.textContent = `${values[i]}/hr`; });
    const metric = (selector, value, unit) => { const el = $(selector); if (el) {
        el.replaceChildren(document.createTextNode(String(value)));
        const suffix = document.createElement('span');
        suffix.textContent = unit;
        el.append(suffix);
    } };
    metric('#throughput', model.throughput, '/hr');
    metric('#backlog', model.backlog, '/hr');
    metric('#utilisation', model.utilisation, '%');
    $$('.sim-stage').forEach((stage, i) => { stage.classList.toggle('is-bottleneck', !model.demandLimited && model.bottlenecks.includes(i)); const strong = stage.querySelector('strong'); if (strong)
        strong.textContent = String(capacities[i]); const bar = stage.querySelector('.stage-meter div'); if (bar)
        bar.style.height = `${(capacities[i] ?? 0) / 150 * 100}%`; });
    const explanation = $('#sim-explanation');
    const names = ['Intake', 'Processing', 'Dispatch'];
    if (explanation)
        explanation.textContent = model.demandLimited ? `Demand limits output to ${model.throughput} items per hour. There is spare capacity at every stage.` : `${model.bottlenecks.map(i => names[i]).join(' and ')} ${model.bottlenecks.length > 1 ? 'limit' : 'limits'} output to ${model.throughput} items per hour. ${model.backlog ? `The backlog grows by ${model.backlog} items each hour.` : 'Demand and capacity are balanced.'}`;
}
if ($('#demand')) {
    updateSimulation();
    inputIds.forEach(id => $(`#${id}`)?.addEventListener('input', updateSimulation));
    $('#reset-sim')?.addEventListener('click', () => { [75, 90, 60, 80].forEach((n, i) => { const input = $(`#${inputIds[i]}`); if (input)
        input.value = String(n); }); updateSimulation(); toast('Experiment reset.'); });
}
const form = $('#contact-form');
form?.addEventListener('submit', event => {
    event.preventDefault();
    if (!form.reportValidity())
        return;
    const data = new FormData(form);
    const draft = `Subject: ${String(data.get('topic'))}\n\nHello Nakshatra,\n\n${String(data.get('message')).trim()}\n\n${String(data.get('name')).trim()}\n${String(data.get('email')).trim()}`;
    const draftText = $('#draft-text');
    if (draftText)
        draftText.textContent = draft;
    const result = $('#draft-result');
    if (result) {
        result.hidden = false;
        result.setAttribute('tabindex', '-1');
        result.focus();
    }
});
$('#copy-draft')?.addEventListener('click', () => void copy($('#draft-text')?.textContent ?? ''));
const heroVisual = $('.hero-visual');
if (heroVisual && !mobile.matches && !lowPower) {
    heroVisual.addEventListener('pointermove', event => { if (reducedMotion.matches)
        return; const rect = heroVisual.getBoundingClientRect(); heroVisual.style.setProperty('--pointer-x', `${((event.clientX - rect.left) / rect.width - .5) * 12}deg`); heroVisual.style.setProperty('--pointer-y', `${((event.clientY - rect.top) / rect.height - .5) * -10}deg`); });
    heroVisual.addEventListener('pointerleave', () => { heroVisual.style.setProperty('--pointer-x', '0deg'); heroVisual.style.setProperty('--pointer-y', '0deg'); });
}
let scheduled = false;
function updateProgress() { scheduled = false; const height = document.documentElement.scrollHeight - window.innerHeight; const bar = $('.reading-progress'); if (bar)
    bar.style.width = `${height > 0 ? Math.min(100, window.scrollY / height * 100) : 0}%`; }
window.addEventListener('scroll', () => { if (!scheduled) {
    scheduled = true;
    requestAnimationFrame(updateProgress);
} }, { passive: true });
updateProgress();
// Pause decorative animation when the document is not visible.
document.addEventListener('visibilitychange', () => { $$('.satellite,.flow-line').forEach(el => { el.style.animationPlayState = document.hidden ? 'paused' : 'running'; }); });
