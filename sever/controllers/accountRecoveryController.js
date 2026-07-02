const User = require('../models/User');
const PasswordResetCode = require('../models/PasswordResetCode');
const maskEmail = require('../utils/maskEmail');
const { normalizePhone } = require('../utils/phone');

const RESET_CODE_TTL_MS = 10 * 60 * 1000;

const findUserByNameAndPhone = async (name, phone) => {
  const normalizedPhone = normalizePhone(phone);
  const users = await User.find({ name: name.trim() });

  return users.find((user) => normalizePhone(user.phone) === normalizedPhone);
};

const findEmail = async (req, res) => {
  try {
    const { name, phone } = req.body;

    if (!name || !phone) {
      return res.status(400).json({
        success: false,
        message: '성명과 휴대전화 번호는 필수입니다',
      });
    }

    const user = await findUserByNameAndPhone(name, phone);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: '일치하는 회원 정보를 찾을 수 없습니다',
      });
    }

    res.json({
      success: true,
      message: '아이디(이메일)를 찾았습니다',
      data: {
        email: user.email,
        maskedEmail: maskEmail(user.email),
      },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

const requestPasswordReset = async (req, res) => {
  try {
    const { email, name, phone } = req.body;

    if (!email || !name || !phone) {
      return res.status(400).json({
        success: false,
        message: '이메일, 성명, 휴대전화 번호는 필수입니다',
      });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const user = await User.findOne({ email: normalizedEmail });

    if (!user) {
      return res.status(404).json({
        success: false,
        message: '일치하는 회원 정보를 찾을 수 없습니다',
      });
    }

    if (user.name.trim() !== name.trim()) {
      return res.status(404).json({
        success: false,
        message: '일치하는 회원 정보를 찾을 수 없습니다',
      });
    }

    if (normalizePhone(user.phone) !== normalizePhone(phone)) {
      return res.status(404).json({
        success: false,
        message: '일치하는 회원 정보를 찾을 수 없습니다',
      });
    }

    if (user.provider !== 'local' || !user.password) {
      return res.status(400).json({
        success: false,
        message: `${user.provider === 'naver' ? '네이버' : '카카오'} 소셜 로그인 계정은 해당 서비스에서 비밀번호를 변경해 주세요`,
      });
    }

    const code = String(Math.floor(100000 + Math.random() * 900000));

    await PasswordResetCode.deleteMany({ email: normalizedEmail });
    await PasswordResetCode.create({
      email: normalizedEmail,
      code,
      expiresAt: new Date(Date.now() + RESET_CODE_TTL_MS),
    });

    console.log(`비밀번호 재설정 코드 발급: ${normalizedEmail} → ${code}`);

    const response = {
      success: true,
      message: '인증번호가 발급되었습니다. 10분 이내에 입력해 주세요.',
      expiresInMinutes: 10,
    };

    if (process.env.NODE_ENV !== 'production') {
      response.devCode = code;
    }

    res.json(response);
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

const resetPassword = async (req, res) => {
  try {
    const { email, code, newPassword } = req.body;

    if (!email || !code || !newPassword) {
      return res.status(400).json({
        success: false,
        message: '이메일, 인증번호, 새 비밀번호는 필수입니다',
      });
    }

    if (newPassword.length < 6) {
      return res.status(400).json({
        success: false,
        message: '비밀번호는 6자 이상이어야 합니다',
      });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const resetRecord = await PasswordResetCode.findOne({ email: normalizedEmail }).sort({
      createdAt: -1,
    });

    if (!resetRecord) {
      return res.status(400).json({
        success: false,
        message: '인증번호를 먼저 요청해 주세요',
      });
    }

    if (resetRecord.expiresAt < new Date()) {
      return res.status(400).json({
        success: false,
        message: '인증번호가 만료되었습니다. 다시 요청해 주세요',
      });
    }

    if (resetRecord.code !== String(code).trim()) {
      return res.status(400).json({
        success: false,
        message: '인증번호가 올바르지 않습니다',
      });
    }

    const user = await User.findOne({ email: normalizedEmail }).select('+password');

    if (!user) {
      return res.status(404).json({
        success: false,
        message: '사용자를 찾을 수 없습니다',
      });
    }

    user.password = newPassword;
    await user.save();
    await PasswordResetCode.deleteMany({ email: normalizedEmail });

    res.json({
      success: true,
      message: '비밀번호가 변경되었습니다. 새 비밀번호로 로그인해 주세요.',
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

module.exports = {
  findEmail,
  requestPasswordReset,
  resetPassword,
};
