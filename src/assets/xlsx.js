/* Tạo file Excel .xlsx ngay trên trình duyệt, không cần thư viện ngoài.
 * taoXlsx([{ ten: 'Tên trang tính', cot: ['Tiêu đề', …], rong: [18, …], dong: [[giá trị, …], …] }]) → Uint8Array
 * Giá trị số ghi thành ô số, còn lại ghi thành chữ. Dòng tiêu đề in đậm, nền nhạt, cố định khi cuộn. */
(function (goc) {
  'use strict';
  var bang = (function () {
    var t = [], c, n, k;
    for (n = 0; n < 256; n++) { c = n; for (k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; }
    return t;
  })();
  function crc32(b) { var c = 0xFFFFFFFF; for (var i = 0; i < b.length; i++) c = bang[(c ^ b[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
  var utf8 = function (s) { return new TextEncoder().encode(s); };

  // gói zip không nén (đủ cho Excel, LibreOffice, Google Sheets, Numbers)
  function zip(tep) {
    var phan = [], muc = [], viTri = 0;
    function u16(v) { return [v & 255, (v >>> 8) & 255]; }
    function u32(v) { return [v & 255, (v >>> 8) & 255, (v >>> 16) & 255, (v >>> 24) & 255]; }
    tep.forEach(function (f) {
      var ten = utf8(f.ten), du = utf8(f.noiDung), crc = crc32(du);
      var dau = [].concat(u32(0x04034b50), u16(20), u16(0x0800), u16(0), u16(0), u16(0x21), u32(crc), u32(du.length), u32(du.length), u16(ten.length), u16(0));
      phan.push(new Uint8Array(dau), ten, du);
      muc.push({ ten: ten, crc: crc, co: du.length, viTri: viTri });
      viTri += dau.length + ten.length + du.length;
    });
    var batDau = viTri, coMucLuc = 0;
    muc.forEach(function (m) {
      var d = [].concat(u32(0x02014b50), u16(20), u16(20), u16(0x0800), u16(0), u16(0), u16(0x21), u32(m.crc), u32(m.co), u32(m.co),
        u16(m.ten.length), u16(0), u16(0), u16(0), u16(0), u32(0), u32(m.viTri));
      phan.push(new Uint8Array(d), m.ten); coMucLuc += d.length + m.ten.length;
    });
    phan.push(new Uint8Array([].concat(u32(0x06054b50), u16(0), u16(0), u16(muc.length), u16(muc.length), u32(coMucLuc), u32(batDau), u16(0))));
    var tong = phan.reduce(function (s, p) { return s + p.length; }, 0), ra = new Uint8Array(tong), o = 0;
    phan.forEach(function (p) { ra.set(p, o); o += p.length; });
    return ra;
  }

  function xml(s) {
    return String(s).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function tenCot(i) { var s = ''; i++; while (i) { var m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; }
  function o(gt, r, c, kieu) {
    var ref = tenCot(c) + r, st = kieu ? ' s="' + kieu + '"' : '';
    if (gt === null || gt === undefined || gt === '') return '';
    if (typeof gt === 'number' && isFinite(gt)) return '<c r="' + ref + '"' + st + '><v>' + gt + '</v></c>';
    return '<c r="' + ref + '"' + st + ' t="inlineStr"><is><t xml:space="preserve">' + xml(gt) + '</t></is></c>';
  }
  function trang(t) {
    var cols = t.cot.map(function (_, i) { return '<col min="' + (i + 1) + '" max="' + (i + 1) + '" width="' + ((t.rong && t.rong[i]) || 16) + '" customWidth="1"/>'; }).join('');
    var dong = '<row r="1">' + t.cot.map(function (h, i) { return o(h, 1, i, 1); }).join('') + '</row>';
    t.dong.forEach(function (d, j) { dong += '<row r="' + (j + 2) + '">' + d.map(function (v, i) { return o(v, j + 2, i, 2); }).join('') + '</row>'; });
    return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
      '<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>' +
      '<cols>' + cols + '</cols><sheetData>' + dong + '</sheetData>' +
      (t.cot.length ? '<autoFilter ref="A1:' + tenCot(t.cot.length - 1) + (t.dong.length + 1) + '"/>' : '') + '</worksheet>';
  }
  function taoXlsx(dsTrang) {
    var ten = dsTrang.map(function (t, i) { return xml(String(t.ten || ('Trang ' + (i + 1))).replace(/[\\\/?*\[\]:]/g, ' ').slice(0, 31)); });
    var tep = [
      { ten: '[Content_Types].xml', noiDung: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
        '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>' +
        '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
        '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' +
        dsTrang.map(function (_, i) { return '<Override PartName="/xl/worksheets/sheet' + (i + 1) + '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>'; }).join('') + '</Types>' },
      { ten: '_rels/.rels', noiDung: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>' },
      { ten: 'xl/workbook.xml', noiDung: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>' +
        ten.map(function (t, i) { return '<sheet name="' + t + '" sheetId="' + (i + 1) + '" r:id="rId' + (i + 1) + '"/>'; }).join('') + '</sheets>' +
        '<definedNames>' + dsTrang.map(function (t, i) { return t.cot.length ? '<definedName name="_xlnm._FilterDatabase" localSheetId="' + i + '" hidden="1">\'' + ten[i] + '\'!$A$1:$' + tenCot(t.cot.length - 1) + '$' + (t.dong.length + 1) + '</definedName>' : ''; }).join('') + '</definedNames></workbook>' },
      { ten: 'xl/_rels/workbook.xml.rels', noiDung: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        dsTrang.map(function (_, i) { return '<Relationship Id="rId' + (i + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet' + (i + 1) + '.xml"/>'; }).join('') +
        '<Relationship Id="rId' + (dsTrang.length + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>' },
      { ten: 'xl/styles.xml', noiDung: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
        '<fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts>' +
        '<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFF4EAD8"/><bgColor indexed="64"/></patternFill></fill></fills>' +
        '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>' +
        '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
        '<cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>' +
        '<xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/>' +
        '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf></cellXfs>' +
        '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>' }
    ];
    dsTrang.forEach(function (t, i) { tep.push({ ten: 'xl/worksheets/sheet' + (i + 1) + '.xml', noiDung: trang(t) }); });
    return zip(tep);
  }
  goc.taoXlsx = taoXlsx;
  if (typeof module !== 'undefined') module.exports = taoXlsx;
})(typeof window !== 'undefined' ? window : globalThis);
