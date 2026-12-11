
/* ───────────── 카드매출 (가맹점) ───────────── */
/* 카드 단말기·온라인 결제로 받은 매출을 관리합니다.
 * - 시트 '카드매출'에 저장 (없으면 자동으로 만듦)
 * - 여신금융협회 승인내역·입금내역 엑셀을 넣으면 승인번호로 짝을 맞춰 입금·수수료 처리
 * - 세금계산서도 발행한 건은 '중복 의심'으로 표시
 */

SHEETS.cs = { name: '카드매출', sig: ['번호', '승인일자'], dateCol: 1 };
EDITABLE.push('cs');
const CS_HEADERS = ['번호', '승인일자', '카드사', '승인번호', '거래처', '현장명', '공급가액', '부가세', '합계',
  '입금예정일', '입금일', '입금액', '수수료', '상태', '세금계산서', '비고', '출처', '등록일시'];
const CS_CARDS = ['KB국민', '신한', '삼성', '현대', '롯데', 'BC', '하나', '우리', 'NH농협', '기타'];
const CS_KEYS = ['no', 'date', 'card', 'appr', 'client', 'site', 'supply', 'vat', 'amount',
  'due', 'paidDate', 'paidAmt', 'fee', 'status', 'invoice', 'memo', 'src', 'created'];

function cs_sheet_() {
  const ss = ss_();
  let sh = ss.getSheetByName(SHEETS.cs.name);
  if (!sh) {
    sh = ss.insertSheet(SHEETS.cs.name);
    sh.getRange(1, 1, 1, CS_HEADERS.length).setValues([CS_HEADERS]).setFontWeight('bold').setBackground('#e8eef7');
    sh.setFrozenRows(1);
    sh.getRange('G:I').setNumberFormat('#,##0');
    sh.getRange('L:M').setNumberFormat('#,##0');
  }
  return sh;
}
function cs_table_() { cs_sheet_(); return table_('cs'); }
function cs_obj_(t, r) {
  const o = { row: r.r };
  CS_KEYS.forEach(k => {
    const i = idx_(t.headers, CS_HEADERS[CS_KEYS.indexOf(k)]);
    o[k] = i >= 0 ? r.v[i] : '';
  });
  ['date', 'due', 'paidDate'].forEach(k => { o[k] = dateStr_(o[k]); });
  ['supply', 'vat', 'amount', 'paidAmt', 'fee'].forEach(k => { o[k] = o[k] === '' ? '' : num_(o[k]); });
  o.appr = String(o.appr || '').trim();
  return o;
}
function cs_addDays_(d, n) {
  const p = dateStr_(d).split('-'); if (p.length < 3) return '';
  return Utilities.formatDate(new Date(+p[0], +p[1] - 1, +p[2] + n, 12), TZ, 'yyyy-MM-dd');
}
function cs_payDays_() { return Number(PropertiesService.getScriptProperties().getProperty('CS_PAYDAYS') || 3); }
function cs_imports_() {
  try { return JSON.parse(PropertiesService.getScriptProperties().getProperty('CS_IMPORTS') || '[]'); } catch (e) { return []; }
}
function cs_line_(o) {
  const amt = num_(o.amount), supply = Math.round(amt / 1.1);
  const fee = o.paidDate ? (o.fee !== '' && o.fee != null ? num_(o.fee) : amt - num_(o.paidAmt)) : '';
  return [o.no, o.date, o.card || '', "'" + String(o.appr || ''), o.client || '', o.site || '', supply, amt - supply, amt,
    o.due || '', o.paidDate || '', o.paidDate ? num_(o.paidAmt) : '', fee, o.status || '승인', o.invoice || '미발행',
    o.memo || '', o.src || '앱', o.created || now_()];
}
function cs_log_(rows) {
  if (!rows.length) return;
  const log = ss_().getSheetByName(SHEETS.log.name);
  log.getRange(log.getLastRow() + 1, 1, rows.length, rows[0].length).setValues(rows);
}

/** 목록 전체 + 가져오기 기록 */
function app_cs_list() {
  const t = cs_table_();
  return { rows: t.rows.map(r => cs_obj_(t, r)), imports: cs_imports_().slice(-20).reverse(), payDays: cs_payDays_(), cards: CS_CARDS, today: today_() };
}

/** 직접 입력·수정: d.row 가 있으면 수정 */
function app_cs_save(d) {
  if (!dateStr_(d.date) || !num_(d.amount)) throw new Error('승인일자와 결제 합계는 꼭 넣어 주세요.');
  return withLock_(() => {
    const t = cs_table_();
    const o = {
      date: dateStr_(d.date), card: d.card, appr: String(d.appr || '').trim(), client: d.client, site: d.site, amount: num_(d.amount),
      due: dateStr_(d.due) || cs_addDays_(d.date, cs_payDays_()), paidDate: dateStr_(d.paidDate),
      paidAmt: d.paidAmt === '' || d.paidAmt == null ? '' : num_(d.paidAmt), fee: '', status: d.status || '승인', invoice: d.invoice || '미발행', memo: d.memo
    };
    if (o.paidDate && o.paidAmt === '') o.paidAmt = o.amount;
    if (d.row) {
      const cur = t.rows.find(r => r.r === d.row);
      if (!cur) throw new Error('그 사이 줄이 바뀌었습니다. 새로고침 후 다시 해 주세요.');
      const old = cs_obj_(t, cur);
      o.no = old.no; o.src = old.src; o.created = old.created;
      const line = cs_line_(o);
      const stamp = now_(), who = user_(), sum = rowSummary_(t.headers, cur.v), logs = [];
      CS_HEADERS.forEach((h, c) => {
        const b = norm_(cur.v[c]), a = String(line[c]).replace(/^'/, '');
        if (String(b) !== a && ['등록일시', '공급가액', '부가세'].indexOf(h) < 0)
          logs.push([stamp, who, SHEETS.cs.name, d.row, h, typeof b === 'number' ? b.toLocaleString('ko-KR') : b, a, d.reason || '카드매출 수정', sum, '앱']);
      });
      t.sh.getRange(d.row, 1, 1, line.length).setValues([line]);
      cs_log_(logs);
      return { row: d.row };
    }
    o.no = nextNo_(t); o.src = '직접'; o.created = now_();
    t.sh.appendRow(cs_line_(o));
    return { row: t.sh.getLastRow() };
  });
}

/** 입금 처리 */
function app_cs_paid(row, date, amt) {
  return withLock_(() => {
    const t = cs_table_();
    const cur = t.rows.find(r => r.r === row);
    if (!cur) throw new Error('줄을 찾지 못했습니다. 새로고침 후 다시 해 주세요.');
    const o = cs_obj_(t, cur);
    o.paidDate = dateStr_(date) || today_(); o.paidAmt = num_(amt); o.fee = '';
    t.sh.getRange(row, 1, 1, CS_HEADERS.length).setValues([cs_line_(o)]);
    cs_log_([[now_(), user_(), SHEETS.cs.name, row, '입금일', '', o.paidDate + ' / ' + o.paidAmt.toLocaleString('ko-KR') + '원', '입금 처리', rowSummary_(t.headers, cur.v), '앱']]);
    return true;
  });
}

/** 삭제 (사유는 수정 이력에 남김) */
function app_cs_delete(row, reason) {
  if (!String(reason || '').trim()) throw new Error('삭제 사유를 적어 주세요.');
  return withLock_(() => {
    const t = cs_table_();
    const cur = t.rows.find(r => r.r === row);
    if (!cur) throw new Error('줄을 찾지 못했습니다. 새로고침 후 다시 해 주세요.');
    cs_log_([[now_(), user_(), SHEETS.cs.name, row, '(줄 삭제)', rowSummary_(t.headers, cur.v), '', reason, rowSummary_(t.headers, cur.v), '앱']]);
    t.sh.deleteRow(row);
    return true;
  });
}

function app_cs_setPayDays(n) { PropertiesService.getScriptProperties().setProperty('CS_PAYDAYS', String(Math.max(0, Math.min(30, Number(n) || 0)))); return cs_payDays_(); }

/**
 * 여신협회 엑셀 가져오기. 화면에서 엑셀을 읽어 줄 목록(recs)으로 보냄.
 * kind '승인': recs = [{date, card, appr, amount, cancel}]
 * kind '입금': recs = [{paidDate, card, appr, saleAmt, paidAmt, fee, date}]
 * dry = true 이면 미리보기 숫자만 돌려줌
 */
function app_cs_import(kind, fileName, recs, dry) {
  const run = () => {
    const t = cs_table_();
    const list = t.rows.map(r => cs_obj_(t, r));
    const act = o => o.status !== '취소';
    const res = { kind: kind, add: 0, cancel: 0, skip: 0, bad: 0, match: 0, miss: 0, paidSum: 0, feeSum: 0, missList: [] };
    if (kind === '승인') {
      const key = o => o.appr + '|' + Math.abs(num_(o.amount)) + '|' + o.date;
      const have = {}; list.forEach(o => have[key(o)] = 1);
      const adds = [], cancels = [];
      recs.forEach(x => {
        const o = { date: dateStr_(x.date), card: x.card, appr: String(x.appr || '').trim(), amount: Math.abs(num_(x.amount)) };
        if (!o.date || !o.amount) { res.bad++; return; }
        if (x.cancel) {
          const orig = list.find(s => s.appr && s.appr === o.appr && num_(s.amount) === o.amount && act(s) && cancels.indexOf(s) < 0)
            || adds.find(s => s.appr && s.appr === o.appr && s.amount === o.amount && s.status !== '취소');
          if (orig) { if (orig.row) cancels.push(orig); else orig.status = '취소'; res.cancel++; }
          else if (list.some(s => s.appr && s.appr === o.appr && num_(s.amount) === o.amount && !act(s))) res.skip++;
          else if (!have[key(o)]) { o.status = '취소'; adds.push(o); have[key(o)] = 1; res.add++; }
          else res.skip++;
          return;
        }
        if (have[key(o)]) { res.skip++; return; }
        have[key(o)] = 1; o.status = '승인'; adds.push(o); res.add++;
      });
      if (!dry) {
        let no = nextNo_(t); const stamp = now_(), pd = cs_payDays_();
        const lines = adds.map(o => cs_line_(Object.assign(o, { no: no++, due: cs_addDays_(o.date, pd), src: '여신협회', created: stamp })));
        cancels.forEach(s => t.sh.getRange(s.row, CS_HEADERS.indexOf('상태') + 1).setValue('취소'));
        if (lines.length) t.sh.getRange(t.sh.getLastRow() + 1, 1, lines.length, lines[0].length).setValues(lines);
        if (cancels.length) cs_log_(cancels.map(s => [stamp, user_(), SHEETS.cs.name, s.row, '상태', '승인', '취소', '여신협회 승인내역 취소 건', s.date + ' / ' + s.card + ' / ' + num_(s.amount).toLocaleString('ko-KR'), '가져오기']));
      }
    } else {
      const used = {}, updates = [];
      recs.forEach(x => {
        const pd = dateStr_(x.paidDate), pa = num_(x.paidAmt);
        if (!pd || !pa) return;
        const appr = String(x.appr || '').trim(), sa = num_(x.saleAmt), ad = dateStr_(x.date);
        let s = list.find(o => !used[o.row] && act(o) && appr && o.appr === appr && (!sa || num_(o.amount) === sa));
        if (!s && sa) s = list.find(o => !used[o.row] && act(o) && !o.paidDate && num_(o.amount) === sa && (!ad || o.date === ad) && (!x.card || o.card === x.card));
        if (!s) { res.miss++; if (res.missList.length < 30) res.missList.push(pd + ' ' + (x.card || '') + ' ' + pa.toLocaleString('ko-KR') + '원' + (appr ? ' (승인 ' + appr + ')' : '')); return; }
        used[s.row] = 1;
        const fee = x.fee !== '' && x.fee != null && num_(x.fee) ? num_(x.fee) : (sa || num_(s.amount)) - pa;
        res.match++; res.paidSum += pa; res.feeSum += fee;
        updates.push({ s: s, pd: pd, pa: pa, fee: fee });
      });
      if (!dry) updates.forEach(u => {
        Object.assign(u.s, { paidDate: u.pd, paidAmt: u.pa, fee: u.fee });
        t.sh.getRange(u.s.row, 1, 1, CS_HEADERS.length).setValues([cs_line_(u.s)]);
      });
    }
    if (!dry) {
      const log = cs_imports_();
      log.push({ at: now_(), kind: kind, file: String(fileName || ''), n: kind === '승인' ? res.add + res.cancel : res.match, by: user_() });
      PropertiesService.getScriptProperties().setProperty('CS_IMPORTS', JSON.stringify(log.slice(-50)));
    }
    return res;
  };
  return dry ? run() : withLock_(run);
}
