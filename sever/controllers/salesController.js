const Order = require('../models/Order');
const Product = require('../models/Product');

const VALID_RANGES = ['day', 'month', 'year'];

const getRangeConfig = (range) => {
  const now = new Date();

  if (range === 'day') {
    const start = new Date(now);
    start.setHours(0, 0, 0, 0);
    start.setDate(start.getDate() - 29);
    return { start, dateFormat: '%Y-%m-%d', label: '일별' };
  }

  if (range === 'year') {
    const start = new Date(now.getFullYear() - 4, 0, 1);
    start.setHours(0, 0, 0, 0);
    return { start, dateFormat: '%Y', label: '년별' };
  }

  const start = new Date(now.getFullYear(), now.getMonth() - 11, 1);
  start.setHours(0, 0, 0, 0);
  return { start, dateFormat: '%Y-%m', label: '월별' };
};

const buildPaidOrdersPipeline = (startDate) => [
  {
    $match: {
      paymentStatus: 'paid',
    },
  },
  {
    $addFields: {
      salesDate: {
        $ifNull: ['$paidAt', '$createdAt'],
      },
    },
  },
  {
    $match: {
      salesDate: { $gte: startDate },
    },
  },
];

const getAdminSalesAnalytics = async (req, res) => {
  try {
    const range = VALID_RANGES.includes(req.query.range) ? req.query.range : 'month';
    const { start, dateFormat, label } = getRangeConfig(range);
    const basePipeline = buildPaidOrdersPipeline(start);

    const [timeline, summaryAgg, productSales, allProducts] = await Promise.all([
      Order.aggregate([
        ...basePipeline,
        {
          $group: {
            _id: {
              $dateToString: {
                format: dateFormat,
                date: '$salesDate',
                timezone: 'Asia/Seoul',
              },
            },
            sales: { $sum: '$amounts.finalTotal' },
            orders: { $sum: 1 },
          },
        },
        { $sort: { _id: 1 } },
      ]),
      Order.aggregate([
        ...basePipeline,
        {
          $group: {
            _id: null,
            totalSales: { $sum: '$amounts.finalTotal' },
            orderCount: { $sum: 1 },
          },
        },
      ]),
      Order.aggregate([
        ...basePipeline,
        { $unwind: '$items' },
        {
          $group: {
            _id: '$items.product',
            name: { $first: '$items.name' },
            sku: { $first: '$items.sku' },
            image: { $first: '$items.image' },
            quantitySold: { $sum: '$items.quantity' },
            revenue: { $sum: '$items.lineTotal' },
          },
        },
        { $sort: { quantitySold: -1, revenue: -1 } },
      ]),
      Product.find().select('name sku price image category').sort({ name: 1 }),
    ]);

    const totalSales = summaryAgg[0]?.totalSales ?? 0;
    const orderCount = summaryAgg[0]?.orderCount ?? 0;

    const soldProductMap = new Map(
      productSales.map((item) => [String(item._id), item])
    );

    const topProducts = productSales.slice(0, 5).map((item) => ({
      productId: String(item._id),
      name: item.name,
      sku: item.sku,
      image: item.image,
      quantitySold: item.quantitySold,
      revenue: item.revenue,
    }));

    const slowProducts = [...productSales]
      .sort((a, b) => a.quantitySold - b.quantitySold || a.revenue - b.revenue)
      .slice(0, 5)
      .map((item) => ({
        productId: String(item._id),
        name: item.name,
        sku: item.sku,
        image: item.image,
        quantitySold: item.quantitySold,
        revenue: item.revenue,
      }));

    const unsoldProducts = allProducts
      .filter((product) => !soldProductMap.has(String(product._id)))
      .slice(0, 10)
      .map((product) => ({
        productId: String(product._id),
        name: product.name,
        sku: product.sku,
        price: product.price,
        image: product.image,
        category: product.category,
      }));

    return res.json({
      success: true,
      data: {
        range,
        rangeLabel: label,
        summary: {
          totalSales,
          orderCount,
          averageOrderValue: orderCount > 0 ? Math.round(totalSales / orderCount) : 0,
        },
        timeline: timeline.map((item) => ({
          label: item._id,
          sales: item.sales,
          orders: item.orders,
        })),
        topProducts,
        slowProducts,
        unsoldProducts,
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message || '매출 분석 데이터 조회에 실패했습니다.',
    });
  }
};

module.exports = {
  getAdminSalesAnalytics,
};
