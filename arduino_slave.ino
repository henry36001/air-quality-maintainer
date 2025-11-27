#include <IRremote.h>

#define PIN_IR_SEND 3
#define PIN_RELAY   7
#define PIN_GREEN   8
#define PIN_YELLOW  9
#define PIN_RED     10
#define PIN_IR_RECV 11

// Replace with codes learned from "Learn Mode"
#define IR_CODE_TEST 0xFFA25D 

void setup() {
  Serial.begin(9600);
  IrSender.begin(PIN_IR_SEND);
  IrReceiver.begin(PIN_IR_RECV, ENABLE_LED_FEEDBACK);
  
  pinMode(PIN_RELAY, OUTPUT);
  pinMode(PIN_GREEN, OUTPUT);
  pinMode(PIN_YELLOW, OUTPUT);
  pinMode(PIN_RED, OUTPUT);

  setMode('N'); 
}

void loop() {
  if (Serial.available() > 0) {
    char command = Serial.read();
    
    if (command == 'R') {
      int state = digitalRead(PIN_RELAY);
      digitalWrite(PIN_RELAY, !state);
    }
    else if (command == 'S') {
      digitalWrite(PIN_YELLOW, HIGH);
      IrSender.sendNEC(0x00, IR_CODE_TEST, 0);
      delay(200);
      digitalWrite(PIN_YELLOW, LOW);
    }
    else if (command == 'L') {
      digitalWrite(PIN_RED, HIGH);
      unsigned long startTime = millis();
      while(millis() - startTime < 5000) {
        if (IrReceiver.decode()) {
            Serial.print("HEX: 0x");
            Serial.println(IrReceiver.decodedIRData.decodedRawData, HEX);
            digitalWrite(PIN_RED, LOW);
            digitalWrite(PIN_GREEN, HIGH); delay(500); digitalWrite(PIN_GREEN, LOW);
            IrReceiver.resume();
            break;
        }
      }
      digitalWrite(PIN_RED, LOW);
    }
    else {
      setMode(command);
    }
  }
}

void setMode(char mode) {
  digitalWrite(PIN_GREEN, LOW); digitalWrite(PIN_YELLOW, LOW); digitalWrite(PIN_RED, LOW); digitalWrite(PIN_RELAY, LOW);
  switch (mode) {
    case 'N': digitalWrite(PIN_GREEN, HIGH); break;
    case 'W': digitalWrite(PIN_YELLOW, HIGH); digitalWrite(PIN_RELAY, HIGH); break;
    case 'D': digitalWrite(PIN_RED, HIGH); digitalWrite(PIN_RELAY, HIGH); break;
  }
}