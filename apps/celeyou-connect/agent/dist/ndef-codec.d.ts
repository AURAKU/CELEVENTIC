export declare function bytesToHex(bytes: Uint8Array): string;
export declare function hexToBytes(hex: string): Uint8Array;
export declare function encodeUriNdef(url: string): Uint8Array;
export declare function wrapType2Tlv(ndef: Uint8Array): Uint8Array;
export declare function extractPrimaryUriFromType2Memory(mem: Uint8Array): string | null;
export declare function decodePrimaryUriFromNdef(ndef: Uint8Array): string | null;
