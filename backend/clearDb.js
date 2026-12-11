import mongoose from 'mongoose';
import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';

dotenv.config();

const DB_FILE = path.resolve('db.json');
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/leetcode_tracker';

async function clearAll() {
  console.log('=== DATABASE CLEANUP START ===');

  // 1. Clear Local JSON Database
  try {
    const emptyDb = { users: [], problems: [], syncjobs: [] };
    fs.writeFileSync(DB_FILE, JSON.stringify(emptyDb, null, 2));
    console.log('✔ Local JSON database (db.json) has been cleared.');
  } catch (err) {
    console.error('❌ Failed to clear local JSON database:', err.message);
  }

  // 2. Connect to MongoDB and clear collections if active
  try {
    console.log('Connecting to MongoDB at:', MONGODB_URI);
    // Set low timeout so it fails fast if offline
    await mongoose.connect(MONGODB_URI, {
      serverSelectionTimeoutMS: 2000
    });
    console.log('✔ Connected to MongoDB.');

    const collections = mongoose.connection.collections;
    for (const key in collections) {
      await collections[key].deleteMany({});
      console.log(`✔ Cleared collection: ${key}`);
    }
    console.log('✔ MongoDB collections cleared successfully.');
  } catch (err) {
    console.log('ℹ MongoDB is offline or could not be reached. Skipping MongoDB database cleanup.');
  } finally {
    await mongoose.disconnect();
  }

  console.log('=== DATABASE CLEANUP COMPLETE ===');
}

clearAll();
