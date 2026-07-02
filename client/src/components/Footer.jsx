import { Link } from 'react-router-dom'

function Footer() {
  const year = new Date().getFullYear()

  return (
    <footer id="support" className="bg-primary text-on-primary">
      <div className="mx-auto max-w-container-max px-margin-mobile py-section-gap md:px-margin-desktop">
        <div className="grid grid-cols-1 gap-10 sm:grid-cols-3">
          <div>
            <p className="font-headline-md text-headline-md">한얼</p>
            <p className="mt-1 font-label-sm text-label-sm uppercase tracking-[0.2em] text-on-primary/60">
              HANEOL
            </p>
            <p className="mt-4 max-w-xs font-body-md text-body-md text-on-primary/80">
              오행의 균형에서 길어 올린 오브제로, 일상에 조용한 기운을 더하는 브랜드입니다.
            </p>
          </div>

          <div>
            <p className="font-label-md text-label-md uppercase tracking-[0.05em] text-on-primary/60">
              바로가기
            </p>
            <ul className="mt-4 flex flex-col gap-3">
              <li>
                <Link to="/" className="font-body-md text-body-md hover:text-on-primary/80">
                  상점
                </Link>
              </li>
              <li>
                <Link to="/cart" className="font-body-md text-body-md hover:text-on-primary/80">
                  장바구니
                </Link>
              </li>
              <li>
                <Link to="/orders" className="font-body-md text-body-md hover:text-on-primary/80">
                  주문내역
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <p className="font-label-md text-label-md uppercase tracking-[0.05em] text-on-primary/60">
              고객센터
            </p>
            <ul className="mt-4 flex flex-col gap-3 font-body-md text-body-md text-on-primary/80">
              <li>이메일 : support@haneul.kr</li>
              <li>운영시간 : 평일 10:00 – 18:00</li>
              <li>주말·공휴일 휴무</li>
            </ul>
          </div>
        </div>

        <div className="mt-12 flex flex-col gap-2 border-t border-on-primary/20 pt-6 font-label-sm text-label-sm text-on-primary/60 sm:flex-row sm:items-center sm:justify-between">
          <p>© {year} 한얼 HANEOL. All rights reserved.</p>
          <p>이용약관 · 개인정보처리방침</p>
        </div>
      </div>
    </footer>
  )
}

export default Footer
