export function openKakaoPostcode(onComplete) {
  if (!window.kakao?.Postcode) {
    throw new Error('Kakao 우편번호 서비스를 불러올 수 없습니다.')
  }

  new window.kakao.Postcode({
    oncomplete(data) {
      let extraAddr = ''

      const addr =
        data.userSelectedType === 'R' ? data.roadAddress : data.jibunAddress

      if (data.userSelectedType === 'R') {
        if (data.bname !== '' && /[동|로|가]$/g.test(data.bname)) {
          extraAddr += data.bname
        }
        if (data.buildingName !== '' && data.apartment === 'Y') {
          extraAddr += extraAddr !== '' ? `, ${data.buildingName}` : data.buildingName
        }
        if (extraAddr !== '') {
          extraAddr = ` (${extraAddr})`
        }
      }

      onComplete({
        zipCode: data.zonecode,
        baseAddress: `${addr}${extraAddr}`,
      })
    },
  }).open()
}
