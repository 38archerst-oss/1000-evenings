/**
 * Reads single files out of a large .zip without loading the whole archive into memory.
 * Only the zip's table of contents and the chosen file's bytes are read (File.slice), which matters
 * for Google Takeout downloads that can run to hundreds of MB on a phone.
 * Handles stored and deflated entries, and zip64 archives.
 */
export type ZipEntry = {name: string; method: number; compressedSize: number; size: number; localOffset: number};

const u16 = (v: DataView, o: number) => v.getUint16(o, true);
const u32 = (v: DataView, o: number) => v.getUint32(o, true);
const u64 = (v: DataView, o: number) => Number(v.getBigUint64(o, true));
const view = async (blob: Blob, start: number, end: number) => new DataView(await blob.slice(start, end).arrayBuffer());

export async function listZip(file: Blob): Promise<ZipEntry[]> {
  // The end-of-archive record sits in the last 22 bytes plus an optional comment of up to 64 KB.
  const tailStart = Math.max(0, file.size - 65_557);
  const tail = await view(file, tailStart, file.size);
  let eocd = -1;
  for (let i = tail.byteLength - 22; i >= 0; i--) if (u32(tail, i) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new Error('This file is not a zip archive.');
  let count = u16(tail, eocd + 10), cdSize = u32(tail, eocd + 12), cdOffset = u32(tail, eocd + 16);
  if (cdOffset === 0xffffffff || cdSize === 0xffffffff || count === 0xffff) {
    const loc = eocd - 20;
    if (loc < 0 || u32(tail, loc) !== 0x07064b50) throw new Error('This zip archive is damaged.');
    const z64 = u64(tail, loc + 8);
    const rec = await view(file, z64, z64 + 56);
    if (u32(rec, 0) !== 0x06064b50) throw new Error('This zip archive is damaged.');
    count = u64(rec, 32); cdSize = u64(rec, 40); cdOffset = u64(rec, 48);
  }
  const cd = await view(file, cdOffset, cdOffset + cdSize);
  const entries: ZipEntry[] = [];
  const dec = new TextDecoder();
  for (let p = 0, n = 0; n < count && p + 46 <= cd.byteLength; n++) {
    if (u32(cd, p) !== 0x02014b50) break;
    const method = u16(cd, p + 10);
    let compressedSize = u32(cd, p + 20), size = u32(cd, p + 24), localOffset = u32(cd, p + 42);
    const nameLen = u16(cd, p + 28), extraLen = u16(cd, p + 30), commentLen = u16(cd, p + 32);
    const name = dec.decode(new Uint8Array(cd.buffer, cd.byteOffset + p + 46, nameLen));
    // Zip64 sizes and offsets live in extra field 0x0001, in this order, only for fields set to 0xffffffff.
    for (let e = p + 46 + nameLen, end = e + extraLen; e + 4 <= end;) {
      const id = u16(cd, e), len = u16(cd, e + 2);
      if (id === 0x0001) {
        let q = e + 4;
        if (size === 0xffffffff) { size = u64(cd, q); q += 8; }
        if (compressedSize === 0xffffffff) { compressedSize = u64(cd, q); q += 8; }
        if (localOffset === 0xffffffff) { localOffset = u64(cd, q); }
      }
      e += 4 + len;
    }
    entries.push({name, method, compressedSize, size, localOffset});
    p += 46 + nameLen + extraLen + commentLen;
  }
  return entries;
}

export async function readZipEntry(file: Blob, entry: ZipEntry): Promise<Uint8Array> {
  const head = await view(file, entry.localOffset, entry.localOffset + 30);
  if (u32(head, 0) !== 0x04034b50) throw new Error('This zip archive is damaged.');
  const start = entry.localOffset + 30 + u16(head, 26) + u16(head, 28);
  const data = file.slice(start, start + entry.compressedSize);
  if (entry.method === 0) return new Uint8Array(await data.arrayBuffer());
  if (entry.method !== 8) throw new Error('This zip uses a compression type the app can’t read.');
  const stream = data.stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}
