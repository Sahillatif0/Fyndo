// Ensure crypto.getRandomValues is available for libraries like tweetnacl
import 'react-native-get-random-values';

// Optional: guard if running in environments without crypto
if (typeof global !== 'undefined' && typeof (global as any).crypto === 'undefined') {
  // eslint-disable-next-line @typescript-eslint/ban-ts-comment
  // @ts-ignore
  (global as any).crypto = {};
}
