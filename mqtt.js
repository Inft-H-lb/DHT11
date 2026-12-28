var broker = 'wss://broker.emqx.io:8084/mqtt';

var options = {
    clientId: 'Web_client_' + Math.random().toString(16).slice(2),
    clean: true
};

var client = mqtt.connect(broker, options);

client.on('error', function(){
    alert("scheisse");
});

client.subscribe('mirko_kontroller/aktuelle_temperatur', {qos: 2});
client.subscribe('mirko_kontroller/aktuelle_feuchtigkeit', {qos: 2});
client.subscribe('mirko_kontroller/schwellwerte/temp/min', {qos: 2});
client.subscribe('mirko_kontroller/schwellwerte/temp/max', {qos: 2});
client.subscribe('mirko_kontroller/schwellwerte/humi/min', {qos: 2});
client.subscribe('mirko_kontroller/schwellwerte/humi/max', {qos: 2});
