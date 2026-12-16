# dive-orm

과학 잠수 위험 관리 · 잠수 로그북 · 급여 정산 웹앱  
https://scientificdivingkorea.github.io/dive-orm/

## 웹앱 구성
- `index.html` — 앱 본문 (Claude 아티팩트에서 가져옴)
- `manifest.webmanifest`, `icons/` — 홈 화면 아이콘·전체 화면 실행
- `sw.js` — 오프라인 실행, 인터넷이 되면 항상 최신 버전
- `pwa.js` — 전체 백업/불러오기, 설치 안내, 업데이트 알림

## 아티팩트 새 버전 반영하기
아티팩트 HTML을 `index.html`에 그냥 덮어쓰지 말고 아래처럼 넣어야 웹앱 기능이 유지됩니다.

```
python3 tools/build.py <아티팩트.html>
```
