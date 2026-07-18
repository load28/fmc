import { Link, createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/')({
  component: Landing,
})

function Landing() {
  return (
    <div>
      <section className="hero">
        <h1>
          FM2026 세이브를 <em>브라우저에서</em> 열어보세요
        </h1>
        <p>
          세이브 파일을 선택하면 Rust로 작성된 WebAssembly 파서가 브라우저 안에서 직접
          분석합니다. 선수들의 능력치, 숨겨진 능력치, 잠재력(CA/PA)까지 게임과 같은
          화면으로 확인하고 강력한 검색 문법으로 원하는 선수를 바로 찾아보세요.
        </p>
        <div className="cta">
          <Link to="/analyzer" className="btn primary">
            분석기 열기
          </Link>
          <Link to="/guide" className="btn">
            사용 가이드
          </Link>
        </div>
      </section>

      <section className="features">
        <div className="panel feature">
          <h4>100% 로컬 파싱</h4>
          <p>
            세이브 파일은 서버로 전송되지 않습니다. Rust → WebAssembly 파서가 압축 해제부터
            선수 레코드 추출까지 전부 브라우저에서 수행합니다.
          </p>
        </div>
        <div className="panel feature">
          <h4>게임과 같은 프로필 뷰</h4>
          <p>
            기술·정신·신체(골키퍼는 골키핑) 능력치를 FM 색상 규칙 그대로, CA/PA 별점과
            함께 보여줍니다.
          </p>
        </div>
        <div className="panel feature">
          <h4>히든 능력치 공개</h4>
          <p>
            경기력 일관성, 중요 경기, 부상 성향, 다재다능 같은 게임에서 숨겨진 수치와
            잠재 능력을 확인할 수 있습니다.
          </p>
        </div>
        <div className="panel feature">
          <h4>강력한 검색</h4>
          <p>
            <code>pa&gt;=170 나이&lt;21 pos:st</code> 같은 조건식으로 즉시 필터링. 이름·클럽·국적
            검색과 능력치 조건을 자유롭게 조합하세요.
          </p>
        </div>
      </section>
    </div>
  )
}
