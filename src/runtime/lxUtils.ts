import CryptoJS from 'crypto-js';
import pako from 'pako';

export type BufferEncodingName = 'utf8' | 'utf-8' | 'base64' | 'hex' | 'latin1' | 'binary';

export interface LxBuffer extends Uint8Array {
  toString(encoding?: BufferEncodingName): string;
}

function normalizeEncoding(encoding?: string): 'utf8' | 'base64' | 'hex' | 'latin1' {
  const enc = (encoding ?? 'utf8').toLowerCase().trim();
  if (enc === 'utf-8' || enc === 'utf8') return 'utf8';
  if (enc === 'base64') return 'base64';
  if (enc === 'hex') return 'hex';
  if (enc === 'latin1' || enc === 'binary') return 'latin1';
  return 'utf8';
}

function bytesToWordArray(bytes: Uint8Array): CryptoJS.lib.WordArray {
  const words: number[] = [];
  for (let i = 0; i < bytes.length; i += 4) {
    const w =
      ((bytes[i] ?? 0) << 24) |
      ((bytes[i + 1] ?? 0) << 16) |
      ((bytes[i + 2] ?? 0) << 8) |
      (bytes[i + 3] ?? 0);
    words.push(w);
  }
  return CryptoJS.lib.WordArray.create(words, bytes.length);
}

function wordArrayToBytes(wordArray: CryptoJS.lib.WordArray): Uint8Array {
  const { words, sigBytes } = wordArray;
  const result = new Uint8Array(sigBytes);
  for (let i = 0; i < sigBytes; i++) {
    result[i] = (words[i >>> 2] >>> (24 - (i % 4) * 8)) & 0xff;
  }
  return result;
}

function attachToString(bytes: Uint8Array): LxBuffer {
  const buf = bytes as LxBuffer;
  Object.defineProperty(buf, 'toString', {
    value: (encoding?: BufferEncodingName) => bufferToString(buf, encoding),
    enumerable: false,
    configurable: true,
  });
  return buf;
}

export function bufferFrom(
  data: string | Uint8Array | ArrayLike<number> | ArrayBuffer,
  encoding?: BufferEncodingName
): LxBuffer {
  if (data instanceof Uint8Array) {
    return attachToString(new Uint8Array(data));
  }
  if (data instanceof ArrayBuffer) {
    return attachToString(new Uint8Array(data));
  }
  if (typeof data !== 'string') {
    return attachToString(Uint8Array.from(data));
  }

  const enc = normalizeEncoding(encoding);
  if (enc === 'utf8') {
    return attachToString(new TextEncoder().encode(data));
  }
  if (enc === 'base64') {
    const clean = data.replace(/\s+/g, '');
    const binary = atob(clean);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return attachToString(bytes);
  }
  if (enc === 'hex') {
    const clean = data.replace(/\s+/g, '');
    const len = Math.floor(clean.length / 2);
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) {
      bytes[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
    }
    return attachToString(bytes);
  }
  // latin1 / binary
  const bytes = new Uint8Array(data.length);
  for (let i = 0; i < data.length; i++) {
    bytes[i] = data.charCodeAt(i) & 0xff;
  }
  return attachToString(bytes);
}

export function bufferToString(
  buf: Uint8Array | ArrayLike<number> | ArrayBuffer | string,
  format?: BufferEncodingName
): string {
  if (typeof buf === 'string') {
    if (!format || normalizeEncoding(format) === 'utf8') return buf;
    return bufferToString(bufferFrom(buf, 'utf8'), format);
  }
  const bytes =
    buf instanceof Uint8Array
      ? buf
      : buf instanceof ArrayBuffer
        ? new Uint8Array(buf)
        : Uint8Array.from(buf);

  const enc = normalizeEncoding(format);
  if (enc === 'utf8') {
    return new TextDecoder('utf-8', { fatal: false }).decode(bytes);
  }
  if (enc === 'hex') {
    let hex = '';
    for (let i = 0; i < bytes.length; i++) {
      hex += bytes[i].toString(16).padStart(2, '0');
    }
    return hex;
  }
  if (enc === 'base64') {
    let binary = '';
    const chunkSize = 0x8000;
    for (let i = 0; i < bytes.length; i += chunkSize) {
      const slice = bytes.subarray(i, i + chunkSize);
      binary += String.fromCharCode(...slice);
    }
    return btoa(binary);
  }
  // latin1
  let out = '';
  for (let i = 0; i < bytes.length; i++) {
    out += String.fromCharCode(bytes[i]);
  }
  return out;
}

function toBytes(input: string | Uint8Array | ArrayBuffer): Uint8Array {
  if (input instanceof Uint8Array) return input;
  if (input instanceof ArrayBuffer) return new Uint8Array(input);
  return new TextEncoder().encode(input);
}

export function md5(str: string | Uint8Array): string {
  const wordArr =
    typeof str === 'string' ? CryptoJS.enc.Utf8.parse(str) : bytesToWordArray(str);
  return CryptoJS.MD5(wordArr).toString(CryptoJS.enc.Hex);
}

export function randomBytes(size: number): LxBuffer {
  const len = Math.max(0, Math.floor(size));
  const bytes = new Uint8Array(len);
  if (typeof globalThis.crypto !== 'undefined' && globalThis.crypto.getRandomValues) {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < len; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  return attachToString(bytes);
}

/**
 * AES encryption compatible with LX Music v2.x `lx.utils.crypto.aesEncrypt`.
 * Supports `aes-128-ecb`, `aes-128-cbc`, `aes-192-*`, `aes-256-*` with PKCS7 padding.
 */
export function aesEncrypt(
  buffer: string | Uint8Array,
  mode: string,
  key: string | Uint8Array,
  iv?: string | Uint8Array
): LxBuffer {
  const normalizedMode = (mode || 'aes-128-cbc').toLowerCase().trim();
  const dataWA = bytesToWordArray(toBytes(buffer));
  const keyWA = bytesToWordArray(toBytes(key));
  const ivWA = iv ? bytesToWordArray(toBytes(iv)) : CryptoJS.lib.WordArray.create();

  const cipherMode = normalizedMode.endsWith('-ecb') ? CryptoJS.mode.ECB : CryptoJS.mode.CBC;
  const encrypted = CryptoJS.AES.encrypt(dataWA, keyWA, {
    iv: ivWA,
    mode: cipherMode,
    padding: CryptoJS.pad.Pkcs7,
  });

  return attachToString(wordArrayToBytes(encrypted.ciphertext));
}

export function aesDecrypt(
  buffer: string | Uint8Array,
  mode: string,
  key: string | Uint8Array,
  iv?: string | Uint8Array
): LxBuffer {
  const normalizedMode = (mode || 'aes-128-cbc').toLowerCase().trim();
  const cipherWA = bytesToWordArray(toBytes(buffer));
  const keyWA = bytesToWordArray(toBytes(key));
  const ivWA = iv ? bytesToWordArray(toBytes(iv)) : CryptoJS.lib.WordArray.create();

  const cipherMode = normalizedMode.endsWith('-ecb') ? CryptoJS.mode.ECB : CryptoJS.mode.CBC;
  const cipherParams = CryptoJS.lib.CipherParams.create({ ciphertext: cipherWA });
  const decrypted = CryptoJS.AES.decrypt(cipherParams, keyWA, {
    iv: ivWA,
    mode: cipherMode,
    padding: CryptoJS.pad.Pkcs7,
  });

  return attachToString(wordArrayToBytes(decrypted));
}

export async function zlibInflate(data: Uint8Array | ArrayBuffer | string): Promise<LxBuffer> {
  const bytes = toBytes(data);
  const inflated = pako.inflate(bytes);
  return attachToString(inflated);
}

export async function zlibDeflate(data: Uint8Array | ArrayBuffer | string): Promise<LxBuffer> {
  const bytes = toBytes(data);
  const deflated = pako.deflate(bytes);
  return attachToString(deflated);
}

export function createLxUtils() {
  return {
    buffer: {
      from: bufferFrom,
      bufToString: bufferToString,
    },
    crypto: {
      md5,
      randomBytes,
      aesEncrypt,
      aesDecrypt,
    },
    zlib: {
      inflate: zlibInflate,
      deflate: zlibDeflate,
    },
  };
}
