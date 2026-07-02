const KAKAO_SDK_URL = 'https://t1.kakaocdn.net/kakao_js_sdk/2.7.4/kakao.min.js';

function loadKakaoSDK() {
  if (window.Kakao) {
    return Promise.resolve(window.Kakao);
  }

  return new Promise((resolve, reject) => {
    const existingScript = document.querySelector(`script[src="${KAKAO_SDK_URL}"]`);

    if (existingScript) {
      existingScript.addEventListener('load', () => resolve(window.Kakao));
      existingScript.addEventListener('error', () =>
        reject(new Error('카카오 SDK를 불러올 수 없습니다.'))
      );
      return;
    }

    const script = document.createElement('script');
    script.src = KAKAO_SDK_URL;
    script.async = true;
    script.onload = () => resolve(window.Kakao);
    script.onerror = () => reject(new Error('카카오 SDK를 불러올 수 없습니다.'));
    document.head.appendChild(script);
  });
}

export async function loginWithKakao() {
  const jsKey = import.meta.env.VITE_KAKAO_JS_KEY;

  if (!jsKey) {
    throw new Error(
      '카카오 로그인 키가 없습니다. client/.env에 VITE_KAKAO_JS_KEY를 설정해 주세요.'
    );
  }

  const Kakao = await loadKakaoSDK();

  if (!Kakao.isInitialized()) {
    Kakao.init(jsKey);
  }

  return new Promise((resolve, reject) => {
    Kakao.Auth.login({
      success: (authObj) => resolve(authObj.access_token),
      fail: (err) =>
        reject(new Error(err.error_description || err.error || '카카오 로그인에 실패했습니다.')),
    });
  });
}
