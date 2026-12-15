const $ = (selector) => document.querySelector(selector);
const form = $('form');
const dialog = $('dialog');
const statuses = ['Backlog', 'In progress', 'Done'];
const search = $('input[type=search]');
const filter = $('#filter');
let issues = [];
let editing;
$('time').textContent = new Date().toLocaleDateString('en-GB', {
  weekday: 'long',
  month: 'long',
  day: 'numeric',
});

function node(tag, text, className = '') {
  const element = document.createElement(tag);
  element.textContent = text;
  element.className = className;
  return element;
}

function edit(issue) {
  editing = issue.id;
  form.reset();
  for (const key of ['title', 'notes', 'priority', 'status']) {
    if (issue[key]) form.elements.namedItem(key).value = issue[key];
  }
  $('#heading').textContent = editing ? 'Edit issue' : 'New issue';
  $('#delete').hidden = !editing;
  $('dialog p').textContent = '';
  dialog.showModal();
}

function render() {
  const done = issues.filter((i) => i.status === 'Done').length;
  $('#progress span').textContent = done + ' of ' + issues.length + ' done';
  $('progress').max = issues.length || 1;
  $('progress').value = done;
  const query = search.value.toLowerCase().trim();
  const matches = issues.filter(
    (i) =>
      (!filter.value || i.priority === filter.value) &&
      [i.title, i.notes, '#' + i.id].some((value) => value.toLowerCase().includes(query)),
  );
  $('#board').replaceChildren();
  for (const status of statuses) {
    const group = matches.filter((i) => i.status === status);
    const column = node('section', '');
    const heading = node('h2', status);
    heading.append(node('span', group.length));
    column.append(heading);
    for (const issue of group) {
      const card = node('button', '', 'card');
      const meta = node('div', '#' + issue.id, 'row');
      meta.append(node('small', issue.priority, issue.priority));
      card.append(meta, node('strong', issue.title));
      if (issue.notes) card.append(node('span', issue.notes));
      card.onclick = () => edit(issue);
      column.append(card);
    }
    const add = node('button', '＋ Add issue', 'add');
    add.onclick = () => edit({ status });
    column.append(add);
    $('#board').append(column);
  }
}

async function request(path, options) {
  const response = await fetch('/api/issues' + path, options);
  const result = await response.json();
  if (!response.ok) throw new Error(result.error);
  return result;
}

async function refresh() {
  try {
    issues = await request('');
    $('main p').textContent = '';
    render();
  } catch {
    $('main p').textContent = 'Could not load the board. Refresh to try again.';
  }
}

async function save(method) {
  const buttons = form.querySelectorAll('button');
  buttons.forEach((b) => (b.disabled = true));
  try {
    await request(editing ? '/' + editing : '', {
      method,
      headers: { 'Content-Type': 'application/json' },
      body:
        method === 'DELETE' ? undefined : JSON.stringify(Object.fromEntries(new FormData(form))),
    });
    dialog.close();
    search.value = filter.value = '';
    await refresh();
  } catch (error) {
    $('dialog p').textContent = error.message;
  } finally {
    buttons.forEach((b) => (b.disabled = false));
  }
}

$('#new').onclick = () => edit({});
$('#cancel').onclick = () => dialog.close();
$('#delete').onclick = () => {
  if (confirm('Permanently delete this issue?')) save('DELETE');
};
form.onsubmit = (event) => {
  event.preventDefault();
  save(editing ? 'PUT' : 'POST');
};
search.oninput = filter.onchange = render;
await refresh();
