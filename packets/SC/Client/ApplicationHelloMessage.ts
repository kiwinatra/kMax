
// @ts-nocheck
import { Packet, PacketWriter, PacketReader } from '../packet';

export class ApplicationHelloMessage extends Packet {
  static packetArrayID = 1;
  static packetName = 'ApplicationHelloMessage';
  static packetCode = 10001;


  encode(writer: PacketWriter): void {
    // client side packet
  }

  decode(reader: PacketReader): void {
    reader.ReadInt(client.clientVersion);
    
  }
}