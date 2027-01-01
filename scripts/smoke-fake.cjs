// Respuestas falsas de las claves que prueban smoke-dev.sh y smoke-prod.sh (smoke-lib.sh), para que
// los tests de los dos scripts usen el mismo servidor de mentira.
const VAPID_PUBLIC_KEY = 'BPublicaDeLaFuncion123';

const json = (res, status, body) => {
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(body));
};

/**
 * Answers like production when every key works. `state.failedChecks` makes the first N Geoapify
 * checks fail (a bad key, or a bad place when N is 1), and `state.places` records which ones were
 * asked for. Returns true when the request was one of the key checks.
 */
function handleKeyRoutes({ route, url, req, raw, res }, state) {
  if (route === 'business-map' && url.searchParams.has('check')) {
    const index = url.searchParams.get('check');
    state.places.push(index);
    if (state.failedChecks > 0) {
      state.failedChecks -= 1;
      json(res, 502, { error: 'map_unavailable' });
    } else {
      res.writeHead(200, { 'Content-Type': 'image/png', 'X-Smoke-Place': `Plaza ${index}` });
      res.end(Buffer.from([0x89, 0x50, 0x4e, 0x47]));
    }
    return true;
  }
  if (route === 'send-push' && req.method === 'POST') {
    const body = raw ? JSON.parse(raw) : {};
    json(res, 200, body.check === 'vapid' ? { vapid_public_key: VAPID_PUBLIC_KEY } : { sent: 0 });
    return true;
  }
  if (route === 'delete-account' && raw.includes('"check":"resend"')) {
    json(res, 200, { resend_key: 'valid' });
    return true;
  }
  return false;
}

module.exports = { VAPID_PUBLIC_KEY, json, handleKeyRoutes };
