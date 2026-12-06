const functions = require('firebase-functions/v1');
const admin = require('firebase-admin');
const L = require('./logic.js'); // copia de js/logic.js
admin.initializeApp();

// Sirve el calendario de cada persona: /cal/<token>.ics
exports.cal = functions.region('europe-west1').https.onRequest(async (req, res) => {
  try {
    const token = (req.path.split('/').pop() || '').replace(/\.ics$/, '');
    if (!/^[a-z0-9]{20,}$/.test(token)) return res.status(404).send('No encontrado');
    const db = admin.firestore();
    const f = await db.doc('feeds/' + token).get();
    if (!f.exists) return res.status(404).send('No encontrado');
    const u = await db.doc('users/' + f.data().uid).get();
    const d = u.exists ? JSON.parse(u.data().data) : { items: [], set: {} };
    const items = (d.items || []).filter(i => !i.done);
    res.set('Content-Type', 'text/calendar; charset=utf-8');
    res.set('Cache-Control', 'private, max-age=300');
    res.send(L.ics(items, (d.set && d.set.tz) || 'Europe/Madrid'));
  } catch (e) { res.status(500).send('Error'); }
});
