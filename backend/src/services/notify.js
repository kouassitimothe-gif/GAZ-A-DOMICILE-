/** Point unique d'envoi. À brancher sur un fournisseur SMS / Firebase / WhatsApp. */
export function consoleNotifier() {
  return {
    async send(phone, message) {
      if (process.env.NODE_ENV !== 'development')
        throw new Error('Aucun fournisseur SMS configuré (src/services/notify.js)');
      console.log(`[SMS simulé → ${phone}] ${message}`);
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
