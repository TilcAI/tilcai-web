import qrcode from "qrcode-generator";

export interface QrMatrix {
  size: number;
  dark: (row: number, col: number) => boolean;
}

export function qrMatrix(payload: string): QrMatrix {
  const qr = qrcode(0, "H");
  qr.addData(payload, /^[0-9A-Z $%*+\-./:]+$/.test(payload) ? "Alphanumeric" : "Byte");
  qr.make();
  return { size: qr.getModuleCount(), dark: (r, c) => qr.isDark(r, c) };
}
