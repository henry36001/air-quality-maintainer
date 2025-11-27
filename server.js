const express = require('express');
const http = require('http');
const socketIo = require('socket.io');
const mqtt = require('mqtt');
const sqlite3 = require('sqlite3').verbose();
const cors = require('cors');

// --- CONFIGURATION ---
const PORT = 3000;
const MQTT_BROKER = 'mqtt://broker.emqx.io';
const MQTT_TOPIC_DATA = 'moon/airquality/data';
const MQTT_TOPIC_CONTROL = 'moon/airquality/control';

// --- DISEASE PROFILES ---
const diseaseProfiles = [
    { name: "Influenza (Flu)", temp_target: 24, hum_min: 40, hum_max: 60, gas_limit: 800 },
    { name: "Common Cold", temp_target: 22, hum_min: 45, hum_max: 55, gas_limit: 1000 },
    { name: "COVID-19 Prevention", temp_target: 23, hum_min: 50, hum_max: 60, gas_limit: 600 },
    { name: "General Comfort", temp_target: 21, hum_min: 30, hum_max: 70, gas_limit: 1200 }
];

// --- SETUP ---
const app = express();
app.use(cors());
const server = http.createServer(app);
const io = socketIo(server, { cors: { origin: "*", methods: ["GET", "POST"] } });

const db = new sqlite3.Database('./air_data.db');
db.serialize(() => {
    db.run(`CREATE TABLE IF NOT EXISTS readings (id INTEGER PRIMARY KEY AUTOINCREMENT, temp REAL, hum REAL, gas INTEGER, timestamp DATETIME DEFAULT CURRENT_TIMESTAMP)`);
});

const client = mqtt.connect(MQTT_BROKER);

client.on('connect', () => {
    console.log(`✅ MQTT Connected`);
    client.subscribe(MQTT_TOPIC_DATA);
});

client.on('message', (topic, message) => {
    try {
        const data = JSON.parse(message.toString());
        const stmt = db.prepare("INSERT INTO readings (temp, hum, gas) VALUES (?, ?, ?)");
        stmt.run(data.temp, data.hum, data.gas);
        stmt.finalize();
        io.emit('sensor-update', data);
    } catch (e) { console.error(e); }
});

// --- API ---
app.get('/api/history', (req, res) => {
    db.all("SELECT * FROM readings ORDER BY id DESC LIMIT 50", (err, rows) => res.json(rows.reverse()));
});

app.get('/api/diseases', (req, res) => {
    res.json(diseaseProfiles);
});

// --- CONTROL LOGIC ---
io.on('connection', (socket) => {
    // 1. Mode Change
    socket.on('set-mode', (diseaseName) => {
        const profile = diseaseProfiles.find(p => p.name === diseaseName);
        if (profile) {
            console.log(`🔄 Switching Mode to: ${diseaseName}`);
            client.publish(MQTT_TOPIC_CONTROL, JSON.stringify(profile));
        }
    });

    // 2. Manual Commands (Relay/IR)
    socket.on('manual-command', (data) => {
        console.log(`⚡ Manual Command: ${data.command}`);
        // Send JSON: {"command": "RELAY"}
        client.publish(MQTT_TOPIC_CONTROL, JSON.stringify(data));
    });
});

server.listen(PORT, () => {
    console.log(`🚀 Backend running on http://localhost:${PORT}`);
});