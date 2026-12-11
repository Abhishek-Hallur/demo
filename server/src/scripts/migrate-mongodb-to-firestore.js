import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { getFirebaseFirestore } from '../services/firebase-admin.js';
import { uniqueReservationId } from '../services/firestore-model.js';

const COLLECTION_MAP = [
  ['users', 'users'],
  ['buses', 'buses'],
  ['routes', 'routes'],
  ['students', 'students'],
  ['trips', 'trips'],
  ['incidents', 'incidents'],
  ['notifications', 'notifications'],
  ['refreshtokens', 'refreshTokens'],
  ['systemsettings', 'systemSettings']
];

const UNIQUE_FIELDS = {
  users: ['email', 'firebaseUid'],
  buses: ['busNumber', 'plateNumber'],
  routes: ['code'],
  students: ['studentCode'],
  refreshTokens: ['tokenHash'],
  systemSettings: ['key']
};

function toFirestore(value) {
  if (value == null) return value;
  if (value._bsontype === 'ObjectId') return value.toString();
  if (value instanceof Date) return value;
  if (Array.isArray(value)) return value.map(toFirestore);
  if (typeof value === 'object') {
    return Object.fromEntries(Object.entries(value)
      .filter(([key, child]) => child !== undefined && key !== '__v' && !['resetTokenHash', 'resetTokenExpiresAt'].includes(key))
      .map(([key, child]) => [key, toFirestore(child)]));
  }
  return value;
}

async function migrate() {
  if (!env.MONGO_URI) throw new Error('Set MONGO_URI in server/.env to read the current database.');
  await mongoose.connect(env.MONGO_URI);
  const firestore = getFirebaseFirestore();
  const sourceCollections = await Promise.all(COLLECTION_MAP.map(async ([sourceName, targetName]) => ({
    sourceName,
    targetName,
    documents: await mongoose.connection.collection(sourceName).find({}).toArray(),
    targetSnapshot: await firestore.collection(targetName).get()
  })));
  const uniqueSnapshot = await firestore.collection('_saferoadUniqueKeys').get();
  if (uniqueSnapshot.size) throw new Error('Firestore unique-key records already exist. Migration stopped before writing.');

  for (const { targetName, targetSnapshot, documents } of sourceCollections) {
    if (targetSnapshot.size) {
      throw new Error(`Firestore collection "${targetName}" already has data. Migration stopped before writing.`);
    }
    for (const document of documents) {
      if (!document._id) throw new Error(`A document in "${targetName}" has no MongoDB ID.`);
      if (Buffer.byteLength(JSON.stringify(toFirestore(document))) > 900_000) {
        throw new Error(`A document in "${targetName}" is too large to copy safely.`);
      }
    }
  }

  for (const { targetName, documents } of sourceCollections) {
    for (let index = 0; index < documents.length; index += 100) {
      const batch = firestore.batch();
      for (const document of documents.slice(index, index + 100)) {
        const data = toFirestore(document);
        batch.create(firestore.collection(targetName).doc(String(data._id)), data);
        for (const field of UNIQUE_FIELDS[targetName] || []) {
          const value = data[field];
          if (value == null || value === '') continue;
          const reservationRef = firestore.collection('_saferoadUniqueKeys').doc(uniqueReservationId(targetName, field, value));
          batch.create(reservationRef, { collection: targetName, field, value, recordId: String(data._id) });
        }
      }
      await batch.commit();
    }
    process.stdout.write(`${targetName}: copied ${documents.length} records\n`);
  }
  process.stdout.write('Copy finished. MongoDB was not changed. Review the counts before switching the app.\n');
}

migrate()
  .catch((error) => {
    process.stderr.write(`Firestore migration stopped: ${error.message}\n`);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect().catch(() => {});
  });
