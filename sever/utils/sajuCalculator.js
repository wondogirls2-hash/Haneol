/**
 * 간이 사주(四柱) 오행 계산기.
 *
 * 연주(年柱)·일주(日柱)의 60갑자만 계산해 오행 분포를 산출하는 축약 버전이다.
 * 정식 명리학 계산(월주·시주, 입춘 기준 연주 전환, 절기 보정 등)은 다루지 않으므로
 * 참고/엔터테인먼트용 결과로만 사용해야 한다.
 *
 * 기준일: 1900-01-01(양력) = 갑술일(甲戌日) — 만세력 대조 기준.
 * 기준년: 1984년 = 갑자년(甲子年).
 */

const STEMS = ['갑', '을', '병', '정', '무', '기', '경', '신', '임', '계'];
const BRANCHES = ['자', '축', '인', '묘', '진', '사', '오', '미', '신', '유', '술', '해'];

const STEM_ELEMENTS = {
  갑: '목',
  을: '목',
  병: '화',
  정: '화',
  무: '토',
  기: '토',
  경: '금',
  신: '금',
  임: '수',
  계: '수',
};

const BRANCH_ELEMENTS = {
  자: '수',
  해: '수',
  인: '목',
  묘: '목',
  사: '화',
  오: '화',
  진: '토',
  축: '토',
  미: '토',
  술: '토',
  신: '금',
  유: '금',
};

const ELEMENT_ORDER = ['목', '화', '토', '금', '수'];

const ELEMENT_INFO = {
  목: { hanja: '木', label: '목(木)', desc: '나무처럼 뻗어나가는 성장과 생명력의 기운' },
  화: { hanja: '火', label: '화(火)', desc: '밝고 활발한 에너지와 표현력의 기운' },
  토: { hanja: '土', label: '토(土)', desc: '중심을 잡아주는 안정과 신뢰의 기운' },
  금: { hanja: '金', label: '금(金)', desc: '결단력과 정돈된 질서를 만드는 기운' },
  수: { hanja: '水', label: '수(水)', desc: '유연한 사고와 깊은 사유를 돕는 기운' },
};

const DAY_PILLAR_BASE_UTC = Date.UTC(1900, 0, 1); // 1900-01-01 = 갑술일
const DAY_PILLAR_BASE_STEM_INDEX = 0; // 갑
const DAY_PILLAR_BASE_BRANCH_INDEX = 10; // 술
const YEAR_PILLAR_BASE_YEAR = 4; // (year - 4) % 10/12 = 0 → 1984년 갑자년

function mod(n, m) {
  return ((n % m) + m) % m;
}

function calculateDayPillar(year, month, day) {
  const targetUTC = Date.UTC(year, month - 1, day);
  const diffDays = Math.round((targetUTC - DAY_PILLAR_BASE_UTC) / 86400000);

  const stemIndex = mod(DAY_PILLAR_BASE_STEM_INDEX + diffDays, 10);
  const branchIndex = mod(DAY_PILLAR_BASE_BRANCH_INDEX + diffDays, 12);

  return { stem: STEMS[stemIndex], branch: BRANCHES[branchIndex] };
}

function calculateYearPillar(year) {
  const stemIndex = mod(year - YEAR_PILLAR_BASE_YEAR, 10);
  const branchIndex = mod(year - YEAR_PILLAR_BASE_YEAR, 12);

  return { stem: STEMS[stemIndex], branch: BRANCHES[branchIndex] };
}

function countElements(pillars) {
  const counts = { 목: 0, 화: 0, 토: 0, 금: 0, 수: 0 };

  pillars.forEach(({ stem, branch }) => {
    counts[STEM_ELEMENTS[stem]] += 1;
    counts[BRANCH_ELEMENTS[branch]] += 1;
  });

  return counts;
}

function pickDominantAndDeficient(counts) {
  let dominant = ELEMENT_ORDER[0];
  let deficient = ELEMENT_ORDER[0];

  ELEMENT_ORDER.forEach((element) => {
    if (counts[element] > counts[dominant]) dominant = element;
    if (counts[element] < counts[deficient]) deficient = element;
  });

  return { dominant, deficient };
}

/**
 * @param {{ birthYear: number, birthMonth: number, birthDay: number }} input
 */
function analyzeSaju({ birthYear, birthMonth, birthDay }) {
  const yearPillar = calculateYearPillar(birthYear);
  const dayPillar = calculateDayPillar(birthYear, birthMonth, birthDay);

  const elementCounts = countElements([yearPillar, dayPillar]);
  const { dominant, deficient } = pickDominantAndDeficient(elementCounts);

  return {
    yearPillar: `${yearPillar.stem}${yearPillar.branch}`,
    dayPillar: `${dayPillar.stem}${dayPillar.branch}`,
    elementCounts,
    dominantElement: dominant,
    deficientElement: deficient,
  };
}

module.exports = {
  ELEMENT_ORDER,
  ELEMENT_INFO,
  analyzeSaju,
};
