import { createHmac, timingSafeEqual } from 'node:crypto';
import { HttpError, fail } from '../../http.js';

const WAVE_API = 'https://api.wave.com/v1/checkout/sessions';

export function createWaveGateway({ apiKey, webhookSecret, publicWebUrl, fetchImpl = fetch }) {
  const base = publicWebUrl.replace(/\/$/, '');
  return {
    supports: (method) => method === 'wave',

    async createCheckout({ orderId, amount }) {
      const response = await fetchImpl(WAVE_API, {
        method: 'POST',
        headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amount: String(amount), currency: 'XOF', client_reference: `order-${orderId}`,
          success_url: `${base}/?payment=success&order=${orderId}`,
          error_url: `${base}/?payment=error&order=${orderId}`,
        }),
        signal: AbortSignal.timeout(10_000),
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok || !body.id || !body.wave_launch_url)
        throw new HttpError(502, 'Impossible de démarrer le paiement Wave. Réessaie dans un instant.');
      return { reference: body.id, checkout_url: body.wave_launch_url };
    },

    async verifyWebhook(req) {
      const header = String(req.headers['wave-signature'] ?? '');
      const parts = header.split(',').map((x) => x.trim());
      const timestamp = parts.find((x) => x.startsWith('t='))?.slice(2);
      const signatures = parts.filter((x) => x.startsWith('v1=')).map((x) => x.slice(3));
      const seconds = Number(timestamp);
      if (!Number.isInteger(seconds) || Math.abs(Date.now() / 1000 - seconds) > 300 || !signatures.length)
        fail(401, 'Signature Wave invalide ou expirée');
      const expected = createHmac('sha256', webhookSecret).update(`${timestamp}${req.rawBody ?? ''}`).digest();
      const valid = signatures.some((s) => {
        if (!/^[a-f\d]{64}$/i.test(s)) return false;
        const candidate = Buffer.from(s, 'hex');
        return candidate.length === expected.length && timingSafeEqual(candidate, expected);
      });
      if (!valid) fail(401, 'Signature Wave invalide');

      const event = req.body;
      const checkout = event?.data;
      const orderMatch = /^order-(\d+)$/.exec(checkout?.client_reference ?? '');
      if (!orderMatch || !checkout?.id || checkout.currency !== 'XOF') fail(400, 'Événement Wave invalide');
      const amount = Number(checkout.amount);
      if (!Number.isSafeInteger(amount)) fail(400, 'Montant Wave invalide');
      if (event.type === 'checkout.session.completed' && checkout.payment_status === 'succeeded')
        return { order_id: Number(orderMatch[1]), reference: checkout.id, amount, status: 'success', method: 'wave' };
      if (event.type === 'checkout.session.payment_failed')
        return { order_id: Number(orderMatch[1]), reference: checkout.id, amount, status: 'failed', method: 'wave' };
      fail(400, 'Type d’événement Wave non pris en charge');
    },
  };
}
