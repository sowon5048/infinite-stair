
const LIMIT = 4;
const SHEET_NAME = 'Records';

// 웹사이트 실행
function doGet() {
  return HtmlService
    .createHtmlOutputFromFile('Index')
    .setTitle('CODE 오락실 - 무한의 계단');
}


// 스프레드시트 초기 설정
function setup() {

  const ss = SpreadsheetApp.getActiveSpreadsheet();

  if (!ss) {
    throw new Error('스프레드시트에서 실행하세요.');
  }

  PropertiesService.getScriptProperties()
    .setProperty('STAIRS_SHEET_ID', ss.getId());

  let sh = ss.getSheetByName(SHEET_NAME);

  if (!sh) {
    sh = ss.insertSheet(SHEET_NAME);
  }

  if (sh.getLastRow() === 0) {

    sh.appendRow([
      '학번',
      '이름',
      '1차 점수',
      '2차 점수',
      '3차 점수',
      '4차 점수',
      '최고 점수',
      '세션',
      '진행 중인 도전',
      '최종 수정'
    ]);

    sh.setFrozenRows(1);

    sh.getRange('A:A')
      .setNumberFormat('@');

    sh.getRange('A1:J1')
      .setBackground('#254AC4')
      .setFontColor('#FFFFFF')
      .setFontWeight('bold');

    sh.setColumnWidths(1, 7, 110);
    sh.setColumnWidths(8, 3, 180);

  }

}


// 스프레드시트 가져오기
function sheet_() {

  const id = PropertiesService
    .getScriptProperties()
    .getProperty('STAIRS_SHEET_ID');

  if (!id) {
    throw new Error('setup 함수를 먼저 실행하세요.');
  }

  const sh = SpreadsheetApp
    .openById(id)
    .getSheetByName(SHEET_NAME);

  if (!sh) {
    throw new Error('Records 시트를 찾을 수 없습니다.');
  }

  return sh;

}


// 동시에 데이터가 저장되는 경우 충돌 방지
function locked_(fn) {

  const lock = LockService.getScriptLock();

  lock.waitLock(10000);

  try {

    return fn();

  } finally {

    try {
      SpreadsheetApp.flush();
    } finally {
      lock.releaseLock();
    }

  }

}


// 학번으로 참가자 찾기
function find_(sh, id) {

  const data = sh.getDataRange().getValues();

  for (let i = 1; i < data.length; i++) {

    if (String(data[i][0]) === id) {

      return {
        row: i + 1,
        values: data[i]
      };

    }

  }

  return null;

}


// 저장된 도전 기록 가져오기
function records_(r) {

  return r.values
    .slice(2, 6)
    .filter(v => typeof v === 'number');

}


// 최고 점수 계산
function best_(records) {

  return Math.max(0, ...records);

}


// 참가자 등록
function register(id, name) {

  id = String(id).trim();
  name = String(name).trim();

  if (
    !/^[1-3]\d{4}$/.test(id) ||
    Number(id.slice(1, 3)) < 1 ||
    Number(id.slice(3)) < 1
  ) {
    throw new Error('학번 5자리를 확인하세요.');
  }

  if (!/^[가-힣]{2,10}$/.test(name)) {
    throw new Error('한글 이름을 정확히 입력하세요.');
  }

  return locked_(() => {

    const sh = sheet_();
    const r = find_(sh, id);
    const token = Utilities.getUuid();

    // 신규 참가자
    if (!r) {

      sh.appendRow([
        id,
        name,
        '',
        '',
        '',
        '',
        '',
        token,
        '',
        new Date()
      ]);

      return {
        token: token,
        records: [],
        completed: false
      };

    }

    // 동일 학번에 다른 이름이 입력된 경우
    if (String(r.values[1]) !== name) {

      throw new Error(
        '등록된 이름과 일치하지 않습니다. 운영자에게 문의하세요.'
      );

    }

    const records = records_(r);

    // 새로 접속하면 기존 진행 중인 도전을 종료
    sh.getRange(r.row, 8, 1, 3)
      .setValues([[token, '', new Date()]]);

    // 이미 4회 도전한 참가자
    if (records.length >= LIMIT) {

      return {
        token: '',
        records: records,
        completed: true
      };

    }

    // 남은 도전부터 다시 시작
    return {
      token: token,
      records: records,
      completed: false
    };

  });

}


// 도전 시작 및 기회 사용
function startRound(id, token, expected) {

  id = String(id);

  if (
    !Number.isInteger(expected) ||
    expected < 0 ||
    expected >= LIMIT
  ) {
    throw new Error('잘못된 도전 횟수입니다.');
  }

  return locked_(() => {

    const sh = sheet_();
    const r = find_(sh, id);

    if (!r || r.values[7] !== token) {
      throw new Error('다시 참가자 등록을 해주세요.');
    }

    const records = records_(r);

    // 시작 요청을 다시 보낸 경우
    if (
      records.length === expected + 1 &&
      Number(r.values[8]) === expected + 1
    ) {

      return {
        round: expected + 1
      };

    }

    if (
      records.length !== expected ||
      records.length >= LIMIT ||
      r.values[8] !== ''
    ) {
      throw new Error('도전 횟수를 다시 확인하세요.');
    }

    // 시작하는 순간 기회 1회 사용
    // 게임 중 새로고침하면 해당 기록은 0점 처리
    records.push(0);

    sh.getRange(r.row, 3 + expected)
      .setValue(0);

    sh.getRange(r.row, 7)
      .setValue(best_(records));

    sh.getRange(r.row, 9, 1, 2)
      .setValues([
        [expected + 1, new Date()]
      ]);

    return {
      round: expected + 1
    };

  });

}


// 게임 기록 저장
function submit(id, token, score, round) {

  id = String(id);

  if (
    !Number.isInteger(score) ||
    score < 0 ||
    score > 1000000 ||
    !Number.isInteger(round) ||
    round < 1 ||
    round > LIMIT
  ) {
    throw new Error('잘못된 게임 기록입니다.');
  }

  return locked_(() => {

    const sh = sheet_();
    const r = find_(sh, id);

    if (!r || r.values[7] !== token) {
      throw new Error('참가자 정보가 만료되었습니다.');
    }

    const records = records_(r);

    // 이미 저장된 요청의 재시도 처리
    if (
      r.values[8] === '' &&
      records.length === round &&
      records[round - 1] === score
    ) {

      return {
        records: records,
        best: best_(records)
      };

    }

    if (
      Number(r.values[8]) !== round ||
      records.length !== round
    ) {
      throw new Error('현재 도전 정보를 확인하세요.');
    }

    records[round - 1] = score;

    sh.getRange(r.row, 2 + round)
      .setValue(score);

    sh.getRange(r.row, 7)
      .setValue(best_(records));

    sh.getRange(r.row, 9, 1, 2)
      .setValues([['', new Date()]]);

    return {
      records: records,
      best: best_(records)
    };

  });

}


// 이름 마스킹
function maskName_(name) {

  name = String(name);

  if (name.length === 2) {
    return name[0] + '*';
  }

  return name[0] +
    '*'.repeat(name.length - 2) +
    name.slice(-1);

}


// 리더보드 생성
function leaderboard() {

  const data = sheet_()
    .getDataRange()
    .getValues()
    .slice(1);

  const rows = data

    // 네 번의 도전이 모두 끝난 학생만 표시
    .filter(r =>
      r.slice(2, 6)
        .every(v => typeof v === 'number') &&
      r[8] === ''
    )

    .map(r => {

      const id = String(r[0]);

      const grade = Number(id[0]);
      const classroom = Number(id.slice(1, 3));

      return {

        name:
          grade + '학년 ' +
          classroom + '반 ' +
          maskName_(r[1]),

        score: Math.max(...r.slice(2, 6))

      };

    });

  // 높은 점수부터 정렬
  rows.sort((a, b) => b.score - a.score);

  let rank = 0;

  // 동점 공동 순위 처리
  return rows.map((r, i) => {

    if (
      i === 0 ||
      r.score !== rows[i - 1].score
    ) {
      rank = i + 1;
    }

    return {
      rank: rank,
      name: r.name,
      score: r.score
    };

  });

}
