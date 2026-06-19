// Engangsskript: bytter plassholderbilder i data/catalog.json til ekte
// Unsplash-klesbilder. Kjør: node scripts/set-images.mjs
import { readFileSync, writeFileSync } from 'node:fs';

const ID = (id) => `https://images.unsplash.com/photo-${id}?w=600&h=750&fit=crop&q=80`;

// Plagg-id -> Unsplash foto-id, gruppert per kategori.
const map = {
  // kåpe
  'coat-designer': '1539533113208-f6df8cc8b543',
  'coat-mid': '1669575903350-9a349b411810',
  'coat-budget': '1647699926980-b7d360761521',
  'coat-budget2': '1608635680046-aebf91c1a9c8',
  // trenchcoat
  'trench-designer': '1676716105765-e19fe6a01851',
  'trench-mid': '1592327877233-90b9bfd92e48',
  'trench-budget': '1633821879282-0c4e91f96232',
  // sneakers
  'sneaker-designer': '1600269452121-4f2416e55c28',
  'sneaker-mid': '1512374382149-233c42b6a83b',
  'sneaker-budget': '1626379616459-b2ce1d9decbc',
  'sneaker-budget2': '1597350584914-55bb62285896',
  // denimjakke
  'denim-designer': '1611312449408-fcece27cdbb7',
  'denim-mid': '1537465978529-d23b17165b3b',
  'denim-budget': '1543076447-215ad9ba6923',
  // kjole
  'dress-designer': '1496747611176-843222e1e57c',
  'dress-mid': '1542295669297-4d352b042bca',
  'dress-budget': '1511130558090-00af810c21b1',
  // strikkegenser
  'knit-designer': '1631541909061-71e349d1f203',
  'knit-mid': '1601379327928-bedfaf9da2d0',
  'knit-budget': '1615310748170-29d7088865ad',
  // støvletter
  'boots-designer': '1605733160314-4fc7dac4bb16',
  'boots-mid': '1610398752800-146f269dfcc8',
  'boots-budget': '1605732440685-d0654d81aa30',
  // topp
  'tee-designer': '1618786177957-29d9b6b26d8a',
  'tee-mid': '1591224615614-e300d72e37c5',
  'tee-budget': '1589810635657-232948472d98',
  // skinnjakke
  'leather-designer': '1551028719-00167b16eac5',
  'leather-mid': '1521223890158-f9f7c3d5d504',
  'leather-budget': '1623854156816-4c4fc355ffc7',
  // blazer
  'blazer-designer': '1617137984095-74e4e5e3613f',
  'blazer-mid': '1617127365659-c47fa864d8bc',
  'blazer-budget': '1618886614638-80e3c103d31a',
  // skjorte
  'shirt-designer': '1581655353564-df123a1eb820',
  'shirt-mid': '1521572163474-6864f9cf17ab',
  'shirt-budget': '1622445275463-afa2ab738c34',
  // jeans
  'jeans-designer': '1598554747436-c9293d6a588f',
  'jeans-mid': '1604176354204-9268737828e4',
  'jeans-budget': '1637069585336-827b298fe84a',
  'jeans-budget2': '1714729382668-7bc3bb261662',
  // hettegenser
  'hoodie-designer': '1556821840-3a63f95609a7',
  'hoodie-mid': '1620799140188-3b2a02fd9a77',
  'hoodie-budget': '1564557287817-3785e38ec1f5',
  // dunjakke
  'puffer-designer': '1706765779494-2705542ebe74',
  'puffer-mid': '1548624313-0396c75e4b1a',
  'puffer-budget': '1557418669-db3f781a58c0',
  // skjørt
  'skirt-designer': '1533659828870-95ee305cee3e',
  'skirt-mid': '1778590328057-5cb7f6af0d2d',
  'skirt-budget': '1762343041454-8f1fdd459811',
  // bukse
  'chinos-designer': '1632282005753-29f80ed13c93',
  'chinos-mid': '1759825413442-060ed08812ab',
  'chinos-budget': '1766056278792-d5b15656b7e8',
  // loafers
  'loafer-designer': '1616406432452-07bc5938759d',
  'loafer-mid': '1662541089338-c7d53b88be70',
  'loafer-budget': '1631978278971-9afda1670882',
  // høyhælte
  'heels-designer': '1535043934128-cf0b28d52f95',
  'heels-mid': '1543163521-1bf539c55dd2',
  'heels-budget': '1573100925118-870b8efc799d',
  // sandaler
  'sandal-designer': '1603487742131-4160ec999306',
  'sandal-mid': '1618615098938-84fc29796e76',
  'sandal-budget': '1562273138-f46be4ebdf33',
  // cardigan
  'cardigan-designer': '1610288311735-39b7facbd095',
  'cardigan-mid': '1581497396202-5645e76a3a8e',
  'cardigan-budget': '1579206464424-7e43a81cadc1',
  // joggebukse
  'sweatpants-designer': '1650461970708-7bf32499516d',
  'sweatpants-mid': '1588117305388-c2631a279f82',
  'sweatpants-budget': '1590330297626-d7aff25a0431',
  // solbriller
  'sunglasses-designer': '1511499767150-a48a237f0083',
  'sunglasses-mid': '1572635196237-14b3f281503f',
  'sunglasses-budget': '1577803645773-f96470509666',
  // veske
  'bag-designer': '1605733513597-a8f8341084e6',
  'bag-mid': '1705909237050-7a7625b47fac',
  'bag-budget': '1548036328-c9fa89d128fa',
};

const path = new URL('../data/catalog.json', import.meta.url);
const catalog = JSON.parse(readFileSync(path, 'utf8'));

let changed = 0;
const missing = [];
for (const p of catalog) {
  if (map[p.id]) {
    p.imageUrl = ID(map[p.id]);
    changed++;
  } else {
    missing.push(p.id);
  }
}

writeFileSync(path, JSON.stringify(catalog, null, 2) + '\n');
console.log(`Oppdaterte ${changed}/${catalog.length} bilder.`);
if (missing.length) console.log('Mangler mapping for:', missing.join(', '));
