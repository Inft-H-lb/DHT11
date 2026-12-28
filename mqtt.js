var broker = 'wss://broker.emqx.io:8084/mqtt';

var options = {
    clientId: 'Web_client_' + Math.random().toString(16).slice(2),
    clean: true
};

var client = mqtt.connect(broker, options);

client.on('connect', function(){
    alert("verbunden");
});

client.on('error', function(){
    alert("scheisse");
});

client.subscribe('aktuelle Temperatur', {qos: 2});
client.subscribe('aktuelle Feuchtigkeit', {qos: 2});
