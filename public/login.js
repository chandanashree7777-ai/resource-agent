const $ = id => document.getElementById(id);
$('f').onsubmit = async event => {
  event.preventDefault(); $('go').disabled = true; $('m').textContent = 'Checking…';
  try {
    const reply = await fetch('/api/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ user: $('u').value, password: $('p').value }) });
    const data = await reply.json();
    if (data.ok) return location.replace('/');
    $('m').textContent = data.error;
  } catch { $('m').textContent = 'Could not sign in. Check your internet and try again.'; }
  $('p').value = ''; $('go').disabled = false;
};
