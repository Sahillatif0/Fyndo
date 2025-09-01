import AsyncStorage from '@react-native-async-storage/async-storage';
import NetInfo from '@react-native-community/netinfo';
import { AppState } from 'react-native';
import { doc, setDoc, updateDoc, deleteDoc } from 'firebase/firestore';
import { db } from '../config/firebase';

// Types for queued operations
export type OfflineOp =
  | { id: string; type: 'set'; collection: string; docId: string; data: any; merge?: boolean }
  | { id: string; type: 'update'; collection: string; docId: string; data: any }
  | { id: string; type: 'delete'; collection: string; docId: string };

const STORAGE_KEY = 'offline_queue_v1';
let queue: OfflineOp[] = [];
let processing = false;
let initialized = false;
let listeners: Array<(q: OfflineOp[]) => void> = [];

function notify() { listeners.forEach(l => l(queue)); }

export function subscribe(listener: (q: OfflineOp[]) => void) {
  listeners.push(listener); listener(queue); return () => { listeners = listeners.filter(l => l !== listener); };
}

export async function initOfflineQueue() {
  if (initialized) return; initialized = true;
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (raw) queue = JSON.parse(raw);
  } catch {}
  NetInfo.addEventListener(state => { if (state.isConnected && state.isInternetReachable) processQueue(); });
  AppState.addEventListener('change', st => { if (st === 'active') processQueue(); });
  processQueue();
}

async function persist() { try { await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(queue)); } catch {} }

export async function enqueue(op: OfflineOp) {
  queue.push(op); await persist(); notify(); processQueue();
}

export function getQueue() { return queue; }

async function processQueue() {
  if (processing) return; processing = true;
  try {
    const state = await NetInfo.fetch();
    if (!state.isConnected || !state.isInternetReachable) { processing = false; return; }
    const newQueue: OfflineOp[] = [];
    for (const op of queue) {
      try {
        if (op.type === 'set') {
          await setDoc(doc(db, op.collection, op.docId), op.data, { merge: op.merge });
        } else if (op.type === 'update') {
          await updateDoc(doc(db, op.collection, op.docId), op.data);
        } else if (op.type === 'delete') {
          await deleteDoc(doc(db, op.collection, op.docId));
        }
      } catch (e) {
        console.warn('[offlineQueue] op failed, keeping in queue', op.id, e);
        newQueue.push(op); // keep for retry
      }
    }
    if (newQueue.length !== queue.length) {
      queue = newQueue; await persist(); notify();
    }
  } finally { processing = false; }
}

// Helper wrappers for app code
import { v4 as uuidv4 } from 'uuid';

export async function queueSet(collection: string, docId: string, data: any, merge = true) {
  await enqueue({ id: uuidv4(), type: 'set', collection, docId, data, merge });
}
export async function queueUpdate(collection: string, docId: string, data: any) {
  await enqueue({ id: uuidv4(), type: 'update', collection, docId, data });
}
export async function queueDelete(collection: string, docId: string) {
  await enqueue({ id: uuidv4(), type: 'delete', collection, docId });
}
