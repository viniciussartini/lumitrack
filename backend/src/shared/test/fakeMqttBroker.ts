import net from "net"
import tls from "tls"

/** Broker MQTT 3.1.1 mínimo, só com o necessário para um cliente conectar, assinar e receber. */
export interface FakeMqttBroker {
    /** Quantas conexões TCP o broker já aceitou. */
    connectionCount(): number
    /** Derruba os clientes e para de escutar, como um broker que caiu. */
    stop(): Promise<void>
}

const CONNACK_ACCEPTED = Buffer.from([0x20, 0x02, 0x00, 0x00])
const PACKET_CONNECT = 1
const PACKET_SUBSCRIBE = 8

// Só cabe em pacote de até 127 bytes (comprimento restante em um byte), o que
// basta para os tópicos e payloads de teste.
function publishPacket(topic: string, payload: string): Buffer {
    const topicBytes = Buffer.from(topic)
    const topicLength = Buffer.alloc(2)
    topicLength.writeUInt16BE(topicBytes.length)
    const body = Buffer.concat([topicLength, topicBytes, Buffer.from(payload)])

    return Buffer.concat([Buffer.from([0x30, body.length]), body])
}

/** Reserva e libera uma porta local livre, para um broker que só vai subir depois. */
export async function reserveFreePort(): Promise<number> {
    const server = net.createServer()
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve))
    const { port } = server.address() as net.AddressInfo
    await new Promise<void>((resolve) => server.close(() => resolve()))

    return port
}

/**
 * Sobe o broker na porta dada e publica a mensagem a cada assinatura recebida.
 * Com `certificate`, escuta só por TLS.
 */
export async function startFakeMqttBroker(
    port: number,
    message: { topic: string; payload: string },
    certificate?: { key: string; cert: string },
): Promise<FakeMqttBroker> {
    const sockets = new Set<net.Socket>()
    let connections = 0

    const handle = (socket: net.Socket): void => {
        connections += 1
        sockets.add(socket)
        socket.on("close", () => sockets.delete(socket))
        socket.on("error", () => sockets.delete(socket))
        socket.on("data", (packet: Buffer) => {
            const type = packet.readUInt8(0) >> 4
            if (type === PACKET_CONNECT) {
                socket.write(CONNACK_ACCEPTED)
            }
            if (type === PACKET_SUBSCRIBE) {
                const suback = Buffer.from([
                    0x90,
                    0x03,
                    packet.readUInt8(2),
                    packet.readUInt8(3),
                    0,
                ])
                socket.write(suback)
                socket.write(publishPacket(message.topic, message.payload))
            }
        })
    }
    const server = certificate ? tls.createServer(certificate, handle) : net.createServer(handle)

    await new Promise<void>((resolve) => server.listen(port, "127.0.0.1", resolve))

    return {
        connectionCount: () => connections,
        stop: () =>
            new Promise<void>((resolve) => {
                sockets.forEach((socket) => socket.destroy())
                server.close(() => resolve())
            }),
    }
}
