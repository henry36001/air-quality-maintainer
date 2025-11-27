#include <WiFi.h>
#include <PubSubClient.h>
#include <Adafruit_GFX.h>
#include <Adafruit_SSD1306.h>
#include <DHT.h>
#include <Arduino_JSON.h>
#include <time.h>

// --- CREDENTIALS ---
const char* ssid = "YOUR_WIFI_SSID";
const char* password = "YOUR_WIFI_PASSWORD";
const char* mqtt_server = "broker.emqx.io";
const char* topic_data = "moon/airquality/data";
const char* topic_control = "moon/airquality/control";

// --- PINS ---
#define DHTPIN 4
#define DHTTYPE DHT11
#define MQ_PIN 34

DHT dht(DHTPIN, DHTTYPE);
Adafruit_SSD1306 display(128, 64, &Wire, -1);
WiFiClient espClient;
PubSubClient client(espClient);

float target_temp = 20.0; int limit_gas = 2000; String current_mode = "Normal";

// Icons
const unsigned char PROGMEM icon_temp[] = {0x18,0x00,0x3C,0x00,0x24,0x00,0x24,0x00,0x24,0x00,0x24,0x00,0x24,0x00,0x5A,0x00,0x7E,0x00,0x3C,0x00};
const unsigned char PROGMEM icon_hum[] = {0x18,0x00,0x3C,0x00,0x7E,0x00,0xFF,0x00,0xFF,0x00,0xFF,0x00,0x7E,0x00,0x3C,0x00,0x18,0x00,0x00,0x00};

void setup_wifi() {
  display.clearDisplay(); display.setCursor(0,0); display.println("Connecting WiFi..."); display.display();
  WiFi.begin(ssid, password);
  while (WiFi.status() != WL_CONNECTED) delay(500);
  configTime(19800, 0, "pool.ntp.org");
}

void callback(char* topic, byte* message, unsigned int length) {
  String messageTemp;
  for (int i = 0; i < length; i++) messageTemp += (char)message[i];
  JSONVar myObject = JSON.parse(messageTemp);
  if (JSON.typeof(myObject) == "undefined") return;

  // 1. MANUAL COMMANDS
  if (myObject.hasOwnProperty("command")) {
     String cmd = (const char*)myObject["command"];
     if (cmd == "RELAY") Serial2.write('R');
     else if (cmd == "IR_SEND") Serial2.write('S');
     else if (cmd == "IR_LEARN") Serial2.write('L');
     return;
  }

  // 2. MODE CHANGE
  if (myObject.hasOwnProperty("name")) {
    String incoming = (const char*)myObject["name"];
    if (incoming != current_mode) {
       current_mode = incoming;
       for(int i=0; i<3; i++) { display.invertDisplay(true); delay(100); display.invertDisplay(false); delay(100); }
       if(incoming == "Normal" || incoming == "General Comfort") Serial2.write('N');
       else if(incoming == "Common Cold" || incoming == "COVID-19 Prevention") Serial2.write('W');
       else if(incoming == "Influenza (Flu)") Serial2.write('D');
    }
  }
}

void reconnect() {
  while (!client.connected()) {
    if (client.connect("ESP32MasterMoon")) client.subscribe(topic_control);
    else delay(5000);
  }
}

void setup() {
  Serial.begin(115200);
  Serial2.begin(9600, SERIAL_8N1, 16, 17); // COMMUNICATE WITH ARDUINO
  dht.begin();
  pinMode(MQ_PIN, INPUT);
  if(!display.begin(SSD1306_SWITCHCAPVCC, 0x3C)) for(;;);
  display.clearDisplay(); display.setTextColor(WHITE);
  setup_wifi();
  client.setServer(mqtt_server, 1883);
  client.setCallback(callback);
}

void loop() {
  if (!client.connected()) reconnect();
  client.loop();
  static unsigned long lastTime = 0;
  if (millis() - lastTime > 1000) {
    lastTime = millis();
    float t = dht.readTemperature(); float h = dht.readHumidity(); int gas = analogRead(MQ_PIN);
    if (isnan(t) || isnan(h)) return;
    display.clearDisplay();
    display.fillRect(0, 0, 128, 12, WHITE); display.setTextColor(BLACK, WHITE);
    struct tm timeinfo;
    if(getLocalTime(&timeinfo)) display.printf(" %02d:%02d:%02d", timeinfo.tm_hour, timeinfo.tm_min, timeinfo.tm_sec);
    display.setTextColor(WHITE);
    display.drawBitmap(4, 20, icon_temp, 10, 10, WHITE); display.setCursor(18, 20); display.print(t, 1);
    display.drawBitmap(64, 20, icon_hum, 10, 10, WHITE); display.setCursor(78, 20); display.print(h, 0);
    display.drawLine(0, 50, 128, 50, WHITE);
    display.setCursor(0, 54); display.print("MODE: "); display.println(current_mode);
    display.display();
    static int c = 0;
    if(c++ >= 2) {
       String payload = "{\"temp\":" + String(t) + ",\"hum\":" + String(h) + ",\"gas\":" + String(gas) + "}";
       client.publish(topic_data, payload.c_str());
       c = 0;
    }
  }
}