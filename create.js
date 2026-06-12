import { SUPABASE_URL, SUPABASE_ANON_KEY } from './supabase-config.js';
import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const optionsList = document.getElementById('options-list');
const addDatetimeBtn = document.getElementById('add-datetime');
const addTextBtn = document.getElementById('add-text');
const createBtn = document.getElementById('create-btn');
const errorEl = document.getElementById('error');
const toast = document.getElementById('toast');

let optionCount = 0;

function showToast(msg) {
  toast.textContent = msg;
  toast.classList.add('show');
  setTimeout(() => toast.classList.remove('show'), 2500);
}

function addOptionRow(type) {
  optionCount++;
  const row = document.createElement('div');
  row.className = 'option-row';
  row.dataset.type = type;

  let input;
  if (type === 'datetime') {
    input = document.createElement('input');
    input.type = 'datetime-local';
  } else {
    input = document.createElement('input');
    input.type = 'text';
    input.placeholder = 'e.g. Wednesday morning, flexible';
  }
  input.className = 'option-input';

  const removeBtn = document.createElement('button');
  removeBtn.type = 'button';
  removeBtn.className = 'icon-btn';
  removeBtn.innerHTML = '&times;';
  removeBtn.title = 'Remove';
  removeBtn.addEventListener('click', () => row.remove());

  row.appendChild(input);
  row.appendChild(removeBtn);
  optionsList.appendChild(row);
  input.focus();
}

addDatetimeBtn.addEventListener('click', () => addOptionRow('datetime'));
addTextBtn.addEventListener('click', () => addOptionRow('text'));

// Start with two datetime rows by default
addOptionRow('datetime');
addOptionRow('datetime');

function formatDatetimeLabel(value) {
  if (!value) return '';
  const d = new Date(value);
  if (isNaN(d.getTime())) return value;
  return d.toLocaleString(undefined, {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

createBtn.addEventListener('click', async () => {
  errorEl.style.display = 'none';

  const title = document.getElementById('title').value.trim();
  const rows = Array.from(optionsList.querySelectorAll('.option-row'));

  if (!title) {
    return showError('Please enter a poll title.');
  }

  const labels = [];
  for (const row of rows) {
    const input = row.querySelector('.option-input');
    const val = input.value.trim();
    if (!val) continue;
    if (row.dataset.type === 'datetime') {
      labels.push(formatDatetimeLabel(val));
    } else {
      labels.push(val);
    }
  }

  if (labels.length < 1) {
    return showError('Please add at least one date/time option.');
  }

  createBtn.disabled = true;
  createBtn.textContent = 'Creating...';

  try {
    // 1. Create poll
    const { data: poll, error: pollError } = await supabase
      .from('polls')
      .insert({ title })
      .select()
      .single();

    if (pollError) throw pollError;

    // 2. Create options
    const optionsPayload = labels.map((label, idx) => ({
      poll_id: poll.id,
      label,
      sort_order: idx,
    }));

    const { error: optionsError } = await supabase
      .from('options')
      .insert(optionsPayload);

    if (optionsError) throw optionsError;

    // 3. Redirect to the poll page
    window.location.href = `poll.html?id=${poll.id}`;
  } catch (err) {
    console.error(err);
    showError('Something went wrong: ' + (err.message || 'unknown error'));
    createBtn.disabled = false;
    createBtn.textContent = 'Create poll';
  }
});

function showError(msg) {
  errorEl.textContent = msg;
  errorEl.style.display = 'block';
}
