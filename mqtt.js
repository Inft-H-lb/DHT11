var broker = 'wss://broker.emqx.io:8084/mqtt';

//===================================================//
//MQTT Status Anzeige//
var mqtt_status_text = document.getElementById("mqtt_status_text");
var mqtt_status_punkt = document.getElementById("mqtt_status_punkt");
var dht_icon = document.getElementById("dht_icon");
var dht_icon_class = document.querySelector(".aero-icon-orb");

function set_status_on(){
    mqtt_status_text.innerHTML = "MQTT bereit";
    mqtt_status_punkt.style.backgroundColor = "#34d399";
    dht_icon.style.color = "#34d399";
    //dht_icon_class.style.color = "#34d399";
}

function set_status_off(){
    mqtt_status_text.innerHTML = "MQTT nicht verbunden";
    mqtt_status_punkt.style.backgroundColor = "#fb7185";
    dht_icon.style.color = "#fb7185";
    //dht_icon_class.style.color = "#fb7185";
}
//===================================================//

var options = {
    clientId: 'Web_client_' + Math.random().toString(16).slice(2),
    clean: true
};

var client = mqtt.connect(broker, options);

client.on('error', function(){
    alert("scheisse");
    set_status_off();
});

client.on('close', set_status_off);
client.on('offline', set_status_off);
client.on('reconnect', set_status_off);

const TOPICS = [
    'mirko_kontroller/aktuelle_temperatur',
    'mirko_kontroller/aktuelle_feuchtigkeit',
    'mirko_kontroller/schwellwerte/temp/min',
    'mirko_kontroller/schwellwerte/temp/max',
    'mirko_kontroller/schwellwerte/humi/min',
    'mirko_kontroller/schwellwerte/humi/max'
];

function resubscribeAll() {
    if (!client || !client.connected) return;
    client.subscribe(TOPICS, {qos: 1})
}

client.on("connect", resubscribeAll);
client.on("connect", set_status_on);
