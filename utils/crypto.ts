// Ensure secure random source is available before importing tweetnacl
import 'react-native-get-random-values';

// Fallback (non-cryptographic) getRandomValues if the shim failed (should not happen in production)
(() => {
  const g: any = (typeof globalThis !== 'undefined' ? globalThis : (typeof global !== 'undefined' ? global : (typeof window !== 'undefined' ? window : {})));
  if (!g.crypto) g.crypto = {};
  if (typeof g.crypto.getRandomValues !== 'function') {
    console.warn('[crypto] Secure getRandomValues missing – using insecure fallback.');
    g.crypto.getRandomValues = (arr: Uint8Array) => {
      for (let i = 0; i < arr.length; i++) arr[i] = Math.floor(Math.random() * 256);
      return arr;
    };
  }
})();

import nacl from 'tweetnacl';

// Minimal base64 + utf8 helpers to avoid dependency/type issues on RN
const b64encode = (bytes: Uint8Array) => {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  // eslint-disable-next-line @typescript-eslint/ban-ts-comment
  // @ts-ignore
  return typeof btoa !== 'undefined' ? btoa(binary) : Buffer.from(binary, 'binary').toString('base64');
};
const b64decode = (b64: string) => {
  // eslint-disable-next-line @typescript-eslint/ban-ts-comment
  // @ts-ignore
  const binary = typeof atob !== 'undefined' ? atob(b64) : Buffer.from(b64, 'base64').toString('binary');
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
};
const utf8encode = (str: string) => new TextEncoder().encode(str);
const utf8decode = (bytes: Uint8Array) => new TextDecoder().decode(bytes);

// Deterministic shared secret derivation using precomputed X25519 key pairs per user.
// In real production we'd store user public keys in Firestore user profile and keep private keys in secure storage.

export interface KeyPair {
  publicKey: string; // base64
  secretKey: string; // base64 (keep local)
}

export function generateKeyPair(): KeyPair {
  const kp = nacl.box.keyPair();
  return { publicKey: b64encode(kp.publicKey), secretKey: b64encode(kp.secretKey) };
}

export function deriveSharedSecret(theirPublicKeyB64: string, mySecretKeyB64: string): Uint8Array {
  const theirPub = b64decode(theirPublicKeyB64);
  const mySec = b64decode(mySecretKeyB64);
  // tweetnacl.box.keyPair().secretKey is 32 bytes. If a 64-byte key (seed+pub) were ever stored, take first 32 bytes.
  const sec = mySec.length === 32 ? mySec : mySec.subarray(0, 32);
  const shared = nacl.scalarMult(sec, theirPub);
  return shared;
}

// Symmetric encryption using secretbox with key derived (hash) from shared secret
export function encryptMessage(plaintext: string, sharedSecret: Uint8Array): { nonce: string; ciphertext: string } {
  const nonce = nacl.randomBytes(24);
  const key = nacl.hash(sharedSecret).subarray(0, 32);
  const msgUint = utf8encode(plaintext);
  const box = nacl.secretbox(msgUint, nonce, key);
  return { nonce: b64encode(nonce), ciphertext: b64encode(box) };
}

export function decryptMessage(nonceB64: string, ciphertextB64: string, sharedSecret: Uint8Array): string | null {
  try {
    const nonce = b64decode(nonceB64);
    const ct = b64decode(ciphertextB64);
    const key = nacl.hash(sharedSecret).subarray(0, 32);
    const msg = nacl.secretbox.open(ct, nonce, key);
    if (!msg) return null;
    return utf8decode(msg);
  } catch {
    return null;
  }
}

// Deterministic chat room id for two user UIDs (sorted join)
export function chatRoomId(a: string, b: string) {
  return [a, b].sort().join('__');
}
