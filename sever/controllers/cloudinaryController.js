const crypto = require('crypto');

const signCloudinaryParams = (req, res) => {
  try {
    const apiSecret = process.env.CLOUDINARY_API_SECRET;

    if (!apiSecret) {
      return res.status(503).json({
        success: false,
        message:
          '서버에 CLOUDINARY_API_SECRET이 없습니다. sever/.env를 설정하거나 Cloudinary 프리셋을 Unsigned로 변경해 주세요.',
      });
    }

    const { paramsToSign } = req.body;

    if (!paramsToSign || typeof paramsToSign !== 'object') {
      return res.status(400).json({
        success: false,
        message: '서명할 파라미터가 없습니다.',
      });
    }

    const sorted = Object.keys(paramsToSign)
      .sort()
      .map((key) => `${key}=${paramsToSign[key]}`)
      .join('&');

    const signature = crypto.createHash('sha1').update(sorted + apiSecret).digest('hex');

    res.json({
      success: true,
      message: 'Cloudinary 서명 생성 성공',
      data: { signature },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

module.exports = { signCloudinaryParams };
