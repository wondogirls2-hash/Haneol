const Product = require('../models/Product');
const { PRODUCT_CATEGORIES, PRODUCT_ELEMENTS } = require('../models/Product');

const validateCategory = (category) => PRODUCT_CATEGORIES.includes(category);
const validateElement = (element) => PRODUCT_ELEMENTS.includes(element);

/** element는 선택 필드. 빈 값/undefined는 "미지정"으로 취급, 그 외에는 오행 5개 중 하나여야 함 */
const normalizeElementInput = (element) => {
  if (element === undefined || element === null) return { provided: false };
  const trimmed = String(element).trim();
  if (!trimmed) return { provided: true, value: undefined };
  return { provided: true, value: trimmed };
};

const validatePrice = (price) => {
  const numericPrice = Number(price);
  return !Number.isNaN(numericPrice) && numericPrice >= 0 ? numericPrice : null;
};

const buildProductFilter = (query) => {
  const { category, search, element } = query;
  const filter = {};

  if (category) {
    if (!validateCategory(category)) {
      return { error: '유효하지 않은 카테고리입니다' };
    }
    filter.category = category;
  }

  if (element) {
    if (!validateElement(element)) {
      return { error: '유효하지 않은 오행입니다' };
    }
    filter.element = element;
  }

  const keyword = search ? String(search).trim() : '';
  if (keyword) {
    filter.$or = [
      { name: { $regex: keyword, $options: 'i' } },
      { sku: { $regex: keyword, $options: 'i' } },
    ];
  }

  return { filter };
};

const parsePagination = (query, defaultLimit = 10) => {
  if (query.all === 'true' || query.limit === 'all') {
    return { page: 1, limit: null, skip: 0, all: true };
  }

  const page = Math.max(1, parseInt(query.page, 10) || 1);
  const limit = Math.max(1, Math.min(50, parseInt(query.limit, 10) || defaultLimit));
  const skip = (page - 1) * limit;

  return { page, limit, skip, all: false };
};

/** Product 모델 필드: sku, name, price, category, image, description */
const resolveProductImage = (req) => {
  if (req.file) {
    return `/uploads/products/${req.file.filename}`;
  }

  const rawImage = req.body?.image;
  return rawImage ? String(rawImage).trim() : '';
};

const createProduct = async (req, res) => {
  try {
    const { sku, name, price, category, description, element } = req.body;
    const image = resolveProductImage(req);

    if (!sku || !name || price === undefined || price === null || !category || !description) {
      return res.status(400).json({
        success: false,
        message: 'SKU, 상품이름, 상품가격, 카테고리, 설명은 모두 필수입니다',
      });
    }

    if (!image) {
      return res.status(400).json({
        success: false,
        message: '상품 이미지를 업로드해 주세요 (image 필드에 Cloudinary URL)',
      });
    }

    const normalizedSku = String(sku).trim().toUpperCase();
    const numericPrice = validatePrice(price);

    if (!normalizedSku) {
      return res.status(400).json({
        success: false,
        message: 'SKU를 입력해 주세요',
      });
    }

    if (numericPrice === null) {
      return res.status(400).json({
        success: false,
        message: '상품가격은 0 이상의 숫자여야 합니다',
      });
    }

    if (!validateCategory(category)) {
      return res.status(400).json({
        success: false,
        message: '카테고리는 부적, 세라믹, 인테리어소품 중 하나여야 합니다',
        data: { categories: PRODUCT_CATEGORIES },
      });
    }

    const normalizedElement = normalizeElementInput(element);
    if (normalizedElement.provided && normalizedElement.value && !validateElement(normalizedElement.value)) {
      return res.status(400).json({
        success: false,
        message: '오행은 목, 화, 토, 금, 수 중 하나여야 합니다',
        data: { elements: PRODUCT_ELEMENTS },
      });
    }

    const existingProduct = await Product.findOne({ sku: normalizedSku });
    if (existingProduct) {
      return res.status(409).json({
        success: false,
        message: '이미 사용 중인 SKU입니다',
      });
    }

    const product = await Product.create({
      sku: normalizedSku,
      name: String(name).trim(),
      price: numericPrice,
      category,
      image,
      description: String(description).trim(),
      ...(normalizedElement.provided ? { element: normalizedElement.value } : {}),
    });

    console.log(`상품 등록 완료: ${product.sku} (${product._id})`);

    res.status(201).json({
      success: true,
      message: '상품 등록 성공',
      data: product,
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: '이미 사용 중인 SKU입니다',
      });
    }

    if (error.name === 'ValidationError') {
      const message = Object.values(error.errors)
        .map((item) => item.message)
        .join(', ');

      return res.status(400).json({
        success: false,
        message,
      });
    }

    res.status(400).json({
      success: false,
      message: error.message,
    });
  }
};

const getProducts = async (req, res) => {
  try {
    const filterResult = buildProductFilter(req.query);

    if (filterResult.error) {
      return res.status(400).json({
        success: false,
        message: filterResult.error,
        data: { categories: PRODUCT_CATEGORIES },
      });
    }

    const pagination = parsePagination(req.query, 10);
    const { filter } = filterResult;

    if (pagination.all) {
      const products = await Product.find(filter).sort({ createdAt: -1 });
      const total = products.length;

      return res.json({
        success: true,
        message: '상품 목록 조회 성공',
        data: {
          total,
          page: 1,
          limit: total,
          totalPages: 1,
          categories: PRODUCT_CATEGORIES,
          products,
        },
      });
    }

    const { page, limit, skip } = pagination;

    const [total, products] = await Promise.all([
      Product.countDocuments(filter),
      Product.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
    ]);

    res.json({
      success: true,
      message: '상품 목록 조회 성공',
      data: {
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit)),
        categories: PRODUCT_CATEGORIES,
        products,
      },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

const getProductById = async (req, res) => {
  try {
    const product = await Product.findById(req.params.id);

    if (!product) {
      return res.status(404).json({
        success: false,
        message: '상품을 찾을 수 없습니다',
      });
    }

    res.json({
      success: true,
      message: '상품 조회 성공',
      data: product,
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: '유효하지 않은 상품 ID입니다',
    });
  }
};

const getProductCategories = (req, res) => {
  res.json({
    success: true,
    message: '카테고리 목록 조회 성공',
    data: PRODUCT_CATEGORIES,
  });
};

const getProductElements = (req, res) => {
  res.json({
    success: true,
    message: '오행 목록 조회 성공',
    data: PRODUCT_ELEMENTS,
  });
};

const updateProduct = async (req, res) => {
  try {
    const { sku, name, price, category, image, description, element } = req.body;
    const product = await Product.findById(req.params.id);

    if (!product) {
      return res.status(404).json({
        success: false,
        message: '상품을 찾을 수 없습니다',
      });
    }

    if (
      sku === undefined &&
      name === undefined &&
      price === undefined &&
      category === undefined &&
      image === undefined &&
      description === undefined &&
      element === undefined
    ) {
      return res.status(400).json({
        success: false,
        message: '수정할 항목을 입력해 주세요',
      });
    }

    if (sku !== undefined) {
      const normalizedSku = String(sku).trim().toUpperCase();

      if (!normalizedSku) {
        return res.status(400).json({
          success: false,
          message: 'SKU를 입력해 주세요',
        });
      }

      const duplicateSku = await Product.findOne({
        sku: normalizedSku,
        _id: { $ne: product._id },
      });

      if (duplicateSku) {
        return res.status(409).json({
          success: false,
          message: '이미 사용 중인 SKU입니다',
        });
      }

      product.sku = normalizedSku;
    }

    if (name !== undefined) {
      const trimmedName = String(name).trim();

      if (!trimmedName) {
        return res.status(400).json({
          success: false,
          message: '상품이름을 입력해 주세요',
        });
      }

      product.name = trimmedName;
    }

    if (price !== undefined) {
      const numericPrice = validatePrice(price);

      if (numericPrice === null) {
        return res.status(400).json({
          success: false,
          message: '상품가격은 0 이상의 숫자여야 합니다',
        });
      }

      product.price = numericPrice;
    }

    if (category !== undefined) {
      if (!validateCategory(category)) {
        return res.status(400).json({
          success: false,
          message: '카테고리는 부적, 세라믹, 인테리어소품 중 하나여야 합니다',
          data: { categories: PRODUCT_CATEGORIES },
        });
      }

      product.category = category;
    }

    if (image !== undefined) {
      const trimmedImage = String(image).trim();

      if (!trimmedImage) {
        return res.status(400).json({
          success: false,
          message: '이미지 URL을 입력해 주세요',
        });
      }

      product.image = trimmedImage;
    }

    if (description !== undefined) {
      const trimmedDescription = String(description).trim();

      if (!trimmedDescription) {
        return res.status(400).json({
          success: false,
          message: '설명을 입력해 주세요',
        });
      }

      product.description = trimmedDescription;
    }

    if (element !== undefined) {
      const normalizedElement = normalizeElementInput(element);

      if (normalizedElement.value && !validateElement(normalizedElement.value)) {
        return res.status(400).json({
          success: false,
          message: '오행은 목, 화, 토, 금, 수 중 하나여야 합니다',
          data: { elements: PRODUCT_ELEMENTS },
        });
      }

      product.element = normalizedElement.value;
    }

    await product.save();

    console.log(`상품 수정 완료: ${product.sku} (${product._id})`);

    res.json({
      success: true,
      message: '상품 수정 성공',
      data: product,
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: '이미 사용 중인 SKU입니다',
      });
    }

    res.status(400).json({
      success: false,
      message: error.message,
    });
  }
};

/** GET /api/admin/products — 관리자 상품 목록 (검색·카테고리·페이지네이션) */
const getAdminProducts = async (req, res) => {
  try {
    const filterResult = buildProductFilter(req.query);

    if (filterResult.error) {
      return res.status(400).json({
        success: false,
        message: filterResult.error,
        data: { categories: PRODUCT_CATEGORIES },
      });
    }

    const { page, limit, skip } = parsePagination(req.query, 3);
    const { filter } = filterResult;

    const [total, products] = await Promise.all([
      Product.countDocuments(filter),
      Product.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
    ]);

    res.json({
      success: true,
      message: '관리자 상품 목록 조회 성공',
      data: {
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit)),
        categories: PRODUCT_CATEGORIES,
        products,
      },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

const deleteProduct = async (req, res) => {
  try {
    const product = await Product.findByIdAndDelete(req.params.id);

    if (!product) {
      return res.status(404).json({
        success: false,
        message: '상품을 찾을 수 없습니다',
      });
    }

    console.log(`상품 삭제 완료: ${product.sku} (${product._id})`);

    res.json({
      success: true,
      message: '상품 삭제 성공',
      data: product,
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: '유효하지 않은 상품 ID입니다',
    });
  }
};

module.exports = {
  createProduct,
  getProducts,
  getAdminProducts,
  getProductById,
  getProductCategories,
  getProductElements,
  updateProduct,
  deleteProduct,
};
