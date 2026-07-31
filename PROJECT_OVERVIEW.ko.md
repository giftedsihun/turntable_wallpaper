# LP Wallpaper 프로젝트 문서

## 프로젝트 목적

LP Wallpaper는 Windows 데스크톱을 배경으로 사용하는 Electron 기반 턴테이블
앱입니다. 로컬 음악 또는 Windows 데스크톱 오디오의 변화에 맞춰 2D/3D
턴테이블을 움직이는 것을 목표로 합니다.

## 파일과 구성

| 경로 | 설명 |
| --- | --- |
| `src/main/index.ts` | Electron 메인 프로세스, 창 생성, IPC, Windows 데스크톱 오디오 루프백 요청 처리 |
| `src/main/wallpaper.ts` | Windows 배경화면 모드 적용과 대체 창 모드 처리 |
| `src/main/tray.ts` | 시스템 트레이 메뉴와 앱 제어 |
| `src/main/store.ts` | 사용자 설정과 마지막 재생 상태의 영구 저장 |
| `src/preload/index.ts` | 렌더러에 노출하는 제한된 IPC API |
| `src/renderer/main.ts` | 사용자 화면, 재생 목록, 오디오 분석, 모델 선택, 온라인 검색 연결 |
| `src/renderer/style.css` | 턴테이블 앱의 화면 스타일 |
| `src/renderer/turntables/TurntableRenderer.ts` | 2D/3D 렌더러가 공유하는 인터페이스 |
| `src/renderer/turntables/turntable2d/Turntable2D.ts` | CSS 기반 2D 턴테이블 |
| `src/renderer/turntables/turntable3d/Turntable3D.ts` | Three.js와 GLB 기반 3D 턴테이블 |
| `resources/models/` | 앱에 포함되는 GLB 턴테이블 모델 |
| `CREDITS.md` | 포함 모델의 제작자, 출처, 라이선스 |
| `package.json` | 의존성, 실행, 빌드, 패키징 명령 |

## 현재 구현된 기능

### 재생과 라이브러리

- MP3, WAV, M4A, OGG, FLAC, AAC 로컬 파일 선택과 재생
- 파일 선반 목록과 턴테이블로 드래그 앤 드롭
- 재생, 일시정지, 이전/다음 곡, 탐색, 음소거
- 마지막 트랙과 재생 위치, 선택한 턴테이블 타입/모델 저장

### 시각화

- CSS 애니메이션 기반 2D 턴테이블
- Three.js 기반 3D 턴테이블과 GLB 모델 로드
- 기본 포함 모델 선택: 실사형 Audio-Technica AT-LP120XBT 및 3종의 CC-BY 모델
- 사용자가 보유한 `.glb` 모델을 선택해 추가 가능
- 실사형 GLB에 공통 레코드 노드가 없는 경우에도 회전이 보이도록 반응형 레코드 레이어 추가
- 로컬 오디오 분석에 따라 회전 속도 변경

### Windows 연동

- Windows 시작 시 배경화면 모드를 우선 적용
- 선택적 `electron-as-wallpaper` 어댑터 사용 시 실제 데스크톱 배경 연결 시도
- 네이티브 어댑터가 없을 때는 클릭 가능한 데스크톱 크기 대체 창 사용
- 시스템 트레이에서 창 표시, 재생 제어, 파일 선택, 모드/렌더러 전환, 종료
- 절전/복귀 시 렌더링 일시정지 신호 전달
- Windows 데스크톱 오디오 루프백 분석을 앱 시작 시 자동 요청

### 온라인 탐색

- 장르 선택 후 YouTube, SoundCloud, Spotify의 공식 검색 결과를 기본 브라우저로 열기
- 서비스 페이지 크롤링, 음원 추출, 앱 내 스트리밍은 구현하지 않음

## 실행과 빌드

```bash
npm install
npm start
```

```bash
npm run build
npm run dist
```

`npm run build`는 렌더러와 Electron 프로세스를 컴파일하고,
`resources/models/*.glb`를 `dist/renderer/models/`로 복사합니다.

## 제한 사항과 알려진 상태

- 데스크톱 오디오 캡처는 Windows/Electron 권한 및 드라이버에 따라 달라질 수 있습니다.
  최초 실행 시 Windows가 요청하는 화면/시스템 오디오 공유 승인은 사용자가 직접 허용해야 합니다.
- `electron-as-wallpaper`는 네이티브 빌드가 필요한 선택 의존성입니다. 현재 환경에서 해당
  네이티브 어댑터를 검증하지 못했으므로, 대체 창이 항상 아이콘 뒤 WorkerW에 붙는다고 보장할 수 없습니다.
- 외부 GLB는 공통된 메쉬 이름이나 애니메이션 구조가 없으므로, 모델 내부의 실제 플래터/톤암을
  자동으로 찾아 회전시키지는 않습니다.
- 시스템 오디오 모드는 오디오 레벨만 분석하며, 재생 중인 곡 제목을 식별하거나 오디오를 녹음하지 않습니다.
- `npm audit`에서 개발 의존성을 포함한 취약점 보고가 남아 있으며 별도 업데이트가 필요합니다.

## 다음 구현 계획

### 우선순위 높음

- Windows WorkerW/Progman 연결을 실제 환경에서 검증하고, 어댑터 설치와 실패 안내 개선
- 데스크톱 오디오 캡처의 권한 상태, 연결 실패 원인, 재연결 UI 개선
- GLB 모델별 플래터와 톤암 위치를 정의하는 모델 메타데이터를 추가해 자연스러운 회전 구현
- 3D 모델 로딩 진행 상태와 오류 화면 추가

### 재생 경험

- 앨범 아트와 메타데이터 읽기
- 재생 목록 저장, 정렬, 검색, 폴더 단위 가져오기
- 오디오 주파수별 이퀄라이저/조명 반응과 시각 효과
- 다중 모니터 선택과 모니터별 배경화면 배치

### 서비스 연동

- YouTube, SoundCloud, Spotify의 공식 API 또는 공식 임베드 기반 탐색 기능 검토
- OAuth 로그인과 사용자 동의가 필요한 서비스 기능은 서비스 정책에 맞춰 별도 구현
- 음원 크롤링이나 보호된 스트림 추출은 구현하지 않음

### 배포와 품질

- Windows 설치 파일(NSIS) 생성 및 서명 검토
- 자동 업데이트와 충돌/오류 로그 수집
- 렌더러 단위 테스트, IPC 통합 테스트, 실제 Windows 환경 수동 테스트
- Three.js 청크 분리로 초기 번들 크기 최적화

## 3D 모델 라이선스

배포 시 `CREDITS.md`를 반드시 함께 유지해야 합니다. 포함된 Poly Pizza 모델은
CC-BY 3.0 조건을 따르며, Audio-Technica 모델은 사용자가 Blendkit/Blender에서
내보낸 자산입니다. 추가 모델은 각 원본 서비스의 라이선스와 사용 조건을 확인해야 합니다.
