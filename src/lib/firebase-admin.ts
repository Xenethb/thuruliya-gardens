import { cert, getApps, initializeApp } from 'firebase-admin/app';
import { getFirestore, Firestore } from 'firebase-admin/firestore';

function normalizePrivateKey(raw: string): string {
    let key = raw.trim();
    // Strip accidental surrounding quotes
    if ((key.startsWith('"') && key.endsWith('"')) || (key.startsWith("'") && key.endsWith("'"))) {
        key = key.slice(1, -1);
    }
    // Allow a base64-encoded key too
    if (!key.includes('BEGIN PRIVATE KEY')) {
        key = Buffer.from(key, 'base64').toString('utf8');
    }
    // Turn literal "\n" into real newlines
    return key.replace(/\\n/g, '\n');
}

let cached: Firestore | null = null;

export function getAdminDb(): Firestore {
    if (cached) return cached;

    const projectId = process.env.FIREBASE_ADMIN_PROJECT_ID;
    const clientEmail = process.env.FIREBASE_ADMIN_CLIENT_EMAIL;
    const rawKey = process.env.FIREBASE_ADMIN_PRIVATE_KEY;

    if (!projectId) throw new Error('FIREBASE_ADMIN_PROJECT_ID is not set');
    if (!clientEmail) throw new Error('FIREBASE_ADMIN_CLIENT_EMAIL is not set');
    if (!rawKey) throw new Error('FIREBASE_ADMIN_PRIVATE_KEY is not set');

    const app =
        getApps()[0] ??
        initializeApp({
            credential: cert({ projectId, clientEmail, privateKey: normalizePrivateKey(rawKey) }),
        });

    cached = getFirestore(app);
    return cached;
}