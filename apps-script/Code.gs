/**
 * Thiệp cưới online — máy chủ miễn phí (Google Apps Script + Google Sheets + Google Drive).
 * Cài một lần cho cả cửa hàng (xem HUONG-DAN.md, mục 4).
 *
 *  - Xác nhận tham dự, sổ lưu bút của khách mời.
 *  - Khách tự tạo thiệp online ở trang /tao-thiep/: nội dung thiệp lưu trong trang tính "QuanLy",
 *    ảnh và nhạc lưu trong thư mục Google Drive "Thiep cuoi online/<mã thiệp>" (chế độ ai có link đều xem được).
 *
 * Trang tính được tạo tự động:
 *   QuanLy : id | khoa | ten_thiep | ngay_tao | du_lieu | ngay_sua
 *            (khoa = mã sửa thiệp, cũng là mã xem danh sách xác nhận; du_lieu = nội dung thiệp dạng JSON)
 *   RSVP   : thoi_gian | id | ten | sdt | tham_du | so_nguoi | ben | loi_nhan | khach_link
 *   LuuBut : thoi_gian | id | ten | loi_chuc | hien  (đặt cột "hien" = FALSE để ẩn lời chúc khỏi thiệp)
 *
 * Tạo thiệp cho khách: mở Google Sheet → menu "Thiệp cưới" → "Tạo thiệp cho khách".
 * Hoặc khách tự tạo ở trang /tao-thiep/ bằng MÃ CỬA HÀNG: đặt mã qua menu "Thiệp cưới" → "Đặt mã cửa hàng".
 * Mã cửa hàng lưu trong Script Properties (không nằm trong mã nguồn công khai).
 */

// ĐỊA CHỈ TRANG WEB CỦA BẠN (không có dấu / ở cuối) — dùng để tạo link gửi khách
var DIA_CHI_WEB = 'https://dangthanh2021.github.io/DangThanh2026';

var TAB = { QL: 'QuanLy', RSVP: 'RSVP', LB: 'LuuBut' };
var COT = {
  QuanLy: ['id', 'khoa', 'ten_thiep', 'ngay_tao', 'du_lieu', 'ngay_sua'],
  RSVP: ['thoi_gian', 'id', 'ten', 'sdt', 'tham_du', 'so_nguoi', 'ben', 'loi_nhan', 'khach_link'],
  LuuBut: ['thoi_gian', 'id', 'ten', 'loi_chuc', 'hien']
};
var C_DU_LIEU = 5, C_NGAY_SUA = 6;            // cột E, F của QuanLy (đánh số từ 1)
var TOI_DA_DU_LIEU = 45000;                    // một ô Google Sheets chứa tối đa 50.000 ký tự
var THU_MUC_GOC = 'Thiep cuoi online';
var KIEU_FILE = { 'image/jpeg': 4.5e6, 'image/png': 4.5e6, 'image/webp': 4.5e6, 'audio/mpeg': 14e6, 'audio/mp4': 14e6, 'audio/x-m4a': 14e6 };

/* ---------- cài đặt, menu ---------- */
function caiDat() { // chạy tay 1 lần (và chạy lại sau mỗi lần cập nhật mã) để tạo trang tính và cấp quyền Drive
  Object.keys(COT).forEach(function (t) {
    var sh = trang(t), dau = sh.getRange(1, 1, 1, COT[t].length);
    dau.setValues([COT[t]]);
  });
  thuMucGoc();
}

function onOpen() {
  SpreadsheetApp.getUi().createMenu('Thiệp cưới')
    .addItem('Tạo thiệp cho khách', 'taoThiepChoKhach')
    .addItem('Lấy lại link của thiệp đang chọn', 'layLinkDongDangChon')
    .addSeparator()
    .addItem('Đặt mã cửa hàng (để khách tự tạo thiệp)', 'datMaCuaHang')
    .addToUi();
}

function taoThiepChoKhach() {
  var ui = SpreadsheetApp.getUi();
  var r1 = ui.prompt('Tạo thiệp cho khách', 'Tên chú rể trên thiệp (ví dụ: Minh Khang)', ui.ButtonSet.OK_CANCEL);
  if (r1.getSelectedButton() !== ui.Button.OK) return;
  var r2 = ui.prompt('Tạo thiệp cho khách', 'Tên cô dâu trên thiệp (ví dụ: Ngọc Hân)', ui.ButtonSet.OK_CANCEL);
  if (r2.getSelectedButton() !== ui.Button.OK) return;
  var chuRe = cat(r1.getResponseText(), 40), coDau = cat(r2.getResponseText(), 40);
  if (!chuRe || !coDau) { ui.alert('Cần nhập đủ tên chú rể và cô dâu.'); return; }
  var t = taoThiep(chuRe, coDau, 'song-hy');
  hienLink(t.id, t.khoa);
}

function taoThiep(chuRe, coDau, mau) {
  var ds = dsThiep(), id;
  do { id = khongDau(chuRe + ' ' + coDau).slice(0, 40) + '-' + Math.floor(1000 + Math.random() * 9000); } while (ds.hasOwnProperty(id));
  var khoa = maNgauNhien(10);
  var duLieu = { id: id, mau: /^[a-z-]{2,20}$/.test(mau || '') ? mau : 'song-hy', chuRe: { ten: chuRe }, coDau: { ten: coDau },
    suKien: [{ ten: 'Tiệc cưới', thoiGian: '', diaDiem: '', diaChi: '', chinh: true }], rsvp: { bat: true }, luuBut: { bat: true } };
  trang(TAB.QL).appendRow([id, khoa, chongCongThuc(chuRe + ' & ' + coDau), new Date(), JSON.stringify(duLieu), new Date()]);
  return { id: id, khoa: khoa };
}

function datMaCuaHang() {
  var ui = SpreadsheetApp.getUi();
  var r = ui.prompt('Đặt mã cửa hàng', 'Khách nhập đúng mã này ở trang /tao-thiep/ mới tạo được thiệp mới (4–30 ký tự).\n' +
    'Nên dùng mã dài, khó đoán và đổi định kỳ. Để trống rồi bấm OK để tắt việc khách tự tạo thiệp.', ui.ButtonSet.OK_CANCEL);
  if (r.getSelectedButton() !== ui.Button.OK) return;
  var ma = String(r.getResponseText() || '').trim(), pr = PropertiesService.getScriptProperties();
  if (!ma) { pr.deleteProperty('MA_CUA_HANG'); ui.alert('Đã tắt việc khách tự tạo thiệp.'); return; }
  if (ma.length < 4 || ma.length > 30) { ui.alert('Mã phải dài từ 4 đến 30 ký tự.'); return; }
  pr.setProperty('MA_CUA_HANG', ma);
  ui.alert('Đã đặt mã cửa hàng. Khách tạo thiệp tại ' + DIA_CHI_WEB + '/tao-thiep/');
}

/* khách tự tạo thiệp bằng mã cửa hàng — có giới hạn chống dò mã */
function khachTaoThiep(d) {
  var bo = CacheService.getScriptCache(), sai = parseInt(bo.get('sai-ma') || '0', 10);
  if (sai >= 10) return { ok: false, loi: 'Nhập sai mã quá nhiều lần. Vui lòng thử lại sau 30 phút.' };
  var ma = PropertiesService.getScriptProperties().getProperty('MA_CUA_HANG');
  if (!ma) return { ok: false, loi: 'Cửa hàng chưa mở việc tự tạo thiệp. Vui lòng liên hệ cửa hàng.' };
  if (String(d.maCuaHang || '').trim() !== ma) {
    bo.put('sai-ma', String(sai + 1), 1800);
    Utilities.sleep(800);
    return { ok: false, loi: 'Mã cửa hàng không đúng.' };
  }
  var soTao = parseInt(bo.get('so-tao') || '0', 10);
  if (soTao >= 30) return { ok: false, loi: 'Đã tạo quá nhiều thiệp trong giờ này. Vui lòng thử lại sau.' };
  var chuRe = cat(d.chuRe, 40), coDau = cat(d.coDau, 40);
  if (!chuRe || !coDau) return { ok: false, loi: 'Cần nhập tên chú rể và cô dâu.' };
  var lock = LockService.getScriptLock(); lock.waitLock(10000);
  try { var t = taoThiep(chuRe, coDau, cat(d.mau, 20)); } finally { lock.releaseLock(); }
  bo.put('so-tao', String(soTao + 1), 3600);
  return { ok: true, id: t.id, khoa: t.khoa };
}

function layLinkDongDangChon() {
  var sh = SpreadsheetApp.getActiveSheet();
  if (sh.getName() !== TAB.QL) { SpreadsheetApp.getUi().alert('Hãy chọn một dòng trong trang tính QuanLy.'); return; }
  var dong = sh.getActiveRange().getRow();
  if (dong < 2) { SpreadsheetApp.getUi().alert('Hãy chọn một dòng thiệp (từ dòng 2).'); return; }
  var v = sh.getRange(dong, 1, 1, 2).getValues()[0];
  hienLink(String(v[0]), String(v[1]));
}

function hienLink(id, khoa) {
  var tao = DIA_CHI_WEB + '/tao-thiep/?id=' + encodeURIComponent(id) + '&khoa=' + encodeURIComponent(khoa);
  var xem = DIA_CHI_WEB + '/t/?id=' + encodeURIComponent(id);
  var ql = DIA_CHI_WEB + '/quan-ly/?id=' + encodeURIComponent(id) + '&khoa=' + encodeURIComponent(khoa);
  var tinNhan = 'Link tạo và sửa thiệp của anh chị (giữ riêng, không gửi cho khách mời):\n' + tao +
    '\n\nLink thiệp để gửi khách mời:\n' + xem + '\n\nTrang quản lý (tạo link mời theo tên, xem danh sách xác nhận):\n' + ql;
  var html = HtmlService.createHtmlOutput('<div style="font:14px sans-serif"><p>Mã thiệp: <b>' + id + '</b></p>' +
    '<p>Sao chép tin nhắn dưới đây gửi cho khách qua Zalo:</p><textarea style="width:100%;height:220px" onclick="this.select()">' +
    tinNhan.replace(/&/g, '&amp;').replace(/</g, '&lt;') + '</textarea></div>').setWidth(520).setHeight(330);
  SpreadsheetApp.getUi().showModalDialog(html, 'Link thiệp cho khách');
}

/* ---------- tiện ích ---------- */
function trang(ten) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName(ten);
  if (!sh) { sh = ss.insertSheet(ten); sh.appendRow(COT[ten]); sh.setFrozenRows(1); }
  return sh;
}
function traVe(obj) { return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON); }
function cat(s, n) { s = String(s == null ? '' : s).trim(); return s.length > n ? s.slice(0, n) : s; }
function chongCongThuc(s) { return /^[=+\-@]/.test(s) ? "'" + s : s; } // tránh chèn công thức vào Sheets
function khongDau(s) {
  return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[đĐ]/g, 'd').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'thiep';
}
function maNgauNhien(n) {
  var k = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789', s = '';
  var b = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, Utilities.getUuid() + Math.random());
  for (var i = 0; i < n; i++) s += k.charAt((b[i] + 256) % k.length);
  return s;
}
function dsThiep() {
  var v = trang(TAB.QL).getDataRange().getValues(), m = {};
  for (var i = 1; i < v.length; i++) if (v[i][0]) m[String(v[i][0]).trim()] = String(v[i][1]);
  return m;
}
function timDong(id) {
  var v = trang(TAB.QL).getRange(1, 1, trang(TAB.QL).getLastRow(), 2).getValues();
  for (var i = 1; i < v.length; i++) if (String(v[i][0]).trim() === id) return { dong: i + 1, khoa: String(v[i][1]) };
  return null;
}
function dungKhoa(id, khoa) { var d = timDong(id); return d && khoa && d.khoa === String(khoa) ? d : null; }
function thuMucGoc() {
  var it = DriveApp.getFoldersByName(THU_MUC_GOC);
  return it.hasNext() ? it.next() : DriveApp.createFolder(THU_MUC_GOC);
}
function thuMucThiep(id) {
  var goc = thuMucGoc(), it = goc.getFoldersByName(id);
  return it.hasNext() ? it.next() : goc.createFolder(id);
}

/* ---------- nhận dữ liệu ---------- */
function doPost(e) {
  try {
    var d = JSON.parse(e.postData.contents);
    var id = cat(d.id, 60);
    if (d.loai === 'taoThiep') return traVe(khachTaoThiep(d));
    if (d.loai === 'luuThiep' || d.loai === 'taiFile') return traVe(xuLyThiep(d, id));
    if (!dsThiep().hasOwnProperty(id)) return traVe({ ok: false, loi: 'Thiệp không tồn tại.' });
    var lock = LockService.getScriptLock(); lock.waitLock(10000);
    try {
      var bay = new Date();
      if (d.loai === 'rsvp') {
        var ten = cat(d.ten, 80); if (!ten) return traVe({ ok: false, loi: 'Thiếu họ tên.' });
        trang(TAB.RSVP).appendRow([bay, id, chongCongThuc(ten), chongCongThuc(cat(d.sdt, 15)), d.thamDu === 'khong' ? 'Không' : 'Có',
          Math.max(0, Math.min(20, parseInt(d.soNguoi, 10) || 0)), cat(d.ben, 20), chongCongThuc(cat(d.loiNhan, 300)), chongCongThuc(cat(d.khach, 80))]);
      } else if (d.loai === 'luubut') {
        var t = cat(d.ten, 80), lc = cat(d.loiChuc, 500);
        if (!t || !lc) return traVe({ ok: false, loi: 'Thiếu nội dung.' });
        trang(TAB.LB).appendRow([bay, id, chongCongThuc(t), chongCongThuc(lc), true]);
      } else return traVe({ ok: false, loi: 'Yêu cầu không hợp lệ.' });
    } finally { lock.releaseLock(); }
    return traVe({ ok: true });
  } catch (err) { return traVe({ ok: false, loi: String(err) }); }
}

function xuLyThiep(d, id) {
  var dong = dungKhoa(id, d.khoa);
  if (!dong) return { ok: false, loi: 'Sai mã thiệp hoặc mã sửa.' };
  if (d.loai === 'luuThiep') {
    var json = JSON.stringify(d.duLieu || {});
    if (json.length > TOI_DA_DU_LIEU) return { ok: false, loi: 'Nội dung thiệp quá dài.' };
    var lock = LockService.getScriptLock(); lock.waitLock(10000);
    try {
      var sh = trang(TAB.QL);
      sh.getRange(dong.dong, C_DU_LIEU, 1, 2).setValues([[json, new Date()]]);
      var du = d.duLieu || {};
      if (du.chuRe && du.coDau) sh.getRange(dong.dong, 3).setValue(chongCongThuc(cat((du.chuRe.ten || '') + ' & ' + (du.coDau.ten || ''), 90)));
    } finally { lock.releaseLock(); }
    return { ok: true };
  }
  // taiFile: ảnh, nhạc dạng base64
  var kieu = String(d.kieu || ''), toiDa = KIEU_FILE[kieu];
  if (!toiDa) return { ok: false, loi: 'Chỉ nhận ảnh JPG/PNG/WEBP hoặc nhạc MP3/M4A.' };
  var b64 = String(d.base64 || '');
  if (!b64 || b64.length > toiDa * 1.37) return { ok: false, loi: 'File quá lớn.' };
  var ten = khongDau(cat(d.ten, 60)) + (kieu.indexOf('audio') === 0 ? (kieu === 'audio/mpeg' ? '.mp3' : '.m4a') : kieu === 'image/png' ? '.png' : kieu === 'image/webp' ? '.webp' : '.jpg');
  var f = thuMucThiep(id).createFile(Utilities.newBlob(Utilities.base64Decode(b64), kieu, ten));
  f.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  var url = kieu.indexOf('image') === 0 ? 'https://lh3.googleusercontent.com/d/' + f.getId() : 'https://drive.google.com/uc?export=download&id=' + f.getId();
  return { ok: true, url: url };
}

/* ---------- trả dữ liệu ---------- */
function doGet(e) {
  var p = e.parameter || {}, id = cat(p.id, 60);
  try {
    if (p.action === 'thiep') { // công khai: nội dung thiệp để hiển thị (không gồm mã sửa)
      var dong = timDong(id);
      if (!dong) return traVe({ ok: false, loi: 'Không tìm thấy thiệp.' });
      var raw = trang(TAB.QL).getRange(dong.dong, C_DU_LIEU).getValue();
      var du = raw ? JSON.parse(raw) : null;
      if (!du) return traVe({ ok: false, loi: 'Thiệp chưa có nội dung.' });
      du.id = id; delete du.apiUrl;
      return traVe({ ok: true, duLieu: du });
    }
    if (p.action === 'kiemtra') { // trang tạo thiệp kiểm tra mã sửa
      return traVe(dungKhoa(id, p.khoa) ? { ok: true } : { ok: false, loi: 'Sai mã thiệp hoặc mã sửa.' });
    }
    if (p.action === 'luubut') { // công khai: lời chúc đang hiện của một thiệp
      var v = trang(TAB.LB).getDataRange().getValues(), out = [];
      for (var i = 1; i < v.length; i++) if (String(v[i][1]) === id && v[i][4] !== false && String(v[i][4]).toUpperCase() !== 'FALSE')
        out.push({ thoiGian: v[i][0], ten: v[i][2], loiChuc: v[i][3] });
      return traVe({ ok: true, duLieu: out.slice(-200) });
    }
    if (p.action === 'quanly') { // cần mã của thiệp
      if (!dungKhoa(id, p.khoa)) return traVe({ ok: false, loi: 'Sai mã thiệp hoặc mã quản lý.' });
      function loc(tab, cot) {
        var v = trang(tab).getDataRange().getValues(), r = [];
        for (var i = 1; i < v.length; i++) if (String(v[i][1]) === id) { var o = {}; cot.forEach(function (c, j) { o[c] = v[i][j]; }); r.push(o); }
        return r;
      }
      return traVe({ ok: true, rsvp: loc(TAB.RSVP, COT.RSVP), luuBut: loc(TAB.LB, COT.LuuBut) });
    }
    return traVe({ ok: true, thongTin: 'Máy chủ thiệp cưới đang hoạt động.' });
  } catch (err) { return traVe({ ok: false, loi: String(err) }); }
}
