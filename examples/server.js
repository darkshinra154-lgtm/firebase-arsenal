import { createFirebase } from 'firebase-arsenal';

// Server-side only: never put a service-account private key in a browser or APK.
const firebase = await createFirebase({
  projectId: process.env.FIREBASE_PROJECT_ID,
  serviceAccountPath: process.env.GOOGLE_APPLICATION_CREDENTIALS,
  databaseURL: process.env.FIREBASE_DATABASE_URL,
  storageBucket: process.env.FIREBASE_STORAGE_BUCKET
});

await firebase.initializeAdmin();

const db = firebase.firestore();
const result = await db.collection('health-check').add({
  status: 'ok',
  createdAt: new Date()
});

console.log('Created Firestore document:', result.id);
