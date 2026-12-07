/**
 * Thiệp cưới online — máy chủ miễn phí cho Xác nhận tham dự + Sổ lưu bút (Google Apps Script + Google Sheets).
 * Cài một lần cho cả cửa hàng (xem HUONG-DAN.md, mục 4). Mỗi thiệp là một dòng trong trang tính "QuanLy".
 *
 * Trang tính được tạo tự động:
 *   QuanLy : id | khoa | ten_thiep | ngay_tao       (id = tên file JSON của thiệp, khoa = mật khẩu xem danh sách)
 *   RSVP   : thoi_gian | id | ten | sdt | tham_du | so_nguoi | ben | loi_nhan | khach_link
 *   LuuBut : thoi_gian | id | ten | loi_chuc | hien  (đặt cột "hien" = FALSE để ẩn lời chúc khỏi thiệp)
 */
var TAB = { QL: 'QuanLy', RSVP: 'RSVP', LB: 'LuuBut' };
var COT = {
  QuanLy: ['id', 'khoa', 'ten_thiep', 'ngay_tao'],
  RSVP: ['thoi_gian', 'id', 'ten', 'sdt', 'tham_du', 'so_nguoi', 'ben', 'loi_nhan', 'khach_link'],
  LuuBut: ['thoi_gian', 'id', 'ten', 'loi_chuc', 'hien']
};

function caiDat() { // chạy tay 1 lần trong trình soạn Apps Script để tạo các trang tính
  Object.keys(COT).forEach(function (t) { trang(t); });
}

function trang(ten) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName(ten);
  if (!sh) { sh = ss.insertSheet(ten); sh.appendRow(COT[ten]); sh.setFrozenRows(1); }
  return sh;
}

function traVe(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function dsThiep() {
  var v = trang(TAB.QL).getDataRange().getValues(), m = {};
  for (var i = 1; i < v.length; i++) if (v[i][0]) m[String(v[i][0]).trim()] = String(v[i][1]);
  return m;
}

function cat(s, n) { s = String(s == null ? '' : s).trim(); return s.length > n ? s.slice(0, n) : s; }
function chongCongThuc(s) { return /^[=+\-@]/.test(s) ? "'" + s : s; } // tránh chèn công thức vào Sheets

function doPost(e) {
  try {
    var d = JSON.parse(e.postData.contents);
    var id = cat(d.id, 60);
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

function doGet(e) {
  var p = e.parameter || {}, id = cat(p.id, 60);
  try {
    if (p.action === 'luubut') { // công khai: lời chúc đang hiện của một thiệp
      var v = trang(TAB.LB).getDataRange().getValues(), out = [];
      for (var i = 1; i < v.length; i++) if (String(v[i][1]) === id && v[i][4] !== false && String(v[i][4]).toUpperCase() !== 'FALSE')
        out.push({ thoiGian: v[i][0], ten: v[i][2], loiChuc: v[i][3] });
      return traVe({ ok: true, duLieu: out.slice(-200) });
    }
    if (p.action === 'quanly') { // cần khoá của thiệp
      var ds = dsThiep();
      if (!ds.hasOwnProperty(id) || !p.khoa || ds[id] !== String(p.khoa)) return traVe({ ok: false, loi: 'Sai mã thiệp hoặc mã quản lý.' });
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
