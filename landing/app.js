// 1000 Evenings landing page: waitlist forms and the evening light behind the hero.
// The publishable key is meant to be public. The waitlist table only allows inserts, never reads.
const SUPABASE_URL = 'https://bjypiujskbndmioajjcz.supabase.co';
const SUPABASE_KEY = 'sb_publishable_6WMKmn954p1_IuAtlvrmsg_wP-2-f3C';
const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

function sourceTag() {
  const p = new URLSearchParams(location.search);
  const s = p.get('utm_source') || p.get('ref') || '';
  return s.slice(0, 100) || null;
}

async function joinWaitlist(row) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/waitlist`, {
    method: 'POST',
    headers: { apikey: SUPABASE_KEY, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
    body: JSON.stringify(row),
  });
  if (res.status === 201) return 'ok';
  if (res.status === 409) return 'exists';
  return 'error';
}

function wire(form, statusEl, build) {
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (form.website && form.website.value) return; // bots fill the hidden field
    const emailInput = form.querySelector('input[type="email"]');
    const email = emailInput.value.trim();
    statusEl.className = 'status';
    if (!EMAIL_RE.test(email)) {
      emailInput.setAttribute('aria-invalid', 'true');
      statusEl.textContent = 'Please enter a full email address, like name@example.com.';
      statusEl.classList.add('err');
      emailInput.focus();
      return;
    }
    emailInput.removeAttribute('aria-invalid');
    const row = build(email);
    if (!row) return;
    const button = form.querySelector('button[type="submit"]');
    button.disabled = true;
    statusEl.textContent = 'Adding you…';
    let result = 'error';
    try { result = await joinWaitlist(row); } catch { result = 'error'; }
    button.disabled = false;
    if (result === 'ok') {
      statusEl.textContent = 'You’re on the list. We’ll email you when early access opens.';
      statusEl.classList.add('ok');
      form.reset();
    } else if (result === 'exists') {
      statusEl.textContent = 'You’re already on the list. Thanks for your patience.';
      statusEl.classList.add('ok');
    } else {
      statusEl.textContent = 'That didn’t go through. Please try again, or email info@1000evenings.com.';
      statusEl.classList.add('err');
    }
  });
}

const quick = document.getElementById('quick-form');
if (quick) {
  wire(quick, document.getElementById('quick-status'), (email) => ({ email, consent: true, source: sourceTag() }));
}

const join = document.getElementById('join-form');
if (join) {
  const status = document.getElementById('join-status');
  wire(join, status, (email) => {
    if (!join.consent.checked) {
      status.textContent = 'Please tick the box so we can email you about early access.';
      status.className = 'status err';
      join.consent.focus();
      return null;
    }
    return {
      email,
      first_name: join.first_name.value.trim() || null,
      situation: join.situation.value || null,
      cuisine: join.cuisine.value.trim() || null,
      vegetarian: join.vegetarian.checked,
      consent: true,
      source: sourceTag(),
    };
  });
}

// Evening light: water caustics over a lilac-to-peach sky. Pauses off screen; one still frame for reduced motion.
(() => {
  const canvas = document.getElementById('light');
  if (!canvas || !canvas.getContext) return;
  const ctx = canvas.getContext('2d');
  const W = 160, H = 120;
  const buf = document.createElement('canvas'); buf.width = W; buf.height = H;
  const bctx = buf.getContext('2d');
  const img = bctx.createImageData(W, H);
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const css = getComputedStyle(document.documentElement);
  const shade = css.getPropertyValue('--color-shade').trim();
  const sky = css.getPropertyValue('--color-shade-2').trim();
  let visible = true, t = 3.2;
  function size() { const r = canvas.getBoundingClientRect(); canvas.width = Math.max(1, Math.round(r.width)); canvas.height = Math.max(1, Math.round(r.height)); }
  function frame() {
    const d = img.data;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const v = (Math.sin(x * 0.11 + t) + Math.sin(y * 0.13 - t * 1.2) + Math.sin((x + y) * 0.07 + t * 0.6) + Math.sin(Math.hypot(x - 80, y - 60) * 0.09 - t * 0.9)) / 4;
      const a = Math.pow(1 - Math.abs(v), 7);
      const i = (y * W + x) * 4;
      d[i] = 255; d[i + 1] = 255; d[i + 2] = 255; d[i + 3] = Math.round(a * 190);
    }
    bctx.putImageData(img, 0, 0);
    const g = ctx.createLinearGradient(0, 0, 0, canvas.height);
    g.addColorStop(0, sky); g.addColorStop(1, shade);
    ctx.fillStyle = g; ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.filter = 'blur(1.5px)';
    ctx.drawImage(buf, 0, 0, canvas.width, canvas.height);
    ctx.filter = 'none';
  }
  function loop() { if (visible) { t += 0.012; frame(); } requestAnimationFrame(loop); }
  size(); frame();
  addEventListener('resize', () => { size(); frame(); });
  new IntersectionObserver((e) => { visible = e[0].isIntersecting; }).observe(canvas);
  if (!still) requestAnimationFrame(loop);
})();
