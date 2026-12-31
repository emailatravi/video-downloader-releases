// The page after the extension is removed: sends the reason picked, only when Send is pressed.
;(() => {
  const form = document.getElementById('why')
  const send = form.querySelector('button')
  const status = document.getElementById('why-status')
  const asked = new URLSearchParams(location.search)
  // Only what the extension puts there: a version, and one of its browsers.
  const version = /^\d+\.\d+\.\d+$/.exec(asked.get('v') ?? '')?.[0]
  const browser = ['chrome', 'edge', 'firefox'].find((b) => b === asked.get('b'))
  form.addEventListener('change', () => (send.disabled = false))
  form.addEventListener('submit', async (e) => {
    e.preventDefault()
    const reason = new FormData(form).get('reason')
    if (!reason) return
    send.disabled = true
    status.textContent = ''
    // The project key is public by design: it ships inside every copy of the extension.
    const properties = { product: 'extension', reason, ...(version ? { ext_version: version } : {}), ...(browser ? { browser } : {}), distinct_id: crypto.randomUUID(), $process_person_profile: false, $geoip_disable: true }
    const sent = await fetch('https://eu.i.posthog.com/batch/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      body: JSON.stringify({ api_key: 'phc_tFKm6JekMPuG3xxwK7QMjrWL2KxsQkZjksCbTqELmSD6', batch: [{ event: 'uninstall_reason', properties, timestamp: new Date().toISOString() }] })
    }).then((r) => r.ok, () => false)
    if (sent) form.querySelector('fieldset').hidden = send.hidden = true
    else send.disabled = false
    status.textContent = sent ? 'Thank you. Your answer was sent.' : "Couldn't send it. Check your connection and try again."
  })
})()
