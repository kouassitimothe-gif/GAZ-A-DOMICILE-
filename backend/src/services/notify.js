/** Point unique d'envoi. À brancher sur un fournisseur SMS / Firebase / WhatsApp. */
export function consoleNotifier() {
  return {
    smsConfigured: false,
    async send(phone, message) {
      if (process.env.NODE_ENV !== 'development')
        throw new Error('Aucun fournisseur SMS configuré (src/services/notify.js)');
      console.log(`[SMS simulé → ${phone}] ${message}`);
    },
  };
}

// No secret or message body is logged outside the development simulator.
export function createNotifier(env = process.env) {
  const { TWILIO_ACCOUNT_SID: account, TWILIO_AUTH_TOKEN: token, TWILIO_MESSAGING_SERVICE_SID: service } = env;
  if (![account, token, service].some(Boolean)) return consoleNotifier();
  if (![account, token, service].every(Boolean)) throw new Error('Configuration Twilio incomplète');
  if (!/^AC[0-9a-f]{32}$/i.test(account) || !/^MG[0-9a-f]{32}$/i.test(service))
    throw new Error('Identifiants Twilio invalides');
  return {
    smsConfigured: true,
    async send(phone, message) {
      if (!/^0\d{9}$/.test(phone)) throw new Error('Numéro SMS invalide');
      const response = await fetch('https://api.twilio.com/2010-04-01/Accounts/' + account + '/Messages.json', {
        method: 'POST',
        headers: {
          Authorization: 'Basic ' + Buffer.from(account + ':' + token).toString('base64'),
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: new URLSearchParams({ To: '+225' + phone, MessagingServiceSid: service, Body: message }),
        signal: AbortSignal.timeout(10_000),
      });
      if (!response.ok) throw new Error('Échec fournisseur SMS (HTTP ' + response.status + ')');
    },
  };
}

const ORDER_MESSAGES = {
  confirmee: 'a été confirmée',
  preparation: 'est en préparation',
  livreur_affecte: 'a un livreur affecté',
  en_livraison: 'est en cours de livraison',
  livree: 'a été livrée',
  annulee: 'a été annulée ou interrompue',
};

export async function notifyOrderStatus(db, notifier, orderId, status) {
  const message = ORDER_MESSAGES[status];
  if (!message || !notifier?.send) return;
  try {
    const { rows: [order] } = await db.query(
      'SELECT u.phone FROM orders o JOIN users u ON u.id=o.client_id WHERE o.id=$1', [orderId]);
    if (!order) return;
    notifier.send(order.phone, `GAZ À DOMICILE : votre commande #${orderId} ${message}.`)
      .catch((e) => console.error('Échec notification commande:', e.message));
  } catch (e) { console.error('Échec préparation notification:', e.message); }
}
