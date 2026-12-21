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
    const formName = form.id === 'quick-form' ? 'hero' : 'full';
    // Analytics: which form and where the visitor came from. Never the email or any answers.
    try { window.posthog?.capture(result === 'error' ? 'waitlist_error' : (result === 'exists' ? 'waitlist_already_joined' : 'waitlist_joined'), { form: formName, source: sourceTag() }); } catch { /* analytics must never break the form */ }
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
