/* ---------- 카드매출 (가맹점) ---------- */
const CS = { view: 'home', f: { from: '', to: '', card: '', state: '', q: '' }, imp: { rows: null, fname: '', hdr: 0, kind: '승인', c: {}, preview: null, recs: null }, year: new Date().getFullYear() };
const CS_PAY = { paid: '<span class="chip ok">입금완료</span>', wait: '<span class="chip">입금대기</span>', late: '<span class="chip bad">입금지연</span>', cancel: '<span class="chip gray">취소</span>' };
function csAct(s) { return s.status !== '취소'; }
function csState(s) { if (!csAct(s)) return 'cancel'; if (s.paidDate) return 'paid'; if (s.due && s.due < today()) return 'late'; return 'wait'; }
function csSup(a) { return Math.round(n(a) / 1.1); }
function csFee(s) { return s.paidDate ? (s.fee !== '' && s.fee != null ? n(s.fee) : n(s.amount) - n(s.paidAmt)) : 0; }
function csSum(rows, fn) { return rows.reduce((a, s) => a + fn(s), 0); }
function csDays(a, b) { return Math.round((new Date(b) - new Date(a)) / 86400000); }
function csAddDays(d, k) { const x = new Date(d + 'T12:00:00'); if (isNaN(x)) return ''; x.setDate(x.getDate() + k); return x.getFullYear() + '-' + ('0' + (x.getMonth() + 1)).slice(-2) + '-' + ('0' + x.getDate()).slice(-2); }
function csStat(l, v, cls) { return '<div class="stat ' + (cls || '') + '"><div class="l">' + l + '</div><div class="v">' + v + '</div></div>'; }

async function loadCs(force) {
  if (S.cs && !force) { csRender(); return; }
  S.cs = await busy(call('app_cs_list'));
  csBadge(); csRender();
}
function csBadge() {
  const b = document.getElementById('bdCs');
  if (b && S.cs) b.textContent = S.cs.rows.filter(s => csState(s) === 'late').length || '';
}
function csGo(v) { CS.view = v; csRender(); window.scrollTo(0, 0); }
function csRender() {
  if (!S.cs) return;
  document.querySelectorAll('.cs-sub button').forEach(b => b.classList.toggle('gray', b.dataset.cs !== CS.view));
  document.getElementById('csBody').innerHTML = ({ home: csHome, list: csList, import: csImport, pay: csPay, vat: csVat, guide: csGuide })[CS.view]();
}
function csLastImport(kind) { const r = S.cs.imports.find(i => i.kind === kind); return r ? r.at.slice(0, 10) : ''; }
function csVatNext() {
  const t = today(), y = +t.slice(0, 4);
  return [
    { name: (y - 1) + '년 2기 확정', from: (y - 1) + '-07-01', to: (y - 1) + '-12-31', due: y + '-01-25' },
    { name: y + '년 1기 예정', from: y + '-01-01', to: y + '-03-31', due: y + '-04-25' },
    { name: y + '년 1기 확정', from: y + '-04-01', to: y + '-06-30', due: y + '-07-25' },
    { name: y + '년 2기 예정', from: y + '-07-01', to: y + '-09-30', due: y + '-10-25' },
    { name: y + '년 2기 확정', from: y + '-10-01', to: y + '-12-31', due: (y + 1) + '-01-25' }].find(p => p.due >= t);
}

function csHome() {
  const R = S.cs.rows, m = today().slice(0, 7);
  const mon = R.filter(s => csAct(s) && s.date.slice(0, 7) === m);
  const wait = R.filter(s => ['wait', 'late'].indexOf(csState(s)) >= 0);
  const late = R.filter(s => csState(s) === 'late');
  const dup = R.filter(s => csAct(s) && s.invoice === '발행');
  const feeM = csSum(R.filter(s => csAct(s) && s.paidDate && s.paidDate.slice(0, 7) === m), csFee);
  let h = '<h2>' + m.replace('-', '년 ') + '월 카드매출 <small>가맹점으로 받은 카드 결제</small></h2>';
  h += '<div class="grid">' + csStat('이번 달 카드매출', won(csSum(mon, s => n(s.amount))) + '원') + csStat('이번 달 건수', mon.length + '건')
    + csStat('입금 대기 (받을 돈)', won(csSum(wait, s => n(s.amount))) + '원', wait.length ? 'out' : '') + csStat('이번 달 수수료', won(feeM) + '원') + '</div>';
  h += '<div class="alert">';
  const la = csLastImport('승인'), lp = csLastImport('입금');
  const old = d => !d || csDays(d, today()) > 31;
  if (old(la) || old(lp)) h += '<span class="pill" onclick="csGo(\'guide\')">📥 여신협회 자료 받을 때예요 (승인 ' + (la || '없음') + ' / 입금 ' + (lp || '없음') + ')</span>';
  if (late.length) h += '<span class="pill" onclick="CS.f={from:\'\',to:\'\',card:\'\',state:\'late\',q:\'\'};csGo(\'list\')">⏰ 입금 지연 ' + late.length + '건 · ' + won(csSum(late, s => n(s.amount))) + '원</span>';
  if (dup.length) h += '<span class="pill" onclick="CS.f={from:\'\',to:\'\',card:\'\',state:\'dup\',q:\'\'};csGo(\'list\')">⚠️ 세금계산서 중복 의심 ' + dup.length + '건</span>';
  const vd = csVatNext();
  h += '<span class="pill ok" onclick="csGo(\'vat\')">🗓️ 다음 부가세 신고 ' + vd.name + ' — ' + vd.due + '까지</span></div>';
  h += '<div class="toolbar" style="flex-wrap:wrap"><button class="btn" onclick="csEdit()">➕ 카드매출 직접 입력</button><button class="btn gray" onclick="csGo(\'import\')">📥 여신협회 엑셀 넣기</button></div>';
  const recent = R.slice().sort((a, b) => a.date < b.date ? 1 : -1).slice(0, 10);
  h += '<h2>최근 카드매출</h2>' + (recent.length ? csItems(recent) : '<div class="list"><div class="empty">아직 자료가 없습니다. [📥 엑셀 넣기]에서 여신협회 승인내역을 넣어 보세요.</div></div>');
  return h;
}
function csItems(rows) {
  return '<div class="list">' + rows.map(s => '<div class="item" onclick="csEdit(' + s.row + ')"><div class="m"><div class="t" style="' + (csAct(s) ? '' : 'text-decoration:line-through;color:var(--sub)') + '">'
    + esc(s.client || s.card || '(카드매출)') + (s.site ? ' · ' + esc(s.site) : '') + '</div><div class="s">' + esc(s.date) + ' · ' + esc(s.card || '') + (s.appr ? ' · 승인 ' + esc(s.appr) : '')
    + (s.paidDate ? ' · 입금 ' + esc(s.paidDate) + ' ' + won(s.paidAmt) + '원 (수수료 ' + won(csFee(s)) + ')' : s.due ? ' · 입금예정 ' + esc(s.due) : '') + '</div>'
    + CS_PAY[csState(s)] + (s.invoice === '발행' && csAct(s) ? ' <span class="chip bad">세금계산서도 발행</span>' : '') + '</div>'
    + '<div class="a in">' + won(s.amount) + (csState(s) === 'wait' || csState(s) === 'late' ? '<br><button class="btn green sm" style="margin-top:4px" onclick="event.stopPropagation();csPaidM(' + s.row + ')">입금</button>' : '') + '</div></div>').join('') + '</div>';
}

function csFiltered() {
  const F = CS.f;
  return S.cs.rows.filter(s => {
    if (F.from && s.date < F.from) return false;
    if (F.to && s.date > F.to) return false;
    if (F.card && s.card !== F.card) return false;
    if (F.state === 'dup') { if (!(csAct(s) && s.invoice === '발행')) return false; }
    else if (F.state && csState(s) !== F.state) return false;
    if (F.q) { const q = F.q.toLowerCase(); if ((s.client + ' ' + s.site + ' ' + s.appr + ' ' + s.memo + ' ' + s.amount).toLowerCase().indexOf(q) < 0) return false; }
    return true;
  }).sort((a, b) => a.date < b.date ? 1 : a.date > b.date ? -1 : 0);
}
function csList() {
  const F = CS.f, rows = csFiltered(), act = rows.filter(csAct);
  const opt = (arr, cur) => arr.map(([v, l]) => '<option value="' + v + '"' + (cur === v ? ' selected' : '') + '>' + l + '</option>').join('');
  return '<h2>카드매출 목록</h2><div class="box"><div class="row2"><div><label>시작일</label><input type="date" value="' + F.from + '" onchange="CS.f.from=this.value;csRender()"></div>'
    + '<div><label>종료일</label><input type="date" value="' + F.to + '" onchange="CS.f.to=this.value;csRender()"></div></div>'
    + '<div class="row2"><div><label>카드사</label><select onchange="CS.f.card=this.value;csRender()"><option value="">전체</option>' + opt(S.cs.cards.map(c => [c, c]), F.card) + '</select></div>'
    + '<div><label>상태</label><select onchange="CS.f.state=this.value;csRender()">' + opt([['', '전체'], ['wait', '입금대기'], ['late', '입금지연'], ['paid', '입금완료'], ['cancel', '취소'], ['dup', '세금계산서 중복 의심']], F.state) + '</select></div></div>'
    + '<label>찾을 말</label><input placeholder="거래처·현장·승인번호·금액" value="' + esc(F.q) + '" onchange="CS.f.q=this.value;csRender()">'
    + '<div class="toolbar" style="margin-top:10px"><button class="btn gray sm" onclick="CS.f={from:\'\',to:\'\',card:\'\',state:\'\',q:\'\'};csRender()">조건 지우기</button><span style="flex:1"></span><button class="btn sm" onclick="csEdit()">➕ 직접 입력</button></div></div>'
    + '<div class="note">' + rows.length + '건 · 합계(취소 제외) ' + won(csSum(act, s => n(s.amount))) + '원 · 공급가액 ' + won(csSum(act, s => csSup(s.amount))) + ' · 부가세 ' + won(csSum(act, s => n(s.amount) - csSup(s.amount))) + ' · 수수료 ' + won(csSum(act, csFee)) + '</div>'
    + (rows.length ? csItems(rows) : '<div class="list"><div class="empty">조건에 맞는 카드매출이 없습니다</div></div>');
}

function csEdit(row) {
  const s = row ? S.cs.rows.find(x => x.row === row) : { date: today(), card: '', appr: '', client: '', site: '', amount: '', due: '', paidDate: '', paidAmt: '', status: '승인', invoice: '미발행', memo: '' };
  const due = s.due || csAddDays(s.date, S.cs.payDays);
  modal('<h3>' + (row ? '카드매출 수정' : '카드매출 입력') + '</h3>'
    + '<div class="row2"><div><label>승인일자 *</label><input type="date" id="cs_date" value="' + esc(s.date) + '" onchange="if(!document.getElementById(\'cs_due\').dataset.t)document.getElementById(\'cs_due\').value=csAddDays(this.value,S.cs.payDays)"></div>'
    + '<div><label>카드사</label><select id="cs_card"><option value=""></option>' + S.cs.cards.map(c => '<option' + (s.card === c ? ' selected' : '') + '>' + c + '</option>').join('') + '</select></div></div>'
    + '<div class="row2"><div><label>승인번호</label><input id="cs_appr" value="' + esc(s.appr) + '"></div>'
    + '<div><label>결제 합계 (부가세 포함) *</label><input id="cs_amt" inputmode="numeric" value="' + (s.amount !== '' ? won(s.amount) : '') + '" oninput="commaInput(this);csCalc()"></div></div>'
    + '<div class="note" id="cs_calc" style="color:var(--navy);font-weight:700"></div>'
    + '<div class="row2"><div><label>거래처 (결제한 분)</label><input id="cs_client" list="dl_names" value="' + esc(s.client) + '"></div>'
    + '<div><label>현장명</label><input id="cs_site" list="dl_sites" value="' + esc(s.site) + '"></div></div>'
    + '<div class="row2"><div><label>입금 예정일</label><input type="date" id="cs_due" value="' + esc(due) + '" oninput="this.dataset.t=1"></div>'
    + '<div><label>상태</label><select id="cs_status"><option' + (s.status !== '취소' ? ' selected' : '') + '>승인</option><option' + (s.status === '취소' ? ' selected' : '') + '>취소</option></select></div></div>'
    + '<div class="row2"><div><label>입금일</label><input type="date" id="cs_paid" value="' + esc(s.paidDate) + '"></div>'
    + '<div><label>입금액 (수수료 빠진 금액)</label><input id="cs_pamt" inputmode="numeric" value="' + (s.paidDate ? won(s.paidAmt) : '') + '" oninput="commaInput(this)"></div></div>'
    + '<div class="row2"><div><label>세금계산서도 발행했나요?</label><select id="cs_inv"><option' + (s.invoice !== '발행' ? ' selected' : '') + '>미발행</option><option' + (s.invoice === '발행' ? ' selected' : '') + '>발행</option></select></div>'
    + '<div><label>비고</label><input id="cs_memo" value="' + esc(s.memo) + '"></div></div>'
    + (row ? '<label>수정 사유</label><input id="cs_reason" placeholder="예: 거래처 이름 추가">' : '')
    + '<div class="note">카드로 받은 건은 보통 세금계산서를 따로 발행하지 않습니다. 둘 다 했다면 \'발행\'으로 표시해 두고 세무사님과 확인하세요.</div>'
    + '<button class="btn full" onclick="csSave(' + (row || 0) + ')">저장</button>'
    + (row ? '<button class="btn gray full" style="margin-top:8px;color:var(--bad)" onclick="csDel(' + row + ')">이 줄 삭제</button>' : '')
    + '<button class="btn gray full" style="margin-top:8px" onclick="closeModal()">닫기</button>');
  csCalc();
}
function csCalc() { const a = n(document.getElementById('cs_amt').value); document.getElementById('cs_calc').textContent = a ? '→ 공급가액 ' + won(csSup(a)) + '원 + 부가세 ' + won(a - csSup(a)) + '원' : ''; }
async function csSave(row) {
  const v = id => (document.getElementById(id) || { value: '' }).value.trim();
  const d = { row: row || 0, date: v('cs_date'), card: v('cs_card'), appr: v('cs_appr'), client: v('cs_client'), site: v('cs_site'), amount: n(v('cs_amt')),
    due: v('cs_due'), paidDate: v('cs_paid'), paidAmt: v('cs_pamt') === '' ? '' : n(v('cs_pamt')), status: v('cs_status'), invoice: v('cs_inv'), memo: v('cs_memo'), reason: v('cs_reason') };
  if (!d.date || !d.amount) { toast('승인일자와 결제 합계는 꼭 넣어 주세요.'); return; }
  await busy(call('app_cs_save', d));
  closeModal(); toast('저장했습니다.'); await loadCs(true);
}
async function csDel(row) {
  const r = prompt('삭제 사유를 적어 주세요 (수정 이력에 남습니다)');
  if (!r) return;
  await busy(call('app_cs_delete', row, r));
  closeModal(); toast('삭제했습니다.'); await loadCs(true);
}
function csPaidM(row) {
  const s = S.cs.rows.find(x => x.row === row);
  modal('<h3>입금 처리</h3><div class="kv"><b>카드매출</b> ' + esc(s.date) + ' · ' + esc(s.card) + ' · ' + won(s.amount) + '원</div>'
    + '<div class="row2"><div><label>입금일</label><input type="date" id="cq_d" value="' + today() + '"></div>'
    + '<div><label>통장에 들어온 금액</label><input id="cq_a" inputmode="numeric" value="' + won(s.amount) + '" oninput="commaInput(this)"></div></div>'
    + '<div class="note">들어온 금액을 넣으면 차이가 수수료로 자동 계산됩니다.</div>'
    + '<button class="btn green full" onclick="csPaid(' + row + ')">입금 처리</button><button class="btn gray full" style="margin-top:8px" onclick="closeModal()">닫기</button>');
}
async function csPaid(row) {
  await busy(call('app_cs_paid', row, document.getElementById('cq_d').value, n(document.getElementById('cq_a').value)));
  closeModal(); toast('입금 처리했습니다.'); await loadCs(true);
}

/* --- 엑셀 넣기 --- */
const CS_KW = {
  date: ['승인일자', '승인일', '거래일자', '거래일', '매출일자', '매출일'], card: ['카드사', '매입사', '발급사', '카드사명'], appr: ['승인번호'],
  amount: ['승인금액', '거래금액', '매출금액', '이용금액', '금액'], status: ['승인구분', '거래구분', '구분', '취소'],
  paidDate: ['입금일자', '입금일', '지급일자', '지급일', '입금예정일'], paidAmt: ['입금액', '지급액', '입금금액', '실입금액', '지급금액'],
  fee: ['수수료', '가맹점수수료'], saleAmt: ['매출금액', '매입금액', '승인금액', '거래금액']
};
function csParseDate(v) {
  if (v == null || v === '') return '';
  if (typeof v === 'number' && v > 20000 && v < 80000) { const d = new Date(Math.round((v - 25569) * 86400000)); return d.getUTCFullYear() + '-' + ('0' + (d.getUTCMonth() + 1)).slice(-2) + '-' + ('0' + d.getUTCDate()).slice(-2); }
  const s = String(v).trim(); let m = s.match(/(\d{4})[.\-\/년\s]+(\d{1,2})[.\-\/월\s]+(\d{1,2})/);
  if (m) return m[1] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[3]).slice(-2);
  m = s.match(/^(\d{4})(\d{2})(\d{2})/); if (m) return m[1] + '-' + m[2] + '-' + m[3];
  m = s.match(/^(\d{2})[.\-\/](\d{1,2})[.\-\/](\d{1,2})/); if (m) return '20' + m[1] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[3]).slice(-2);
  return '';
}
function csNum(v) { if (typeof v === 'number') return v; const x = parseFloat(String(v == null ? '' : v).replace(/[^0-9.\-]/g, '')); return isNaN(x) ? 0 : x; }
function csCard(v) {
  const s = String(v || ''); if (!s) return '';
  if (/국민|KB/i.test(s)) return 'KB국민'; if (/비씨|BC/i.test(s)) return 'BC'; if (/농협|NH/i.test(s)) return 'NH농협';
  for (const c of ['신한', '삼성', '현대', '롯데', '하나', '우리']) if (s.indexOf(c) >= 0) return c;
  return '기타';
}
function csImport() {
  const I = CS.imp;
  let h = '<h2>여신협회 엑셀 넣기</h2><div class="box"><label>어떤 파일인가요?</label><div class="row2">'
    + '<button class="btn ' + (I.kind === '승인' ? '' : 'gray') + '" onclick="CS.imp.kind=\'승인\';csDetect();csRender()">승인내역<br><small style="font-weight:400">카드 결제된 목록</small></button>'
    + '<button class="btn ' + (I.kind === '입금' ? '' : 'gray') + '" onclick="CS.imp.kind=\'입금\';csDetect();csRender()">입금내역<br><small style="font-weight:400">통장에 들어온 목록</small></button></div>'
    + '<div class="drop" style="margin-top:12px" onclick="document.getElementById(\'csFile\').click()">📂 엑셀 파일 고르기<br><small>여신금융협회에서 내려받은 파일 그대로 (.xls / .xlsx / .csv)</small></div>'
    + '<input type="file" id="csFile" accept=".xls,.xlsx,.csv" hidden onchange="csFile(this)">'
    + (I.rows ? '<div class="note">📄 <b>' + esc(I.fname) + '</b> (' + I.rows.length + '줄) <a href="javascript:void(0)" onclick="CS.imp.rows=null;CS.imp.preview=null;csRender()">다시 고르기</a></div>' : '')
    + '<div class="note">승인내역을 먼저 넣고 입금내역을 나중에 넣으세요. 입금내역은 승인번호로 짝을 맞춰 입금일·입금액·수수료를 채웁니다.</div></div>';
  if (I.rows) {
    const hdr = I.rows[I.hdr] || [];
    const opts = k => '<option value="-1">(없음)</option>' + hdr.map((c, i) => '<option value="' + i + '"' + (I.c[k] === i ? ' selected' : '') + '>' + esc(String(c)).slice(0, 16) + '</option>').join('');
    const F = I.kind === '승인' ? [['date', '승인일자'], ['card', '카드사'], ['appr', '승인번호'], ['amount', '승인금액'], ['status', '승인/취소 구분']]
      : [['paidDate', '입금일'], ['card', '카드사'], ['appr', '승인번호'], ['saleAmt', '매출(승인)금액'], ['paidAmt', '입금액'], ['fee', '수수료'], ['date', '승인일자']];
    h += '<h2>칸 확인 <small>자동으로 찾아 뒀어요. 틀리면 바꿔 주세요</small></h2><div class="box"><label>제목 줄 번호</label><input type="number" min="1" value="' + (I.hdr + 1) + '" onchange="CS.imp.hdr=Math.max(0,(+this.value||1)-1);csDetect(true);csRender()">'
      + '<div class="row2">' + F.map(([k, l]) => '<div><label>' + l + '</label><select onchange="CS.imp.c[\'' + k + '\']=+this.value;CS.imp.preview=null;csRender()">' + opts(k) + '</select></div>').join('') + '</div>';
    const sample = I.rows.slice(I.hdr, I.hdr + 5), nc = Math.max.apply(null, sample.map(r => r.length)), mark = Object.values(I.c);
    h += '<div class="fs-wrap"><table class="fs m">' + sample.map((r, ri) => '<tr>' + Array.from({ length: nc }, (_, i) => '<td style="' + (ri === 0 ? 'font-weight:700;' : '') + (mark.indexOf(i) >= 0 ? 'background:#E8EEF7' : '') + '">' + esc(String(r[i] == null ? '' : r[i])).slice(0, 18) + '</td>').join('') + '</tr>').join('') + '</table></div>'
      + '<button class="btn full" onclick="csPreview()">미리보기</button></div>';
  }
  if (I.preview) {
    const P = I.preview;
    h += '<h2>미리보기</h2><div class="grid">' + (I.kind === '승인'
      ? csStat('새로 들어갈 건', P.add + '건', 'in') + csStat('취소로 바뀔 건', P.cancel + '건') + csStat('이미 있어 건너뜀', P.skip + '건') + csStat('읽지 못한 줄', P.bad + '건', P.bad ? 'out' : '')
      : csStat('입금 처리될 건', P.match + '건', 'in') + csStat('입금액 합계', won(P.paidSum) + '원') + csStat('수수료 합계', won(P.feeSum) + '원') + csStat('짝 못 찾은 건', P.miss + '건', P.miss ? 'out' : '')) + '</div>'
      + (P.missList && P.missList.length ? '<details><summary>짝을 못 찾은 입금 보기</summary><pre>' + esc(P.missList.join('\n')) + '</pre></details><div class="note">승인내역을 아직 안 넣었거나 승인번호가 다른 경우입니다. 승인내역을 먼저 넣은 뒤 다시 넣어 보세요.</div>' : '')
      + '<button class="btn green full" onclick="csApply()">✅ 장부(카드매출 시트)에 넣기</button>';
  }
  if (S.cs.imports.length) h += '<h2>가져오기 기록</h2><div class="list loglist">' + S.cs.imports.map(i => '<div class="item"><div class="m"><div class="t">' + esc(i.kind) + '내역 · ' + esc(i.file) + '</div><div class="s">' + esc(i.at) + ' · ' + esc((i.by || '').split('@')[0]) + '</div></div><div class="a">' + i.n + '건</div></div>').join('') + '</div>';
  return h;
}
function csFile(inp) {
  const f = inp.files[0]; inp.value = ''; if (!f) return;
  if (typeof XLSX === 'undefined') { toast('엑셀 읽기 도구를 불러오지 못했습니다. 새로고침 후 다시 해 주세요.'); return; }
  const rd = new FileReader();
  rd.onload = e => {
    try {
      const wb = XLSX.read(new Uint8Array(e.target.result), { type: 'array' });
      const ws = wb.Sheets[wb.SheetNames[0]];
      CS.imp.rows = XLSX.utils.sheet_to_json(ws, { header: 1, raw: true, defval: '' }).map(r => r.map(c => typeof c === 'string' ? c.trim() : c));
      CS.imp.fname = f.name; CS.imp.preview = null;
      const txt = CS.imp.rows.slice(0, 15).map(r => r.join(' ')).join(' ');
      if (/입금|지급/.test(txt) && /입금액|지급액|입금금액/.test(txt)) CS.imp.kind = '입금'; else if (/승인/.test(txt)) CS.imp.kind = '승인';
      csDetect(); csRender();
    } catch (err) { toast('파일을 읽지 못했습니다: ' + err.message, 4000); }
  };
  rd.readAsArrayBuffer(f);
}
function csDetect(keepHdr) {
  const I = CS.imp; if (!I.rows) return;
  const all = [].concat.apply([], Object.values(CS_KW));
  if (!keepHdr) {
    let best = 0, bi = 0;
    I.rows.slice(0, 20).forEach((r, i) => { const sc = r.filter(c => all.some(k => String(c).replace(/\s/g, '').indexOf(k) >= 0)).length; if (sc > best) { best = sc; bi = i; } });
    I.hdr = bi;
  }
  const hdr = (I.rows[I.hdr] || []).map(c => String(c).replace(/\s/g, ''));
  const find = (keys, not) => {
    not = not || [];
    for (const k of keys) { const i = hdr.findIndex((h, x) => h === k && not.indexOf(x) < 0); if (i >= 0) return i; }
    for (const k of keys) { const i = hdr.findIndex((h, x) => h.indexOf(k) >= 0 && not.indexOf(x) < 0); if (i >= 0) return i; }
    return -1;
  };
  const c = {};
  if (I.kind === '승인') {
    c.date = find(CS_KW.date); c.card = find(CS_KW.card); c.appr = find(CS_KW.appr);
    c.amount = find(CS_KW.amount, [c.appr]); c.status = find(CS_KW.status, [c.date, c.appr, c.amount]);
  } else {
    c.paidDate = find(CS_KW.paidDate); c.card = find(CS_KW.card); c.appr = find(CS_KW.appr);
    c.paidAmt = find(CS_KW.paidAmt); c.fee = find(CS_KW.fee); c.saleAmt = find(CS_KW.saleAmt, [c.paidAmt, c.fee]); c.date = find(CS_KW.date, [c.paidDate]);
  }
  I.c = c; I.preview = null;
}
function csRecs() {
  const I = CS.imp, cell = (r, k) => I.c[k] >= 0 ? r[I.c[k]] : '';
  const out = [];
  I.rows.slice(I.hdr + 1).forEach(r => {
    if (!r.some(x => x !== '')) return;
    const line = r.join('');
    if (/합계|소계|총계/.test(line) && !csParseDate(I.kind === '승인' ? cell(r, 'date') : cell(r, 'paidDate'))) return;
    if (I.kind === '승인') {
      const amt = csNum(cell(r, 'amount'));
      out.push({ date: csParseDate(cell(r, 'date')), card: csCard(cell(r, 'card')), appr: String(cell(r, 'appr') || '').trim(), amount: Math.abs(amt), cancel: /취소/.test(String(cell(r, 'status'))) || amt < 0 });
    } else {
      out.push({ paidDate: csParseDate(cell(r, 'paidDate')), card: csCard(cell(r, 'card')), appr: String(cell(r, 'appr') || '').trim(), saleAmt: csNum(cell(r, 'saleAmt')),
        paidAmt: csNum(cell(r, 'paidAmt')), fee: I.c.fee >= 0 ? csNum(cell(r, 'fee')) : '', date: csParseDate(cell(r, 'date')) });
    }
  });
  return out;
}
async function csPreview() {
  CS.imp.recs = csRecs();
  CS.imp.preview = await busy(call('app_cs_import', CS.imp.kind, CS.imp.fname, CS.imp.recs, true));
  csRender();
}
async function csApply() {
  const r = await busy(call('app_cs_import', CS.imp.kind, CS.imp.fname, CS.imp.recs, false));
  const kind = CS.imp.kind;
  CS.imp.rows = null; CS.imp.preview = null; CS.imp.recs = null;
  toast((kind === '승인' ? r.add + r.cancel : r.match) + '건 반영했습니다.');
  await loadCs(true); csGo(kind === '승인' ? 'list' : 'pay');
}

/* --- 입금 대조 --- */
function csPay() {
  const R = S.cs.rows;
  const late = R.filter(s => csState(s) === 'late').sort((a, b) => a.date < b.date ? -1 : 1);
  const wait = R.filter(s => csState(s) === 'wait').sort((a, b) => a.date < b.date ? -1 : 1);
  const paid = R.filter(s => csState(s) === 'paid');
  const by = {};
  paid.forEach(s => { const c = s.card || '미지정'; const b = by[c] = by[c] || { n: 0, amt: 0, fee: 0, paid: 0, days: 0 }; b.n++; b.amt += n(s.amount); b.fee += csFee(s); b.paid += n(s.paidAmt); b.days += Math.max(0, csDays(s.date, s.paidDate)); });
  let h = '<h2>입금 대조</h2><div class="grid">' + csStat('입금 지연', late.length + '건 · ' + won(csSum(late, s => n(s.amount))) + '원', late.length ? 'out' : '')
    + csStat('입금 대기', wait.length + '건 · ' + won(csSum(wait, s => n(s.amount))) + '원') + csStat('누적 수수료', won(csSum(paid, csFee)) + '원') + csStat('입금 완료', paid.length + '건', 'in') + '</div>';
  h += '<h2>⏰ 입금 예정일이 지난 건</h2>' + (late.length ? csItems(late) : '<div class="list"><div class="empty">없습니다 👍</div></div>')
    + '<div class="note">공휴일·카드사 사정으로 하루 이틀 늦을 수 있습니다. 일주일 넘게 안 들어오면 해당 카드사 가맹점 고객센터에 문의하세요.</div>';
  h += '<h2>입금 대기 중</h2>' + (wait.length ? csItems(wait) : '<div class="list"><div class="empty">없습니다</div></div>');
  const cs = Object.keys(by);
  if (cs.length) h += '<h2>카드사별 수수료·입금 기간</h2><div class="fs-wrap"><table class="fs m"><tr><th>카드사</th><th>건수</th><th>승인금액</th><th>입금액</th><th>수수료</th><th>실제 수수료율</th><th>평균 입금</th></tr>'
    + cs.map(c => { const b = by[c]; return '<tr><td>' + esc(c) + '</td><td class="n">' + b.n + '</td><td class="n">' + won(b.amt) + '</td><td class="n">' + won(b.paid) + '</td><td class="n">' + won(b.fee) + '</td><td class="n">' + (b.amt ? (b.fee / b.amt * 100).toFixed(2) + '%' : '') + '</td><td class="n">' + (b.days / b.n).toFixed(1) + '일</td></tr>'; }).join('')
    + '</table></div><div class="note">실제 수수료율이 여신협회에서 조회되는 가맹점 수수료율과 크게 다르면 카드사에 확인해 보세요.</div>';
  h += '<div class="box" style="margin-top:14px"><label>새로 넣는 건의 입금 예정일 = 승인일 + 며칠?</label><div class="toolbar"><input type="number" min="0" max="30" id="csPd" value="' + S.cs.payDays + '"><button class="btn sm" onclick="csSetPd()">저장</button></div></div>';
  return h;
}
async function csSetPd() { S.cs.payDays = await busy(call('app_cs_setPayDays', n(document.getElementById('csPd').value))); toast('바꿨습니다.'); }

/* --- 부가세 집계 --- */
function csVat() {
  const Y = CS.year, ys = Array.from(new Set(S.cs.rows.map(s => +s.date.slice(0, 4)).filter(Boolean).concat([new Date().getFullYear()]))).sort();
  const act = S.cs.rows.filter(s => csAct(s) && s.date.slice(0, 4) === String(Y));
  const Q = [['1기 예정 (1~3월)', 0, 3, Y + '-04-25'], ['1기 확정 (4~6월)', 3, 6, Y + '-07-25'], ['2기 예정 (7~9월)', 6, 9, Y + '-10-25'], ['2기 확정 (10~12월)', 9, 12, (Y + 1) + '-01-25']];
  let h = '<h2>부가세 신고용 카드매출 <small>취소 제외 · 승인일 기준</small></h2><div class="toolbar"><select onchange="CS.year=+this.value;csRender()">' + ys.map(y => '<option' + (y === Y ? ' selected' : '') + '>' + y + '</option>').join('') + '</select></div>'
    + '<div class="fs-wrap"><table class="fs m"><tr><th>신고 구분</th><th>기한</th><th>건수</th><th>공급가액</th><th>부가세</th><th>합계</th><th>중복 의심</th></tr>'
    + Q.map(([l, a, b, due]) => {
      const r = act.filter(s => { const mm = +s.date.slice(5, 7) - 1; return mm >= a && mm < b; });
      const t = csSum(r, s => n(s.amount)), sp = csSum(r, s => csSup(s.amount)), d = r.filter(s => s.invoice === '발행');
      return '<tr><td><b>' + l + '</b></td><td>' + due + '</td><td class="n">' + r.length + '</td><td class="n">' + won(sp) + '</td><td class="n">' + won(t - sp) + '</td><td class="n"><b>' + won(t) + '</b></td><td>' + (d.length ? '<span class="chip bad">' + d.length + '건 ' + won(csSum(d, s => n(s.amount))) + '원</span>' : '<span class="chip ok">없음</span>') + '</td></tr>';
    }).join('') + '</table></div>'
    + '<div class="note">신고 전에 이 합계를 홈택스 \'신용카드 매출자료 조회\' 금액과 맞춰 본 뒤 세무사님께 전달하세요. 세금계산서도 발행한 건은 한쪽에서만 신고되도록 빼야 합니다. 법인은 카드매출 발행세액공제 대상이 아닙니다.</div>';
  h += '<h2>월별 합계</h2><div class="fs-wrap"><table class="fs m"><tr><th>월</th><th>건수</th><th>공급가액</th><th>부가세</th><th>합계</th><th>수수료(입금월)</th></tr>'
    + Array.from({ length: 12 }, (_, i) => {
      const m = Y + '-' + ('0' + (i + 1)).slice(-2), r = act.filter(s => s.date.slice(0, 7) === m);
      const fee = csSum(S.cs.rows.filter(s => csAct(s) && s.paidDate && s.paidDate.slice(0, 7) === m), csFee), t = csSum(r, s => n(s.amount)), sp = csSum(r, s => csSup(s.amount));
      return '<tr><td>' + m + '</td><td class="n">' + (r.length || '') + '</td><td class="n">' + (t ? won(sp) : '') + '</td><td class="n">' + (t ? won(t - sp) : '') + '</td><td class="n"><b>' + (t ? won(t) : '') + '</b></td><td class="n">' + (fee ? won(fee) : '') + '</td></tr>';
    }).join('') + '<tr class="t"><td>합계</td><td class="n">' + act.length + '</td><td class="n">' + won(csSum(act, s => csSup(s.amount))) + '</td><td class="n">' + won(csSum(act, s => n(s.amount) - csSup(s.amount))) + '</td><td class="n">' + won(csSum(act, s => n(s.amount))) + '</td><td></td></tr></table></div>';
  return h;
}

/* --- 자료 받는 법 --- */
function csGuide() {
  const la = csLastImport('승인'), lp = csLastImport('입금');
  return '<h2>자료 받는 법</h2><div class="grid">' + csStat('마지막 승인내역 넣은 날', la || '아직 없음', !la || csDays(la, today()) > 31 ? 'out' : 'in') + csStat('마지막 입금내역 넣은 날', lp || '아직 없음', !lp || csDays(lp, today()) > 31 ? 'out' : 'in') + '</div>'
    + '<h2>📥 여신금융협회 — 매달 초 (지난달 자료)</h2><div class="box"><ol style="margin:0;padding-left:20px;line-height:1.8">'
    + '<li>크롬에서 <b>cardsales.or.kr</b> (여신금융협회 가맹점 매출거래정보 통합조회) 로그인</li>'
    + '<li><b>승인내역</b> → 지난달 1일~말일 조회 → <b>엑셀 다운로드</b></li>'
    + '<li><b>입금내역</b> → 같은 기간 조회 → <b>엑셀 다운로드</b></li>'
    + '<li>이 화면 [📥 엑셀 넣기]에 <b>승인내역 먼저</b>, 그다음 <b>입금내역</b></li>'
    + '<li>받은 엑셀은 회사 폴더에 보관 — 협회 사이트는 승인·입금 내역을 6개월까지만 보여 줍니다</li></ol></div>'
    + '<h2>🏛️ 홈택스 — 부가세 신고 전 (1·4·7·10월)</h2><div class="box"><ol style="margin:0;padding-left:20px;line-height:1.8">'
    + '<li>홈택스 → 전자(세금)계산서·현금영수증·신용카드 → <b>신용카드 매출자료 조회</b></li>'
    + '<li>신고 기간 금액을 [부가세 집계] 표와 맞춰 보기</li>'
    + '<li>다르면 [목록]에서 빠진 건·취소 건 확인</li></ol></div>'
    + '<div class="note">자료는 구글 시트 \'카드매출\' 탭에 저장됩니다. 앱에서 고치거나 지운 내용은 \'앱-수정이력\'에 남습니다.</div>';
}