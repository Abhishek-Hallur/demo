import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { createFirestoreModel } from '../services/firestore-model.js';

export function registerModel(name, schema, collectionName, relations = {}) {
  const mongooseModel = mongoose.models[name] || mongoose.model(name, schema);
  return env.DATABASE_PROVIDER === 'firestore' && !env.isTest
    ? createFirestoreModel(mongooseModel, collectionName, relations)
    : mongooseModel;
}
