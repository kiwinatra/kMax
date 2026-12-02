// packet.ts
// @ts-nocheck
import fs from 'fs';
import path from 'path';

export interface PacketConfig {
  packetArrayID: number;
  packetName: string;
  packetCode: number;
}

/**
 * Базовый класс пакета.
 * Наследники реализуют encode/decode и объявляют статические поля.
 */
export abstract class Packet {
  static packetArrayID: number;
  static packetName: string;
  static packetCode: number;

  abstract encode(writer: PacketWriter): void;
  abstract decode(reader: PacketReader): void;

  /** Полная сериализация: [packetCode:uint32][payload] */
  serialize(): Buffer {
    const writer = new PacketWriter();
    writer.WriteUInt((this.constructor as typeof Packet).packetCode);
    this.encode(writer);
    return writer.ToBuffer();
  }
}

// ---------- Реестр ----------

export const PACKET_TABLE: Record<string, PacketConfig> = {};
export const PACKET_CLASS_BY_CODE = new Map<number, typeof Packet>();
export const PACKET_CLASS_BY_ARRAY_ID = new Map<number, typeof Packet>();
export const PACKET_CLASS_BY_NAME = new Map<string, typeof Packet>();

/**
 * Автозагрузка всех пакетов из директории SC/.
 * Каждый .ts файл должен экспортировать класс-наследник Packet
 * со статическими полями packetArrayID / packetName / packetCode.
 */
export function loadPacketsFromDir(dir: string): void {
  const files = fs.readdirSync(dir).filter(
    (f) => f.endsWith('.ts') && !f.endsWith('.d.ts')
  );

  for (const file of files) {
    const full = path.join(dir, file);
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const mod = require(full);

    for (const exported of Object.values(mod)) {
      if (
        typeof exported === 'function' &&
        exported.prototype instanceof Packet
      ) {
        registerPacket(exported as typeof Packet);
      }
    }
  }
}

export function registerPacket(cls: typeof Packet): void {
  const { packetArrayID, packetName, packetCode } = cls;

  if (
    typeof packetArrayID !== 'number' ||
    typeof packetName !== 'string' ||
    typeof packetCode !== 'number'
  ) {
    throw new Error(
      `Packet ${cls.name} must declare static packetArrayID, packetName, packetCode`
    );
  }

  if (PACKET_CLASS_BY_CODE.has(packetCode)) {
    throw new Error(`Duplicate packetCode ${packetCode} (${cls.name})`);
  }

  PACKET_TABLE[packetName] = { packetArrayID, packetName, packetCode };
  PACKET_CLASS_BY_CODE.set(packetCode, cls);
  PACKET_CLASS_BY_ARRAY_ID.set(packetArrayID, cls);
  PACKET_CLASS_BY_NAME.set(packetName, cls);
}

export const PACKETS = Object.values(PACKET_TABLE);

export const PACKET_BY_CODE = new Map(
  PACKETS.map((p) => [p.packetCode, p])
);
export const PACKET_BY_ARRAY_ID = new Map(
  PACKETS.map((p) => [p.packetArrayID, p])
);
export const PACKET_BY_NAME = new Map(
  PACKETS.map((p) => [p.packetName, p])
);

export function getPacketByCode(code: number): PacketConfig | undefined {
  return PACKET_BY_CODE.get(code);
}
export function getPacketByArrayID(id: number): PacketConfig | undefined {
  return PACKET_BY_ARRAY_ID.get(id);
}
export function getPacketByName(name: string): PacketConfig | undefined {
  return PACKET_BY_NAME.get(name);
}

/**
 * Универсальное чтение пакета из сырого буфера.
 * Формат: [packetCode:uint32][payload]
 */
export function readPacket(buf: Buffer): Packet {
  const reader = new PacketReader(buf);
  const code = reader.ReadUInt();
  const cls = PACKET_CLASS_BY_CODE.get(code);
  if (!cls) throw new Error(`Unknown packet code ${code}`);
  const packet = new cls();
  packet.decode(reader);
  return packet;
}