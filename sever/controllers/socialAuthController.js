const crypto = require('crypto');
const User = require('../models/User');
const {
  generateToken,
  JWT_EXPIRES_IN,
  JWT_AUTO_LOGIN_EXPIRES_IN,
} = require('../utils/jwt');

const oauthStates = new Map();
const STATE_TTL_MS = 10 * 60 * 1000;

const cleanupStates = () => {
  const now = Date.now();
  for (const [state, value] of oauthStates.entries()) {
    if (value.expiresAt <= now) {
      oauthStates.delete(state);
    }
  }
};

const sendSocialLoginResponse = (res, user, autoLogin) => {
  const token = generateToken(user, autoLogin);

  res.json({
    success: true,
    message: '소셜 로그인 성공',
    data: user,
    token,
    autoLogin: !!autoLogin,
    expiresIn: autoLogin ? JWT_AUTO_LOGIN_EXPIRES_IN : JWT_EXPIRES_IN,
  });
};

const findOrCreateSocialUser = async ({ provider, providerId, email, name, phone }) => {
  let user = await User.findOne({ provider, providerId });
  if (user) {
    return user;
  }

  const normalizedEmail = email?.trim().toLowerCase();

  if (normalizedEmail) {
    const existingByEmail = await User.findOne({ email: normalizedEmail });
    if (existingByEmail) {
      if (existingByEmail.provider !== provider) {
        existingByEmail.providerId = providerId;
        if (existingByEmail.provider === 'local') {
          existingByEmail.provider = provider;
        }
        await existingByEmail.save();
        return existingByEmail;
      }
    } else {
      return User.create({
        email: normalizedEmail,
        name: name?.trim() || '소셜회원',
        phone: phone?.trim() || '',
        address: '',
        provider,
        providerId,
        user_type: 'customer',
      });
    }
  }

  const fallbackEmail = `${provider}_${providerId}@social.local`;

  return User.create({
    email: fallbackEmail,
    name: name?.trim() || '소셜회원',
    phone: phone?.trim() || '',
    address: '',
    provider,
    providerId,
    user_type: 'customer',
  });
};

const kakaoLogin = async (req, res) => {
  try {
    const { accessToken, autoLogin = false } = req.body;

    if (!accessToken) {
      return res.status(400).json({
        success: false,
        message: '카카오 accessToken이 필요합니다',
      });
    }

    const profileResponse = await fetch('https://kapi.kakao.com/v2/user/me', {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/x-www-form-urlencoded;charset=utf-8',
      },
    });

    const profile = await profileResponse.json();

    if (!profileResponse.ok) {
      return res.status(401).json({
        success: false,
        message: profile.msg || '카카오 로그인에 실패했습니다',
      });
    }

    const providerId = String(profile.id);
    const kakaoAccount = profile.kakao_account || {};
    const email = kakaoAccount.email;
    const name = profile.properties?.nickname || kakaoAccount.profile?.nickname;
    const phone = kakaoAccount.phone_number;

    const user = await findOrCreateSocialUser({
      provider: 'kakao',
      providerId,
      email,
      name,
      phone,
    });

    console.log(`카카오 로그인 성공: ${user.email} (${user._id})`);
    sendSocialLoginResponse(res, user, autoLogin);
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

const getNaverAuthUrl = (req, res) => {
  try {
    const clientId = process.env.NAVER_CLIENT_ID;
    const redirectUri = process.env.NAVER_REDIRECT_URI;

    if (!clientId || !redirectUri) {
      return res.status(503).json({
        success: false,
        message: '네이버 로그인 설정이 필요합니다. NAVER_CLIENT_ID, NAVER_REDIRECT_URI를 .env에 추가해 주세요.',
      });
    }

    cleanupStates();

    const state = crypto.randomBytes(16).toString('hex');
    oauthStates.set(state, {
      autoLogin: !!req.query.autoLogin,
      expiresAt: Date.now() + STATE_TTL_MS,
    });

    const params = new URLSearchParams({
      response_type: 'code',
      client_id: clientId,
      redirect_uri: redirectUri,
      state,
    });

    res.json({
      success: true,
      url: `https://nid.naver.com/oauth2.0/authorize?${params.toString()}`,
      state,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

const naverCallback = async (req, res) => {
  const clientUrl = process.env.CLIENT_URL || 'http://localhost:5173';

  try {
    const { code, state, error, error_description: errorDescription } = req.query;

    if (error) {
      return res.redirect(
        `${clientUrl}/#/social/callback?error=${encodeURIComponent(errorDescription || error)}`
      );
    }

    if (!code || !state) {
      return res.redirect(
        `${clientUrl}/#/social/callback?error=${encodeURIComponent('네이버 인증 정보가 없습니다')}`
      );
    }

    const savedState = oauthStates.get(state);
    oauthStates.delete(state);

    if (!savedState || savedState.expiresAt < Date.now()) {
      return res.redirect(
        `${clientUrl}/#/social/callback?error=${encodeURIComponent('인증 시간이 만료되었습니다')}`
      );
    }

    const clientId = process.env.NAVER_CLIENT_ID;
    const clientSecret = process.env.NAVER_CLIENT_SECRET;
    const redirectUri = process.env.NAVER_REDIRECT_URI;

    const tokenParams = new URLSearchParams({
      grant_type: 'authorization_code',
      client_id: clientId,
      client_secret: clientSecret,
      code,
      state,
    });

    const tokenResponse = await fetch(
      `https://nid.naver.com/oauth2.0/token?${tokenParams.toString()}`,
      { method: 'GET' }
    );
    const tokenData = await tokenResponse.json();

    if (!tokenResponse.ok || !tokenData.access_token) {
      return res.redirect(
        `${clientUrl}/#/social/callback?error=${encodeURIComponent(
          tokenData.error_description || '네이버 토큰 발급에 실패했습니다'
        )}`
      );
    }

    const profileResponse = await fetch('https://openapi.naver.com/v1/nid/me', {
      headers: {
        Authorization: `Bearer ${tokenData.access_token}`,
      },
    });
    const profileData = await profileResponse.json();
    const profile = profileData.response;

    if (!profileResponse.ok || !profile) {
      return res.redirect(
        `${clientUrl}/#/social/callback?error=${encodeURIComponent('네이버 사용자 정보를 가져오지 못했습니다')}`
      );
    }

    const user = await findOrCreateSocialUser({
      provider: 'naver',
      providerId: profile.id,
      email: profile.email,
      name: profile.name || profile.nickname,
      phone: profile.mobile,
    });

    const token = generateToken(user, savedState.autoLogin);
    console.log(`네이버 로그인 성공: ${user.email} (${user._id})`);

    const redirectParams = new URLSearchParams({
      token,
      autoLogin: String(savedState.autoLogin),
      message: '네이버 로그인 성공',
    });

    res.redirect(`${clientUrl}/#/social/callback?${redirectParams.toString()}`);
  } catch (error) {
    res.redirect(
      `${clientUrl}/#/social/callback?error=${encodeURIComponent(error.message || '네이버 로그인 실패')}`
    );
  }
};

module.exports = {
  kakaoLogin,
  getNaverAuthUrl,
  naverCallback,
};
