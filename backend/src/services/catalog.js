// Catalogue de référence. Ne jamais réinitialiser les stocks ou les prix existants.
export const normalizeBrand = (value) => String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const aliases = { shell: 'shell gaz', 'shell gas': 'shell gaz', oryx: 'oryx gaz', ola: 'ola energy', totalenergies: 'total', 'total energies': 'total', 'petro ci': 'petroci', simam: 'simam gaz', saphyr: 'saphyr gaz', kama: 'kama gaz' };
const key = (brand, weight) => {
  const n = normalizeBrand(brand);
  return (aliases[n] ?? n) + ':' + weight;
};
const REFERENCE = [
 ['Shell Gaz','Gaz Shell Gaz 6 kg',6,2500,'Bouteille bleu nuit. Petit format pratique.'],
 ['Pétro Ivoire','Gaz Pétro Ivoire 6 kg',6,2500,'Bouteille bleu violacé. Petit format pratique.'],
 ['Oryx Gaz','Gaz Oryx Gaz 6 kg',6,2500,'Bouteille bleu clair. Petit format pratique.'],
 ['Ola Energy','Gaz Ola Energy 6 kg',6,2500,'Bouteille rouge bordeaux. Petit format pratique.'],
 ['Total','Gaz Total 6 kg',6,2500,'Bouteille orange. Petit format pratique.'],
 ['Corlay','Gaz Corlay 6 kg',6,2500,'Bouteille verte. Petit format pratique.'],
 ['Petroci','Gaz Petroci 6 kg',6,2500,'Bouteille grise (ancienne référence). Petit format pratique.'],
 ['SIMAM Gaz','Gaz SIMAM 6 kg',6,2500,'Bouteille jaune. Petit format pratique.'],
 ['Saphyr Gaz','Gaz Saphyr Gaz 6 kg',6,2500,'Bouteille bleue et blanche. Petit format pratique.'],
 ['Kama Gaz','Gaz Kama Gaz 6 kg',6,2500,'Bouteille blanche. Petit format pratique.'],
 ['Shell Gaz','Gaz Shell Gaz 12 kg',12,5500,'Bouteille bleu nuit. Format familial et professionnel.'],
 ['Pétro Ivoire','Gaz Pétro Ivoire 12 kg',12,5500,'Bouteille bleu violacé. Format familial et professionnel.'],
 ['Oryx Gaz','Gaz Oryx Gaz 12 kg',12,5500,'Bouteille bleu clair. Format familial et professionnel.'],
 ['Ola Energy','Gaz Ola Energy 12 kg',12,5500,'Bouteille rouge bordeaux. Format familial et professionnel.'],
 ['Total','Gaz Total 12 kg',12,5500,'Bouteille orange. Format familial et professionnel.'],
 ['Corlay','Gaz Corlay 12 kg',12,5500,'Bouteille verte. Format familial et professionnel.'],
 ['Petroci','Gaz Petroci 12 kg',12,5500,'Bouteille grise (ancienne référence). Format familial et professionnel.'],
 ['SIMAM Gaz','Gaz SIMAM 12 kg',12,5500,'Bouteille jaune. Format familial et professionnel.'],
 ['Saphyr Gaz','Gaz Saphyr Gaz 12 kg',12,5500,'Bouteille bleue et blanche. Format familial et professionnel.'],
 ['Kama Gaz','Gaz Kama Gaz 12 kg',12,5500,'Bouteille blanche. Format familial et professionnel.']

];

export async function syncCatalog(c) {
  // Serialise avec les écritures sur products (y compris les ajouts manuels).
  await c.query('LOCK TABLE products IN SHARE ROW EXCLUSIVE MODE');
  const { rows: existing } = await c.query('SELECT id, brand, weight_kg, active FROM products ORDER BY id');
  const groups = new Map();
  for (const p of existing) {
    const k = key(p.brand, p.weight_kg);
    groups.set(k, [...(groups.get(k) ?? []), p]);
  }
  const summary = { added: 0, preserved: 0, duplicates: 0, deactivated: 0 };
  for (const [brand, name, weight, price, description] of REFERENCE) {
    const matches = groups.get(key(brand, weight)) ?? [];
    if (matches.length) {
      summary.preserved++;
      summary.duplicates += Math.max(0, matches.length - 1);
      continue;
    }
    const { rows: [p] } = await c.query(
      'INSERT INTO products (brand,name,weight_kg,price,description) VALUES ($1,$2,$3,$4,$5) RETURNING id',
      [brand,name,weight,price,description]);
    await c.query('INSERT INTO stock (product_id) VALUES ($1) ON CONFLICT (product_id) DO NOTHING', [p.id]);
    summary.added++;
  }
  // BAAO : désactivation seulement, aucun effacement des références historiques.
  for (const p of existing) {
    if (p.active && normalizeBrand(p.brand) === 'baao energy') {
      await c.query('UPDATE products SET active=FALSE WHERE id=$1', [p.id]);
      summary.deactivated++;
    }
  }
  return summary;
}
