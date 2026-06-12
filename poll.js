import { SUPABASE_URL, SUPABASE_ANON_KEY } from './supabase-config.js';
import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const params = new URLSearchParams(window.location.search);
const pollId = params.get('id');

const pollTitleEl = document.getElementById('poll-title');
const pollSubEl = document.getElementById('poll-sub');
const voteCard = document.getElementById('vote-card');
const resultsCard = document.getElementById('results-card');
const shareCard = document.getElementById('share-card');
const notFound = document.getElementById('not-found');
const voteOptionsEl = document.getElementById('vote-options');
const resultsListEl = document.getElementById('results-list');
const nameInput = document.getElementById('name-input');
const anonToggle = document.getElementById('anon-toggle');
const submitBtn = document.getElementById('submit-btn');
const voteError = document.getElementById('vote-error');
const shareUrlInput = document.getElementById('share-url');
const copyBtn = document.getElementById('copy-btn');
const exportBtn = document.getElementById('export-btn');
const toast = document.getElementById('toast');

let options = [];   // [{id, label, sort_order}]
let responses = [];  // [{id, name, option_id}]

function showToast(msg) {
  toast.textContent = msg;
  toast.classList.add('show');
  setTimeout(() => toast.classList.remove('show'), 2200);
}

async function init() {
  if (!pollId) {
    notFound.style.display = 'block';
    pollTitleEl.textContent = 'Poll not found';
    return;
  }

  // Load poll
  const { data: poll, error: pollErr } = await supabase
    .from('polls')
    .select('*')
    .eq('id', pollId)
    .single();

  if (pollErr || !poll) {
    notFound.style.display = 'block';
    pollTitleEl.textContent = 'Poll not found';
    return;
  }

  pollTitleEl.textContent = poll.title;
  pollSubEl.textContent = 'Select your available times below — results update live.';

  // Load options
  const { data: opts, error: optErr } = await supabase
    .from('options')
    .select('*')
    .eq('poll_id', pollId)
    .order('sort_order', { ascending: true });

  if (optErr) {
    console.error(optErr);
    return;
  }
  options = opts || [];

  // Load existing responses
  await loadResponses();

  renderVoteOptions();
  renderResults();

  voteCard.style.display = 'block';
  resultsCard.style.display = 'block';
  shareCard.style.display = 'block';

  // Share URL
  shareUrlInput.value = window.location.href;

  // Subscribe to realtime changes on responses for this poll
  supabase
    .channel(`responses-poll-${pollId}`)
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'responses', filter: `poll_id=eq.${pollId}` },
      async () => {
        await loadResponses();
        renderResults();
      }
    )
    .subscribe();
}

async function loadResponses() {
  const { data, error } = await supabase
    .from('responses')
    .select('*')
    .eq('poll_id', pollId);

  if (error) {
    console.error(error);
    return;
  }
  responses = data || [];
}

function renderVoteOptions() {
  voteOptionsEl.innerHTML = '';
  options.forEach((opt) => {
    const wrapper = document.createElement('label');
    wrapper.className = 'option-vote';

    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.value = opt.id;
    checkbox.dataset.optionId = opt.id;

    const labelSpan = document.createElement('span');
    labelSpan.className = 'label';
    labelSpan.textContent = opt.label;

    wrapper.appendChild(checkbox);
    wrapper.appendChild(labelSpan);
    voteOptionsEl.appendChild(wrapper);
  });
}

function renderResults() {
  resultsListEl.innerHTML = '';

  // Build counts and names per option
  const counts = options.map((opt) => {
    const optResponses = responses.filter((r) => r.option_id === opt.id);
    return {
      option: opt,
      count: optResponses.length,
      names: optResponses.map((r) => r.name),
    };
  });

  const maxCount = Math.max(0, ...counts.map((c) => c.count));

  counts.forEach(({ option, count, names }) => {
    const div = document.createElement('div');
    div.className = 'option-result' + (count > 0 && count === maxCount ? ' top' : '');

    const row1 = document.createElement('div');
    row1.className = 'row1';

    const labelSpan = document.createElement('span');
    labelSpan.className = 'label';
    labelSpan.textContent = option.label;
    if (count > 0 && count === maxCount) {
      const badge = document.createElement('span');
      badge.className = 'badge';
      badge.textContent = 'Most popular';
      labelSpan.appendChild(badge);
    }

    const countSpan = document.createElement('span');
    countSpan.className = 'count';
    countSpan.textContent = `${count} ${count === 1 ? 'person' : 'people'}`;

    row1.appendChild(labelSpan);
    row1.appendChild(countSpan);

    const barBg = document.createElement('div');
    barBg.className = 'bar-bg';
    const barFill = document.createElement('div');
    barFill.className = 'bar-fill';
    const pct = maxCount > 0 ? (count / maxCount) * 100 : 0;
    barFill.style.width = `${pct}%`;
    barBg.appendChild(barFill);

    const namesDiv = document.createElement('div');
    namesDiv.className = 'names';
    namesDiv.textContent = names.length ? names.join(', ') : 'No responses yet';

    div.appendChild(row1);
    div.appendChild(barBg);
    div.appendChild(namesDiv);
    resultsListEl.appendChild(div);
  });
}

submitBtn.addEventListener('click', async () => {
  voteError.style.display = 'none';

  const name = nameInput.value.trim();
  const checked = Array.from(voteOptionsEl.querySelectorAll('input[type="checkbox"]:checked'));

  if (!name) {
    return showVoteError('Please enter your name.');
  }
  if (checked.length === 0) {
    return showVoteError('Please select at least one option.');
  }

  const displayName = anonToggle.checked ? 'Anonymous' : name;

  submitBtn.disabled = true;
  submitBtn.textContent = 'Submitting...';

  try {
    const payload = checked.map((cb) => ({
      poll_id: pollId,
      name: displayName,
      option_id: cb.dataset.optionId,
    }));

    const { error } = await supabase.from('responses').insert(payload);
    if (error) throw error;

    showToast('Thanks! Your availability was submitted.');
    await loadResponses();
    renderResults();

    // Reset form (keep name for convenience)
    voteOptionsEl.querySelectorAll('input[type="checkbox"]').forEach((cb) => (cb.checked = false));
  } catch (err) {
    console.error(err);
    showVoteError('Could not submit: ' + (err.message || 'unknown error'));
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = 'Submit my availability';
  }
});

function showVoteError(msg) {
  voteError.textContent = msg;
  voteError.style.display = 'block';
}

copyBtn.addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(shareUrlInput.value);
    showToast('Link copied to clipboard!');
  } catch {
    shareUrlInput.select();
    document.execCommand('copy');
    showToast('Link copied to clipboard!');
  }
});

exportBtn.addEventListener('click', () => {
  const rows = [['Option', 'Name']];
  options.forEach((opt) => {
    const optResponses = responses.filter((r) => r.option_id === opt.id);
    if (optResponses.length === 0) {
      rows.push([opt.label, '']);
    } else {
      optResponses.forEach((r) => rows.push([opt.label, r.name]));
    }
  });

  const csv = rows
    .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
    .join('\n');

  const blob = new Blob([csv], { type: 'text/csv' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `poll-${pollId}-results.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
});

init();
