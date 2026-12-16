
const int TURN_BUTTON = 2;
const int CLIMB_BUTTON = 3;

// 버튼 접점 튐 방지 시간
const unsigned long DEBOUNCE = 15;

struct Button {
  int pin;
  char key;
  bool lastReading;
  bool stableState;
  unsigned long changedAt;
};

Button turnButton = {
  TURN_BUTTON, 'A', HIGH, HIGH, 0
};

Button climbButton = {
  CLIMB_BUTTON, 'D', HIGH, HIGH, 0
};

void setup() {

  Serial.begin(9600);

  pinMode(TURN_BUTTON, INPUT_PULLUP);
  pinMode(CLIMB_BUTTON, INPUT_PULLUP);

  Serial.println("READY");

}

void checkButton(Button &b) {

  bool reading = digitalRead(b.pin);

  if (reading != b.lastReading) {

    b.changedAt = millis();
    b.lastReading = reading;

  }

  if (millis() - b.changedAt >= DEBOUNCE) {

    if (reading != b.stableState) {

      b.stableState = reading;

      // 버튼을 누르는 순간에만 신호 전송
      if (b.stableState == LOW) {

        Serial.println(b.key);

      }

    }

  }

}

void loop() {

  checkButton(turnButton);
  checkButton(climbButton);

}
