const encoder = new TextEncoder();

export function createSourceArchive(fileName: string, source: string): Blob {
  const name = encoder.encode(fileName);
  const content = encoder.encode(source);
  const checksum = crc32(content);
  const local = new Uint8Array(30 + name.length + content.length);
  const localView = new DataView(local.buffer);
  localView.setUint32(0, 0x04034b50, true);
  localView.setUint16(4, 20, true);
  localView.setUint16(6, 0x0800, true);
  localView.setUint16(8, 0, true);
  localView.setUint16(10, 0, true);
  localView.setUint16(12, 0x21, true);
  localView.setUint32(14, checksum, true);
  localView.setUint32(18, content.length, true);
  localView.setUint32(22, content.length, true);
  localView.setUint16(26, name.length, true);
  localView.setUint16(28, 0, true);
  local.set(name, 30);
  local.set(content, 30 + name.length);

  const directory = new Uint8Array(46 + name.length);
  const directoryView = new DataView(directory.buffer);
  directoryView.setUint32(0, 0x02014b50, true);
  directoryView.setUint16(4, 20, true);
  directoryView.setUint16(6, 20, true);
  directoryView.setUint16(8, 0x0800, true);
  directoryView.setUint16(10, 0, true);
  directoryView.setUint16(12, 0, true);
  directoryView.setUint16(14, 0x21, true);
  directoryView.setUint32(16, checksum, true);
  directoryView.setUint32(20, content.length, true);
  directoryView.setUint32(24, content.length, true);
  directoryView.setUint16(28, name.length, true);
  directoryView.setUint16(30, 0, true);
  directoryView.setUint16(32, 0, true);
  directoryView.setUint16(34, 0, true);
  directoryView.setUint16(36, 0, true);
  directoryView.setUint32(38, 0, true);
  directoryView.setUint32(42, 0, true);
  directory.set(name, 46);

  const end = new Uint8Array(22);
  const endView = new DataView(end.buffer);
  endView.setUint32(0, 0x06054b50, true);
  endView.setUint16(4, 0, true);
  endView.setUint16(6, 0, true);
  endView.setUint16(8, 1, true);
  endView.setUint16(10, 1, true);
  endView.setUint32(12, directory.length, true);
  endView.setUint32(16, local.length, true);
  endView.setUint16(20, 0, true);
  return new Blob([local, directory, end], { type: 'application/zip' });
}

function crc32(data: Uint8Array): number {
  let crc = 0xffffffff;
  for (const byte of data) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
  }
  return (crc ^ 0xffffffff) >>> 0;
}
