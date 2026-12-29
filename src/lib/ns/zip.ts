import { crc32 } from "node:zlib";

/** Zip không nén (đủ cho vài file nhỏ, khỏi thêm thư viện) */
export function zip(files: [string, Buffer][]): Buffer {
  const out: Buffer[] = [], dir: Buffer[] = [];
  let at = 0;
  for (const [name, data] of files) {
    const n = Buffer.from(name), crc = crc32(data);
    const common = Buffer.alloc(26);
    common.writeUInt16LE(20, 0);
    common.writeUInt16LE(0x0800, 2); // tên file UTF-8
    common.writeUInt16LE(0x21, 8); // 1980-01-01: cùng nguồn thì cùng file zip
    common.writeUInt32LE(crc, 10);
    common.writeUInt32LE(data.length, 14);
    common.writeUInt32LE(data.length, 18);
    common.writeUInt16LE(n.length, 22);
    const tail = Buffer.alloc(14);
    tail.writeUInt32LE(at, 10);
    out.push(Buffer.from("PK\x03\x04"), common, n, data);
    dir.push(Buffer.from("PK\x01\x02\x14\x00"), common, tail, n);
    at += 30 + n.length + data.length;
  }
  const d = Buffer.concat(dir), end = Buffer.alloc(18);
  end.writeUInt16LE(files.length, 4);
  end.writeUInt16LE(files.length, 6);
  end.writeUInt32LE(d.length, 8);
  end.writeUInt32LE(at, 12);
  return Buffer.concat([...out, d, Buffer.from("PK\x05\x06"), end]);
}
