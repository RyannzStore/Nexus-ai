import fs from "fs";
import zlib from "zlib";
function makePng(size, path) {
  const w = size, h = size;
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (w * 4 + 1)] = 0;
    for (let x = 0; x < w; x++) {
      const i = y * (w * 4 + 1) + 1 + x * 4;
      // background hitam, lingkaran ungu tengah
      const dx = x - w/2, dy = y - h/2;
      const dist = Math.sqrt(dx*dx + dy*dy);
      if (dist < w*0.42) { raw[i]=124; raw[i+1]=58; raw[i+2]=237; raw[i+3]=255; }
      else { raw[i]=0; raw[i+1]=0; raw[i+2]=0; raw[i+3]=255; }
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4);
  ihdr[8]=8; ihdr[9]=6; ihdr[10]=0; ihdr[11]=0; ihdr[12]=0;
  function chunk(type, data) {
    const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
    const crcData = Buffer.concat([Buffer.from(type), data]);
    let crc = 0xffffffff;
    for (const b of crcData) { crc ^= b; for(let k=0;k<8;k++) crc = crc & 1 ? 0xedb88320 ^ (crc>>>1) : crc>>>1; }
    crc ^= 0xffffffff;
    const crcBuf = Buffer.alloc(4); crcBuf.writeUInt32BE(crc>>>0);
    return Buffer.concat([len, Buffer.from(type), data, crcBuf]);
  }
  const sig = Buffer.from([137,80,78,71,13,10,26,10]);
  const png = Buffer.concat([sig, chunk("IHDR", ihdr), chunk("IDAT", zlib.deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]);
  fs.writeFileSync(path, png);
  console.log(path + " OK");
}
makePng(192, "public/icon-192.png");
makePng(512, "public/icon-512.png");
