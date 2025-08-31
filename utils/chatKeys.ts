import AsyncStorage from '@react-native-async-storage/async-storage';
import { generateKeyPair, KeyPair } from './crypto';
import { db } from '../config/firebase';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { User } from 'firebase/auth';

const STORAGE_KEY = 'fyndo_chat_keypair_v1';

export async function getOrCreateKeyPair(user: User): Promise<KeyPair> {
  const existing = await AsyncStorage.getItem(STORAGE_KEY);
  if (existing) {
    const parsed: KeyPair = JSON.parse(existing);
    // ensure public key stored in user profile doc
    await ensurePublicKey(user.uid, parsed.publicKey);
    return parsed;
  }
  const kp = generateKeyPair();
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(kp));
  await ensurePublicKey(user.uid, kp.publicKey);
  return kp;
}

async function ensurePublicKey(uid: string, publicKey: string) {
  try {
    const ref = doc(db, 'users', uid);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, { chatPublicKey: publicKey, updatedAt: new Date() }, { merge: true });
    } else if (snap.data()?.chatPublicKey !== publicKey) {
      await setDoc(ref, { chatPublicKey: publicKey, updatedAt: new Date() }, { merge: true });
    }
  } catch (e) {
    console.warn('ensurePublicKey failed', e);
  }
}

export async function fetchUserPublicKey(uid: string): Promise<string | null> {
  try {
    const ref = doc(db, 'users', uid);
    const snap = await getDoc(ref);
    if (snap.exists()) return snap.data()?.chatPublicKey || null;
  } catch (e) {
    console.warn('fetchUserPublicKey failed', e);
  }
  return null;
}
