/**
 * Copies the HomeSync data from the local MongoDB (Community, localhost:27017/homesync) into the
 * database in MONGO_URI (MongoDB Atlas). Every collection, document and index is copied as is,
 * with the same ids, so logins, links between tasks and responsibilities, and payments keep working.
 *
 *   node src/scripts/copyToAtlas.js               refuses if the Atlas database already has data
 *   node src/scripts/copyToAtlas.js --overwrite   replaces the Atlas collections with the local ones
 *
 * The local database is only read, never changed. SOURCE_URI overrides where the data comes from.
 */
require('dotenv').config();
const { MongoClient } = require('mongodb');

const SOURCE = process.env.SOURCE_URI || 'mongodb://localhost:27017/homesync';
const TARGET = process.env.MONGO_URI;
const overwrite = process.argv.includes('--overwrite');
const hide = (uri) => uri.replace(/(\/\/[^:/@]+:)[^@]*@/, '$1****@');

async function main() {
  if (!TARGET || /localhost|127\.0\.0\.1/.test(TARGET)) throw new Error('MONGO_URI in .env must point at Atlas');
  const src = await MongoClient.connect(SOURCE);
  const dst = await MongoClient.connect(TARGET, { serverSelectionTimeoutMS: 20000 });
  try {
    const from = src.db();
    const to = dst.db();
    console.log(`From ${hide(SOURCE)}\nTo   ${hide(TARGET)} (database "${to.databaseName}")\n`);

    const cols = (await from.listCollections({}, { nameOnly: true }).toArray()).map((c) => c.name).filter((n) => !n.startsWith('system.'));
    const existing = new Set((await to.listCollections({}, { nameOnly: true }).toArray()).map((c) => c.name));
    const busy = [];
    for (const name of cols) if (existing.has(name) && (await to.collection(name).estimatedDocumentCount()) > 0) busy.push(name);
    if (busy.length && !overwrite) {
      throw new Error(`Atlas already has data in: ${busy.join(', ')}. Run again with --overwrite to replace it.`);
    }

    for (const name of cols) {
      if (existing.has(name)) await to.collection(name).drop();
      const docs = await from.collection(name).find().toArray();
      await to.createCollection(name);
      if (docs.length) await to.collection(name).insertMany(docs, { ordered: true });
      const indexes = (await from.collection(name).indexes()).filter((i) => i.name !== '_id_');
      if (indexes.length) {
        await to.collection(name).createIndexes(indexes.map(({ v, ns, ...spec }) => spec));
      }
      const copied = await to.collection(name).countDocuments();
      const ok = copied === docs.length ? 'ok' : `MISMATCH (expected ${docs.length})`;
      console.log(`${name.padEnd(18)} ${String(copied).padStart(5)} documents, ${indexes.length} indexes  ${ok}`);
    }
    console.log('\nDone. Restart the backend (npm run dev) to use Atlas.');
  } finally {
    await src.close();
    await dst.close();
  }
}

main().catch((err) => {
  console.error(`Copy failed: ${err.message}`);
  if (/whitelist|IP|ENOTFOUND|timed out|Server selection|SSL alert number 80|tlsv1 alert/i.test(err.message)) {
    console.error('Atlas → Security → Network Access → Add IP Address → "Add current IP address", then try again.');
  }
  process.exit(1);
});
