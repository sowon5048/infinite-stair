
import serial
import pyautogui
import time

# 아두이노 포트 설정
PORT = "COM5"
BAUD_RATE = 9600

# 키보드 입력 사이의 기본 지연 제거
pyautogui.PAUSE = 0

arduino = serial.Serial(
    PORT,
    BAUD_RATE,
    timeout=0.1
)

# 아두이노 초기화 대기
time.sleep(2)

arduino.reset_input_buffer()

print("================================")
print("CODE 오락실 - 무한의 계단")
print("아두이노 연결 완료")
print("빨간색 버튼 : A")
print("파란색 버튼 : D")
print("================================")

try:

    while True:

        line = arduino.readline()

        signal = line.decode(
            "ascii",
            errors="ignore"
        ).strip()

        if signal == "A":

            pyautogui.press("a")
            print("방향 전환 : A")

        elif signal == "D":

            pyautogui.press("d")
            print("올라가기 : D")

except KeyboardInterrupt:

    print("프로그램 종료")

finally:

    arduino.close()
