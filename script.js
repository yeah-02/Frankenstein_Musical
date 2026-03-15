const videoElement = document.getElementById('webcam');
const statusText = document.getElementById('status-text');

// 카메라 활성화
async function setupCamera() {
    try {
        const stream = await navigator.mediaDevices.getUserMedia({
            video: { width: 640, height: 480 },
            audio: false
        });
        videoElement.srcObject = stream;
        return new Promise((resolve) => {
            videoElement.onloadedmetadata = () => {
                resolve(videoElement);
            };
        });
    } catch (error) {
        statusText.innerText = "❌ 카메라 권한이 거부되었거나 장치를 찾을 수 없습니다.";
        console.error(error);
    }
}

// MediaPipe Hands 초기화
async function initMediaPipe() {
    statusText.innerText = "⏳ 손 인식 AI 모델을 불러오는 중입니다...";

    // CDN에서 Hands 모델 불러오기
    const hands = new window.Hands({
        locateFile: (file) => {
            return `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`;
        }
    });

    hands.setOptions({
        maxNumHands: 1, // 양손 중 하나만 추적
        modelComplexity: 1, // 정확도와 속도 밸런스
        minDetectionConfidence: 0.5,
        minTrackingConfidence: 0.5
    });

    hands.onResults(onResults);

    // 카메라 프레임마다 MediaPipe 처리 실행
    const camera = new window.Camera(videoElement, {
        onFrame: async () => {
            await hands.send({ image: videoElement });
        },
        width: 640,
        height: 480
    });

    camera.start();
    statusText.innerText = "✨ 준비 완료! 화면 바깥에서 손끝을 움직여보세요.";
}

// 손이 인식될 때마다 호출되는 함수
function onResults(results) {
    if (results.multiHandLandmarks && results.multiHandLandmarks.length > 0) {
        // 0번째 손 (추적된 한 손)
        const landmarks = results.multiHandLandmarks[0];

        // 검지 손가락 끝 (Index Finger Tip 좌표, 8번 인덱스)
        const indexTip = landmarks[8];

        // 좌표는 0.0 ~ 1.0 비율이므로 브라우저 창 크기에 곱해서 실제 픽셀 위치 도출
        // X축 반전 (1 - x)
        const xPos = (1 - indexTip.x) * window.innerWidth;
        const yPos = indexTip.y * window.innerHeight;

        // CSS :root의 커스텀 변수를 업데이트 (이 변수들이 스포트라이트 위치를 이동시킴)
        document.documentElement.style.setProperty('--spotlight-x', `${xPos}px`);
        document.documentElement.style.setProperty('--spotlight-y', `${yPos}px`);

        // 스포트라이트가 캐릭터를 향할 때 나타나게 하는 로직
        checkCharacterReveal(xPos, yPos);
    }
}

// 스포트라이트와 캐릭터의 충돌 판정 및 투명도 조절
function checkCharacterReveal(spotX, spotY) {
    // 조명의 시각적 크기는 작지만, 중심까지 완벽히 안 가도 인식되도록
    // 인식 반경(Hitbox)을 조명 크기보다 넉넉하게 100 정도로 살짝 키웠습니다.
    const spotlightRadius = 100;

    // 1. Maruta -> Desk + Created
    // 마루타 영역 근처에 가면 마루타 흐려지고, Created와 Desk가 같이 등장
    toggleVisibility(spotX, spotY, '#char-maruta', ['#char-created', '#obj-desk'], spotlightRadius);

    // 2. Machine -> Machine Working
    // 기계 영역 근처에 가면 기본 기계가 흐려지고, 작동하는 기계 등장
    toggleVisibility(spotX, spotY, '#obj-machine', ['#obj-machine-working'], spotlightRadius);

    // 3. Victor Reveal
    // 우측 하단 빅터 영역에 조명이 닿으면 드러남
    revealOnly(spotX, spotY, '#char-victor', spotlightRadius);
}

// 단일 요소를 나타나게/사라지게 하는 함수
function revealOnly(spotX, spotY, targetSelector, radius) {
    const targetEl = document.querySelector(targetSelector);
    if (!targetEl) return;
    const rect = targetEl.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;
    const distance = Math.sqrt(Math.pow(centerX - spotX, 2) + Math.pow(centerY - spotY, 2));
    targetEl.style.opacity = distance < radius ? '1' : '0';
}

// 두 요소 간의 페이드 전환을 관리하는 헬퍼 함수
function toggleVisibility(spotX, spotY, baseSelector, revealSelectors, radius) {
    const baseEl = document.querySelector(baseSelector);
    if (!baseEl) return;

    // 기준 요소(base)의 중심점 계산
    const rect = baseEl.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;

    // 스포트라이트 중심과 대상 중심 간의 거리 계산
    const distance = Math.sqrt(Math.pow(centerX - spotX, 2) + Math.pow(centerY - spotY, 2));

    if (distance < radius) {
        // 스포트라이트에 닿으면 기본 이미지는 흐려지고 숨겨진 이미지들이 나타남
        baseEl.style.opacity = '0';
        revealSelectors.forEach(selector => {
            const el = document.querySelector(selector);
            if (el) el.style.opacity = '1';
        });
    } else {
        // 벗어나면 기본 이미지만 보이고 밝혀졌던 건 숨김
        baseEl.style.opacity = '1';
        revealSelectors.forEach(selector => {
            const el = document.querySelector(selector);
            if (el) el.style.opacity = '0';
        });
    }
}

// 개발 및 테스트 보조용: 마우스로도 스포트라이트가 움직이게 설정하려면 아래 주석을 풉니다.
/*
document.addEventListener('mousemove', (e) => {
  document.documentElement.style.setProperty('--spotlight-x', `${e.clientX}px`);
  document.documentElement.style.setProperty('--spotlight-y', `${e.clientY}px`);
});
*/

// 메인 함수 실행
async function main() {
    await setupCamera();
    videoElement.play();
    await initMediaPipe();
}

main();
