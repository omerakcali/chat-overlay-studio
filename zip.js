(function (global) {
  'use strict';

  var CRC_TABLE = (function () {
    var table = new Uint32Array(256);
    for (var i = 0; i < 256; i++) {
      var c = i;
      for (var k = 0; k < 8; k++) {
        c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
      }
      table[i] = c >>> 0;
    }
    return table;
  })();

  function crc32(bytes) {
    var crc = 0xFFFFFFFF;
    for (var i = 0; i < bytes.length; i++) {
      crc = CRC_TABLE[(crc ^ bytes[i]) & 0xFF] ^ (crc >>> 8);
    }
    return (crc ^ 0xFFFFFFFF) >>> 0;
  }

  function encodeUtf8(str) {
    if (typeof TextEncoder !== 'undefined') {
      return new TextEncoder().encode(str);
    }
    var out = [];
    for (var i = 0; i < str.length; i++) {
      var code = str.charCodeAt(i);
      if (code < 0x80) {
        out.push(code);
      } else if (code < 0x800) {
        out.push(0xC0 | (code >> 6), 0x80 | (code & 0x3F));
      } else {
        out.push(0xE0 | (code >> 12), 0x80 | ((code >> 6) & 0x3F), 0x80 | (code & 0x3F));
      }
    }
    return new Uint8Array(out);
  }

  function getDosDateTime(date) {
    var d = date || new Date();
    var year = Math.max(1980, d.getFullYear());
    var dosTime = ((d.getHours() & 0x1F) << 11) | ((d.getMinutes() & 0x3F) << 5) | ((d.getSeconds() >> 1) & 0x1F);
    var dosDate = (((year - 1980) & 0x7F) << 9) | (((d.getMonth() + 1) & 0x0F) << 5) | (d.getDate() & 0x1F);
    return { dosTime: dosTime, dosDate: dosDate };
  }

  function SimpleZip() {
    this.entries = [];
  }

  SimpleZip.prototype.addFile = function (filename, uint8Array) {
    var data = uint8Array instanceof Uint8Array ? uint8Array : new Uint8Array(uint8Array);
    var nameBytes = encodeUtf8(filename);
    var dt = getDosDateTime(new Date());
    this.entries.push({
      nameBytes: nameBytes,
      data: data,
      crc: crc32(data),
      dosTime: dt.dosTime,
      dosDate: dt.dosDate
    });
  };

  SimpleZip.prototype.buildUint8Array = function () {
    var localSize = 0;
    var centralSize = 0;
    for (var i = 0; i < this.entries.length; i++) {
      var e = this.entries[i];
      localSize += 30 + e.nameBytes.length + e.data.length;
      centralSize += 46 + e.nameBytes.length;
    }
    var totalSize = localSize + centralSize + 22;
    var out = new Uint8Array(totalSize);
    var view = new DataView(out.buffer);
    var offset = 0;
    var offsets = [];

    for (var j = 0; j < this.entries.length; j++) {
      var entry = this.entries[j];
      offsets.push(offset);

      view.setUint32(offset, 0x04034B50, true); // Local file header signature
      view.setUint16(offset + 4, 20, true); // Version needed to extract (2.0)
      view.setUint16(offset + 6, 0x0800, true); // UTF-8 filename flag
      view.setUint16(offset + 8, 0, true); // Compression method 0 (STORE)
      view.setUint16(offset + 10, entry.dosTime, true);
      view.setUint16(offset + 12, entry.dosDate, true);
      view.setUint32(offset + 14, entry.crc, true);
      view.setUint32(offset + 18, entry.data.length, true);
      view.setUint32(offset + 22, entry.data.length, true);
      view.setUint16(offset + 26, entry.nameBytes.length, true);
      view.setUint16(offset + 28, 0, true); // Extra field length
      offset += 30;

      out.set(entry.nameBytes, offset);
      offset += entry.nameBytes.length;

      out.set(entry.data, offset);
      offset += entry.data.length;
    }

    var centralStart = offset;
    for (var k = 0; k < this.entries.length; k++) {
      var ce = this.entries[k];
      view.setUint32(offset, 0x02014B50, true); // Central directory file header
      view.setUint16(offset + 4, 20, true); // Version made by
      view.setUint16(offset + 6, 20, true); // Version needed
      view.setUint16(offset + 8, 0x0800, true); // UTF-8 filename flag
      view.setUint16(offset + 10, 0, true); // Compression method 0 (STORE)
      view.setUint16(offset + 12, ce.dosTime, true);
      view.setUint16(offset + 14, ce.dosDate, true);
      view.setUint32(offset + 16, ce.crc, true);
      view.setUint32(offset + 20, ce.data.length, true);
      view.setUint32(offset + 24, ce.data.length, true);
      view.setUint16(offset + 28, ce.nameBytes.length, true);
      view.setUint16(offset + 30, 0, true); // Extra field length
      view.setUint16(offset + 32, 0, true); // File comment length
      view.setUint16(offset + 34, 0, true); // Disk number start
      view.setUint16(offset + 36, 0, true); // Internal file attributes
      view.setUint32(offset + 38, 0, true); // External file attributes
      view.setUint32(offset + 42, offsets[k], true); // Relative offset of local header
      offset += 46;

      out.set(ce.nameBytes, offset);
      offset += ce.nameBytes.length;
    }

    // End of central directory record
    view.setUint32(offset, 0x06054B50, true);
    view.setUint16(offset + 4, 0, true);
    view.setUint16(offset + 6, 0, true);
    view.setUint16(offset + 8, this.entries.length, true);
    view.setUint16(offset + 10, this.entries.length, true);
    view.setUint32(offset + 12, centralSize, true);
    view.setUint32(offset + 16, centralStart, true);
    view.setUint16(offset + 20, 0, true);

    return out;
  };

  SimpleZip.prototype.buildBlob = function () {
    return new Blob([this.buildUint8Array()], { type: 'application/zip' });
  };

  global.SimpleZip = SimpleZip;
})(typeof window !== 'undefined' ? window : globalThis);
