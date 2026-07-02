const Product = require('../models/Product');
const { ELEMENT_ORDER, ELEMENT_INFO, analyzeSaju } = require('../utils/sajuCalculator');

const CURRENT_YEAR = new Date().getFullYear();
const MIN_BIRTH_YEAR = 1900;

const ELEMENT_FALLBACK_CATEGORY = {
  토: '세라믹',
  목: '인테리어소품',
  화: '인테리어소품',
  금: '인테리어소품',
  수: '인테리어소품',
};

const parseIntStrict = (value) => {
  const num = Number(value);
  return Number.isInteger(num) ? num : null;
};

const isValidCalendarDate = (year, month, day) => {
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
};

/** 부족 오행 → 태그된 상품 → (없으면) 대응 카테고리 → (없으면) 부적 → (없으면) 최신 상품 */
async function findRecommendedProducts(deficientElement) {
  const byElement = await Product.find({ element: deficientElement })
    .sort({ createdAt: -1 })
    .limit(4);
  if (byElement.length > 0) return byElement;

  const fallbackCategory = ELEMENT_FALLBACK_CATEGORY[deficientElement];
  const byCategory = await Product.find({ category: fallbackCategory })
    .sort({ createdAt: -1 })
    .limit(4);
  if (byCategory.length > 0) return byCategory;

  const byAmulet = await Product.find({ category: '부적' }).sort({ createdAt: -1 }).limit(4);
  if (byAmulet.length > 0) return byAmulet;

  return Product.find({}).sort({ createdAt: -1 }).limit(4);
}

function buildDescription({ dominantElement, deficientElement }) {
  const dominant = ELEMENT_INFO[dominantElement];
  const deficient = ELEMENT_INFO[deficientElement];

  return (
    `현재 사주에는 ${dominant.label}의 기운이 상대적으로 강하고, ` +
    `${deficient.label}의 기운이 다소 부족한 형국입니다. ` +
    `${deficient.desc}을 보완해 줄 물건과 가까이 지내보세요.`
  );
}

/** POST /api/saju/analyze */
const analyzeSajuHandler = async (req, res) => {
  try {
    const { name, birthYear, birthMonth, birthDay } = req.body;

    const year = parseIntStrict(birthYear);
    const month = parseIntStrict(birthMonth);
    const day = parseIntStrict(birthDay);

    if (!year || !month || !day) {
      return res.status(400).json({
        success: false,
        message: '태어난 년/월/일을 모두 숫자로 입력해 주세요',
      });
    }

    if (year < MIN_BIRTH_YEAR || year > CURRENT_YEAR) {
      return res.status(400).json({
        success: false,
        message: `년도는 ${MIN_BIRTH_YEAR}년부터 ${CURRENT_YEAR}년 사이여야 합니다`,
      });
    }

    if (month < 1 || month > 12) {
      return res.status(400).json({
        success: false,
        message: '월은 1~12 사이여야 합니다',
      });
    }

    if (!isValidCalendarDate(year, month, day)) {
      return res.status(400).json({
        success: false,
        message: '존재하지 않는 날짜입니다. 생년월일을 다시 확인해 주세요',
      });
    }

    const result = analyzeSaju({ birthYear: year, birthMonth: month, birthDay: day });
    const recommendedProducts = await findRecommendedProducts(result.deficientElement);

    res.json({
      success: true,
      message: '사주 분석 성공',
      data: {
        name: name ? String(name).trim() : '',
        yearPillar: result.yearPillar,
        dayPillar: result.dayPillar,
        elementCounts: result.elementCounts,
        dominantElement: result.dominantElement,
        deficientElement: result.deficientElement,
        dominantElementLabel: ELEMENT_INFO[result.dominantElement].label,
        deficientElementLabel: ELEMENT_INFO[result.deficientElement].label,
        description: buildDescription(result),
        recommendedProducts,
        elementOrder: ELEMENT_ORDER,
        disclaimer:
          '이 결과는 연주·일주 60갑자만 활용한 간단화된 참고용 분석이며, 정식 명리학 만세력과 다를 수 있습니다.',
      },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message || '사주 분석 중 오류가 발생했습니다',
    });
  }
};

module.exports = {
  analyzeSajuHandler,
};
